export function Spinner({ label = 'Loading…', fullPage = false }) {
  const spinner = (
    <div role="status" className="flex flex-col items-center gap-3 text-slate-500">
      <span
        aria-hidden="true"
        className="size-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600"
      />
      <span className="text-sm">{label}</span>
    </div>
  )

  if (!fullPage) return spinner
  return <div className="flex min-h-screen items-center justify-center p-6">{spinner}</div>
}
