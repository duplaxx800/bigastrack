import { serverTimestamp, setDoc } from 'firebase/firestore'
import { buildHistoricalData } from '../../utils/historicalImport'
import { runInBatches } from './demo'
import { ref, stockRef } from './refs'

// Writes FTI's 2025 monthly record: areas, ledger, receiving reports,
// distribution trips and daily totals. Only allowed on an empty ledger.
export async function importHistoricalData({ user, onProgress }) {
  const data = buildHistoricalData()
  const mark = { historical: true, createdBy: user.uid, createdByName: user.name }
  const operations = []
  const add = (name, id, doc) => operations.push({ ref: ref(name, id), data: doc })

  data.areas.forEach(({ id, ...area }) => add('areas', id, { ...area, source: 'FTI 2025 record', createdAt: serverTimestamp() }))
  data.movements.forEach(({ id, ...m }) => add('movements', id, { ...m, ...mark }))
  data.dailyStats.forEach(({ date, ...r }) => add('dailyStats', date, { date, ...r, updatedAt: serverTimestamp() }))
  data.deliveries.forEach(({ id, ...d }) => add('deliveries', id, { ...d, ...mark }))
  data.distributions.forEach(({ id, ...d }) => add('distributions', id, { ...d, ...mark }))
  data.counters.forEach(({ id, n }) => add('counters', id, { n }))

  await runInBatches(operations, onProgress)
  await setDoc(stockRef(), { onHand: data.summary.onHand, lastMovementId: data.summary.lastMovementId, updatedAt: serverTimestamp() })
  return data.summary
}

