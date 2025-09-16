"""
RAG PDF Q&A with caching:
- Extract PDF only once
- Save chunks to JSON
- Save FAISS index
- Load everything later to query GPT-4 via OpenRouter
"""

import os
import json
import requests
import faiss
import numpy as np
from PyPDF2 import PdfReader
from sentence_transformers import SentenceTransformer

# ----------------------------
# 1. Setup
# ----------------------------
OPENROUTER_API_KEY = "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"
MODEL_NAME = "openai/gpt-4"
PDF_PATH = "sample.pdf"

CHUNK_FILE = "chunks.json"
FAISS_FILE = "faiss_index.index"

embedder = SentenceTransformer("all-MiniLM-L6-v2")  # local embeddings


# ----------------------------
# 2. Extract Text from PDF
# ----------------------------
def extract_text_from_pdf(pdf_path):
    reader = PdfReader(pdf_path)
    text = ""
    for page in reader.pages:
        text += page.extract_text() + "\n"
        print(page.extract_text())
    return text


# ----------------------------
# 3. Chunk Text
# ----------------------------
def chunk_text(text, chunk_size=500, overlap=50):
    chunks = []
    start = 0
    while start < len(text):
        end = start + chunk_size
        chunks.append(text[start:end])
        start += chunk_size - overlap
    return chunks


# ----------------------------
# 4. Create FAISS Index
# ----------------------------
def create_faiss_index(chunks):
    embeddings = embedder.encode(chunks)
    dimension = embeddings.shape[1]
    index = faiss.IndexFlatL2(dimension)
    index.add(np.array(embeddings))
    return index, embeddings


# ----------------------------
# 5. Load or Build Cache
# ----------------------------
def load_or_build():
    # If chunks & FAISS exist, load them
    if os.path.exists(CHUNK_FILE) and os.path.exists(FAISS_FILE):
        with open(CHUNK_FILE, "r", encoding="utf-8") as f:
            chunks = json.load(f)
        index = faiss.read_index(FAISS_FILE)
        embeddings = embedder.encode(chunks)  # needed for search_index
        print("Loaded cached chunks and FAISS index!")
    else:
        # Extract & chunk
        text = extract_text_from_pdf(PDF_PATH)
        chunks = chunk_text(text)
        with open(CHUNK_FILE, "w", encoding="utf-8") as f:
            json.dump(chunks, f)
        # Build FAISS
        index, embeddings = create_faiss_index(chunks)
        faiss.write_index(index, FAISS_FILE)
        print("Extracted PDF, built chunks, and created FAISS index!")
    return chunks, index, embeddings


# ----------------------------
# 6. Search Relevant Chunks
# ----------------------------
def search_index(query, chunks, index, top_k=3):
    query_embedding = embedder.encode([query])
    distances, indices = index.search(np.array(query_embedding), top_k)
    results = [chunks[i] for i in indices[0]]
    return results


# ----------------------------
# 7. Query OpenRouter
# ----------------------------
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


# ----------------------------
# 8. Main Flow
# ----------------------------
if __name__ == "__main__":
    chunks, index, embeddings = load_or_build()

    user_question = "What is the main topic of this document?"
    relevant_chunks = search_index(user_question, chunks, index, top_k=3)

    context = "\n\n".join(relevant_chunks)
    prompt = f"Answer the question based only on the following context:\n\n{context}\n\nQuestion: {user_question}"

    answer = query_openrouter(prompt)
    print("\nAnswer:\n", answer)
