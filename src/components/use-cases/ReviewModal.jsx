import { useState } from 'react'
import { STATUSES } from '../../utils/constants'
import { formatHours } from '../../utils/format'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'
import { Textarea } from '../ui/Textarea'

const COMMENT_MAX = 1000

const DECISIONS = [
  { value: STATUSES.APPROVED, label: 'Approve', active: 'bg-green-600 text-white ring-green-600' },
  { value: STATUSES.REJECTED, label: 'Reject', active: 'bg-red-600 text-white ring-red-600' },
]

// Dialog to approve or reject a use case. Mount it with a `key` per use case
// so its state starts fresh each time. onSubmit({ status, comment }) must
// return a promise and throw an Error with a readable message on failure.
export function ReviewModal({ useCase, initialDecision, onClose, onSubmit }) {
  const [decision, setDecision] = useState(initialDecision)
  const [comment, setComment] = useState(useCase.manager_comment ?? '')
  const [commentError, setCommentError] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const isReject = decision === STATUSES.REJECTED

  async function handleSave() {
    setError('')
    if (isReject && !comment.trim()) {
      setCommentError('Please explain why this use case is rejected.')
      return
    }

    setSaving(true)
    try {
      await onSubmit({ status: decision, comment })
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      title="Review use case"
      onClose={() => !saving && onClose()}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button variant={isReject ? 'danger' : 'primary'} onClick={handleSave} loading={saving}>
            {isReject ? 'Reject use case' : 'Approve use case'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Alert>{error}</Alert>}

        <div className="rounded-lg bg-slate-50 px-3 py-2">
          <p className="font-medium break-words text-slate-900">{useCase.title}</p>
          <p className="text-xs text-slate-500">
            {useCase.submitter?.full_name ?? 'Unknown user'} · {useCase.ai_tool} ·{' '}
            {formatHours(useCase.weekly_hours_saved)} / week
          </p>
        </div>

        <fieldset>
          <legend className="text-sm font-medium text-slate-700">Decision</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {DECISIONS.map((option) => (
              <label
                key={option.value}
                className={`flex cursor-pointer items-center justify-center rounded-lg px-3 py-2 text-sm font-semibold ring-1 ring-inset has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-indigo-600 ${
                  decision === option.value ? option.active : 'bg-white text-slate-700 ring-slate-300 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="decision"
                  value={option.value}
                  checked={decision === option.value}
                  onChange={() => {
                    setDecision(option.value)
                    setCommentError('')
                  }}
                  className="sr-only"
                />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>

        <Textarea
          label={isReject ? 'Comment (required)' : 'Comment (optional)'}
          rows={4}
          value={comment}
          onChange={(event) => {
            setComment(event.target.value)
            setCommentError('')
          }}
          error={commentError}
          hint={`The employee will see this. ${comment.length}/${COMMENT_MAX} characters.`}
          maxLength={COMMENT_MAX}
        />
      </div>
    </Modal>
  )
}
