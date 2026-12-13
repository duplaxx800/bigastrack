import { HISTORY_AREAS, HISTORY_MONTHS, HISTORY_YEAR } from './historicalData'
import { eachDay, parseISODate, toISODate } from './dates'

// Turns FTI's monthly 2025 record into the same documents the app writes.
// The record has no day-level dates, so each month is spread over its
// operating days (Monday to Saturday) and every movement is marked estimated.
// Monthly totals are exact; only the day each trip happened is assumed.

const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
export const historicalAreaId = (name) => `fti-area-${slug(name)}`

// Splits a whole number into `parts` whole numbers that add back up to it.
function split(total, parts) {
  const base = Math.floor(total / parts)
  const extra = total - base * parts
  return Array.from({ length: parts }, (_, i) => base + (i < extra ? 1 : 0))
}

const at = (date, hour, minute) => {
  const d = parseISODate(date)
  d.setHours(hour, minute, 0, 0)
  return d
}

export function buildHistoricalData() {
  const areas = HISTORY_AREAS.map((a) => ({ id: historicalAreaId(a.name), name: a.name, active: true }))
  const movements = []
  const deliveries = []
  const distributions = []
  const daily = new Map()
  const counters = {}

  let stock = 0
  let seq = 0
  let lastMovementId = null
  let peak = 0
  let lowest = Infinity

  const nextRef = (prefix) => {
    const key = `${prefix}-${HISTORY_YEAR}`
    counters[key] = (counters[key] || 0) + 1
    return `${key}-${String(counters[key]).padStart(4, '0')}`
  }
  const row = (date) => {
    if (!daily.has(date)) daily.set(date, { date, opening: 0, delivered: 0, distributed: 0, allocated: 0, spoilage: 0, adjustment: 0, byArea: {} })
    return daily.get(date)
  }
  const move = ({ type, quantity, date, hour, extra = {} }) => {
    if (quantity <= 0) return null
    const delta = type === 'opening' || type === 'delivery' ? quantity : -quantity
    seq += 1
    stock += delta
    peak = Math.max(peak, stock)
    lowest = Math.min(lowest, stock)
    const id = `fti-mv-${String(seq).padStart(5, '0')}`
    lastMovementId = id
    movements.push({ id, type, quantity, delta, date, balanceAfter: stock, createdAt: at(date, hour, seq % 50), historical: true, estimatedDate: true, ...extra })
    const r = row(date)
    if (type === 'opening') r.opening += quantity
    if (type === 'delivery') r.delivered += quantity
    if (type === 'distribution') r.distributed += quantity
    if (type === 'allocation') r.allocated += quantity
    if (type === 'spoilage') r.spoilage += quantity
    return id
  }

  HISTORY_MONTHS.forEach(([beginning, delivered, , areaTotal, other, spoilage], m) => {
    const first = toISODate(new Date(HISTORY_YEAR, m, 1))
    const last = toISODate(new Date(HISTORY_YEAR, m + 1, 0))
    const days = eachDay(first, last).filter((d) => parseISODate(d).getDay() !== 0)

    if (m === 0) move({ type: 'opening', quantity: beginning, date: first, hour: 7, extra: { note: 'Beginning inventory, January 2025' } })

    // Deliveries: spread over the operating days, posted first thing each day.
    const share = split(delivered, days.length)
    days.forEach((date, i) => move({ type: 'delivery', quantity: share[i], date, hour: 9, extra: { note: 'Part of the monthly delivery total. Date estimated.' } }))

    const rcv = nextRef('RCV')
    deliveries.push({
      id: `fti-dlv-${m + 1}`,
      refNo: rcv,
      requestId: null,
      requestRefNo: null,
      source: 'NFA',
      deliveryDate: last,
      expectedQty: delivered,
      countedQty: delivered,
      acceptedQty: delivered,
      docsVerified: true,
      sealsIntact: true,
      qualityOk: true,
      status: 'accepted',
      notes: 'FTI monthly total for 2025. Individual delivery dates were not recorded.',
      movementId: null,
      historical: true,
      createdAt: at(last, 17, 0),
      updatedAt: at(last, 17, 0),
    })

    // Distribution trips: each area gets one trip a month, staggered over the days.
    const trips = HISTORY_AREAS.map((a, i) => ({ area: areas[i], qty: a.monthly[m], date: days[Math.floor(((i + 0.5) * days.length) / HISTORY_AREAS.length)] }))
    trips.forEach(({ area, qty, date }, order) => {
      if (!qty) return
      const id = `fti-dst-${m + 1}-${order + 1}`
      const refNo = nextRef('DST')
      const movementId = move({
        type: 'distribution',
        quantity: qty,
        date,
        hour: 13,
        extra: { refType: 'distribution', refId: id, refNo, areaId: area.id, areaName: area.name, note: `Distribution ${refNo}. Date estimated.` },
      })
      const r = row(date)
      const entry = r.byArea[area.id] || { name: area.name, released: 0, allocated: 0, trips: 0 }
      entry.released += qty
      entry.allocated += qty
      entry.trips += 1
      r.byArea[area.id] = entry
      distributions.push({
        id,
        refNo,
        areaId: area.id,
        areaName: area.name,
        date,
        allocatedQty: qty,
        releasedQty: qty,
        releasedDate: date,
        status: 'completed',
        notes: 'FTI monthly record for 2025. Trip date estimated.',
        movementId,
        historical: true,
        createdAt: at(date, 8, 0),
        updatedAt: at(date, 17, 0),
      })
    })

    // Other allocations and spoilage: one entry a month, near the month's end.
    const closeDay = days[days.length - 2] || days[days.length - 1]
    move({ type: 'allocation', quantity: other, date: closeDay, hour: 14, extra: { reason: 'Other allocation (FTI monthly record)', note: 'Date estimated.' } })
    move({ type: 'spoilage', quantity: spoilage, date: days[days.length - 1], hour: 15, extra: { reason: 'Spoilage (FTI monthly record)', note: 'Date estimated.' } })
  })

  return {
    areas,
    movements,
    deliveries,
    distributions,
    dailyStats: [...daily.values()],
    counters: Object.entries(counters).map(([id, n]) => ({ id, n })),
    summary: { onHand: stock, lastMovementId },
    peak,
    lowest,
  }
}
