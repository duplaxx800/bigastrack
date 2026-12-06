import { doc, getDoc, getDocs, increment, limit, orderBy, query, runTransaction, serverTimestamp, setDoc, where } from 'firebase/firestore'
import { db } from '../firebase'
import { DEFAULT_SETTINGS } from '../../constants/defaults'
import { col, dailyRef, settingsRef, stockRef, toObject } from './refs'

export class StockError extends Error {}

const DAILY_FIELD = {
  opening: 'opening',
  delivery: 'delivered',
  distribution: 'distributed',
  allocation: 'allocated',
  spoilage: 'spoilage',
  adjustment: 'adjustment',
}

const formatSacks = (n) => Number(n).toLocaleString('en-PH')

function signedDelta({ type, quantity, direction }) {
  if (type === 'opening' || type === 'delivery') return quantity
  if (type === 'adjustment') return direction === 'decrease' ? -quantity : quantity
  return -quantity
}

// Must be called before any write in the transaction.
export async function readStockState(tx) {
  const [summary, settings] = await Promise.all([tx.get(stockRef()), tx.get(settingsRef())])
  return {
    onHand: summary.exists() ? summary.data().onHand : 0,
    capacity: settings.exists() ? settings.data().capacity : DEFAULT_SETTINGS.capacity,
  }
}

/**
 * Adds one ledger entry, moves the stock total and updates the day's totals.
 * All three writes belong to the caller's transaction, so they succeed or fail together.
 */
export function stageMovement(tx, state, input, user) {
  const { type, quantity, date } = input

  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new StockError('Quantity must be a whole number greater than zero.')
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) {
    throw new StockError('Enter a valid date.')
  }

  const delta = signedDelta(input)
  const balanceAfter = state.onHand + delta

  if (balanceAfter < 0) {
    throw new StockError(`Not enough stock. Only ${formatSacks(state.onHand)} sacks are on hand.`)
  }
  if (delta > 0 && balanceAfter > state.capacity) {
    const room = Math.max(state.capacity - state.onHand, 0)
    throw new StockError(
      `This would exceed the warehouse capacity of ${formatSacks(state.capacity)} sacks. There is room for ${formatSacks(room)} more.`,
    )
  }

  const movementRef = doc(col('movements'))
  tx.set(movementRef, {
    type,
    delta,
    quantity,
    date,
    balanceAfter,
    reason: input.reason,
    note: input.note,
    refType: input.refType,
    refId: input.refId,
    refNo: input.refNo,
    areaId: input.areaId,
    areaName: input.areaName,
    createdBy: user.uid,
    createdByName: user.name,
    createdAt: serverTimestamp(),
  })

  tx.set(stockRef(), { onHand: balanceAfter, lastMovementId: movementRef.id, updatedAt: serverTimestamp() })

  const daily = {
    date,
    updatedAt: serverTimestamp(),
    [DAILY_FIELD[type]]: increment(type === 'adjustment' ? delta : quantity),
  }
  if (type === 'distribution') {
    daily.byArea = {
      [input.areaId]: {
        name: input.areaName,
        released: increment(quantity),
        allocated: increment(input.allocatedQty ?? quantity),
        trips: increment(1),
      },
    }
  }
  tx.set(dailyRef(date), daily, { merge: true })

  return { movementId: movementRef.id, balanceAfter }
}

export function recordMovement(input, user) {
  return runTransaction(db, async (tx) => {
    const state = await readStockState(tx)
    return stageMovement(tx, state, input, user)
  })
}

// Creates the settings and stock documents the first time an administrator signs in.
export async function ensureBootstrap() {
  const [settings, stock] = await Promise.all([getDoc(settingsRef()), getDoc(stockRef())])
  const jobs = []
  if (!settings.exists()) {
    jobs.push(setDoc(settingsRef(), { ...DEFAULT_SETTINGS, updatedAt: serverTimestamp() }))
  }
  if (!stock.exists()) {
    jobs.push(setDoc(stockRef(), { onHand: 0, lastMovementId: null, updatedAt: serverTimestamp() }))
  }
  await Promise.all(jobs)
}

export const latestMovementsQuery = () => query(col('movements'), orderBy('createdAt', 'desc'), limit(8))
export const ledgerQuery = () => query(col('movements'), orderBy('createdAt', 'desc'), limit(300))

const statsCache = new Map()
const STATS_TTL = 5 * 60 * 1000

/**
 * Daily totals from `from` up to today. `version` ties the cache to the latest
 * ledger entry, so a new movement always triggers a fresh read.
 */
export async function fetchDailyStats(from, version = '') {
  const key = `${from}|${version}`
  const cached = statsCache.get(key)
  if (cached && Date.now() - cached.at < STATS_TTL) return cached.rows

  const snapshot = await getDocs(query(col('dailyStats'), where('date', '>=', from), orderBy('date')))
  const rows = snapshot.docs.map(toObject)
  statsCache.set(key, { at: Date.now(), rows })
  return rows
}
