import { useEffect, useState } from 'react'

interface AsyncState<T> {
  data: T | undefined
  loading: boolean
  error: Error | undefined
}

/**
 * Minimal data hook for the mock API. Re-runs when any dependency changes.
 * Tracks mounted state so late resolutions never set state on a torn-down view.
 */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []): AsyncState<T> {
  const [state, setState] = useState<AsyncState<T>>({
    data: undefined,
    loading: true,
    error: undefined,
  })

  // Render-phase update: when dependencies change, set loading: true immediately
  // before the effect runs. This avoids a synchronous setState call inside the effect.
  const [prevDeps, setPrevDeps] = useState<unknown[]>(deps)
  const depsChanged = deps.some((dep, i) => dep !== prevDeps[i])
  if (depsChanged) {
    setPrevDeps(deps)
    setState((prev) => ({ ...prev, loading: true, error: undefined }))
  }

  useEffect(() => {
    let active = true
    fn()
      .then((data) => {
        if (active) setState({ data, loading: false, error: undefined })
      })
      .catch((error: Error) => {
        if (active) setState({ data: undefined, loading: false, error })
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return state
}
