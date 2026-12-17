import { supabase } from '../lib/supabaseClient'

export { isSupabaseConfigured } from '../lib/supabaseClient'

// Map Supabase Auth errors to messages a user can act on.
export function friendlyAuthError(error) {
  const message = error?.message ?? ''

  if (/invalid login credentials/i.test(message)) return 'Incorrect email or password.'
  if (/email not confirmed/i.test(message)) {
    return 'Please confirm your email address first. Check your inbox for the confirmation link.'
  }
  if (/already registered|already exists/i.test(message)) {
    return 'An account with this email already exists. Try signing in instead.'
  }
  if (/password should be at least/i.test(message)) return message
  if (/rate limit|too many requests/i.test(message)) {
    return 'Too many attempts. Please wait a few minutes and try again.'
  }
  if (/failed to fetch|network/i.test(message)) {
    return 'Cannot reach the server. Check your internet connection and try again.'
  }
  return message || 'Something went wrong. Please try again.'
}

// Sign up a new user. The role is never sent: the database always creates
// the profile as 'employee' (see supabase/migrations/0002_profiles.sql).
export async function signUp({ email, password, fullName, departmentId }) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, department_id: departmentId },
      emailRedirectTo: `${window.location.origin}/login`,
    },
  })
  if (error) throw new Error(friendlyAuthError(error))

  // With email confirmation on, Supabase hides whether an email is taken by
  // returning a user with no identities instead of an error.
  if (data.user && data.user.identities?.length === 0) {
    throw new Error(friendlyAuthError({ message: 'already registered' }))
  }

  return { needsEmailConfirmation: !data.session }
}

export async function signIn({ email, password }) {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw new Error(friendlyAuthError(error))
}

export async function signOut() {
  const { error } = await supabase.auth.signOut()
  if (error) throw new Error(friendlyAuthError(error))
}

// Subscribe to session changes. The callback also receives the current
// session immediately (INITIAL_SESSION). Returns an unsubscribe function.
export function onAuthStateChange(callback) {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => callback(session))
  return () => data.subscription.unsubscribe()
}
