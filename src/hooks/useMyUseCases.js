import { useCallback, useEffect, useState } from 'react'
import { deleteUseCase, listMyUseCases } from '../services/useCasesService'

// The signed-in user's own use cases, with loading/error state.
export function useMyUseCases(userId) {
  const [reloadKey, setReloadKey] = useState(0)
  // Tagged with the user and reload it belongs to, so stale results are ignored.
  const [result, setResult] = useState({ key: null, useCases: [], error: '' })
  const key = `${userId}:${reloadKey}`

  useEffect(() => {
    if (!userId) return undefined

    let cancelled = false
    listMyUseCases(userId)
      .then((useCases) => {
        if (!cancelled) setResult({ key, useCases, error: '' })
      })
      .catch((error) => {
        console.error(error)
        if (!cancelled) setResult({ key, useCases: [], error: error.message })
      })

    return () => {
      cancelled = true
    }
  }, [userId, key])

  const reload = useCallback(() => setReloadKey((value) => value + 1), [])

  // Delete, then drop the row locally so the list updates without a refetch.
  const remove = useCallback(async (id) => {
    await deleteUseCase(id)
    setResult((current) => ({ ...current, useCases: current.useCases.filter((useCase) => useCase.id !== id) }))
  }, [])

  const isCurrent = result.key === key

  return {
    useCases: isCurrent ? result.useCases : [],
    loading: !isCurrent,
    error: isCurrent ? result.error : '',
    reload,
    remove,
  }
}
