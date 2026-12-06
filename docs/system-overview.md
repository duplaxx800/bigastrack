# BigasTrack system overview

## Purpose

A centralized monitoring and decision-support tool for FTI personnel. It tracks rice from the request to NFA, through receiving and storage, to distribution in each area. Supply, inventory and distribution are the three main components.

## How the system follows the FTI process

| Process step (flowchart and guide) | Where it happens in BigasTrack |
| --- | --- |
| 1. Determine the required supply | Decision support, Restock advisor |
| 2. Submit the request to NFA | Restock requests, Submit to NFA |
| 3-4. NFA reviews; approved or revise | Record NFA approval, or Request revision, then Edit and resubmit |
| 5. Confirm allocation and schedule | Confirm delivery schedule |
| 6-7. Withdraw, transport, receive | Receiving, Receive delivery |
| 8-10. Check documents, seals, quantity and quality; accept or record the problem | Inspection checks, then Accept or Hold as a discrepancy; resolve later |
| 11-14. Receiving report, delivery details, inventory update, storage | Receiving report, ledger entry and stock total, written together when a delivery is accepted |
| 15. Check available inventory | Stock check on every schedule |
| 16-18. Sales allocation, coordinate with barangay or LGU, prepare rice | Distribution schedule, Record barangay or LGU notice, Mark rice as prepared |
| 19-29. Beneficiary registration, payment and release | Out of scope. The quantity released is recorded as a total per schedule |
| 30-31. Update inventory, generate the inventory report | Record release deducts stock; Reports, Inventory |

## Business rules

- Stock never goes below zero. A release larger than the stock on hand is refused.
- Deliveries cannot take stock above warehouse capacity.
- Stock rises only when a delivery is accepted, and falls only when a release, spoilage, allocation or adjustment is recorded.
- Ending inventory equals beginning inventory plus deliveries, minus distributed rice, other allocations and spoilage, plus net adjustments.
- Ledger entries cannot be edited or deleted. Corrections are new adjustment entries.

## Roles

| Capability | Administrator | Inventory staff | Distribution staff |
| --- | --- | --- | --- |
| View dashboard, decision support, reports | Yes | Yes | Yes |
| Restock requests | Manage | Manage | View |
| Receiving, spoilage, allocations, adjustments | Manage | Manage | View |
| Distribution schedules and releases | Manage | View | Manage |
| Users, settings, areas, beginning inventory | Manage | No | No |

## Data model (Cloud Firestore)

| Collection | Contents |
| --- | --- |
| `users/{uid}` | name, email, role, active |
| `settings/main` | capacity, sack weight, reorder point, lead time, safety days, cover days, spoilage limit |
| `areas/{id}` | name, active |
| `stock/summary` | onHand, lastMovementId. Read by the dashboard instead of summing the ledger |
| `stockMovements/{id}` | type, delta, quantity, date, balanceAfter, reference, area, reason, recorded by. Append-only |
| `dailyStats/{date}` | received, distributed, allocated, spoilage, adjustment, and per-area released and allocated totals. Feeds reports and forecasts |
| `restockRequests/{id}` | reference, quantities, dates, NFA reference, status, history |
| `deliveries/{id}` | reference, request, expected and counted quantity, inspection checks, status |
| `distributions/{id}` | reference, area, date, allocated and released quantity, status, history |
| `counters/{prefix-year}` | Sequence numbers for RR, RCV and DST references |

Every stock change runs as one Firestore transaction that writes the ledger entry, the stock total and the day's totals together. The security rules require that the stock total moves by exactly the amount of the ledger entry.

Reference formats: restock requests `RR-2026-0001`, receiving reports `RCV-2026-0001`, distributions `DST-2026-0001`.

## Decision support method

All figures come from `src/utils/dss.js`, which is plain JavaScript with no dependencies.

| Figure | Calculation |
| --- | --- |
| Forecast daily demand | 0.6 × average of the last 7 calendar days + 0.4 × average of the last 30. Needs at least 3 days with distributions |
| Days of stock | Stock on hand ÷ forecast daily demand |
| Safety stock | Forecast demand × safety days |
| Reorder point | The larger of the configured value and (forecast demand × lead time + safety stock), capped at capacity |
| Stock status | Critical at or below safety stock; Low at or below the reorder point; otherwise Normal |
| Suggested request | Target level − (stock on hand + approved deliveries), where target level = forecast demand × (lead time + cover days) + safety stock, capped at capacity and at the room left in the warehouse |
| 14-day outlook | Stock minus forecast demand each day, plus deliveries that have a scheduled date |
| Schedule check | Stock + deliveries due by the schedule date − earlier open allocations |
| Spoilage rate | Spoilage ÷ (stock at the start of the period + deliveries received) |
| Released vs allocated | Sacks released ÷ sacks allocated on completed distributions |

Recommendations are generated from these figures: reorder warnings, projected stockout, overdue deliveries, schedules that may be short, spoilage above the limit, areas receiving less than allocated, demand shifts and a nearly full warehouse.

Confidence is shown as low, medium or high depending on how many days of records exist (under 14, 14 to 44, 45 or more).

## Default settings

These are starting values. FTI should replace them with its own figures in Settings.

| Setting | Default |
| --- | --- |
| Warehouse capacity | 5,000 sacks |
| Weight of one sack | 50 kg |
| Reorder point | 1,000 sacks |
| Delivery lead time | 5 days |
| Safety stock | 2 days of demand |
| Target cover after delivery | 7 days |
| Spoilage limit | 1% of rice handled |
