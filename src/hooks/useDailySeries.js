import { useCallback } from 'react'
import { fetchDailyStats } from '../services/firestore/stock'
import { buildSeries } from '../utils/dss'
import { today } from '../utils/dates'
import useAppData from './useAppData'
import { useAsyncData } from './useFirestore'

// Daily rows from `from` through today with rebuilt closing balances.
export default function useDailySeries(from) {
  const { stock } = useAppData()
  const version = stock?.lastMovementId ?? ''
  const onHand = stock?.onHand ?? 0
  const loader = useCallback(async () => {
    const stats = await fetchDailyStats(from, version)
    return buildSeries(stats, onHand, from, today())
  }, [from, version, onHand])
  return useAsyncData(loader)
}
