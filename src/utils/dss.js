import { addDays, eachDay, formatDate, monthKey, monthLabel } from './dates'
import { formatNumber, formatPercent } from './format'

/*
 * Decision support for BigasTrack.
 *
 * Everything here works from records the system already keeps: the daily
 * totals (dailyStats), the current stock, open restock requests and open
 * distribution schedules. The functions are pure so the same numbers can be
 * reproduced in a report or a test.
 */

const INBOUND_STATUSES = ['approved', 'scheduled']
const PROJECTION_DAYS = 14
const MIN_DEMAND_DAYS = 3
const FILL_RATE_TARGET = 0.9

const sum = (items, pick) => items.reduce((total, item) => total + (pick(item) || 0), 0)
const requestQty = (request) => request.approvedQty ?? request.requestedQty ?? 0

export const netChange = (row) =>
  (row.opening || 0) + (row.delivered || 0) - (row.distributed || 0) - (row.allocated || 0) - (row.spoilage || 0) + (row.adjustment || 0)

/**
 * Turns sparse daily totals into one row per day between `from` and `to`,
 * with the closing balance of each day rebuilt backwards from today's stock.
 * Also returns the balance at the start of `from`.
 */
export function buildSeries(stats, onHand, from, to) {
  const byDate = new Map(stats.map((row) => [row.date, row]))
  const days = eachDay(from, to)

  let running = onHand
  for (const row of stats) {
    if (row.date > to) running -= netChange(row)
  }

  const rows = new Array(days.length)
  for (let i = days.length - 1; i >= 0; i -= 1) {
    const source = byDate.get(days[i]) || {}
    const row = {
      date: days[i],
      opening: source.opening || 0,
      delivered: source.delivered || 0,
      distributed: source.distributed || 0,
      allocated: source.allocated || 0,
      spoilage: source.spoilage || 0,
      adjustment: source.adjustment || 0,
      byArea: source.byArea || {},
    }
    row.net = netChange(row)
    row.closing = running
    rows[i] = row
    running -= row.net
  }

  return { rows, beginning: running }
}

export function areaTotals(rows) {
  const totals = {}
  for (const row of rows) {
    for (const [areaId, entry] of Object.entries(row.byArea)) {
      const current = totals[areaId] || { name: entry.name, released: 0, allocated: 0, trips: 0 }
      current.released += entry.released || 0
      current.allocated += entry.allocated || 0
      current.trips += entry.trips || 0
      totals[areaId] = current
    }
  }
  return totals
}

function spoilageStats(rows) {
  if (rows.length === 0) return { spoilage: 0, handled: 0, rate: 0 }
  const first = rows[0]
  const beginning = Math.max(first.closing - first.net, 0)
  const spoilage = sum(rows, (r) => r.spoilage)
  const handled = beginning + sum(rows, (r) => r.delivered) + sum(rows, (r) => r.opening)
  return { spoilage, handled, rate: handled > 0 ? spoilage / handled : 0 }
}

/**
 * Checks each open distribution against the stock that is expected to be
 * available when it takes place: current stock, plus scheduled deliveries
 * that arrive on or before that date, minus earlier allocations.
 */
export function checkAllocations({ onHand, requests = [], openDistributions = [] }) {
  const arrivals = requests
    .filter((r) => r.status === 'scheduled' && r.scheduledDate)
    .map((r) => ({ date: r.scheduledDate, qty: requestQty(r) }))
    .sort((a, b) => a.date.localeCompare(b.date))

  const ordered = [...openDistributions].sort((a, b) => a.date.localeCompare(b.date))
  let available = onHand
  let next = 0

  return ordered.map((distribution) => {
    while (next < arrivals.length && arrivals[next].date <= distribution.date) {
      available += arrivals[next].qty
      next += 1
    }
    available -= distribution.allocatedQty || 0
    return { ...distribution, availableAfter: available, shortBy: available < 0 ? -available : 0 }
  })
}

export function analyze({ rows, onHand, settings, requests = [], openDistributions = [], today }) {
  const firstActive = rows.findIndex(
    (r) => r.opening || r.delivered || r.distributed || r.allocated || r.spoilage || r.adjustment,
  )
  const historyDays = firstActive === -1 ? 0 : rows.length - firstActive

  const lastRows = (n) => {
    const count = Math.min(n, historyDays)
    return count > 0 ? rows.slice(rows.length - count) : []
  }
  const average = (selection) => (selection.length ? sum(selection, (r) => r.distributed) / selection.length : 0)

  const demandDays = rows.filter((r) => r.distributed > 0).length
  const hasForecast = demandDays >= MIN_DEMAND_DAYS
  const confidence = !hasForecast ? 'none' : historyDays >= 45 ? 'high' : historyDays >= 14 ? 'medium' : 'low'

  // Demand: weighted blend of the last 7 and last 30 calendar days.
  const avg7 = average(lastRows(7))
  const avg30 = average(lastRows(30))
  const previousWeek = historyDays >= 14 ? average(rows.slice(rows.length - 14, rows.length - 7)) : null
  const trend = previousWeek > 0 ? avg7 / previousWeek - 1 : null
  const perDay = hasForecast ? 0.6 * avg7 + 0.4 * avg30 : null

  const capacity = settings.capacity
  const safetyStock = perDay !== null ? Math.ceil(perDay * settings.safetyDays) : 0
  const recommendedReorderPoint = perDay !== null ? Math.ceil(perDay * settings.leadTimeDays + safetyStock) : null
  const reorderPoint = Math.min(Math.max(settings.reorderPoint, recommendedReorderPoint ?? 0), capacity)

  const daysOfCover = perDay > 0 ? onHand / perDay : null
  const stockoutDate = daysOfCover !== null ? addDays(today, Math.floor(daysOfCover)) : null

  // Inbound supply from requests that NFA has approved.
  const inboundRequests = requests.filter((r) => INBOUND_STATUSES.includes(r.status))
  const inboundQty = sum(inboundRequests, requestQty)
  const scheduledRequests = inboundRequests.filter((r) => r.status === 'scheduled' && r.scheduledDate)
  const overdueRequests = scheduledRequests.filter((r) => r.scheduledDate < today)

  let status = 'normal'
  if (historyDays === 0 && onHand === 0) status = 'no_data'
  else if (onHand <= 0 || (perDay !== null && onHand <= safetyStock)) status = 'critical'
  else if (onHand <= reorderPoint) status = 'low'

  // Restock suggestion: order up to (demand x (lead time + cover days) + safety stock),
  // limited by the room left in the warehouse.
  const rawTarget = perDay !== null ? perDay * (settings.leadTimeDays + settings.coverageDays) + safetyStock : capacity * 0.8
  const targetLevel = Math.min(Math.round(rawTarget), capacity)
  const position = onHand + inboundQty
  const room = Math.max(capacity - position, 0)
  const need = Math.max(targetLevel - position, 0)
  const suggestedQty = Math.min(Math.ceil(need / 10) * 10, room)
  const restockNeeded = position <= reorderPoint && suggestedQty > 0

  // 14-day outlook using forecast demand and scheduled deliveries.
  const projection = []
  let level = onHand
  let projectedStockout = null
  for (let i = 0; i <= PROJECTION_DAYS; i += 1) {
    const date = addDays(today, i)
    if (i > 0) level -= perDay || 0
    const arrivals = sum(
      scheduledRequests.filter((r) => (r.scheduledDate < today ? i === 0 : r.scheduledDate === date)),
      requestQty,
    )
    level += arrivals
    if (projectedStockout === null && level <= 0 && perDay > 0) projectedStockout = date
    projection.push({ date, projected: Math.max(Math.round(level), 0), arrivals })
  }

  // Demand by area: last 30 days against the 30 before.
  const recent = rows.slice(-30)
  const earlier = rows.slice(-60, -30)
  const recentAreas = areaTotals(recent)
  const earlierAreas = areaTotals(earlier)
  const totalReleased = sum(Object.values(recentAreas), (a) => a.released)
  const totalAllocated = sum(Object.values(recentAreas), (a) => a.allocated)
  const fillRate = totalAllocated > 0 ? totalReleased / totalAllocated : null
  const areas = Object.keys({ ...recentAreas, ...earlierAreas })
    .map((areaId) => {
      const now = recentAreas[areaId] || { name: earlierAreas[areaId].name, released: 0, allocated: 0, trips: 0 }
      const before = earlierAreas[areaId]?.released || 0
      return {
        areaId,
        name: now.name,
        released: now.released,
        allocated: now.allocated,
        trips: now.trips,
        previous: before,
        trend: before > 0 ? now.released / before - 1 : null,
        share: totalReleased > 0 ? now.released / totalReleased : 0,
        fillRate: now.allocated > 0 ? now.released / now.allocated : null,
      }
    })
    .sort((a, b) => b.released - a.released)

  // Spoilage: last 30 days, the 30 before, and by calendar month.
  const spoilageRecent = spoilageStats(recent)
  const spoilageEarlier = spoilageStats(earlier)
  const threshold = settings.spoilageThresholdPct / 100
  const monthKeys = [...new Set(rows.map((r) => monthKey(r.date)))].slice(-6)
  const months = monthKeys
    .map((key) => ({ key, label: monthLabel(key), ...spoilageStats(rows.filter((r) => monthKey(r.date) === key)) }))
    .filter((m) => m.handled > 0)

  // Open distributions against expected stock.
  const upcoming = checkAllocations({ onHand, requests, openDistributions })
  const shortfalls = upcoming.filter((d) => d.shortBy > 0)
  const overdueDistributions = upcoming.filter((d) => d.date < today)

  const analysis = {
    asOf: today,
    historyDays,
    demandDays,
    hasForecast,
    confidence,
    onHand,
    capacity,
    capacityRatio: capacity > 0 ? onHand / capacity : 0,
    status,
    demand: { perDay, avg7, avg30, previousWeek, trend },
    cover: { days: daysOfCover, stockoutDate },
    levels: { safetyStock, recommendedReorderPoint, configuredReorderPoint: settings.reorderPoint, reorderPoint },
    inbound: { qty: inboundQty, requests: inboundRequests, scheduled: scheduledRequests, overdue: overdueRequests },
    restock: { needed: restockNeeded, suggestedQty, targetLevel, position, room },
    projection,
    projectedStockout,
    areas,
    fillRate,
    spoilage: { recent: spoilageRecent, earlier: spoilageEarlier, threshold, months },
    upcoming,
    shortfalls,
    overdueDistributions,
  }

  analysis.recommendations = buildRecommendations(analysis, settings, requests)
  return analysis
}

const SEVERITY_ORDER = { critical: 0, warning: 1, info: 2, success: 3 }

function buildRecommendations(a, settings, requests) {
  const items = []
  const add = (item) => items.push(item)
  const days = a.cover.days !== null ? Math.max(Math.floor(a.cover.days), 0) : null
  const dayText = (n) => `${formatNumber(n)} ${n === 1 ? 'day' : 'days'}`
  const restockAction = {
    label: `Prepare request for ${formatNumber(a.restock.suggestedQty)} sacks`,
    to: '/supply/new',
    state: { quantity: a.restock.suggestedQty },
  }

  if (a.status === 'no_data') {
    add({
      id: 'no-data',
      severity: 'info',
      title: 'No stock has been recorded yet',
      detail: 'Record the beginning inventory in Settings, then log deliveries and distributions. The forecasts start working once a few days of distributions are on file.',
      action: { label: 'Open settings', to: '/settings' },
    })
  } else if (!a.hasForecast) {
    add({
      id: 'few-records',
      severity: 'info',
      title: 'Forecasts need more distribution records',
      detail: `At least ${MIN_DEMAND_DAYS} days with recorded distributions are needed. Until then the configured reorder point of ${formatNumber(settings.reorderPoint)} sacks is used.`,
    })
  }

  if (a.status === 'critical') {
    add({
      id: 'critical-stock',
      severity: 'critical',
      title: a.onHand <= 0 ? 'The warehouse is out of stock' : 'Stock is at or below the safety level',
      detail:
        days !== null
          ? `${formatNumber(a.onHand)} sacks on hand covers about ${dayText(days)} of forecast demand. Safety stock is ${formatNumber(a.levels.safetyStock)} sacks.`
          : `${formatNumber(a.onHand)} sacks on hand.`,
      action: a.restock.needed ? restockAction : undefined,
    })
  } else if (a.status === 'low') {
    add({
      id: 'low-stock',
      severity: 'warning',
      title: 'Stock has reached the reorder point',
      detail: `${formatNumber(a.onHand)} sacks on hand against a reorder point of ${formatNumber(a.levels.reorderPoint)} sacks.${
        a.inbound.qty > 0 ? ` ${formatNumber(a.inbound.qty)} sacks are already approved or scheduled.` : ''
      }${a.projectedStockout ? ` At the forecast pace, stock runs out around ${formatDate(a.projectedStockout)}.` : ''}`,
      action: a.restock.needed ? restockAction : undefined,
    })
  }

  if (a.restock.needed && a.status === 'normal') {
    add({
      id: 'position-low',
      severity: 'info',
      title: 'Stock plus incoming deliveries is near the reorder point',
      detail: `Position is ${formatNumber(a.restock.position)} sacks (on hand plus approved deliveries). A request for ${formatNumber(a.restock.suggestedQty)} sacks keeps cover at the target level.`,
      action: restockAction,
    })
  }

  if (a.projectedStockout && a.status === 'normal') {
    add({
      id: 'projected-stockout',
      severity: 'warning',
      title: `Projected to run out on ${formatDate(a.projectedStockout)}`,
      detail: `At ${formatNumber(a.demand.perDay)} sacks per day and with the deliveries currently scheduled, stock will not last the next ${PROJECTION_DAYS} days.`,
      action: a.restock.suggestedQty > 0 ? restockAction : undefined,
    })
  }

  for (const request of a.inbound.overdue) {
    add({
      id: `overdue-${request.id}`,
      severity: 'warning',
      title: `Delivery ${request.refNo} is overdue`,
      detail: `It was scheduled for ${formatDate(request.scheduledDate)} (${formatNumber(requestQty(request))} sacks) and has not been received.`,
      action: { label: 'Receive delivery', to: `/inventory/receiving/new?requestId=${request.id}` },
    })
  }

  const needsRevision = requests.filter((r) => r.status === 'needs_revision')
  if (needsRevision.length > 0) {
    add({
      id: 'needs-revision',
      severity: 'info',
      title: `${needsRevision.length} restock ${needsRevision.length === 1 ? 'request needs' : 'requests need'} revision`,
      detail: 'NFA asked for changes. Update the request and submit it again.',
      action: { label: 'Open requests', to: '/supply' },
    })
  }

  for (const item of a.shortfalls.slice(0, 3)) {
    add({
      id: `shortfall-${item.id}`,
      severity: 'warning',
      title: `${item.areaName} on ${formatDate(item.date)} may be short`,
      detail: `${item.refNo} needs ${formatNumber(item.allocatedQty)} sacks, but projected stock falls ${formatNumber(item.shortBy)} sacks short by then.`,
      action: { label: 'Open schedule', to: `/distribution/${item.id}` },
    })
  }

  const spoilage = a.spoilage
  if (spoilage.recent.handled > 0 && spoilage.recent.rate > spoilage.threshold) {
    const change =
      spoilage.earlier.handled > 0 ? ` The previous 30 days were ${formatPercent(spoilage.earlier.rate)}.` : ''
    add({
      id: 'spoilage',
      severity: 'warning',
      title: 'Spoilage is above the limit',
      detail: `${formatNumber(spoilage.recent.spoilage)} sacks (${formatPercent(spoilage.recent.rate)}) spoiled in the last 30 days; the limit is ${formatPercent(spoilage.threshold)}.${change} Inspect storage conditions.`,
      action: { label: 'View ledger', to: '/inventory' },
    })
  }

  for (const area of a.areas.filter((x) => x.trips >= 2 && x.fillRate !== null && x.fillRate < FILL_RATE_TARGET).slice(0, 2)) {
    add({
      id: `underserved-${area.areaId}`,
      severity: 'warning',
      title: `${area.name} is receiving less than allocated`,
      detail: `Only ${formatPercent(area.fillRate, 0)} of the rice allocated over the last 30 days was released (${formatNumber(area.released)} of ${formatNumber(area.allocated)} sacks).`,
      action: { label: 'View distributions', to: '/distribution' },
    })
  }

  if (a.demand.trend !== null && Math.abs(a.demand.trend) >= 0.2 && a.hasForecast) {
    const up = a.demand.trend > 0
    add({
      id: 'demand-trend',
      severity: 'info',
      title: `Demand is ${up ? 'up' : 'down'} ${formatPercent(Math.abs(a.demand.trend), 0)} on the previous week`,
      detail: `The last 7 days averaged ${formatNumber(a.demand.avg7)} sacks per day, against ${formatNumber(a.demand.previousWeek)} the week before. Forecasts already weigh recent days more heavily.`,
    })
  }

  if (a.capacityRatio >= 0.95 && a.status !== 'no_data') {
    add({
      id: 'near-capacity',
      severity: 'info',
      title: 'The warehouse is almost full',
      detail: `Stock is ${formatPercent(a.capacityRatio, 0)} of the ${formatNumber(a.capacity)}-sack capacity. New deliveries beyond the remaining room cannot be accepted.`,
    })
  }

  if (!items.some((i) => i.severity === 'critical' || i.severity === 'warning') && a.status !== 'no_data') {
    add({
      id: 'all-clear',
      severity: 'success',
      title: 'No action needed right now',
      detail:
        days !== null
          ? `Stock covers about ${dayText(days)} of forecast demand and is above the reorder point.`
          : 'Stock is above the reorder point.',
    })
  }

  return items.sort((x, y) => SEVERITY_ORDER[x.severity] - SEVERITY_ORDER[y.severity])
}
