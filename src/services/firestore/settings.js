import { serverTimestamp, setDoc } from 'firebase/firestore'
import { settingsRef } from './refs'

export const saveSettings = (values) => setDoc(settingsRef(), { ...values, updatedAt: serverTimestamp() }, { merge: true })
