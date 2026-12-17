import type { Product } from "./catalog"

type Receipt = { id: string; date: string; quantity: number }
type Identity = { productId?: string; name: string }
type Prices = { price: number; cost: number | null }

export type Item = Identity &
  Prices & {
    id: string
    checked?: boolean
    opening: number | null
    remaining: number | null
    damaged: number
    receipts: Receipt[]
    source?: {
      month: string
      rowId: string
      remaining: number | null
      manual?: boolean
    }
    previousPrices?: Prices
    newProduct?: boolean
    discontinued?: boolean
  }

export const settlementFields = [
  { key: "deposit", label: "Setor Umi" },
  { key: "credit", label: "Bon Umi" },
  { key: "expenses", label: "Pengeluaran" },
  { key: "remaining", label: "Sisa Pendapatan" },
] as const

// Store whole rupiah as decimal strings so JSON preserves precision.
export type Settlement = Partial<
  Record<(typeof settlementFields)[number]["key"], string>
> & { extras?: { name: string; amount: string }[] }

export type Report = {
  cashier: string
  date: string
  items: Item[]
  settlement?: Settlement
  removed?: Identity[]
}

export type SourceReport = { month: string; sheet: Report; revision: number }
export type Candidate = Omit<Item, "id"> & { removed: boolean }

export function newId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) =>
    part.toString(16).padStart(8, "0")
  ).join("")
}

export function isReportMonth(value: string) {
  return /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

export function monthLabel(month: string) {
  if (!isReportMonth(month)) return "—"
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(month + "-01T00:00:00Z"))
}

export function previousMonth(month: string) {
  if (!isReportMonth(month)) return ""
  const date = new Date(month + "-01T00:00:00Z")
  date.setUTCMonth(date.getUTCMonth() - 1)
  return date.toISOString().slice(0, 7)
}

export function stock(item: Item) {
  const available =
    item.opening === null
      ? null
      : item.receipts.reduce(
          (sum, receipt) => sum + receipt.quantity,
          item.opening
        )
  const invalid =
    available !== null && item.damaged + (item.remaining ?? 0) > available
  const sold =
    available === null || item.remaining === null || invalid
      ? null
      : available - item.damaged - item.remaining
  const sales = sold === null ? null : BigInt(sold) * BigInt(item.price)
  const purchaseCost =
    sold === null || item.cost == null ? null : BigInt(sold) * BigInt(item.cost)
  return { available, invalid, sold, sales, purchaseCost }
}

export function salesSummary(items: Item[]) {
  let total = BigInt(0)
  let totalCost = BigInt(0)
  let excluded = 0
  let missingCost = 0
  for (const item of items) {
    const { sales, purchaseCost } = stock(item)
    if (sales === null) {
      excluded++
      continue
    }
    total += sales
    if (purchaseCost === null) missingCost++
    else totalCost += purchaseCost
  }
  return { total, totalCost, excluded, missingCost }
}

function parseAmount(value: string) {
  return /^(?:[0-9]+|[0-9]{1,3}(?:\.[0-9]{3})+)$/.test(value)
    ? BigInt(value.replaceAll(".", "")).toString()
    : null
}

export function parseSettlement(draft: Settlement): Settlement | null {
  const values: Settlement = {}
  for (const { key } of settlementFields) {
    const value = draft[key]?.trim()
    if (!value) continue
    const amount = parseAmount(value)
    if (amount === null) return null
    values[key] = amount
  }
  for (const row of draft.extras ?? []) {
    const name = row.name.trim()
    const value = row.amount.trim()
    if (!name && !value) continue
    const amount = parseAmount(value)
    if (!name || amount === null) return null
    values.extras ??= []
    values.extras.push({ name, amount })
  }
  return values
}

export function settlementSummary(totalSales: bigint, values: Settlement = {}) {
  const base = settlementFields.reduce(
    (sum, { key }) => sum + BigInt(values[key] ?? "0"),
    BigInt(0)
  )
  const total = (values.extras ?? []).reduce(
    (sum, row) => sum + BigInt(row.amount),
    base
  )
  return { total, difference: totalSales - total }
}

function closing(item: Item) {
  if (!item.checked || stock(item).sold === null) return null
  return item.remaining
}

// Older reports can contain rows created before product IDs were recorded.
export function sameProduct(a: Identity, b: Identity) {
  if (a.productId && b.productId) return a.productId === b.productId
  return (
    a.name.trim().toLocaleLowerCase("id") ===
    b.name.trim().toLocaleLowerCase("id")
  )
}

export function removeFromReport(report: Report, item: Item): Report {
  return {
    ...report,
    items: report.items.filter((row) => row.id !== item.id),
    removed: [
      ...(report.removed ?? []).filter((row) => !sameProduct(row, item)),
      { productId: item.productId, name: item.name },
    ],
  }
}

export function copyPlan(
  report: Report,
  products: Product[],
  source: SourceReport | null
) {
  const prior = source?.sheet.items ?? []
  const matched = new Set<string>()
  const candidates: Candidate[] = []
  const skipped: string[] = []

  function add(identity: Identity & Prices, old?: Item) {
    if (report.items.some((item) => sameProduct(item, identity))) {
      skipped.push(identity.name)
      return
    }
    const opening = old ? closing(old) : null
    const row: Candidate = {
      ...identity,
      opening,
      remaining: null,
      checked: false,
      damaged: 0,
      receipts: [],
      removed:
        report.removed?.some((item) => sameProduct(item, identity)) ?? false,
    }
    if (old && source) {
      row.source = { month: source.month, rowId: old.id, remaining: opening }
      if (old.price !== row.price || old.cost !== row.cost) {
        row.previousPrices = { price: old.price, cost: old.cost }
      }
    } else if (source) row.newProduct = true
    candidates.push(row)
    return row
  }

  for (const product of products) {
    const identity = {
      productId: product.id,
      name: product.name,
      price: product.sale_price,
      cost: product.cost_price,
    }
    const old =
      prior.find((item) => item.productId === product.id) ??
      prior.find((item) => !item.productId && sameProduct(item, identity))
    if (old) matched.add(old.id)
    add(identity, old)
  }

  for (const old of prior) {
    if (matched.has(old.id) || closing(old) === 0) continue
    if (candidates.some((row) => sameProduct(row, old))) continue
    const row = add(
      {
        productId: old.productId,
        name: old.name,
        price: old.price,
        cost: old.cost,
      },
      old
    )
    if (row) row.discontinued = true
  }
  return { candidates, skipped }
}

export function appendItems(report: Report, rows: Candidate[]): Report {
  const items = [...report.items]
  let removed = report.removed
  for (const candidate of rows) {
    if (items.some((item) => sameProduct(item, candidate))) continue
    const { removed: restored, ...row } = candidate
    if (restored) removed = removed?.filter((item) => !sameProduct(item, row))
    items.push({ ...row, id: newId() })
  }
  return { ...report, items, removed }
}

export function openingSource(item: Item, opening: number | null) {
  if (!item.source || item.opening === opening) return item.source
  return { ...item.source, manual: true }
}

export function stockChanges(report: Report, sources: SourceReport[]) {
  return report.items.flatMap((item) => {
    const source = item.source
    if (!source) return []
    const sheet = sources.find((row) => row.month === source.month)?.sheet
    if (!sheet) return []
    const original =
      sheet.items.find((row) => row.id === source.rowId) ??
      sheet.items.find((row) => sameProduct(row, item))
    const remaining = original ? closing(original) : null
    if (remaining === source.remaining || remaining === item.opening) return []
    return [{ item, source, remaining }]
  })
}

export function updateOpening(item: Item, remaining: number): Item {
  if (!item.source || item.source.manual) return item
  return {
    ...item,
    opening: remaining,
    checked: false,
    source: { ...item.source, remaining },
  }
}

const currency = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
})

export function amount(value: number | bigint | null) {
  return value === null ? "—" : currency.format(value)
}
