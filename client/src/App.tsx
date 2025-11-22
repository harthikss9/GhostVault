import { useState } from 'react'
import { ingestMemory, chatWithMemory, type IngestResponse, type ChatResponse } from './api'

const BASE_URL = 'http://localhost:3000'

function App() {
  const [ingestUserId, setIngestUserId] = useState('u1')
  const [ingestText, setIngestText] = useState('')
  const [isIngesting, setIsIngesting] = useState(false)
  const [ingestResponse, setIngestResponse] = useState<IngestResponse | null>(null)
  const [ingestError, setIngestError] = useState<string | null>(null)
  
  const [chatUserId, setChatUserId] = useState('u1')
  const [query, setQuery] = useState('')
  const [isChatting, setIsChatting] = useState(false)
  const [chatResponse, setChatResponse] = useState<ChatResponse | null>(null)
  const [chatError, setChatError] = useState<string | null>(null)

  const handleIngest = async () => {
    if (!ingestText.trim() || !ingestUserId.trim()) {
      setIngestError('Please enter both userId and text')
      return
    }

    setIsIngesting(true)
    setIngestResponse(null)
    setIngestError(null)

    try {
      const response = await ingestMemory(BASE_URL, ingestUserId, ingestText)
      setIngestResponse(response)
      setIngestText('')
    } catch (error) {
      setIngestError(error instanceof Error ? error.message : 'Failed to ingest memory')
    } finally {
      setIsIngesting(false)
    }
  }

  const handleChat = async () => {
    if (!query.trim() || !chatUserId.trim()) {
      setChatError('Please enter both userId and query')
      return
    }

    setIsChatting(true)
    setChatResponse(null)
    setChatError(null)

    try {
      const response = await chatWithMemory(BASE_URL, chatUserId, query)
      setChatResponse(response)
      setQuery('')
    } catch (error) {
      setChatError(error instanceof Error ? error.message : 'Failed to chat with memory')
    } finally {
      setIsChatting(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-900">
      <div className="max-w-5xl mx-auto mt-16 px-4">
        {/* Header */}
        <header className="text-center mb-12">
          <h1 className="text-5xl font-bold text-white mb-3 bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">
            GhostVault AI
          </h1>
          <p className="text-lg text-slate-300 font-medium">
            Privacy-Safe Self-Improving Memory Agent
          </p>
        </header>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Card: Ingest Memory */}
          <div className="bg-white/5 backdrop-blur-lg rounded-2xl shadow-lg border border-white/10 p-8">
            <h2 className="text-2xl font-bold text-white mb-6">Ingest Memory</h2>
            
            <div className="space-y-4">
              {/* User ID Input */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  User ID
                </label>
                <input
                  type="text"
                  value={ingestUserId}
                  onChange={(e) => setIngestUserId(e.target.value)}
                  className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-lg text-white placeholder-slate-400 focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all"
                  placeholder="Enter your user ID"
                />
              </div>

              {/* Text Input */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Raw Text
                </label>
                <textarea
                  value={ingestText}
                  onChange={(e) => setIngestText(e.target.value)}
                  className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-lg text-white placeholder-slate-400 font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all resize-none min-h-[150px]"
                  placeholder="Hi, I am John Doe. My email is john@example.com. I live in New York..."
                />
              </div>

              {/* Ingest Button */}
              <button
                onClick={handleIngest}
                disabled={isIngesting}
                className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:from-blue-800 active:to-indigo-800 text-white font-semibold py-3 px-6 rounded-full transition-all duration-200 shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isIngesting ? 'Ingesting...' : 'Ingest'}
              </button>

              {/* Response Log */}
              {ingestResponse && (
                <div className={`mt-4 p-4 rounded-lg border ${
                  ingestResponse.status === 'ok'
                    ? 'bg-green-500/20 border-green-500/30'
                    : 'bg-red-500/20 border-red-500/30'
                }`}>
                  <div className="text-sm space-y-1">
                    <p className={`font-medium ${
                      ingestResponse.status === 'ok' ? 'text-green-300' : 'text-red-300'
                    }`}>
                      Status: {ingestResponse.status}
                    </p>
                    {ingestResponse.memoryId && (
                      <p className="text-green-200 font-mono text-xs">
                        Memory ID: {ingestResponse.memoryId}
                      </p>
                    )}
                    {ingestResponse.error && (
                      <p className="text-red-200 text-xs">
                        Error: {ingestResponse.error}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Error Display */}
              {ingestError && (
                <p className="text-sm text-red-400 mt-2">{ingestError}</p>
              )}
            </div>
          </div>

          {/* Right Card: Chat with Your Memory */}
          <div className="bg-white/5 backdrop-blur-lg rounded-2xl shadow-lg border border-white/10 p-8">
            <h2 className="text-2xl font-bold text-white mb-6">Chat with Your Memory</h2>
            
            <div className="space-y-4">
              {/* User ID Input */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  User ID
                </label>
                <input
                  type="text"
                  value={chatUserId}
                  onChange={(e) => setChatUserId(e.target.value)}
                  className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-lg text-white placeholder-slate-400 focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all"
                  placeholder="Enter your user ID"
                />
              </div>

              {/* Query Input */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Query
                </label>
                <textarea
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && e.ctrlKey && !isChatting && handleChat()}
                  className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-lg text-white placeholder-slate-400 font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all resize-none min-h-[120px]"
                  placeholder="What have I told you about myself?"
                />
                <p className="text-xs text-slate-400 mt-1">Press Ctrl+Enter to send</p>
              </div>

              {/* Ask Button */}
              <button
                onClick={handleChat}
                disabled={isChatting}
                className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 active:from-indigo-800 active:to-purple-800 text-white font-semibold py-3 px-6 rounded-full transition-all duration-200 shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isChatting ? 'Asking...' : 'Ask'}
              </button>

              {/* Model Answer - Chat Bubble Style */}
              {chatResponse && (
                <div className="mt-6 space-y-4">
                  <div className="flex justify-start">
                    <div className="bg-blue-500/20 border border-blue-400/30 rounded-2xl rounded-tl-sm px-5 py-4 max-w-[85%] backdrop-blur-sm">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-2 h-2 bg-blue-400 rounded-full"></div>
                        <span className="text-xs font-semibold text-blue-300">GhostVault AI</span>
                      </div>
                      <p className="text-white whitespace-pre-wrap leading-relaxed">
                        {chatResponse.answer}
                      </p>
                    </div>
                  </div>

                  {/* Reflection Summary Panel */}
                  <div className="bg-purple-500/20 border border-purple-400/30 rounded-lg p-4 backdrop-blur-sm">
                    <h3 className="text-sm font-semibold text-purple-300 mb-3">Reflection Summary</h3>
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-purple-200 font-medium">Score:</span>
                        <span className="text-white font-bold">{chatResponse.reflectionSummary.score}/100</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-purple-200 font-medium">Used Memories:</span>
                        <span className="text-white font-semibold">
                          {chatResponse.reflectionSummary.usedMemories.length}
                        </span>
                      </div>
                      {chatResponse.reflectionSummary.missingInfo && (
                        <div className="pt-2 border-t border-purple-400/30">
                          <span className="text-purple-200 font-medium block mb-1">Missing Info:</span>
                          <span className="text-purple-100 text-xs">{chatResponse.reflectionSummary.missingInfo}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Error Display */}
              {chatError && (
                <p className="text-sm text-red-400 mt-2">{chatError}</p>
              )}
            </div>
          </div>
        </div>

        {/* How this works section */}
        <div className="mt-16 pt-8 border-t border-white/10">
          <h3 className="text-sm font-semibold text-slate-400 mb-4">How this works</h3>
          <ul className="space-y-2 text-xs text-slate-500">
            <li className="flex items-start">
              <span className="mr-2">•</span>
              <span>Skyflow tokenizes all PII before it hits the model.</span>
            </li>
            <li className="flex items-start">
              <span className="mr-2">•</span>
              <span>Sanity stores your tokenized memories and reflections.</span>
            </li>
            <li className="flex items-start">
              <span className="mr-2">•</span>
              <span>RedisVL powers semantic recall so the agent remembers over time.</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  )
}

export default App
