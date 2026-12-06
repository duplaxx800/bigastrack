import { addDoc, serverTimestamp, updateDoc } from 'firebase/firestore'
import { col, ref } from './refs'

export const createArea = (name) => addDoc(col('areas'), { name: name.trim(), active: true, createdAt: serverTimestamp() })

export const updateArea = (id, changes) => updateDoc(ref('areas', id), changes)
