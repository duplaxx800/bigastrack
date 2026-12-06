export function inputClass(invalid = false) {
  const state = invalid
    ? 'border-red-400 focus:border-red-500 focus:ring-red-500'
    : 'border-slate-300 focus:border-brand-600 focus:ring-brand-600'
  return `block w-full rounded-md border bg-white px-3 py-2 text-base text-slate-900 sm:text-sm placeholder:text-slate-400 focus:outline-none focus:ring-1 disabled:bg-slate-100 disabled:text-slate-500 ${state}`
}
