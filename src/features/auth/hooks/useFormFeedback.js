import { useEffect, useRef, useState } from 'react'

// Keep local validation beside its field; API errors still use ErrorBanner.
export function useFormFeedback() {
  const [errors, setErrors] = useState({})
  const pendingFocus = useRef(null)

  useEffect(() => {
    if (!pendingFocus.current) return
    document.getElementById(pendingFocus.current)?.focus()
    pendingFocus.current = null
  }, [errors])

  function clearError(id) {
    setErrors((current) => {
      if (!current[id]) return current
      const next = { ...current }
      delete next[id]
      return next
    })
  }

  function reportErrors(next) {
    const first = Object.keys(next)[0]
    pendingFocus.current = first || null
    setErrors(next)
    return !first
  }

  function clearErrors() {
    pendingFocus.current = null
    setErrors({})
  }

  return { errors, clearError, reportErrors, clearErrors }
}
