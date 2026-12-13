import { Timestamp, getDocs, query, serverTimestamp, setDoc, where, writeBatch } from 'firebase/firestore'
import { db } from '../firebase'
import { generateDemoData } from '../../utils/demoData'
import { today } from '../../utils/dates'
import { StockError } from './stock'
import { col, ref, stockRef } from './refs'

const BATCH_SIZE = 10
const PARALLEL_BATCHES = 4

export async function runInBatches(operations, onProgress) {
  const queue = []
  for (let i = 0; i < operations.length; i += BATCH_SIZE) queue.push(operations.slice(i, i + BATCH_SIZE))
  let done = 0

  async function worker() {
    while (queue.length > 0) {
      const chunk = queue.shift()
      const batch = writeBatch(db)
      chunk.forEach((op) => (op.remove ? batch.delete(op.ref) : batch.set(op.ref, op.data)))
      await batch.commit()
      done += chunk.length
      onProgress?.(done / operations.length)
    }
  }

  await Promise.all(Array.from({ length: PARALLEL_BATCHES }, worker))
}

const toTimestamps = (entry) => ({ ...entry, at: Timestamp.fromDate(entry.at) })

export async function seedDemoData({ capacity, user, onProgress }) {
  const data = generateDemoData({ today: today(), capacity })
  const mark = { demo: true, createdBy: user.uid, createdByName: user.name }
  const operations = []
  const add = (name, id, doc) => operations.push({ ref: ref(name, id), data: { ...doc, demo: true } })

  data.areas.forEach(({ id, ...area }) => add('areas', id, { ...area, createdAt: serverTimestamp() }))
  data.movements.forEach(({ id, ...m }) => add('movements', id, { ...m, ...mark }))
  data.dailyStats.forEach(({ date, ...row }) => add('dailyStats', date, { date, ...row, updatedAt: serverTimestamp() }))
  data.requests.forEach(({ id, history, ...r }) =>
    add('requests', id, { ...r, history: history.map(toTimestamps).map((h) => ({ ...h, by: user.uid })), ...mark }),
  )
  data.deliveries.forEach(({ id, ...d }) => add('deliveries', id, { ...d, ...mark }))
  data.distributions.forEach(({ id, ...d }) => add('distributions', id, { ...d, ...mark }))
  data.counters.forEach(({ id, n }) => add('counters', id, { n }))

  await runInBatches(operations, onProgress)
  await setDoc(stockRef(), { onHand: data.summary.onHand, lastMovementId: data.summary.lastMovementId, updatedAt: serverTimestamp() })
}

export async function resetOperationalData({ onProgress }) {
  const names = ['movements', 'dailyStats', 'requests', 'deliveries', 'distributions', 'counters']
  const operations = []

  for (const name of names) {
    const snapshot = await getDocs(col(name))
    snapshot.docs.forEach((d) => operations.push({ ref: d.ref, remove: true }))
  }
  const demoAreas = await getDocs(query(col('areas'), where('demo', '==', true)))
  demoAreas.docs.forEach((d) => operations.push({ ref: d.ref, remove: true }))

  await runInBatches(operations, onProgress)
  await setDoc(stockRef(), { onHand: 0, lastMovementId: null, updatedAt: serverTimestamp() })
}

export function assertCanSeed(stock) {
  if (stock?.lastMovementId) {
    throw new StockError('Demonstration data can only be loaded while the ledger is empty. Reset the data first.')
  }
}

