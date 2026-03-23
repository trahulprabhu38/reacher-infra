import { useState, useEffect, useCallback, useRef } from 'react'
import axios from 'axios'

const STATUS_CONFIG = {
  safe:    { label: 'Safe',    bg: 'bg-green-100',  text: 'text-green-700',  dot: 'bg-green-500' },
  risky:   { label: 'Risky',   bg: 'bg-yellow-100', text: 'text-yellow-700', dot: 'bg-yellow-500' },
  invalid: { label: 'Invalid', bg: 'bg-red-100',    text: 'text-red-700',    dot: 'bg-red-500' },
  unknown: { label: 'Unknown', bg: 'bg-slate-100',  text: 'text-slate-600',  dot: 'bg-slate-400' },
  error:   { label: 'Error',   bg: 'bg-orange-100', text: 'text-orange-700', dot: 'bg-orange-500' },
}

function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.unknown
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${cfg.bg} ${cfg.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`}></span>
      {cfg.label}
    </span>
  )
}

function BoolBadge({ value }) {
  return value
    ? <span className="text-green-600 font-medium text-sm">Yes</span>
    : <span className="text-slate-400 text-sm">No</span>
}

export default function ResultsView({ jobId, jobStatus, apiBase, onReset }) {
  const [data, setData] = useState(null)
  const [page, setPage] = useState(1)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [downloading, setDownloading] = useState(null)
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false)
  const downloadMenuRef = useRef(null)
  const PER_PAGE = 50

  const fetchResults = useCallback(async () => {
    setLoading(true)
    try {
      const res = await axios.get(`${apiBase}/job/${jobId}/results`, {
        params: { page, per_page: PER_PAGE, filter: filter === 'all' ? undefined : filter, search: search || undefined }
      })
      setData(res.data)
    } catch (e) {
      console.error(e)
    }
    setLoading(false)
  }, [jobId, page, filter, search, apiBase])

  useEffect(() => { fetchResults() }, [fetchResults])

  useEffect(() => {
    const handler = (e) => {
      if (downloadMenuRef.current && !downloadMenuRef.current.contains(e.target)) {
        setDownloadMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    setSearch(searchInput)
    setPage(1)
  }

  const handleFilterChange = (f) => {
    setFilter(f)
    setPage(1)
  }

  const handleDownload = async (status = 'all') => {
    setDownloading(status)
    setDownloadMenuOpen(false)
    try {
      const params = status !== 'all' ? { status } : {}
      const res = await axios.get(`${apiBase}/job/${jobId}/download`, { params, responseType: 'blob' })
      const url = URL.createObjectURL(res.data)
      const a = document.createElement('a')
      a.href = url
      a.download = `${status}_${jobId.slice(0, 8)}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      alert('Download failed.')
    }
    setDownloading(null)
  }

  // Summary counts from all results (not filtered)
  const allTotal = jobStatus?.total || 0

  const filters = [
    { key: 'all', label: 'All' },
    { key: 'safe', label: 'Safe' },
    { key: 'risky', label: 'Risky' },
    { key: 'invalid', label: 'Invalid' },
    { key: 'unknown', label: 'Unknown' },
    { key: 'error', label: 'Error' },
  ]

  return (
    <div className="space-y-5">
      {/* Top bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Verification Results</h2>
          <p className="text-sm text-slate-500">{jobStatus?.filename} — {allTotal.toLocaleString()} emails processed</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={onReset}
            className="px-4 py-2 border border-slate-300 text-slate-600 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors"
          >
            New Upload
          </button>
          <div className="relative" ref={downloadMenuRef}>
            <div className="flex rounded-lg overflow-hidden border border-brand-500">
              <button
                onClick={() => handleDownload('all')}
                disabled={downloading !== null}
                className="px-4 py-2 bg-brand-500 hover:bg-brand-600 disabled:bg-brand-300 text-white text-sm font-medium transition-colors flex items-center gap-2"
              >
                {downloading === 'all' ? (
                  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.37 0 0 5.37 0 12h4z"/>
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                )}
                Download All
              </button>
              <button
                onClick={() => setDownloadMenuOpen(o => !o)}
                disabled={downloading !== null}
                className="px-2 py-2 bg-brand-500 hover:bg-brand-600 disabled:bg-brand-300 text-white border-l border-brand-400 transition-colors"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
            </div>
            {downloadMenuOpen && (
              <div className="absolute right-0 mt-1 w-48 bg-white border border-slate-200 rounded-lg shadow-lg z-10 py-1">
                <p className="px-3 py-1.5 text-xs font-medium text-slate-400 uppercase tracking-wide">Download by status</p>
                {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
                  <button
                    key={key}
                    onClick={() => handleDownload(key)}
                    disabled={downloading !== null}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors"
                  >
                    {downloading === key ? (
                      <svg className="animate-spin w-3 h-3 text-brand-500" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.37 0 0 5.37 0 12h4z"/>
                      </svg>
                    ) : (
                      <span className={`w-2 h-2 rounded-full ${cfg.dot}`}></span>
                    )}
                    {cfg.label} only
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {Object.entries(STATUS_CONFIG).map(([key, cfg]) => {
          const count = data?.results
            ? null // we show total counts from unfiltered query — could add summary endpoint
            : 0
          return (
            <button
              key={key}
              onClick={() => handleFilterChange(key)}
              className={`p-4 rounded-xl border text-left transition-all ${
                filter === key
                  ? 'border-brand-500 bg-brand-50 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className={`flex items-center gap-2 mb-1`}>
                <span className={`w-2 h-2 rounded-full ${cfg.dot}`}></span>
                <span className={`text-xs font-medium ${cfg.text}`}>{cfg.label}</span>
              </div>
              <p className="text-slate-400 text-xs">Click to filter</p>
            </button>
          )
        })}
      </div>

      {/* Search + filter tabs */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-3">
          {/* Filter tabs */}
          <div className="flex gap-1 flex-wrap">
            {filters.map(({ key, label }) => (
              <button
                key={key}
                onClick={() => handleFilterChange(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  filter === key
                    ? 'bg-brand-500 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Search */}
          <form onSubmit={handleSearchSubmit} className="ml-auto flex gap-2">
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search email..."
              className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300 w-52"
            />
            <button
              type="submit"
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm font-medium text-slate-600 transition-colors"
            >
              Search
            </button>
            {search && (
              <button
                type="button"
                onClick={() => { setSearch(''); setSearchInput(''); setPage(1) }}
                className="px-3 py-1.5 text-slate-400 hover:text-slate-600 text-sm"
              >
                Clear
              </button>
            )}
          </form>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <svg className="animate-spin w-6 h-6 text-brand-500" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.37 0 0 5.37 0 12h4z"/>
              </svg>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 text-left">
                  <th className="px-5 py-3 font-medium text-slate-500 text-xs uppercase tracking-wide">#</th>
                  <th className="px-5 py-3 font-medium text-slate-500 text-xs uppercase tracking-wide">Email</th>
                  <th className="px-5 py-3 font-medium text-slate-500 text-xs uppercase tracking-wide">Status</th>
                  <th className="px-5 py-3 font-medium text-slate-500 text-xs uppercase tracking-wide">Deliverable</th>
                  <th className="px-5 py-3 font-medium text-slate-500 text-xs uppercase tracking-wide">Catch-All</th>
                  <th className="px-5 py-3 font-medium text-slate-500 text-xs uppercase tracking-wide">MX Found</th>
                  <th className="px-5 py-3 font-medium text-slate-500 text-xs uppercase tracking-wide">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.results?.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center py-12 text-slate-400">No results found.</td>
                  </tr>
                )}
                {data?.results?.map((row, i) => {
                  const rowNum = (page - 1) * PER_PAGE + i + 1
                  const note = row.smtp_error || row.misc_error || ''
                  return (
                    <tr key={row.email + i} className="hover:bg-slate-50 transition-colors">
                      <td className="px-5 py-3.5 text-slate-400">{rowNum}</td>
                      <td className="px-5 py-3.5 font-mono text-slate-800">{row.email}</td>
                      <td className="px-5 py-3.5"><StatusBadge status={row.is_reachable} /></td>
                      <td className="px-5 py-3.5"><BoolBadge value={row.is_deliverable} /></td>
                      <td className="px-5 py-3.5"><BoolBadge value={row.is_catch_all} /></td>
                      <td className="px-5 py-3.5"><BoolBadge value={row.mx_found} /></td>
                      <td className="px-5 py-3.5 text-slate-400 text-xs max-w-xs truncate" title={note}>{note || '—'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        {data && data.pages > 1 && (
          <div className="px-5 py-4 border-t border-slate-100 flex items-center justify-between">
            <p className="text-sm text-slate-500">
              Showing {((page - 1) * PER_PAGE + 1).toLocaleString()}–{Math.min(page * PER_PAGE, data.total).toLocaleString()} of {data.total.toLocaleString()} results
            </p>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage(1)}
                disabled={page === 1}
                className="px-2 py-1.5 text-sm rounded text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed"
              >«</button>
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-1.5 text-sm rounded text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed"
              >Prev</button>

              {/* Page numbers */}
              {Array.from({ length: Math.min(5, data.pages) }, (_, idx) => {
                let p
                if (data.pages <= 5) {
                  p = idx + 1
                } else if (page <= 3) {
                  p = idx + 1
                } else if (page >= data.pages - 2) {
                  p = data.pages - 4 + idx
                } else {
                  p = page - 2 + idx
                }
                return (
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    className={`px-3 py-1.5 text-sm rounded font-medium transition-colors ${
                      p === page ? 'bg-brand-500 text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {p}
                  </button>
                )
              })}

              <button
                onClick={() => setPage(p => Math.min(data.pages, p + 1))}
                disabled={page === data.pages}
                className="px-3 py-1.5 text-sm rounded text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed"
              >Next</button>
              <button
                onClick={() => setPage(data.pages)}
                disabled={page === data.pages}
                className="px-2 py-1.5 text-sm rounded text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed"
              >»</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
