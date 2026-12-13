import { useCallback } from 'react'
import { fetchDailyStats } from '../services/firestore/stock'
import { buildSeries } from '../utils/dss'
import useAppData from './useAppData'
import useViewDate from './useViewDate'
import { useAsyncData } from './useFirestore'

// Daily rows from `from` through today with rebuilt closing balances.
export default function useDailySeries(from, to = null) {
  const { viewDate } = useViewDate()
  const end = to || viewDate
  const { stock } = useAppData()
  const version = stock?.lastMovementId ?? ''
  const onHand = stock?.onHand ?? 0
  const loader = useCallback(async () => {
    const stats = await fetchDailyStats(from, version)
    return buildSeries(stats, onHand, from, end)
  }, [from, version, onHand, end])
  return useAsyncData(loader)
}
