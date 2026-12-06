import { arrayUnion, deleteDoc, doc, limit, orderBy, query, runTransaction, serverTimestamp, where } from 'firebase/firestore'
import { db } from '../firebase'
import { OPEN_REQUEST_STATUSES } from '../../constants/status'
import { col, ref } from './refs'
import { readCounter, writeCounter } from './counters'
import { historyEntry } from './history'
import { StockError } from './stock'

export const recentRequestsQuery = () => query(col('requests'), orderBy('createdAt', 'desc'), limit(200))
export const openRequestsQuery = () => query(col('requests'), where('status', 'in', OPEN_REQUEST_STATUSES))
export const requestRef = (id) => ref('requests', id)

const TRANSITIONS = {
  submit: { from: ['draft', 'needs_revision'], to: 'submitted' },
  approve: { from: ['submitted'], to: 'approved' },
  revise: { from: ['submitted'], to: 'needs_revision' },
  schedule: { from: ['approved', 'scheduled'], to: 'scheduled' },
  cancel: { from: ['draft', 'submitted', 'needs_revision', 'approved', 'scheduled'], to: 'cancelled' },
}

function checkQuantity(value) {
  if (!Number.isInteger(value) || value <= 0) {
    throw new StockError('Quantity must be a whole number greater than zero.')
  }
}

export function createRequest(input, user, { submit = false } = {}) {
  checkQuantity(input.requestedQty)

  return runTransaction(db, async (tx) => {
    const counter = await readCounter(tx, 'RR')
    const docRef = doc(col('requests'))
    const history = [historyEntry('draft', user)]
    if (submit) history.push(historyEntry('submitted', user))

    tx.set(docRef, {
      refNo: counter.refNo,
      requestedQty: input.requestedQty,
      neededBy: input.neededBy,
      reason: input.reason,
      notes: input.notes,
      basis: input.basis,
      status: submit ? 'submitted' : 'draft',
      history,
      createdBy: user.uid,
      createdByName: user.name,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
    writeCounter(tx, counter)
    return docRef.id
  })
}

export function updateRequest(id, input, user, { submit = false } = {}) {
  checkQuantity(input.requestedQty)

  return runTransaction(db, async (tx) => {
    const snapshot = await tx.get(requestRef(id))
    if (!snapshot.exists()) throw new StockError('This request no longer exists.')
    if (!['draft', 'needs_revision'].includes(snapshot.data().status)) {
      throw new StockError('Only drafts and requests that need revision can be edited.')
    }

    const update = {
      requestedQty: input.requestedQty,
      neededBy: input.neededBy,
      reason: input.reason,
      notes: input.notes,
      updatedAt: serverTimestamp(),
    }
    if (submit) {
      update.status = 'submitted'
      update.history = arrayUnion(historyEntry('submitted', user, 'Resubmitted after changes'))
    }
    tx.update(requestRef(id), update)
  })
}

export function transitionRequest(id, action, payload, user) {
  const rule = TRANSITIONS[action]

  return runTransaction(db, async (tx) => {
    const snapshot = await tx.get(requestRef(id))
    if (!snapshot.exists()) throw new StockError('This request no longer exists.')
    if (!rule.from.includes(snapshot.data().status)) {
      throw new StockError('The request status changed. Refresh the page and try again.')
    }

    const update = { status: rule.to, updatedAt: serverTimestamp() }
    let note = payload.note

    if (action === 'approve') {
      checkQuantity(payload.approvedQty)
      update.approvedQty = payload.approvedQty
      update.nfaReference = payload.nfaReference || null
    }
    if (action === 'schedule') {
      if (!payload.scheduledDate) throw new StockError('Choose the scheduled delivery date.')
      update.scheduledDate = payload.scheduledDate
    }
    if (action === 'revise' && !note) throw new StockError('Describe what needs to change.')

    update.history = arrayUnion(historyEntry(rule.to, user, note))
    tx.update(requestRef(id), update)
  })
}

export const deleteRequest = (id) => deleteDoc(requestRef(id))
