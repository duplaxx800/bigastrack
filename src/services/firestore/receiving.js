import { arrayUnion, doc, limit, orderBy, query, runTransaction, serverTimestamp, where } from 'firebase/firestore'
import { db } from '../firebase'
import { col, ref } from './refs'
import { readCounter, writeCounter } from './counters'
import { historyEntry } from './history'
import { readStockState, StockError, stageMovement } from './stock'
import { requestRef } from './supply'
import { today } from '../../utils/dates'

export const recentDeliveriesQuery = () => query(col('deliveries'), orderBy('createdAt', 'desc'), limit(200))
export const deliveriesForRequestQuery = (requestId) => query(col('deliveries'), where('requestId', '==', requestId))
export const deliveryRef = (id) => ref('deliveries', id)
export const deliveriesInRangeQuery = (from, to) =>
  query(col('deliveries'), where('deliveryDate', '>=', from), where('deliveryDate', '<=', to), orderBy('deliveryDate'))

const RECEIVABLE = ['approved', 'scheduled']

function markRequestReceived(tx, requestSnap, deliveryId, quantity, user) {
  tx.update(requestSnap.ref, {
    status: 'received',
    receivedDeliveryId: deliveryId,
    receivedQty: quantity,
    updatedAt: serverTimestamp(),
    history: arrayUnion(historyEntry('received', user, `${quantity.toLocaleString('en-PH')} sacks accepted into inventory`)),
  })
}

/**
 * Saves a receiving report. An accepted delivery goes straight into inventory;
 * a delivery held as a discrepancy is recorded but does not touch the stock
 * until someone resolves it.
 */
export function createDelivery(input, user) {
  const accepting = input.decision === 'accept'

  if (!Number.isInteger(input.countedQty) || input.countedQty <= 0) {
    throw new StockError('Enter the quantity counted, as a whole number of sacks.')
  }
  if (accepting && !(input.docsVerified && input.sealsIntact && input.qualityOk)) {
    throw new StockError('A delivery can only be accepted when all three checks pass. Hold it as a discrepancy instead.')
  }

  return runTransaction(db, async (tx) => {
    const counter = await readCounter(tx, 'RCV')
    const state = await readStockState(tx)
    const requestSnap = input.requestId ? await tx.get(requestRef(input.requestId)) : null

    if (requestSnap && (!requestSnap.exists() || !RECEIVABLE.includes(requestSnap.data().status))) {
      throw new StockError('The linked restock request is no longer open for receiving.')
    }

    const newRef = doc(col('deliveries'))
    let movementId = null

    if (accepting) {
      const note = requestSnap ? `Delivery ${counter.refNo} for ${requestSnap.data().refNo}` : `Delivery ${counter.refNo}`
      movementId = stageMovement(
        tx,
        state,
        {
          type: 'delivery',
          quantity: input.countedQty,
          date: input.deliveryDate,
          refType: 'delivery',
          refId: newRef.id,
          refNo: counter.refNo,
          note,
        },
        user,
      ).movementId
      if (requestSnap) markRequestReceived(tx, requestSnap, newRef.id, input.countedQty, user)
    }

    tx.set(newRef, {
      refNo: counter.refNo,
      requestId: input.requestId || null,
      requestRefNo: requestSnap ? requestSnap.data().refNo : null,
      source: 'NFA',
      receiptNo: input.receiptNo,
      deliveryDate: input.deliveryDate,
      expectedQty: input.expectedQty,
      countedQty: input.countedQty,
      acceptedQty: accepting ? input.countedQty : null,
      docsVerified: input.docsVerified,
      sealsIntact: input.sealsIntact,
      qualityOk: input.qualityOk,
      status: accepting ? 'accepted' : 'discrepancy',
      notes: input.notes,
      movementId,
      createdBy: user.uid,
      createdByName: user.name,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
    writeCounter(tx, counter)
    return newRef.id
  })
}

/** Closes a delivery that was put on hold: accept an agreed quantity, or reject it. */
export function resolveDelivery(id, { action, acceptedQty, note }, user) {
  return runTransaction(db, async (tx) => {
    const deliverySnap = await tx.get(deliveryRef(id))
    if (!deliverySnap.exists()) throw new StockError('This delivery no longer exists.')
    const delivery = deliverySnap.data()
    if (delivery.status !== 'discrepancy') throw new StockError('This delivery has already been resolved.')

    const state = await readStockState(tx)
    const requestSnap = delivery.requestId ? await tx.get(requestRef(delivery.requestId)) : null

    if (action === 'reject') {
      tx.update(deliveryRef(id), { status: 'rejected', resolutionNote: note, resolvedAt: serverTimestamp(), updatedAt: serverTimestamp() })
      return
    }

    if (!Number.isInteger(acceptedQty) || acceptedQty <= 0 || acceptedQty > delivery.countedQty) {
      throw new StockError(`Accepted quantity must be between 1 and ${delivery.countedQty.toLocaleString('en-PH')} sacks.`)
    }

    const { movementId } = stageMovement(
      tx,
      state,
      {
        type: 'delivery',
        quantity: acceptedQty,
        date: today(),
        refType: 'delivery',
        refId: id,
        refNo: delivery.refNo,
        note: `Delivery ${delivery.refNo} accepted after review`,
      },
      user,
    )
    tx.update(deliveryRef(id), {
      status: 'accepted',
      acceptedQty,
      movementId,
      resolutionNote: note,
      resolvedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
    if (requestSnap?.exists() && RECEIVABLE.includes(requestSnap.data().status)) {
      markRequestReceived(tx, requestSnap, id, acceptedQty, user)
    }
  })
}
