import assert from "node:assert/strict"
import test from "node:test"
import {
  appendItems,
  copyPlan,
  isReportMonth,
  monthLabel,
  openingSource,
  parseSettlement,
  previousMonth,
  removeFromReport,
  salesSummary,
  settlementSummary,
  stock,
  stockChanges,
  updateOpening,
} from "../lib/monthly-report.ts"

test("only complete report months can be selected and formatted", () => {
  for (const value of [
    "",
    "2",
    "2026-",
    "2026-1",
    "2026-00",
    "2026-13",
    "0000-01",
    "20260-12",
    "12/2026",
  ]) {
    assert.equal(isReportMonth(value), false)
    assert.equal(monthLabel(value), "—")
    assert.equal(previousMonth(value), "")
  }
  assert.equal(isReportMonth("2026-12"), true)
  assert.equal(monthLabel("2026-12"), "Desember 2026")
  assert.equal(monthLabel(previousMonth("2027-01")), "Desember 2026")
})

const report = { cashier: "Ayu", date: "2027-01-01", items: [] }
const product = { id: "a", name: "Air", sale_price: 5000, cost_price: 3500 }
const old = {
  id: "r1",
  productId: "a",
  name: "Air lama",
  price: 4000,
  cost: 3000,
  opening: 20,
  remaining: 15,
  checked: true,
  damaged: 1,
  receipts: [{ id: "x", date: "2026-12-22", quantity: 5 }],
}
function source(...items) {
  return {
    month: "2026-12",
    revision: 3,
    sheet: { cashier: "Ira", date: "", items },
  }
}

test("monthly sales sum every page using each row's recorded price and valid stock", () => {
  const rows = Array.from({ length: 25 }, () => old)
  rows.push(
    { ...old, price: 5000, opening: 0, remaining: 1, checked: false },
    { ...old, remaining: 24 },
    { ...old, opening: null },
    { ...old, remaining: null },
    { ...old, remaining: 25 }
  )
  assert.deepEqual(salesSummary(rows), {
    total: 915000n,
    totalCost: 684000n,
    excluded: 3,
    missingCost: 0,
  })
  assert.deepEqual(salesSummary([]), {
    total: 0n,
    totalCost: 0n,
    excluded: 0,
    missingCost: 0,
  })
})

test("missing costs only exclude purchases and a zero cost is valid", () => {
  const rows = [old, { ...old, cost: null }, { ...old, cost: 0 }]
  assert.equal(stock(rows[1]).purchaseCost, null)
  assert.equal(stock(rows[2]).purchaseCost, 0n)
  assert.deepEqual(salesSummary(rows), {
    total: 108000n,
    totalCost: 27000n,
    excluded: 0,
    missingCost: 1,
  })
})

test("sales retain exact rupiah at the maximum price and stock", () => {
  const row = {
    ...old,
    price: 999999999,
    cost: 999999999,
    opening: 999999999,
    remaining: 0,
    damaged: 0,
    receipts: [],
  }
  assert.equal(salesSummary([row]).total, 999999998000000001n)
  assert.equal(salesSummary([row]).totalCost, 999999998000000001n)
})

test("carry checked closing stock into January, with new prices and reset activity", () => {
  assert.equal(previousMonth("2027-01"), "2026-12")
  const prior = source(old)
  const snapshot = structuredClone(prior)
  const plan = copyPlan(report, [product], prior)
  const next = appendItems(report, plan.candidates)
  const [row] = next.items
  assert.equal(next.cashier, report.cashier)
  assert.equal(next.date, report.date)
  assert.notEqual(row.id, old.id)
  assert.equal(row.name, product.name)
  assert.equal(row.price, 5000)
  assert.equal(row.cost, 3500)
  assert.deepEqual(row.previousPrices, { price: 4000, cost: 3000 })
  assert.equal(row.opening, 15)
  assert.equal(row.remaining, null)
  assert.equal(row.checked, false)
  assert.equal(row.damaged, 0)
  assert.deepEqual(row.receipts, [])
  assert.deepEqual(prior, snapshot)
  assert.deepEqual(report.items, [])
})

test("zero is known, missing openings exclude sales even with receipts", () => {
  const plan = (prior) => copyPlan(report, [product], prior).candidates[0]
  assert.equal(plan(source({ ...old, remaining: 0 })).opening, 0)
  assert.equal(plan(source({ ...old, checked: false })).opening, null)
  assert.equal(plan(source({ ...old, remaining: 99 })).opening, null)
  assert.equal(plan(source()).newProduct, true)
  assert.equal(plan(null).opening, null)
  assert.equal(stock({ ...old, opening: null, remaining: 1 }).sold, null)
  assert.equal(stock({ ...old, opening: 0, remaining: 1 }).sold, 3)
})

test("merge skips existing and legacy rows, remembers deletions and permits explicit restoration", () => {
  const partial = {
    ...report,
    items: [{ ...old, productId: undefined, name: " AIR " }],
  }
  const prior = source(old)
  assert.deepEqual(copyPlan(partial, [product], prior).skipped, ["Air"])
  const deleted = removeFromReport(partial, partial.items[0])
  const plan = copyPlan(deleted, [product], prior)
  assert.equal(plan.candidates[0].removed, true)
  const restored = appendItems(deleted, plan.candidates)
  assert.deepEqual(restored.removed, [])
  assert.equal(restored.items.length, 1)
  assert.deepEqual(appendItems(restored, plan.candidates), restored)
  assert.deepEqual(copyPlan(restored, [product], prior).candidates, [])
})

test("discontinued stock uses last recorded prices until verified depletion", () => {
  const [row] = copyPlan(report, [], source(old)).candidates
  assert.equal(row.discontinued, true)
  assert.equal(row.opening, 15)
  assert.equal(row.price, old.price)
  assert.equal(row.cost, old.cost)
  assert.equal(
    copyPlan(report, [], source({ ...old, remaining: 0 })).candidates.length,
    0
  )
})

test("a change in the actual source month can be accepted once, manual edits stay protected", () => {
  const copied = appendItems(
    report,
    copyPlan(report, [product], source(old)).candidates
  )
  const [item] = copied.items
  const revised = source({ ...old, remaining: 12 })
  assert.equal(
    stockChanges(copied, [{ ...revised, month: "2026-11" }]).length,
    0
  )
  assert.equal(stockChanges(copied, [revised])[0].remaining, 12)
  const updated = updateOpening({ ...item, checked: true }, 12)
  assert.equal(updated.checked, false)
  assert.equal(updated.opening, 12)
  assert.equal(
    stockChanges({ ...report, items: [updated] }, [revised]).length,
    0
  )
  const manual = { ...item, opening: 13, source: openingSource(item, 13) }
  assert.equal(
    stockChanges({ ...report, items: [manual] }, [revised])[0].source.manual,
    true
  )
  assert.equal(updateOpening(manual, 12).opening, 13)
})

test("settlement includes the manually entered remainder and subtracts all four amounts from sales", () => {
  const values = parseSettlement({
    deposit: "100.000",
    credit: "20000",
    expenses: "5000",
    remaining: "10000",
  })
  assert.equal(values.deposit, "100000")
  assert.deepEqual(settlementSummary(150000n, values), {
    total: 135000n,
    difference: 15000n,
  })
  assert.equal(settlementSummary(135000n, values).difference, 0n)
  assert.equal(settlementSummary(120000n, values).difference, -15000n)
})

test("older sheets and empty amounts default to zero, and new months do not copy settlements", () => {
  assert.deepEqual(settlementSummary(150000n), {
    total: 0n,
    difference: 150000n,
  })
  const settlement = parseSettlement({
    deposit: "",
    credit: "0",
    expenses: "9007199254740993",
  })
  const sheet = JSON.parse(
    JSON.stringify({ ...report, settlement, items: [old] })
  )
  assert.equal(
    settlementSummary(9007199254740994n, sheet.settlement).difference,
    1n
  )
  const plan = copyPlan(report, [product], {
    month: "2026-12",
    sheet,
    revision: 1,
  })
  assert.equal(appendItems(report, plan.candidates).settlement, undefined)
  assert.deepEqual(appendItems(sheet, []).settlement, settlement)
})

test("invalid rupiah entries cannot silently change settlement totals", () => {
  for (const value of ["-100", "1.5", "1,000", "1e5", "1.00.000", "abc"]) {
    assert.equal(parseSettlement({ deposit: value }), null)
  }
})

test("optional settlement rows survive saving and are included exactly once", () => {
  const saved = JSON.parse(
    JSON.stringify(
      parseSettlement({
        deposit: "100000",
        extras: [
          { name: " Kirim ", amount: "15.000" },
          { name: "", amount: "" },
          { name: "Parkir", amount: "2000" },
        ],
      })
    )
  )
  assert.deepEqual(saved.extras, [
    { name: "Kirim", amount: "15000" },
    { name: "Parkir", amount: "2000" },
  ])
  assert.deepEqual(settlementSummary(115000n, saved), {
    total: 117000n,
    difference: -2000n,
  })
  saved.extras.shift()
  assert.equal(settlementSummary(115000n, saved).difference, 13000n)
  assert.deepEqual(parseSettlement({ extras: [] }), {})
})

test("ignore blank rows but reject partial and invalid extras", () => {
  assert.deepEqual(parseSettlement({ extras: [{ name: " ", amount: "" }] }), {})
  for (const [name, amount] of [
    [" ", "100"],
    ["Kirim", ""],
    ["Kirim", "-10"],
    ["Kirim", "1.5"],
  ]) {
    assert.equal(parseSettlement({ extras: [{ name, amount }] }), null)
  }
})
