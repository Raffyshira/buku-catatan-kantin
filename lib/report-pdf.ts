import { jsPDF } from "jspdf"
import { reportPages, rowsPerPage } from "./report-order"
import {
  monthLabel,
  salesSummary,
  settlementFields,
  settlementSummary,
  stock,
  type Item,
  type SourceReport,
} from "./monthly-report"

type Sheet = Pick<SourceReport, "month" | "sheet">
type Alignment = "left" | "center" | "right"

// F4 landscape, in points. Column boundaries follow the Word form.
const page = { width: 936, height: 610 }
const edges = [37, 71, 225, 320, 488, 534, 585, 688, 777, 899]
const headings = [
  "NO",
  "NAMA BARANG",
  "HARGA",
  "STOCK AWAL",
  "SISA",
  "LAKU",
  "TOTAL LAKU",
  "BELI",
  "TOTAL BELI",
]
const rowHeight = 16
const numbers = new Intl.NumberFormat("id-ID")

function money(value: number | bigint | null) {
  return value == null ? "—" : "Rp. " + numbers.format(value)
}

function reportDate({ month, sheet }: Sheet) {
  const date = sheet.date
    ? sheet.date.split("-").reverse().join("/") + "  /  "
    : ""
  return date + monthLabel(month)
}

function text(
  doc: jsPDF,
  value: string,
  left: number,
  right: number,
  y: number,
  align: Alignment = "left",
  size = 10,
  bold = false
) {
  const width = right - left - 10
  // The built-in PDF font cannot encode every character in a name.
  if (/[^\u0020-\u007e\u00a0-\u00ff—]/u.test(value)) {
    const canvas = document.createElement("canvas")
    const height = size * 1.5
    canvas.width = width * 4
    canvas.height = height * 4
    const context = canvas.getContext("2d")
    if (!context) throw new Error("Nama tidak dapat dicetak.")
    context.scale(4, 4)
    context.font = `${size}px sans-serif`
    context.textBaseline = "middle"
    context.fillText(value, 0, height / 2, width)
    doc.addImage(canvas, "PNG", left + 5, y - height / 2, width, height)
    return
  }
  doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(size)
  const x =
    align === "right"
      ? right - 5
      : align === "center"
        ? (left + right) / 2
        : left + 5
  const measured = doc.getTextWidth(value)
  if (measured > width) doc.setFontSize((size * width) / measured)
  doc.text(value, x, y, { align, baseline: "middle" })
}

function gridRow(
  doc: jsPDF,
  boundaries: number[],
  top: number,
  height: number
) {
  doc.line(boundaries[0], top, boundaries[boundaries.length - 1], top)
  for (const x of boundaries) doc.line(x, top, x, top + height)
}

function price(doc: jsPDF, column: number, value: number | null, y: number) {
  if (value != null) text(doc, "Rp.", edges[column], edges[column] + 27, y)
  text(
    doc,
    value == null ? "—" : numbers.format(value),
    edges[column] + 23,
    edges[column + 1],
    y,
    "right"
  )
}

function stockText(item: Item, available: number | null) {
  const received = item.receipts.reduce((sum, entry) => sum + entry.quantity, 0)
  const opening = item.opening ?? "—"
  if (!item.damaged) return `${opening} + ${received} = ${available ?? "—"}`

  const addition = received ? ` + ${received}` : ""
  const usable = available === null ? "—" : available - item.damaged
  return `${opening}${addition} - ${item.damaged} cacat = ${usable}`
}

function itemPage(
  doc: jsPDF,
  report: Sheet,
  items: Item[],
  offset: number,
  pageNumber: number
) {
  const { sheet } = report
  text(doc, "HALAMAN " + pageNumber, edges[0], edges[4], 58, "center", 12, true)
  text(doc, "KASIR", edges[4], edges[5], 47)
  text(doc, "TGL", edges[4], edges[5], 67)
  text(doc, ": " + (sheet.cashier || "—"), edges[5], edges[9], 47)
  text(doc, ": " + reportDate(report), edges[5], edges[9], 67)
  gridRow(doc, edges, 78, 30)
  headings.forEach((label, index) =>
    text(doc, label, edges[index], edges[index + 1], 93, "center", 11, true)
  )

  let used = 0
  let count = 0
  while (used < rowsPerPage) {
    const item = items[offset + count]
    if (!item) break
    doc.setFont("helvetica", "normal").setFontSize(10)
    const lines: string[] = doc.splitTextToSize(
      item.name,
      edges[2] - edges[1] - 12
    )
    const slots = Math.max(1, lines.length)
    if (used + slots > rowsPerPage) break
    const top = 108 + used * rowHeight
    const height = slots * rowHeight
    const y = top + height / 2
    gridRow(doc, edges, top, height)
    const { available, sold, sales, purchaseCost } = stock(item)
    text(doc, String(count + 1), edges[0], edges[1], y, "center")
    lines.forEach((line, i) =>
      text(doc, line, edges[1], edges[2], top + (i + 0.5) * rowHeight)
    )
    price(doc, 2, item.price, y)
    text(doc, stockText(item, available), edges[3], edges[4], y, "center")
    text(doc, String(item.remaining ?? "—"), edges[4], edges[5], y, "center")
    text(doc, String(sold ?? "—"), edges[5], edges[6], y, "center")
    text(doc, money(sales), edges[6], edges[7], y, "right")
    price(doc, 7, item.cost, y)
    text(doc, money(purchaseCost), edges[8], edges[9], y, "right")
    used += slots
    count++
  }
  if (!count && items.length) throw new Error("Nama barang terlalu panjang.")
  for (; used < rowsPerPage; used++)
    gridRow(doc, edges, 108 + used * rowHeight, rowHeight)

  const subtotal = salesSummary(items.slice(offset, offset + count))
  const bottom = 108 + rowsPerPage * rowHeight
  const footer = [edges[0], ...edges.slice(2)]
  gridRow(doc, footer, bottom, 23)
  gridRow(doc, footer, bottom + 23, 23)
  doc.line(edges[0], bottom + 46, edges[9], bottom + 46)
  text(doc, "TOTAL BELI", edges[0], edges[2], bottom + 11.5, "center", 11, true)
  text(
    doc,
    money(subtotal.totalCost),
    edges[8],
    edges[9],
    bottom + 11.5,
    "right",
    10,
    true
  )
  text(doc, "TOTAL LAKU", edges[0], edges[2], bottom + 34.5, "center", 11, true)
  text(
    doc,
    money(subtotal.total),
    edges[6],
    edges[7],
    bottom + 34.5,
    "right",
    10,
    true
  )
  return count
}

function summaryPage(doc: jsPDF, report: Sheet) {
  const { sheet } = report
  const totals = salesSummary(sheet.items)
  const columns = [45, 257, 468, 680, 891]
  const settlement = settlementSummary(totals.total, sheet.settlement)
  const rows: [string, bigint | null][] = [
    ["TOTAL BELI", totals.totalCost],
    ["TOTAL JUAL", totals.total],
    ["", null],
    ["", null],
    ...settlementFields.map(({ key, label }): [string, bigint] => [
      label.toLocaleUpperCase("id"),
      BigInt(sheet.settlement?.[key] ?? "0"),
    ]),
    ...(sheet.settlement?.extras ?? []).map(
      ({ name, amount }): [string, bigint] => [name, BigInt(amount)]
    ),
    ["TOTAL SETORAN", settlement.total],
    ["SELISIH", settlement.difference],
  ]
  // Keep the two closing rows together and allow at least 25 pt per row.
  const pages = Math.ceil(rows.length / 15)
  const height = Math.min(37.5, 375 / Math.ceil(rows.length / pages))
  for (let pageIndex = 0; pageIndex < pages; pageIndex++) {
    if (pageIndex) doc.addPage()
    text(doc, "TANGGAL : " + reportDate(report), 45, 468, 48, "left", 12)
    text(doc, "NAMA TOKO :", 468, 891, 48, "left", 12)
    if (pages > 1)
      text(doc, `Rekap ${pageIndex + 1}/${pages}`, 680, 891, 48, "right")
    const start = Math.floor((pageIndex * rows.length) / pages)
    const end = Math.floor(((pageIndex + 1) * rows.length) / pages)
    rows.slice(start, end).forEach(([label, value], index) => {
      const top = 60 + index * height
      gridRow(doc, columns, top, height)
      if (value === null) return
      const y = top + height / 2
      text(doc, label, 45, 257, y, "left", 12)
      text(doc, money(value), 257, 468, y, "right", 12, true)
    })
    const bottom = 60 + (end - start) * height
    doc.line(45, bottom, 891, bottom)
  }
  if (totals.excluded)
    text(
      doc,
      `${totals.excluded} barang belum dihitung karena stok belum lengkap atau tidak valid.`,
      45,
      891,
      457
    )
  if (totals.missingCost)
    text(
      doc,
      `${totals.missingCost} barang belum masuk total beli karena harga beli belum diisi.`,
      45,
      891,
      474
    )
}

export function createReportPdf(reports: Sheet[]) {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "pt",
    format: [page.width, page.height],
    compress: true,
  })
  doc.setProperties({ title: "Laporan Penjualan" })
  doc.setLineWidth(0.65)
  for (const [index, report] of reports.entries()) {
    const pages = reportPages(report.sheet.items)
    if (!pages.length) pages.push([])
    let pageNumber = 0
    for (const items of pages) {
      let offset = 0
      do {
        if (index || pageNumber) doc.addPage()
        offset += itemPage(doc, report, items, offset, ++pageNumber)
      } while (offset < items.length)
    }
    doc.addPage()
    summaryPage(doc, report)
  }
  return doc
}
