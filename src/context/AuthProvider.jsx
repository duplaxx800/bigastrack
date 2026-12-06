import { useEffect, useMemo, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { auth, db } from '../services/firebase'
import { AuthContext } from './AuthContext'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null)
        setProfile(null)
        setLoading(false)
        return
      }

      try {
        const snapshot = await getDoc(doc(db, 'users', firebaseUser.uid))

        if (!snapshot.exists()) {
          setAuthError('This account has no profile yet. Please contact the administrator.')
          await signOut(auth)
          return
        }
        if (snapshot.data().active !== true) {
          setAuthError('This account is inactive. Please contact the administrator.')
          await signOut(auth)
          return
        }

        setAuthError('')
        setProfile({ id: snapshot.id, ...snapshot.data() })
        setUser(firebaseUser)
      } catch (error) {
        console.error('Could not load the user profile:', error)
        setAuthError('Could not load your account. Check your connection and try again.')
        await signOut(auth)
        return
      }
      setLoading(false)
    })

    return unsubscribe
  }, [])

  const value = useMemo(
    () => ({
      user,
      profile,
      loading,
      authError,
      clearAuthError: () => setAuthError(''),
      logout: () => signOut(auth),
    }),
    [user, profile, loading, authError],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
