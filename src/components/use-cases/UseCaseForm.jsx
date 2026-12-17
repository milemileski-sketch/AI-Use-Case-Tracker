import { useState } from 'react'
import { AI_TOOLS, CATEGORIES, LIMITS } from '../../utils/constants'
import { validateUseCase } from '../../utils/useCaseValidation'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { Select } from '../ui/Select'
import { Textarea } from '../ui/Textarea'

const EMPTY_VALUES = { title: '', description: '', aiTool: '', category: '', weeklyHoursSaved: '' }

const toOptions = (items) => items.map((item) => ({ value: item, label: item }))

// Used for both creating and editing. onSubmit(values) must return a promise
// and throw an Error with a readable message on failure.
export function UseCaseForm({ initialValues = EMPTY_VALUES, submitLabel, onSubmit, onCancel }) {
  const [values, setValues] = useState(initialValues)
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function updateField(field) {
    return (event) => {
      setValues((current) => ({ ...current, [field]: event.target.value }))
      setFieldErrors((current) => ({ ...current, [field]: undefined }))
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    const errors = validateUseCase(values)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setSubmitting(true)
    try {
      await onSubmit(values)
    } catch (err) {
      setError(err.message)
      setSubmitting(false)
    }
  }

  const descriptionLength = values.description.trim().length

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {error && <Alert>{error}</Alert>}

      <Input
        label="Title"
        value={values.title}
        onChange={updateField('title')}
        error={fieldErrors.title}
        hint="A short name, e.g. “Drafting customer emails”."
        maxLength={LIMITS.TITLE_MAX}
        required
      />

      <Textarea
        label="Description"
        rows={5}
        value={values.description}
        onChange={updateField('description')}
        error={fieldErrors.description}
        hint={`What do you use AI for, and how? ${descriptionLength}/${LIMITS.DESCRIPTION_MAX} characters.`}
        maxLength={LIMITS.DESCRIPTION_MAX}
        required
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <Select
          label="AI tool"
          value={values.aiTool}
          onChange={updateField('aiTool')}
          error={fieldErrors.aiTool}
          placeholder="Choose a tool"
          options={toOptions(AI_TOOLS)}
          required
        />
        <Select
          label="Category"
          value={values.category}
          onChange={updateField('category')}
          error={fieldErrors.category}
          placeholder="Choose a category"
          options={toOptions(CATEGORIES)}
          required
        />
      </div>

      <Input
        label="Estimated hours saved per week"
        type="number"
        inputMode="decimal"
        min="0.25"
        max={LIMITS.HOURS_MAX}
        step="0.25"
        value={values.weeklyHoursSaved}
        onChange={updateField('weeklyHoursSaved')}
        error={fieldErrors.weeklyHoursSaved}
        hint={`Your best estimate, up to ${LIMITS.HOURS_MAX} hours. Decimals are fine (e.g. 1.5).`}
        className="sm:max-w-xs"
        required
      />

      <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" loading={submitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
