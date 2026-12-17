import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Alert } from '../components/ui/Alert'
import { Spinner } from '../components/ui/Spinner'
import { UseCaseForm } from '../components/use-cases/UseCaseForm'
import { useAuth } from '../hooks/useAuth'
import { getUseCase, updateUseCase } from '../services/useCasesService'
import { STATUSES } from '../utils/constants'
import { usePageTitle } from '../hooks/usePageTitle'

export default function EditUseCasePage() {
  usePageTitle('Edit use case')
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  // Tagged with the id it belongs to, so a stale result is never shown.
  const [result, setResult] = useState({ id: null, useCase: null, error: '' })

  useEffect(() => {
    let cancelled = false
    getUseCase(id)
      .then((useCase) => {
        if (!cancelled) setResult({ id, useCase, error: '' })
      })
      .catch((error) => {
        if (!cancelled) setResult({ id, useCase: null, error: error.message })
      })
    return () => {
      cancelled = true
    }
  }, [id])

  async function handleSubmit(values) {
    const updated = await updateUseCase(id, values)
    navigate('/dashboard', { state: { message: `“${updated.title}” was updated.` } })
  }

  if (result.id !== id) {
    return (
      <div className="py-12">
        <Spinner label="Loading use case…" />
      </div>
    )
  }

  const { useCase, error } = result
  // The database enforces these rules too; this just explains them up front.
  const problem = error
    ? error
    : !useCase || useCase.user_id !== user.id
      ? 'This use case does not exist or you do not have access to it.'
      : useCase.status !== STATUSES.PENDING
        ? `This use case has already been ${useCase.status} and can no longer be edited.`
        : ''

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold text-slate-900">Edit use case</h1>
      <p className="mt-1 text-slate-600">You can edit a use case until a manager has reviewed it.</p>

      {problem ? (
        <div className="mt-6 space-y-4">
          <Alert variant="warning">{problem}</Alert>
          <Link to="/dashboard" className="text-sm font-semibold text-indigo-600 hover:text-indigo-500">
            ← Back to my use cases
          </Link>
        </div>
      ) : (
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <UseCaseForm
            initialValues={{
              title: useCase.title,
              description: useCase.description,
              aiTool: useCase.ai_tool,
              category: useCase.category,
              weeklyHoursSaved: String(useCase.weekly_hours_saved),
            }}
            submitLabel="Save changes"
            onSubmit={handleSubmit}
            onCancel={() => navigate('/dashboard')}
          />
        </div>
      )}
    </div>
  )
}
