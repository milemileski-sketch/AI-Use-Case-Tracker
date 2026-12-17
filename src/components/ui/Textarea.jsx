import { useId } from 'react'

export function Textarea({ label, error, hint, id, className = '', ...props }) {
  const generatedId = useId()
  const textareaId = id ?? generatedId
  const describedBy = error ? `${textareaId}-error` : hint ? `${textareaId}-hint` : undefined

  return (
    <div className={className}>
      <label htmlFor={textareaId} className="block text-sm font-medium text-slate-700">
        {label}
      </label>
      <textarea
        id={textareaId}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={`mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-base text-slate-900 sm:text-sm shadow-sm placeholder:text-slate-400 focus:outline-2 focus:outline-offset-0 ${
          error
            ? 'border-red-400 focus:outline-red-500'
            : 'border-slate-300 focus:border-indigo-500 focus:outline-indigo-500'
        }`}
        {...props}
      />
      {error ? (
        <p id={`${textareaId}-error`} className="mt-1 text-sm text-red-600">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${textareaId}-hint`} className="mt-1 text-sm text-slate-500">
            {hint}
          </p>
        )
      )}
    </div>
  )
}
