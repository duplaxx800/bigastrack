import { useContext } from 'react'
import { AuthContext } from '../context/AuthContext'

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>')
  return context
}

// The signed-in user in the shape the services expect.
export function useActor() {
  const { user, profile } = useAuth()
  return { uid: user.uid, name: profile.name }
}
