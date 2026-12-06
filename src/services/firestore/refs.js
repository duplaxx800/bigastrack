import { collection, doc, getDocs } from 'firebase/firestore'
import { db } from '../firebase'

export const COLLECTIONS = {
  users: 'users',
  areas: 'areas',
  settings: 'settings',
  stock: 'stock',
  movements: 'stockMovements',
  dailyStats: 'dailyStats',
  requests: 'restockRequests',
  deliveries: 'deliveries',
  distributions: 'distributions',
  counters: 'counters',
}

export const col = (name) => collection(db, COLLECTIONS[name])
export const ref = (name, id) => doc(db, COLLECTIONS[name], id)

export const settingsRef = () => ref('settings', 'main')
export const stockRef = () => ref('stock', 'summary')
export const dailyRef = (date) => ref('dailyStats', date)

export const toObject = (snapshot) => ({ id: snapshot.id, ...snapshot.data() })

export const fetchAll = (q) => getDocs(q).then((snapshot) => snapshot.docs.map(toObject))
