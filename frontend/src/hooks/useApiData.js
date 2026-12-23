import { useCallback, useEffect, useState } from 'react'

/**
 * Loads data on mount and whenever `fetcher` changes, so it must be a stable
 * function (module-level or from useCallback). While a newer request runs,
 * `data` keeps the previous result and `isLoading` is true.
 */
export function useApiData(fetcher) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({ data: null, error: null })

  useEffect(() => {
    let active = true
    fetcher()
      .then(
        (data) => ({ data, error: null }),
        (error) => ({ data: null, error }),
      )
      .then((outcome) => {
        if (active) setResult({ ...outcome, fetcher, attempt })
      })
    return () => {
      active = false
    }
  }, [fetcher, attempt])

  const reload = useCallback(() => setAttempt((count) => count + 1), [])

  const isLoading = result.fetcher !== fetcher || result.attempt !== attempt
  return { data: result.data, error: isLoading ? null : result.error, isLoading, reload }
}
