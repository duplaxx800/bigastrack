import { deleteApp, initializeApp } from 'firebase/app'
import { createUserWithEmailAndPassword, getAuth, sendPasswordResetEmail, signOut } from 'firebase/auth'
import { orderBy, query, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { auth, firebaseConfig } from '../firebase'
import { col, ref } from './refs'

export const usersQuery = () => query(col('users'), orderBy('name'))

/**
 * Creates a sign-in account and its profile. The account is created on a
 * temporary second Firebase app so the administrator stays signed in.
 */
export async function createStaffAccount({ name, email, password, role }) {
  const helper = initializeApp(firebaseConfig, `account-setup-${Date.now()}`)
  try {
    const helperAuth = getAuth(helper)
    const credential = await createUserWithEmailAndPassword(helperAuth, email, password)
    await setDoc(ref('users', credential.user.uid), {
      name,
      email,
      role,
      active: true,
      createdAt: serverTimestamp(),
    })
    await signOut(helperAuth)
  } finally {
    await deleteApp(helper)
  }
}

export const updateStaffProfile = (uid, changes) => updateDoc(ref('users', uid), changes)

export const sendPasswordReset = (email) => sendPasswordResetEmail(auth, email)
