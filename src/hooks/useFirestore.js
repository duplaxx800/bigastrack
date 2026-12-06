import { useCallback, useEffect, useState } from 'react'
import { onSnapshot } from 'firebase/firestore'
import { toObject } from '../services/firestore/refs'

/**
 * Live list from a Firestore query. `buildQuery` must be stable: define it at
 * module level or wrap it in useCallback.
 */
export function useLiveQuery(buildQuery) {
  const [state, setState] = useState({ source: null, data: [], error: null })

  useEffect(() => {
    return onSnapshot(
      buildQuery(),
      (snapshot) => setState({ source: buildQuery, data: snapshot.docs.map(toObject), error: null }),
      (error) => setState({ source: buildQuery, data: [], error }),
    )
  }, [buildQuery])

  return { data: state.data, error: state.error, loading: state.source !== buildQuery }
}

/** Live single document. `buildRef` must be stable (useCallback). */
export function useLiveDoc(buildRef) {
  const [state, setState] = useState({ source: null, data: null, error: null })

  useEffect(() => {
    return onSnapshot(
      buildRef(),
      (snapshot) => setState({ source: buildRef, data: snapshot.exists() ? toObject(snapshot) : null, error: null }),
      (error) => setState({ source: buildRef, data: null, error }),
    )
  }, [buildRef])

  return { data: state.data, error: state.error, loading: state.source !== buildRef }
}

/**
 * One-time async load. Re-runs when `loader` changes (wrap it in useCallback)
 * and exposes reload() for manual refreshes.
 */
export function useAsyncData(loader) {
  const [version, setVersion] = useState(0)
  const [state, setState] = useState({ loader: null, version: -1, data: null, error: null })

  useEffect(() => {
    let active = true
    loader().then(
      (data) => active && setState({ loader, version, data, error: null }),
      (error) => active && setState({ loader, version, data: null, error }),
    )
    return () => {
      active = false
    }
  }, [loader, version])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  const loading = state.loader !== loader || state.version !== version

  return { data: loading ? null : state.data, error: loading ? null : state.error, loading, reload }
}
