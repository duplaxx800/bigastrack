import { useMemo } from 'react'
import { openDistributionsQuery } from '../services/firestore/distribution'
import { openRequestsQuery } from '../services/firestore/supply'
import { checkAllocations } from '../utils/dss'
import useAppData from './useAppData'
import { useLiveQuery } from './useFirestore'

// Lightweight stock check for schedules: no history needed, only current
// stock, open requests and open distributions.
export default function useAllocationCheck() {
  const { stock } = useAppData()
  const requests = useLiveQuery(openRequestsQuery)
  const distributions = useLiveQuery(openDistributionsQuery)

  const checks = useMemo(() => {
    if (!stock) return []
    return checkAllocations({ onHand: stock.onHand, requests: requests.data, openDistributions: distributions.data })
  }, [stock, requests.data, distributions.data])

  return {
    checks,
    openRequests: requests.data,
    openDistributions: distributions.data,
    loading: requests.loading || distributions.loading,
  }
}
