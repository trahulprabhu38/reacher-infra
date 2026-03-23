export default function ProgressView({ jobStatus }) {
  if (!jobStatus) return null

  const { total, processed, progress, filename, status } = jobStatus

  const eta = processed > 0
    ? Math.round(((total - processed) / processed) * (processed > 1 ? 1.5 : 0))
    : null

  return (
    <div className="max-w-xl mx-auto">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
        {/* Animated icon */}
        <div className="flex justify-center mb-6">
          <div className="relative w-20 h-20">
            <div className="absolute inset-0 rounded-full border-4 border-blue-100"></div>
            <div
              className="absolute inset-0 rounded-full border-4 border-brand-500 border-t-transparent animate-spin"
              style={{ animationDuration: '1s' }}
            ></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <svg className="w-8 h-8 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
          </div>
        </div>

        <h2 className="text-xl font-bold text-slate-900 text-center mb-1">Verifying Emails</h2>
        <p className="text-slate-500 text-center text-sm mb-6">{filename}</p>

        {/* Progress bar */}
        <div className="mb-4">
          <div className="flex justify-between text-sm text-slate-600 mb-2">
            <span>{processed.toLocaleString()} / {total.toLocaleString()} emails</span>
            <span className="font-semibold text-brand-600">{progress}%</span>
          </div>
          <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
            <div
              className="h-3 bg-gradient-to-r from-brand-500 to-blue-400 rounded-full transition-all duration-500"
              style={{ width: `${progress}%` }}
            ></div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3 mt-6">
          {[
            { label: 'Total', value: total.toLocaleString(), color: 'text-slate-700' },
            { label: 'Processed', value: processed.toLocaleString(), color: 'text-brand-600' },
            { label: 'Remaining', value: (total - processed).toLocaleString(), color: 'text-slate-500' },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-slate-50 rounded-xl p-3 text-center">
              <p className={`text-lg font-bold ${color}`}>{value}</p>
              <p className="text-xs text-slate-400 mt-0.5">{label}</p>
            </div>
          ))}
        </div>

        <p className="text-center text-xs text-slate-400 mt-5">
          This page updates automatically. Do not close this tab.
        </p>
      </div>
    </div>
  )
}
