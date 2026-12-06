import { useMemo, useState } from 'react'
import EmptyState from './EmptyState'
import Spinner from './Spinner'
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from './icons'
import Button from './Button'

function compare(a, b) {
  if (a === b) return 0
  if (a === null || a === undefined || a === '') return 1
  if (b === null || b === undefined || b === '') return -1
  return typeof a === 'string' ? a.localeCompare(b) : a - b
}

/**
 * columns: [{ key, header, render?, align?, sortable?, sortValue?, className? }]
 */
export default function DataTable({
  columns,
  rows,
  rowKey = 'id',
  loading = false,
  pageSize = 10,
  onRowClick,
  initialSort = null,
  emptyTitle = 'No records yet',
  emptyDescription,
  emptyAction,
}) {
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState(initialSort)

  const sorted = useMemo(() => {
    if (!sort) return rows
    const column = columns.find((c) => c.key === sort.key)
    const read = column?.sortValue || ((row) => row[sort.key])
    const direction = sort.direction === 'asc' ? 1 : -1
    return [...rows].sort((a, b) => compare(read(a), read(b)) * direction)
  }, [rows, columns, sort])

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize))
  const current = Math.min(page, pageCount)
  const visible = sorted.slice((current - 1) * pageSize, current * pageSize)

  const toggleSort = (key) =>
    setSort((s) => (s?.key === key ? { key, direction: s.direction === 'asc' ? 'desc' : 'asc' } : { key, direction: 'asc' }))

  const alignClass = (align) => (align === 'right' ? 'text-right tabular-nums' : 'text-left')

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-xs text-slate-600">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={sort?.key === column.key ? (sort.direction === 'asc' ? 'ascending' : 'descending') : undefined}
                  className={`whitespace-nowrap px-4 py-2.5 font-medium ${alignClass(column.align)} ${column.className || ''}`}
                >
                  {column.sortable ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(column.key)}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      {column.header}
                      {sort?.key === column.key &&
                        (sort.direction === 'asc' ? (
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        ))}
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visible.map((row) => (
              <tr
                key={row[rowKey]}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                onKeyDown={onRowClick ? (event) => event.key === 'Enter' && onRowClick(row) : undefined}
                tabIndex={onRowClick ? 0 : undefined}
                className={onRowClick ? 'cursor-pointer hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none' : undefined}
              >
                {columns.map((column) => (
                  <td key={column.key} className={`px-4 py-3 text-slate-700 ${alignClass(column.align)} ${column.className || ''}`}>
                    {column.render ? column.render(row) : row[column.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {loading && (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      )}
      {!loading && rows.length === 0 && <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />}

      {!loading && sorted.length > pageSize && (
        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm text-slate-500">
          <span>
            {(current - 1) * pageSize + 1}–{Math.min(current * pageSize, sorted.length)} of {sorted.length}
          </span>
          <div className="flex items-center gap-1">
            <Button variant="secondary" size="sm" icon={ChevronLeft} onClick={() => setPage(current - 1)} disabled={current === 1} aria-label="Previous page" />
            <span className="px-2">
              Page {current} of {pageCount}
            </span>
            <Button variant="secondary" size="sm" icon={ChevronRight} onClick={() => setPage(current + 1)} disabled={current === pageCount} aria-label="Next page" />
          </div>
        </div>
      )}
    </div>
  )
}
