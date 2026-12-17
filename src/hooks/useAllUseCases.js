import { useCallback, useEffect, useState } from 'react'
import { listAllUseCases } from '../services/useCasesService'

// Every use case visible to the caller (all of them for managers, via RLS).
export function useAllUseCases() {
  const [reloadKey, setReloadKey] = useState(0)
  // Tagged with the reload it belongs to, so a stale result is never shown.
  const [result, setResult] = useState({ key: -1, useCases: [], error: '' })

  useEffect(() => {
    let cancelled = false
    listAllUseCases()
      .then((useCases) => {
        if (!cancelled) setResult({ key: reloadKey, useCases, error: '' })
      })
      .catch((error) => {
        console.error(error)
        if (!cancelled) setResult({ key: reloadKey, useCases: [], error: error.message })
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const reload = useCallback(() => setReloadKey((value) => value + 1), [])

  // Swap in an updated row (e.g. after a review) without refetching.
  const replace = useCallback((updated) => {
    setResult((current) => ({
      ...current,
      useCases: current.useCases.map((useCase) => (useCase.id === updated.id ? updated : useCase)),
    }))
  }, [])

  const isCurrent = result.key === reloadKey

  return {
    useCases: isCurrent ? result.useCases : [],
    loading: !isCurrent,
    error: isCurrent ? result.error : '',
    reload,
    replace,
  }
}
