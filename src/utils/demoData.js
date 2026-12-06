import { addDays, eachDay, parseISODate } from './dates'

/*
 * Builds an illustrative operating history so the dashboard, reports and
 * decision support can be shown before real records exist. The quantities are
 * invented and are not FTI records. Every document is flagged `demo: true`.
 */

const AREAS = [
  { name: 'Lahug', base: 90 },
  { name: 'Mabolo', base: 78 },
  { name: 'Guadalupe', base: 96 },
  { name: 'Labangon', base: 84 },
  { name: 'Basak San Nicolas', base: 72 },
  { name: 'Pasil', base: 60 },
  { name: 'Tisa', base: 66, lowFill: true },
  { name: 'Apas', base: 54 },
  { name: 'Banilad', base: 50 },
  { name: 'Luz', base: 44 },
]

const WEEKDAY_FACTOR = [0, 1.0, 0.95, 1.0, 1.05, 1.1, 1.15]
const SPOILAGE = { 6: 14, 15: 9, 24: 26, 33: 12, 45: 15, 52: 60, 58: 18, 66: 22, 71: 12 }
const SPOILAGE_CAUSE = { 52: 'Moisture or mold', 24: 'Pest infestation' }

function createRandom(seed) {
  let state = seed
  return () => {
    state += 0x6d2b79f5
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const roundTo = (value, step) => Math.round(value / step) * step
const at = (date, hour, minute = 0) => {
  const d = parseISODate(date)
  d.setHours(hour, minute, 0, 0)
  return d
}

export function generateDemoData({ today, capacity = 5000, days = 75, seed = 2041, reorderAt = 1700 }) {
  const random = createRandom(seed)
  const start = addDays(today, -days)
  const end = addDays(today, -1)
  const dates = eachDay(start, end)

  const counters = {}
  const nextRef = (prefix, date) => {
    const year = date.slice(0, 4)
    const key = `${prefix}-${year}`
    counters[key] = (counters[key] || 0) + 1
    return `${prefix}-${year}-${String(counters[key]).padStart(4, '0')}`
  }

  const areas = AREAS.map((area) => ({ ...area, id: `demo-area-${area.name.toLowerCase().replace(/[^a-z]+/g, '-')}` }))
  const requests = []
  const deliveries = []
  const distributions = []
  const movements = []
  const daily = new Map()

  let stock = 0
  let sequence = 0
  let pending = null
  let lastMovementId = null

  const dailyRow = (date) => {
    if (!daily.has(date)) {
      daily.set(date, { date, opening: 0, delivered: 0, distributed: 0, allocated: 0, spoilage: 0, adjustment: 0, byArea: {} })
    }
    return daily.get(date)
  }

  const addMovement = ({ type, quantity, delta, date, hour = 8, extra = {} }) => {
    sequence += 1
    stock += delta
    const id = `demo-mv-${String(sequence).padStart(5, '0')}`
    lastMovementId = id
    movements.push({
      id,
      type,
      quantity,
      delta,
      date,
      balanceAfter: stock,
      createdAt: at(date, hour, sequence % 50),
      ...extra,
    })
    const row = dailyRow(date)
    if (type === 'opening') row.opening += quantity
    if (type === 'delivery') row.delivered += quantity
    if (type === 'distribution') row.distributed += quantity
    if (type === 'allocation') row.allocated += quantity
    if (type === 'spoilage') row.spoilage += quantity
    if (type === 'adjustment') row.adjustment += delta
    return id
  }

  const openingQty = Math.min(3600, Math.floor(capacity * 0.72))

  dates.forEach((date, index) => {
    if (index === 0) addMovement({ type: 'opening', quantity: openingQty, delta: openingQty, date, hour: 7, extra: { note: 'Beginning inventory' } })

    // Delivery arrives
    if (pending && pending.arrivalDate === date) {
      const shortChance = random() < 0.25
      let counted = shortChance ? Math.floor(pending.qty * (0.97 + random() * 0.025)) : pending.qty
      counted = Math.min(counted, capacity - stock)
      const deliveryId = `demo-dlv-${deliveries.length + 1}`
      const refNo = nextRef('RCV', date)
      const movementId = addMovement({
        type: 'delivery',
        quantity: counted,
        delta: counted,
        date,
        hour: 9,
        extra: { refType: 'delivery', refId: deliveryId, refNo, note: `Delivery ${refNo} for ${pending.request.refNo}` },
      })
      deliveries.push({
        id: deliveryId,
        refNo,
        requestId: pending.request.id,
        requestRefNo: pending.request.refNo,
        source: 'NFA',
        deliveryDate: date,
        expectedQty: pending.qty,
        countedQty: counted,
        acceptedQty: counted,
        docsVerified: true,
        sealsIntact: true,
        qualityOk: true,
        status: 'accepted',
        notes: counted < pending.qty ? `Counted ${pending.qty - counted} sacks fewer than the delivery receipt. Difference noted with NFA.` : '',
        movementId,
        createdAt: at(date, 10),
        updatedAt: at(date, 10),
      })
      pending.request.status = 'received'
      pending.request.receivedQty = counted
      pending.request.receivedDeliveryId = deliveryId
      pending.request.history.push({ status: 'received', at: at(date, 10), byName: 'Demo' })
      pending = null
    }

    // Spoilage, allocations and adjustments
    if (SPOILAGE[index] && stock > SPOILAGE[index]) {
      addMovement({
        type: 'spoilage',
        quantity: SPOILAGE[index],
        delta: -SPOILAGE[index],
        date,
        hour: 11,
        extra: { reason: SPOILAGE_CAUSE[index] || 'Damaged or torn sacks', note: 'Found during storage inspection' },
      })
    }
    if (index === 20) addMovement({ type: 'allocation', quantity: 60, delta: -60, date, hour: 11, extra: { reason: 'Calamity relief, Cebu City DRRMO' } })
    if (index === 55) addMovement({ type: 'allocation', quantity: 40, delta: -40, date, hour: 11, extra: { reason: 'Feeding program, LGU' } })
    if (index === 38) addMovement({ type: 'adjustment', quantity: 12, delta: -12, date, hour: 16, extra: { reason: 'Physical count variance after monthly inventory' } })

    // Distribution trips
    const weekday = parseISODate(date).getDay()
    if (WEEKDAY_FACTOR[weekday] > 0) {
      const shuffled = [...areas].sort(() => random() - 0.5)
      const count = random() < 0.5 ? 4 : 5
      const growth = 1 + index * 0.0015
      shuffled.slice(0, count).forEach((area, order) => {
        const allocated = Math.round(area.base * WEEKDAY_FACTOR[weekday] * growth * (0.88 + random() * 0.24))
        const fill = area.lowFill ? 0.74 + random() * 0.12 : random() < 0.8 ? 1 : 0.9 + random() * 0.09
        const released = Math.min(Math.round(allocated * fill), stock)
        if (released <= 0) return
        const id = `demo-dst-${distributions.length + 1}`
        const refNo = nextRef('DST', date)
        const movementId = addMovement({
          type: 'distribution',
          quantity: released,
          delta: -released,
          date,
          hour: 13 + Math.floor(order / 2),
          extra: { refType: 'distribution', refId: id, refNo, areaId: area.id, areaName: area.name, note: `Distribution ${refNo}` },
        })
        const row = dailyRow(date)
        const entry = row.byArea[area.id] || { name: area.name, released: 0, allocated: 0, trips: 0 }
        entry.released += released
        entry.allocated += allocated
        entry.trips += 1
        row.byArea[area.id] = entry
        distributions.push({
          id,
          refNo,
          areaId: area.id,
          areaName: area.name,
          date,
          allocatedQty: allocated,
          releasedQty: released,
          releasedDate: date,
          status: 'completed',
          coordinatedOn: addDays(date, -1),
          coordinatedWith: `${area.name} barangay office`,
          notes: released < allocated ? 'Rice ran out before the queue ended.' : '',
          movementId,
          createdAt: at(addDays(date, -2), 14),
          updatedAt: at(date, 17),
        })
      })
    }

    // Reorder
    if (!pending && stock <= reorderAt) {
      const lead = 4 + Math.floor(random() * 3)
      const arrivalDate = addDays(date, lead)
      const qty = Math.max(roundTo(Math.min(4400, capacity - stock - 150), 50), 1000)
      const refNo = nextRef('RR', date)
      const request = {
        id: `demo-rr-${requests.length + 1}`,
        refNo,
        requestedQty: qty,
        approvedQty: qty,
        neededBy: arrivalDate,
        scheduledDate: arrivalDate,
        reason: 'Stock reached the reorder point',
        status: 'scheduled',
        basis: { onHand: stock },
        history: [
          { status: 'draft', at: at(date, 9), byName: 'Demo' },
          { status: 'submitted', at: at(date, 10), byName: 'Demo' },
          { status: 'approved', at: at(addDays(date, 1), 9), byName: 'Demo', note: 'Approved by NFA as requested' },
          { status: 'scheduled', at: at(addDays(date, 1), 11), byName: 'Demo' },
        ],
        createdAt: at(date, 9),
        updatedAt: at(addDays(date, 1), 11),
      }
      requests.push(request)
      pending = { arrivalDate, qty, request }
    }
  })

  // Open schedules for the next few days.
  const upcomingDates = [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(today, n)).filter((d) => parseISODate(d).getDay() !== 0)
  upcomingDates.forEach((date, dayIndex) => {
    const weekday = parseISODate(date).getDay()
    const shuffled = [...areas].sort(() => random() - 0.5).slice(0, 4)
    shuffled.forEach((area) => {
      const allocated = Math.round(area.base * WEEKDAY_FACTOR[weekday] * 1.1 * (0.9 + random() * 0.2))
      const status = dayIndex === 0 ? 'prepared' : dayIndex === 1 ? 'coordinated' : 'scheduled'
      const entry = {
        id: `demo-dst-${distributions.length + 1}`,
        refNo: nextRef('DST', date),
        areaId: area.id,
        areaName: area.name,
        date,
        allocatedQty: allocated,
        status,
        notes: '',
        createdAt: at(addDays(today, -1), 15),
        updatedAt: at(addDays(today, -1), 15),
      }
      if (status !== 'scheduled') {
        entry.coordinatedOn = addDays(today, -1)
        entry.coordinatedWith = `${area.name} barangay office`
      }
      distributions.push(entry)
    })
  })

  return {
    areas: areas.map((a) => ({ id: a.id, name: a.name, active: true })),
    requests,
    deliveries,
    distributions,
    movements,
    dailyStats: [...daily.values()],
    counters: Object.entries(counters).map(([id, n]) => ({ id, n })),
    summary: { onHand: stock, lastMovementId },
    pending,
  }
}
