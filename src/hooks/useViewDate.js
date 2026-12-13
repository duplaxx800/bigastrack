import { useContext } from 'react'
import { ViewDateContext } from '../context/ViewDateContext'

export default function useViewDate() {
  const context = useContext(ViewDateContext)
  if (!context) throw new Error('useViewDate must be used inside <ViewDateProvider>')
  return context
}
