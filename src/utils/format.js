const numberFormat = new Intl.NumberFormat('en-PH')

export function formatNumber(value, digits = 0) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  if (digits === 0) return numberFormat.format(Math.round(value))
  return new Intl.NumberFormat('en-PH', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value)
}

// Takes a fraction (0.123) and returns "12.3%".
export function formatPercent(fraction, digits = 1) {
  if (fraction === null || fraction === undefined || Number.isNaN(fraction)) return '—'
  return `${formatNumber(fraction * 100, digits)}%`
}

export function formatSigned(value) {
  if (!value) return '0'
  return `${value > 0 ? '+' : '−'}${formatNumber(Math.abs(value))}`
}

export function sacksToKg(sacks, sackWeightKg) {
  return sacks * sackWeightKg
}

export function pluralize(count, singular, plural = `${singular}s`) {
  return `${formatNumber(count)} ${count === 1 ? singular : plural}`
}
