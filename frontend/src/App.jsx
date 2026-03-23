import { useState, useEffect, useRef } from 'react'
import axios from 'axios'
import UploadZone from './components/UploadZone'
import ProgressView from './components/ProgressView'
import ResultsView from './components/ResultsView'

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000'

export default function App() {
  const [view, setView] = useState('upload') // upload | processing | results
  const [jobId, setJobId] = useState(null)
  const [jobStatus, setJobStatus] = useState(null)
  const [error, setError] = useState(null)
  const pollRef = useRef(null)

  const handleUpload = async (file) => {
    setError(null)
    const formData = new FormData()
    formData.append('file', file)
    try {
      const res = await axios.post(`${API}/upload`, formData)
      setJobId(res.data.job_id)
      setJobStatus({ status: 'queued', total: res.data.total, processed: 0, progress: 0, filename: res.data.filename })
      setView('processing')
    } catch (e) {
      setError(e.response?.data?.detail || 'Upload failed. Please try again.')
    }
  }

  useEffect(() => {
    if (view === 'processing' && jobId) {
      pollRef.current = setInterval(async () => {
        try {
          const res = await axios.get(`${API}/job/${jobId}/status`)
          setJobStatus(res.data)
          if (res.data.status === 'completed') {
            clearInterval(pollRef.current)
            setView('results')
          }
        } catch (e) {
          clearInterval(pollRef.current)
        }
      }, 1500)
    }
    return () => clearInterval(pollRef.current)
  }, [view, jobId])

  const handleReset = () => {
    setView('upload')
    setJobId(null)
    setJobStatus(null)
    setError(null)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center gap-3">
          <div className="w-9 h-9 bg-brand-500 rounded-lg flex items-center justify-center">
            <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 leading-tight">Email Verifier</h1>
            <p className="text-xs text-slate-500">Powered by Reacher</p>
          </div>
          {view !== 'upload' && (
            <button
              onClick={handleReset}
              className="ml-auto text-sm text-brand-600 hover:text-brand-700 font-medium flex items-center gap-1"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              New Upload
            </button>
          )}
        </div>
      </header>

      {/* Main */}
      <main className="max-w-6xl mx-auto px-6 py-10">
        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm flex items-start gap-2">
            <svg className="w-4 h-4 mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
            </svg>
            <span>{error}</span>
            <button onClick={() => setError(null)} className="ml-auto text-red-400 hover:text-red-600">×</button>
          </div>
        )}

        {view === 'upload' && <UploadZone onUpload={handleUpload} />}
        {view === 'processing' && <ProgressView jobStatus={jobStatus} />}
        {view === 'results' && <ResultsView jobId={jobId} jobStatus={jobStatus} apiBase={API} onReset={handleReset} />}
      </main>
    </div>
  )
}
