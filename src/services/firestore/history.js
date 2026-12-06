import { Timestamp } from 'firebase/firestore'

// One line in a document's status history. Timestamp.now() is used because
// server timestamps cannot be stored inside arrays.
export function historyEntry(status, user, note) {
  return {
    status,
    at: Timestamp.now(),
    by: user.uid,
    byName: user.name,
    ...(note ? { note } : {}),
  }
}
