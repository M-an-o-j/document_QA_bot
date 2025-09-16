import React, { useState } from 'react';
import { Send, FileText, Brain, Search, Loader2, MessageCircle, Lightbulb, Upload, CheckCircle, XCircle, File } from 'lucide-react';

const App = () => {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [retrievedChunks, setRetrievedChunks] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [topK, setTopK] = useState(3);
  const [error, setError] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState([]);

  const handleUpload = async (file) => {
    if (!file || !file.type.includes('pdf')) {
      setUploadStatus('Please select a PDF file');
      return;
    }

    setIsUploading(true);
    setUploadStatus('');

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('http://localhost:8000/upload_pdf', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      setUploadStatus(`✓ ${data.message}`);
      setUploadedFiles(prev => [...prev, { name: file.name, size: file.size, uploadedAt: new Date() }]);
      
      // Clear any previous errors
      setError('');
    } catch (err) {
      setUploadStatus('Failed to upload PDF. Please check if the server is running.');
      console.error('Upload error:', err);
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) handleUpload(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleUpload(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setDragOver(false);
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!question.trim()) return;

    setIsLoading(true);
    setError('');
    setHasSearched(true);

    try {
      const response = await fetch('http://localhost:8000/ask', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          question: question.trim(),
          top_k: topK,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      setAnswer(data.answer);
      setRetrievedChunks(data.retrieved_chunks);
    } catch (err) {
      setError('Failed to get answer. Please check if the server is running on localhost:8000');
      console.error('Error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const exampleQuestions = [
    "What are the main topics discussed in this document?",
    "Can you summarize the key findings?",
    "What recommendations are made?",
    "Who are the main authors or contributors mentioned?"
  ];

  const handleExampleClick = (exampleQuestion) => {
    setQuestion(exampleQuestion);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      {/* Header */}
      <div className="bg-white/80 backdrop-blur-sm border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-xl">
              <Brain className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
                PDF Q&A Assistant
              </h1>
              <p className="text-slate-600 text-sm">Intelligent document analysis powered by RAG</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-8">
        <div className="grid lg:grid-cols-3 gap-8">
          {/* Main Query Section */}
          <div className="lg:col-span-2 space-y-6">
            {/* PDF Upload Section */}
            <div className="bg-white/70 backdrop-blur-sm rounded-2xl shadow-lg border border-white/50 p-6">
              <div className="flex items-center gap-2 mb-4">
                <Upload className="w-5 h-5 text-indigo-600" />
                <h3 className="font-semibold text-slate-700">Upload PDF Document</h3>
              </div>
              
              <div 
                className={`relative border-2 border-dashed rounded-xl p-6 transition-all duration-200 ${
                  dragOver 
                    ? 'border-indigo-400 bg-indigo-50/50' 
                    : 'border-slate-300 hover:border-indigo-300 hover:bg-slate-50/50'
                }`}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
              >
                <input
                  type="file"
                  accept=".pdf"
                  onChange={handleFileSelect}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  disabled={isUploading}
                />
                
                <div className="text-center">
                  {isUploading ? (
                    <div className="flex items-center justify-center gap-3">
                      <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
                      <span className="text-slate-600">Processing PDF...</span>
                    </div>
                  ) : (
                    <>
                      <FileText className="w-12 h-12 text-slate-400 mx-auto mb-3" />
                      <p className="text-slate-600 mb-2">
                        <span className="font-medium">Click to upload</span> or drag and drop
                      </p>
                      <p className="text-sm text-slate-500">PDF files only</p>
                    </>
                  )}
                </div>
              </div>

              {uploadStatus && (
                <div className={`mt-3 p-3 rounded-lg text-sm ${
                  uploadStatus.startsWith('✓') 
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                    : 'bg-red-50 text-red-700 border border-red-200'
                }`}>
                  {uploadStatus}
                </div>
              )}

              {uploadedFiles.length > 0 && (
                <div className="mt-4">
                  <h4 className="text-sm font-medium text-slate-700 mb-2">Uploaded Files:</h4>
                  <div className="space-y-2">
                    {uploadedFiles.map((file, index) => (
                      <div key={index} className="flex items-center gap-3 p-2 bg-slate-50/80 rounded-lg">
                        <File className="w-4 h-4 text-slate-600" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-700 truncate">{file.name}</p>
                          <p className="text-xs text-slate-500">{formatFileSize(file.size)}</p>
                        </div>
                        <CheckCircle className="w-4 h-4 text-emerald-600" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            {/* Query Form */}
            <div className="bg-white/70 backdrop-blur-sm rounded-2xl shadow-lg border border-white/50 p-6">
              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-3">
                    <MessageCircle className="w-4 h-4" />
                    Ask your question
                  </div>
                  <div className="relative">
                    <textarea
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      placeholder="What would you like to know about the document?"
                      className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none bg-white/80 backdrop-blur-sm placeholder-slate-400 text-slate-700"
                      rows={3}
                      disabled={isLoading}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                          handleSubmit(e);
                        }
                      }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <Search className="w-4 h-4 text-slate-600" />
                      <span className="text-sm font-medium text-slate-600">Results:</span>
                      <select
                        value={topK}
                        onChange={(e) => setTopK(parseInt(e.target.value))}
                        className="px-3 py-1 border border-slate-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                        disabled={isLoading}
                      >
                        <option value={1}>1</option>
                        <option value={3}>3</option>
                        <option value={5}>5</option>
                        <option value={7}>7</option>
                      </select>
                    </div>
                  </div>
                  
                  <button
                    onClick={handleSubmit}
                    disabled={isLoading || !question.trim()}
                    className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-semibold rounded-xl hover:from-indigo-700 hover:to-purple-700 focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 shadow-lg hover:shadow-xl"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Analyzing...
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        Ask Question
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Example Questions */}
            {!hasSearched && uploadedFiles.length > 0 && (
              <div className="bg-white/70 backdrop-blur-sm rounded-2xl shadow-lg border border-white/50 p-6">
                <div className="flex items-center gap-2 mb-4">
                  <Lightbulb className="w-5 h-5 text-amber-500" />
                  <h3 className="font-semibold text-slate-700">Try these example questions:</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {exampleQuestions.map((example, index) => (
                    <button
                      key={index}
                      onClick={() => handleExampleClick(example)}
                      className="text-left p-3 bg-slate-50/80 hover:bg-indigo-50/80 border border-slate-200 hover:border-indigo-200 rounded-lg transition-all duration-200 text-sm text-slate-700 hover:text-indigo-700"
                    >
                      "{example}"
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Error Message */}
            {error && (
              <div className="bg-red-50/80 backdrop-blur-sm border border-red-200 rounded-2xl p-4">
                <div className="flex items-center gap-2 text-red-700">
                  <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                  <span className="font-medium">Error:</span>
                </div>
                <p className="mt-1 text-red-600 text-sm">{error}</p>
              </div>
            )}

            {/* Answer Section */}
            {answer && (
              <div className="bg-white/70 backdrop-blur-sm rounded-2xl shadow-lg border border-white/50 p-6">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
                  <h3 className="font-semibold text-slate-700">Answer</h3>
                </div>
                <div className="prose prose-slate max-w-none">
                  <div className="bg-gradient-to-r from-slate-50/80 to-blue-50/80 rounded-xl p-4 border border-slate-200">
                    <p className="text-slate-700 leading-relaxed whitespace-pre-wrap m-0">{answer}</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Status Card */}
            <div className="bg-white/70 backdrop-blur-sm rounded-2xl shadow-lg border border-white/50 p-6">
              <div className="flex items-center gap-3 mb-4">
                <FileText className="w-5 h-5 text-indigo-600" />
                <h3 className="font-semibold text-slate-700">System Status</h3>
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between py-2">
                  <span className="text-sm text-slate-600">Documents</span>
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${uploadedFiles.length > 0 ? 'bg-emerald-500' : 'bg-amber-500'}`}></div>
                    <span className={`text-sm font-medium ${uploadedFiles.length > 0 ? 'text-emerald-700' : 'text-amber-700'}`}>
                      {uploadedFiles.length > 0 ? `${uploadedFiles.length} loaded` : 'None uploaded'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-sm text-slate-600">Vector Index</span>
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${uploadedFiles.length > 0 ? 'bg-emerald-500' : 'bg-slate-400'}`}></div>
                    <span className={`text-sm font-medium ${uploadedFiles.length > 0 ? 'text-emerald-700' : 'text-slate-500'}`}>
                      {uploadedFiles.length > 0 ? 'Ready' : 'Empty'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-sm text-slate-600">Model</span>
                  <span className="text-sm font-medium text-slate-700">GPT-4</span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-sm text-slate-600">Embeddings</span>
                  <span className="text-sm font-medium text-slate-700">MiniLM-L6</span>
                </div>
              </div>
            </div>

            {/* Retrieved Context */}
            {retrievedChunks.length > 0 && (
              <div className="bg-white/70 backdrop-blur-sm rounded-2xl shadow-lg border border-white/50 p-6">
                <div className="flex items-center gap-2 mb-4">
                  <Search className="w-5 h-5 text-blue-600" />
                  <h3 className="font-semibold text-slate-700">Retrieved Context</h3>
                  <span className="bg-blue-100 text-blue-700 text-xs px-2 py-1 rounded-full font-medium">
                    {retrievedChunks.length} chunks
                  </span>
                </div>
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {retrievedChunks.map((chunk, index) => (
                    <div
                      key={index}
                      className="bg-slate-50/80 backdrop-blur-sm rounded-lg p-3 border border-slate-200"
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-xs font-medium text-slate-500">Chunk {index + 1}</span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-4">
                        {chunk.length > 200 ? chunk.substring(0, 200) + '...' : chunk}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;