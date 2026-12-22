import { useCallback, useEffect, useState } from 'react'

const LOADING = { data: null, error: null, isLoading: true }

/** Loads data on mount. `fetcher` must be a stable function, not an inline one. */
export function useApiData(fetcher) {
  const [state, setState] = useState(LOADING)

  useEffect(() => {
    if (!state.isLoading) return undefined

    let active = true
    fetcher()
      .then(
        (data) => ({ data, error: null, isLoading: false }),
        (error) => ({ data: null, error, isLoading: false }),
      )
      .then((nextState) => {
        if (active) setState(nextState)
      })
    return () => {
      active = false
    }
  }, [fetcher, state.isLoading])

  const reload = useCallback(() => setState(LOADING), [])

  return { ...state, reload }
}
