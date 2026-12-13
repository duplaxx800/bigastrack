import useViewDate from '../../hooks/useViewDate'
import { endOfMonth, today } from '../../utils/dates'

// Pick a month to view the records as of its last day, or go back to live.
export default function ViewDatePicker() {
  const { viewDate, isPast, setViewDate } = useViewDate()

  const onChange = (event) => {
    const month = event.target.value
    if (!month) return setViewDate('')
    const last = endOfMonth(`${month}-01`)
    setViewDate(last < today() ? last : '')
  }

  return (
    <div className="flex items-center gap-2">
      <label className="flex items-center gap-2 text-sm text-slate-600">
        <span className="hidden sm:inline">View</span>
        <input
          type="month"
          value={viewDate.slice(0, 7)}
          max={today().slice(0, 7)}
          onChange={onChange}
          aria-label="View records for month"
          className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
        />
      </label>
      {isPast && (
        <button type="button" onClick={() => setViewDate('')} className="text-sm font-medium text-brand-700 hover:underline">
          Today
        </button>
      )}
    </div>
  )
}
