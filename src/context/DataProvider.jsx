import { useEffect, useMemo, useState } from 'react'
import { onSnapshot, orderBy, query } from 'firebase/firestore'
import { DEFAULT_SETTINGS } from '../constants/defaults'
import { ROLES } from '../constants/roles'
import { useAuth } from '../hooks/useAuth'
import { col, settingsRef, stockRef, toObject } from '../services/firestore/refs'
import { ensureBootstrap } from '../services/firestore/stock'
import { DataContext } from './DataContext'

// Shared, always-current data that nearly every page needs: operating
// settings, the stock total and the list of distribution areas.
export function DataProvider({ children }) {
  const { profile } = useAuth()
  const [state, setState] = useState({
    settings: DEFAULT_SETTINGS,
    settingsMissing: false,
    stock: null,
    areas: [],
    ready: { settings: false, stock: false, areas: false },
    error: null,
  })

  useEffect(() => {
    if (profile.role === ROLES.ADMIN) {
      ensureBootstrap().catch((error) => console.error('Initial setup failed:', error))
    }

    const markReady = (ready, key) => ({ ...ready, [key]: true })
    const fail = (error) => setState((s) => ({ ...s, error }))

    const stops = [
      onSnapshot(
        settingsRef(),
        (snapshot) =>
          setState((s) => ({
            ...s,
            settings: { ...DEFAULT_SETTINGS, ...(snapshot.data() || {}) },
            settingsMissing: !snapshot.exists(),
            ready: markReady(s.ready, 'settings'),
          })),
        fail,
      ),
      onSnapshot(
        stockRef(),
        (snapshot) =>
          setState((s) => ({
            ...s,
            stock: snapshot.exists() ? snapshot.data() : { onHand: 0, lastMovementId: null, missing: true },
            ready: markReady(s.ready, 'stock'),
          })),
        fail,
      ),
      onSnapshot(
        query(col('areas'), orderBy('name')),
        (snapshot) =>
          setState((s) => ({ ...s, areas: snapshot.docs.map(toObject), ready: markReady(s.ready, 'areas') })),
        fail,
      ),
    ]

    return () => stops.forEach((stop) => stop())
  }, [profile.role])

  const value = useMemo(
    () => ({
      settings: state.settings,
      settingsMissing: state.settingsMissing,
      stock: state.stock,
      areas: state.areas,
      activeAreas: state.areas.filter((a) => a.active !== false),
      error: state.error,
      loading: !(state.ready.settings && state.ready.stock && state.ready.areas) && !state.error,
    }),
    [state],
  )

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}
