import { useCallback, useEffect, useMemo, useState } from 'react'
import { onAuthStateChange, signIn, signOut, signUp } from '../services/authService'
import { getMyProfile } from '../services/profilesService'
import { ROLES } from '../utils/constants'
import { AuthContext } from './AuthContext'

const NO_PROFILE_MESSAGE = 'Your account has no profile. Please contact your administrator.'

// Keeps the Supabase session and the user's profile (incl. role) in one place.
// The role is used only to show or hide UI; the database enforces permissions.
export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined) // undefined = not known yet
  const [reloadKey, setReloadKey] = useState(0)
  // Result of the last profile fetch, tagged with the user and reload it belongs to.
  const [profileResult, setProfileResult] = useState({ userId: null, reloadKey: -1, profile: null, error: '' })

  // Session: the first callback is the current session (or null).
  useEffect(() => onAuthStateChange((newSession) => setSession(newSession ?? null)), [])

  const userId = session?.user?.id ?? null

  // Profile: fetch whenever the signed-in user changes or a reload is requested.
  useEffect(() => {
    if (!userId) return undefined

    let cancelled = false
    getMyProfile(userId)
      .then((profile) => {
        if (!cancelled) {
          setProfileResult({ userId, reloadKey, profile, error: profile ? '' : NO_PROFILE_MESSAGE })
        }
      })
      .catch((error) => {
        console.error(error)
        if (!cancelled) setProfileResult({ userId, reloadKey, profile: null, error: error.message })
      })

    return () => {
      cancelled = true
    }
  }, [userId, reloadKey])

  const reloadProfile = useCallback(() => setReloadKey((key) => key + 1), [])

  const value = useMemo(() => {
    // Only trust a fetch result that belongs to the current user and reload.
    const isCurrent = Boolean(userId) && profileResult.userId === userId && profileResult.reloadKey === reloadKey
    const profile = isCurrent ? profileResult.profile : null

    return {
      session: session ?? null,
      user: session?.user ?? null,
      profile,
      profileError: isCurrent ? profileResult.error : '',
      isManager: profile?.role === ROLES.MANAGER,
      loading: session === undefined || (Boolean(userId) && !isCurrent),
      signIn,
      signUp,
      signOut,
      reloadProfile,
    }
  }, [session, userId, reloadKey, profileResult, reloadProfile])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
