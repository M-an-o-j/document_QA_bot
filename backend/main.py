import os
import json
import faiss
import numpy as np
import requests
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List
from PyPDF2 import PdfReader
from sentence_transformers import SentenceTransformer

OPENROUTER_API_KEY = "OPENROUTER_API_KEY"
MODEL_NAME = "openai/gpt-4"

CACHE_DIR = "pdf_cache"
CHUNK_FILE = os.path.join(CACHE_DIR, "chunks.json")
FAISS_FILE = os.path.join(CACHE_DIR, "faiss_index.index")

os.makedirs(CACHE_DIR, exist_ok=True)

embedder = SentenceTransformer("all-MiniLM-L6-v2")
app = FastAPI(title="PDF Q&A RAG Server")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def extract_text_from_pdf(file_path):
    reader = PdfReader(file_path)
    text = ""
    for page in reader.pages:
        text += page.extract_text() + "\n"
    return text

def chunk_text(text, chunk_size=500, overlap=50):
    chunks = []
    start = 0
    while start < len(text):
        end = start + chunk_size
        chunks.append(text[start:end])
        start += chunk_size - overlap
    return chunks

def create_faiss_index(chunks):
    embeddings = embedder.encode(chunks)
    dimension = embeddings.shape[1]
    index = faiss.IndexFlatL2(dimension)
    index.add(np.array(embeddings))
    return index, embeddings

def load_cache():
    if os.path.exists(CHUNK_FILE) and os.path.exists(FAISS_FILE):
        with open(CHUNK_FILE, "r", encoding="utf-8") as f:
            chunks = json.load(f)
        index = faiss.read_index(FAISS_FILE)
        embeddings = embedder.encode(chunks)
        print("Loaded cached chunks and FAISS index!")
        return chunks, index, embeddings
    return [], None, None


def save_cache(chunks, index):
    with open(CHUNK_FILE, "w", encoding="utf-8") as f:
        json.dump(chunks, f)
    faiss.write_index(index, FAISS_FILE)


def search_index(query, chunks, index, top_k=3):
    if not chunks or not index:
        return []
    query_embedding = embedder.encode([query])
    distances, indices = index.search(np.array(query_embedding), top_k)
    results = [chunks[i] for i in indices[0]]
    return results

def query_openrouter(prompt, max_tokens=200):
    url = "https://openrouter.ai/api/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": MODEL_NAME,
        "messages": [{"role": "user", "content": prompt}],
        "max_tokens": max_tokens,
    }
    response = requests.post(url, headers=headers, json=payload)
    data = response.json()
    
    if "choices" in data:
        return data["choices"][0]["message"]["content"]
    elif "result" in data and "content" in data["result"]:
        return data["result"]["content"]
    else:
        print("Unexpected response:", data)
        return "Error: could not get answer from OpenRouter."

class QuestionRequest(BaseModel):
    question: str
    top_k: int = 3


class AnswerResponse(BaseModel):
    answer: str
    retrieved_chunks: List[str]

chunks, index, embeddings = load_cache()

@app.post("/upload_pdf")
async def upload_pdf(file: UploadFile = File(...)):
    """
    Upload a PDF file to be processed by the server.

    The server will extract the text from the PDF, split it into chunks,
    and add the chunks to the cache.

    Args:
        file (UploadFile): The PDF file to upload.

    Returns:
        dict: A JSON response with a success message.

    Raises:
        HTTPException: If the file is not a PDF, or if there is an error
            processing the file.
    """
    try:
        if not file.filename.endswith(".pdf"):
            raise HTTPException(status_code=400, detail="Only PDF files allowed")

        file_path = os.path.join(CACHE_DIR, file.filename)
        with open(file_path, "wb") as f:
            content = await file.read()
            f.write(content)

        
        text = extract_text_from_pdf(file_path)
        new_chunks = chunk_text(text)
        global chunks, index
        chunks.extend(new_chunks)
        index, embeddings = create_faiss_index(chunks)

        
        save_cache(chunks, index)

        return {"message": f"PDF '{file.filename}' uploaded and processed successfully!"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/ask", response_model=AnswerResponse)
def ask_question(req: QuestionRequest):
    """
    Ask a question based on the uploaded PDFs.

    Args:
        req (QuestionRequest): A JSON object with a "question" field and an optional "top_k" field.

    Returns:
        AnswerResponse: A JSON object with an "answer" field and a "retrieved_chunks" field.

    Raises:
        HTTPException: If there is an error processing the question.
    """
    try:
        relevant_chunks = search_index(req.question, chunks, index, top_k=req.top_k)
        if not relevant_chunks:
            return AnswerResponse(answer="No data found. Upload PDFs first.", retrieved_chunks=[])

        context = "\n\n".join(relevant_chunks)
        prompt = f"Answer the question based only on the following context:\n\n{context}\n\nQuestion: {req.question}"
        answer = query_openrouter(prompt)

        return AnswerResponse(answer=answer, retrieved_chunks=relevant_chunks)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
