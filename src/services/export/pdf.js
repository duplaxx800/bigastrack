import logoUrl from '../../assets/bigastrack_logo.png'
import { saveBlob } from './download'

const BRAND = [4, 120, 87]

async function loadImage(url) {
  const response = await fetch(url)
  const blob = await response.blob()
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.readAsDataURL(blob)
  })
}

/**
 * sections: [{ heading?, columns: [{ header, key, align? }], rows: [{...}], totals? }]
 * jsPDF is loaded only when an export is requested.
 */
export async function exportPdf({ fileName, title, subtitle, generatedBy, sections, landscape = false }) {
  const [{ jsPDF }, autoTableModule, logo] = await Promise.all([import('jspdf'), import('jspdf-autotable'), loadImage(logoUrl)])
  const autoTable = autoTableModule.default || autoTableModule.autoTable

  const doc = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' })
  const width = doc.internal.pageSize.getWidth()
  const height = doc.internal.pageSize.getHeight()
  const margin = 40

  doc.addImage(logo, 'PNG', margin, 32, 30, 30)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  doc.setTextColor(15, 23, 42)
  doc.text('BigasTrack', margin + 40, 44)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(100, 116, 139)
  doc.text('Food Terminal Inc.', margin + 40, 57)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.setTextColor(15, 23, 42)
  doc.text(title, margin, 94)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(71, 85, 105)
  if (subtitle) doc.text(subtitle, margin, 110)

  let y = subtitle ? 128 : 112

  for (const section of sections) {
    if (section.heading) {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(11)
      doc.setTextColor(15, 23, 42)
      doc.text(section.heading, margin, y + 6)
      y += 14
    }

    const body = section.rows.map((row) => section.columns.map((c) => String(row[c.key] ?? '')))
    if (section.totals) body.push(section.columns.map((c) => String(section.totals[c.key] ?? '')))

    let endY = y
    autoTable(doc, {
      startY: y,
      head: [section.columns.map((c) => c.header)],
      body,
      theme: 'grid',
      margin: { left: margin, right: margin },
      styles: { fontSize: 9, cellPadding: 5, lineColor: [226, 232, 240], textColor: [30, 41, 59] },
      headStyles: { fillColor: BRAND, textColor: 255, fontStyle: 'bold' },
      columnStyles: Object.fromEntries(section.columns.map((c, i) => [i, { halign: c.align === 'right' ? 'right' : 'left' }])),
      didDrawPage: (data) => {
        endY = data.cursor?.y ?? endY
      },
      didParseCell: (data) => {
        if (section.totals && data.section === 'body' && data.row.index === body.length - 1) data.cell.styles.fontStyle = 'bold'
      },
    })
    y = (doc.lastAutoTable?.finalY ?? endY) + 24
  }

  const pages = doc.getNumberOfPages()
  const stamp = `Generated ${new Date().toLocaleString('en-PH')}${generatedBy ? ` by ${generatedBy}` : ''}`
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(100, 116, 139)
    doc.text(stamp, margin, height - 24)
    doc.text(`Page ${page} of ${pages}`, width - margin, height - 24, { align: 'right' })
  }

  saveBlob(doc.output('blob'), `${fileName}.pdf`)
}
