import { useCallback, useMemo } from 'react'
import { openDistributionsQuery } from '../services/firestore/distribution'
import { openRequestsQuery } from '../services/firestore/supply'
import { fetchDailyStats } from '../services/firestore/stock'
import { analyze, buildSeries } from '../utils/dss'
import { addDays, today } from '../utils/dates'
import useAppData from './useAppData'
import { useAsyncData, useLiveQuery } from './useFirestore'

export const HISTORY_DAYS = 120

// Combines live stock, open requests and open schedules with the recorded
// daily totals and runs the decision support analysis.
export default function useAnalysis(asOf = null) {
  const { settings, stock, loading: appLoading } = useAppData()
  const requests = useLiveQuery(openRequestsQuery)
  const distributions = useLiveQuery(openDistributionsQuery)

  const realToday = useMemo(() => today(), [])
  // A past date shows the analysis as it stood then (open requests and schedules are not replayed).
  const todayValue = asOf && asOf < realToday ? asOf : realToday
  const isPast = todayValue !== realToday
  const from = addDays(todayValue, -(HISTORY_DAYS - 1))
  const version = stock?.lastMovementId ?? ''
  const loader = useCallback(() => fetchDailyStats(from, version), [from, version])
  const stats = useAsyncData(loader)

  const result = useMemo(() => {
    if (appLoading || !stock || !stats.data || requests.loading || distributions.loading) return null
    const { rows } = buildSeries(stats.data, stock.onHand, from, todayValue)
    const analysis = analyze({
      rows,
      onHand: rows.length ? rows[rows.length - 1].closing : stock.onHand,
      settings,
      requests: isPast ? [] : requests.data,
      openDistributions: isPast ? [] : distributions.data,
      today: todayValue,
    })
    return { rows, analysis }
  }, [appLoading, stats.data, requests.data, requests.loading, distributions.data, distributions.loading, stock, settings, from, todayValue, isPast])

  return {
    analysis: result?.analysis ?? null,
    rows: result?.rows ?? [],
    openRequests: requests.data,
    openDistributions: distributions.data,
    loading: !result && !stats.error,
    error: stats.error || requests.error || distributions.error,
  }
}
