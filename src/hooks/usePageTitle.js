import { useEffect } from 'react'

const APP_NAME = 'AI Use-Case Tracker'

// Sets the browser tab title, e.g. "Review · AI Use-Case Tracker".
export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : APP_NAME
  }, [title])
}
