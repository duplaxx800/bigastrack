import { useMemo, useState } from 'react'
import Button from './Button'
import EmptyState from './EmptyState'
import Spinner from './Spinner'
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from './icons'

function compare(a, b) {
  if (a === b) return 0
  if (a === null || a === undefined || a === '') return 1
  if (b === null || b === undefined || b === '') return -1
  return typeof a === 'string' ? a.localeCompare(b) : a - b
}

const renderCell = (column, row) => (column.render ? column.render(row) : row[column.key])

const isEmpty = (value) => value === null || value === undefined || value === ''

/**
 * columns: [{ key, header, render?, align?, sortable?, sortValue?, className?, hideOnMobile? }]
 *
 * From the md breakpoint up the rows are shown as a table. On phones each row becomes a
 * compact card: the first column is the title, columns without a header (row actions)
 * go to the bottom, and the rest are label and value pairs.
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

  const [titleColumn, ...otherColumns] = columns
  const detailColumns = otherColumns.filter((c) => c.header && !c.hideOnMobile)
  const actionColumns = otherColumns.filter((c) => !c.header)

  const rowProps = (row) =>
    onRowClick
      ? {
          onClick: () => onRowClick(row),
          onKeyDown: (event) => event.key === 'Enter' && onRowClick(row),
          tabIndex: 0,
        }
      : {}

  return (
    <div>
      <div className="hidden overflow-x-auto md:block">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-300 text-xs text-slate-800">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={sort?.key === column.key ? (sort.direction === 'asc' ? 'ascending' : 'descending') : undefined}
                  className={`whitespace-nowrap px-4 py-2.5 font-semibold ${alignClass(column.align)} ${column.className || ''}`}
                >
                  {column.sortable ? (
                    <button type="button" onClick={() => toggleSort(column.key)} className="inline-flex items-center gap-1 hover:text-slate-900">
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
          <tbody className="divide-y divide-slate-200">
            {visible.map((row) => (
              <tr
                key={row[rowKey]}
                {...rowProps(row)}
                className={`odd:bg-white even:bg-slate-200 ${onRowClick ? 'cursor-pointer hover:bg-emerald-100 focus-visible:bg-emerald-100 focus-visible:outline-none' : ''}`}
              >
                {columns.map((column) => (
                  <td key={column.key} className={`px-4 py-3 text-slate-700 ${alignClass(column.align)} ${column.className || ''}`}>
                    {renderCell(column, row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-slate-200 md:hidden">
        {visible.map((row) => (
          <li
            key={row[rowKey]}
            {...rowProps(row)}
            className={`px-4 py-3.5 odd:bg-white even:bg-slate-200 ${onRowClick ? 'cursor-pointer active:bg-emerald-100 focus-visible:bg-emerald-100 focus-visible:outline-none' : ''}`}
          >
            <div className="font-medium text-slate-900">{renderCell(titleColumn, row)}</div>
            {detailColumns.length > 0 && (
              <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                {detailColumns.map((column) => {
                  const value = renderCell(column, row)
                  return (
                    <div key={column.key} className="min-w-0">
                      <dt className="text-xs text-slate-500">{column.header}</dt>
                      <dd className="mt-0.5 break-words text-slate-800">{isEmpty(value) ? '—' : value}</dd>
                    </div>
                  )
                })}
              </dl>
            )}
            {actionColumns.length > 0 && (
              <div className="mt-3 flex justify-end gap-2">
                {actionColumns.map((column) => (
                  <span key={column.key}>{renderCell(column, row)}</span>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>

      {loading && (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      )}
      {!loading && rows.length === 0 && <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />}

      {!loading && sorted.length > pageSize && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-3 text-sm text-slate-500">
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
