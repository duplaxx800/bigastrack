import { saveBlob } from './download'

const BRAND = 'FF047857'
const BORDER = { style: 'thin', color: { argb: 'FFE2E8F0' } }

/**
 * sheets: [{ name, title, subtitle?, columns: [{ header, key, width?, numeric? }], rows: [{...}], totals? }]
 * ExcelJS is loaded only when an export is requested, to keep the app bundle small.
 */
export async function exportExcel({ fileName, sheets }) {
  const ExcelJS = (await import('exceljs')).default
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'BigasTrack'
  workbook.created = new Date()

  for (const sheet of sheets) {
    const worksheet = workbook.addWorksheet(sheet.name.slice(0, 31))
    worksheet.addRow([sheet.title]).font = { bold: true, size: 14 }
    if (sheet.subtitle) worksheet.addRow([sheet.subtitle]).font = { color: { argb: 'FF64748B' } }
    worksheet.addRow([])

    const header = worksheet.addRow(sheet.columns.map((c) => c.header))
    header.eachCell((cell, index) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND } }
      cell.alignment = { vertical: 'middle', horizontal: sheet.columns[index - 1].numeric ? 'right' : 'left' }
    })

    const body = [...sheet.rows, ...(sheet.totals ? [sheet.totals] : [])]
    body.forEach((row, rowIndex) => {
      const excelRow = worksheet.addRow(sheet.columns.map((c) => row[c.key] ?? ''))
      const isTotal = sheet.totals && rowIndex === body.length - 1
      excelRow.eachCell((cell, index) => {
        const column = sheet.columns[index - 1]
        cell.border = { top: BORDER, left: BORDER, bottom: BORDER, right: BORDER }
        if (column.numeric) {
          cell.numFmt = column.format || '#,##0'
          cell.alignment = { horizontal: 'right' }
        }
        if (isTotal) cell.font = { bold: true }
      })
    })

    sheet.columns.forEach((column, index) => {
      worksheet.getColumn(index + 1).width = column.width || 16
    })
    worksheet.views = [{ state: 'frozen', ySplit: header.number }]
  }

  const buffer = await workbook.xlsx.writeBuffer()
  saveBlob(
    new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `${fileName}.xlsx`,
  )
}
