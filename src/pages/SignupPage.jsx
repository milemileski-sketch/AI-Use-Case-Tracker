import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AuthLayout } from '../components/auth/AuthLayout'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Select } from '../components/ui/Select'
import { useAuth } from '../hooks/useAuth'
import { getDepartments } from '../services/departmentsService'
import { usePageTitle } from '../hooks/usePageTitle'

const MIN_PASSWORD_LENGTH = 8
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validate(form) {
  const errors = {}
  const fullName = form.fullName.trim()

  if (!fullName) errors.fullName = 'Please enter your full name.'
  else if (fullName.length > 100) errors.fullName = 'Name must be 100 characters or fewer.'

  if (!EMAIL_PATTERN.test(form.email.trim())) errors.email = 'Please enter a valid email address.'

  if (!form.departmentId) errors.departmentId = 'Please choose your department.'

  if (form.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`
  }
  if (form.confirmPassword !== form.password) errors.confirmPassword = 'Passwords do not match.'

  return errors
}

export default function SignupPage() {
  usePageTitle('Create account')
  const { signUp } = useAuth()
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    departmentId: '',
    password: '',
    confirmPassword: '',
  })
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [confirmationSentTo, setConfirmationSentTo] = useState('')

  const [departments, setDepartments] = useState([])
  const [departmentsError, setDepartmentsError] = useState('')
  const [departmentsLoading, setDepartmentsLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    getDepartments()
      .then((data) => {
        if (!cancelled) setDepartments(data)
      })
      .catch((err) => {
        if (!cancelled) setDepartmentsError(err.message)
      })
      .finally(() => {
        if (!cancelled) setDepartmentsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  function updateField(field) {
    return (event) => {
      setForm((current) => ({ ...current, [field]: event.target.value }))
      setFieldErrors((current) => ({ ...current, [field]: undefined }))
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    const errors = validate(form)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setSubmitting(true)
    try {
      const { needsEmailConfirmation } = await signUp({
        email: form.email.trim(),
        password: form.password,
        fullName: form.fullName.trim(),
        departmentId: form.departmentId,
      })
      // Without email confirmation the user is signed in and GuestRoute redirects.
      if (needsEmailConfirmation) setConfirmationSentTo(form.email.trim())
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  if (confirmationSentTo) {
    return (
      <AuthLayout title="Check your email">
        <Alert variant="success" title="Almost done!">
          We sent a confirmation link to <strong>{confirmationSentTo}</strong>. Click it to activate your
          account, then sign in.
        </Alert>
        <Link
          to="/login"
          className="mt-6 block text-center text-sm font-semibold text-indigo-600 hover:text-indigo-500"
        >
          Go to sign in
        </Link>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Register your AI use cases and the time they save."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-500">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {error && <Alert>{error}</Alert>}
        {departmentsError && <Alert variant="warning">{departmentsError}</Alert>}

        <Input
          label="Full name"
          autoComplete="name"
          value={form.fullName}
          onChange={updateField('fullName')}
          error={fieldErrors.fullName}
          maxLength={100}
          required
        />
        <Input
          label="Work email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={updateField('email')}
          error={fieldErrors.email}
          required
        />
        <Select
          label="Department"
          value={form.departmentId}
          onChange={updateField('departmentId')}
          error={fieldErrors.departmentId}
          placeholder={departmentsLoading ? 'Loading departments…' : 'Choose your department'}
          options={departments.map((department) => ({ value: department.id, label: department.name }))}
          disabled={departmentsLoading || Boolean(departmentsError)}
          required
        />
        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={updateField('password')}
          error={fieldErrors.password}
          hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
          required
        />
        <Input
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          value={form.confirmPassword}
          onChange={updateField('confirmPassword')}
          error={fieldErrors.confirmPassword}
          required
        />

        <Button type="submit" loading={submitting} className="w-full">
          Create account
        </Button>
      </form>
    </AuthLayout>
  )
}
