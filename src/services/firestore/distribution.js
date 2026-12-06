import { arrayUnion, doc, limit, orderBy, query, runTransaction, serverTimestamp, where } from 'firebase/firestore'
import { db } from '../firebase'
import { OPEN_DISTRIBUTION_STATUSES } from '../../constants/status'
import { col, ref } from './refs'
import { readCounter, writeCounter } from './counters'
import { historyEntry } from './history'
import { readStockState, StockError, stageMovement } from './stock'

export const recentDistributionsQuery = () => query(col('distributions'), orderBy('date', 'desc'), limit(300))
export const openDistributionsQuery = () => query(col('distributions'), where('status', 'in', OPEN_DISTRIBUTION_STATUSES))
export const distributionRef = (id) => ref('distributions', id)
export const distributionsInRangeQuery = (from, to) =>
  query(col('distributions'), where('date', '>=', from), where('date', '<=', to), orderBy('date'))

function checkAllocation(input) {
  if (!input.areaId) throw new StockError('Choose a distribution area.')
  if (!input.date) throw new StockError('Choose the distribution date.')
  if (!Number.isInteger(input.allocatedQty) || input.allocatedQty <= 0) {
    throw new StockError('Allocated quantity must be a whole number greater than zero.')
  }
}

export function createDistribution(input, user) {
  checkAllocation(input)

  return runTransaction(db, async (tx) => {
    const counter = await readCounter(tx, 'DST', Number(input.date.slice(0, 4)))
    const docRef = doc(col('distributions'))
    tx.set(docRef, {
      refNo: counter.refNo,
      areaId: input.areaId,
      areaName: input.areaName,
      date: input.date,
      allocatedQty: input.allocatedQty,
      notes: input.notes,
      status: 'scheduled',
      history: [historyEntry('scheduled', user)],
      createdBy: user.uid,
      createdByName: user.name,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
    writeCounter(tx, counter)
    return docRef.id
  })
}

export function updateDistribution(id, input, user) {
  checkAllocation(input)

  return runTransaction(db, async (tx) => {
    const snapshot = await tx.get(distributionRef(id))
    if (!snapshot.exists()) throw new StockError('This schedule no longer exists.')
    if (!OPEN_DISTRIBUTION_STATUSES.includes(snapshot.data().status)) {
      throw new StockError('Completed or cancelled schedules cannot be edited.')
    }
    tx.update(distributionRef(id), {
      areaId: input.areaId,
      areaName: input.areaName,
      date: input.date,
      allocatedQty: input.allocatedQty,
      notes: input.notes,
      updatedAt: serverTimestamp(),
      history: arrayUnion(historyEntry(snapshot.data().status, user, 'Schedule details updated')),
    })
  })
}

const STEPS = {
  coordinate: { from: ['scheduled'], to: 'coordinated' },
  prepare: { from: ['coordinated'], to: 'prepared' },
  cancel: { from: OPEN_DISTRIBUTION_STATUSES, to: 'cancelled' },
}

export function advanceDistribution(id, action, payload, user) {
  const step = STEPS[action]

  return runTransaction(db, async (tx) => {
    const snapshot = await tx.get(distributionRef(id))
    if (!snapshot.exists()) throw new StockError('This schedule no longer exists.')
    if (!step.from.includes(snapshot.data().status)) {
      throw new StockError('The schedule status changed. Refresh the page and try again.')
    }

    const update = { status: step.to, updatedAt: serverTimestamp() }
    let note = payload.note

    if (action === 'coordinate') {
      if (!payload.coordinatedOn || !payload.coordinatedWith) {
        throw new StockError('Enter the date and who was informed.')
      }
      update.coordinatedOn = payload.coordinatedOn
      update.coordinatedWith = payload.coordinatedWith
      note = `Informed ${payload.coordinatedWith}`
    }
    if (action === 'prepare') note = 'Rice set aside for release'

    update.history = arrayUnion(historyEntry(step.to, user, note))
    tx.update(distributionRef(id), update)
  })
}

/**
 * Records the rice actually released. The ledger entry, the stock total, the
 * day's totals and the schedule all change in one transaction.
 */
export function completeDistribution(id, { releasedQty, releasedDate, note }, user) {
  return runTransaction(db, async (tx) => {
    const snapshot = await tx.get(distributionRef(id))
    if (!snapshot.exists()) throw new StockError('This schedule no longer exists.')
    const distribution = snapshot.data()
    if (!OPEN_DISTRIBUTION_STATUSES.includes(distribution.status)) {
      throw new StockError('This schedule is already closed.')
    }
    const state = await readStockState(tx)

    const { movementId } = stageMovement(
      tx,
      state,
      {
        type: 'distribution',
        quantity: releasedQty,
        date: releasedDate,
        refType: 'distribution',
        refId: id,
        refNo: distribution.refNo,
        areaId: distribution.areaId,
        areaName: distribution.areaName,
        allocatedQty: distribution.allocatedQty,
        note: `Distribution ${distribution.refNo}`,
      },
      user,
    )

    tx.update(distributionRef(id), {
      status: 'completed',
      releasedQty,
      releasedDate,
      releaseNote: note || null,
      movementId,
      completedBy: user.uid,
      completedByName: user.name,
      updatedAt: serverTimestamp(),
      history: arrayUnion(historyEntry('completed', user, `${releasedQty.toLocaleString('en-PH')} sacks released`)),
    })
  })
}
