import { ref } from './refs'

// Reference numbers such as RR-2026-0007. The counter is read inside the same
// transaction that creates the document, so numbers are never reused.
export async function readCounter(tx, prefix, year = new Date().getFullYear()) {
  const counterRef = ref('counters', `${prefix}-${year}`)
  const snapshot = await tx.get(counterRef)
  const n = (snapshot.exists() ? snapshot.data().n : 0) + 1
  return { counterRef, n, refNo: `${prefix}-${year}-${String(n).padStart(4, '0')}` }
}

export function writeCounter(tx, counter) {
  tx.set(counter.counterRef, { n: counter.n })
}
