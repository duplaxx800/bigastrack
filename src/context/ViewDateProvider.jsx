import { useMemo, useState } from 'react'
import { today } from '../utils/dates'
import { ViewDateContext } from './ViewDateContext'

// The date the app is viewed "as of". Empty means live (today). A past date
// makes the dashboard, charts, analysis and report presets show that day.
export function ViewDateProvider({ children }) {
  const [asOf, setAsOf] = useState('')
  const value = useMemo(() => {
    const live = today()
    const viewDate = asOf && asOf < live ? asOf : live
    return { viewDate, isPast: viewDate !== live, setViewDate: (date) => setAsOf(date && date < live ? date : '') }
  }, [asOf])
  return <ViewDateContext.Provider value={value}>{children}</ViewDateContext.Provider>
}
