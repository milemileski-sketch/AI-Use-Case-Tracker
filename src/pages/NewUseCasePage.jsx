import { useNavigate } from 'react-router-dom'
import { UseCaseForm } from '../components/use-cases/UseCaseForm'
import { createUseCase } from '../services/useCasesService'
import { usePageTitle } from '../hooks/usePageTitle'

export default function NewUseCasePage() {
  usePageTitle('New use case')
  const navigate = useNavigate()

  async function handleSubmit(values) {
    const created = await createUseCase(values)
    navigate('/dashboard', {
      state: { message: `“${created.title}” was submitted and is waiting for manager review.` },
    })
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold text-slate-900">New AI use case</h1>
      <p className="mt-1 text-slate-600">
        Describe how you use an AI tool at work. A manager will review it after you submit.
      </p>
      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <UseCaseForm submitLabel="Submit use case" onSubmit={handleSubmit} onCancel={() => navigate('/dashboard')} />
      </div>
    </div>
  )
}
