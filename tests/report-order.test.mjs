import assert from "node:assert/strict"
import test from "node:test"
import {
  nextUnchecked,
  reportPages,
  visibleReportPage,
} from "../lib/report-order.ts"

test("reports follow the sales form pages without changing saved rows", () => {
  const rows = [
    "2000 JUMBO (138 gr)",
    "ABC +",
    "AQUA BESAR",
    "PILUS",
    "POCKY",
    "POP MIE DOWER",
    " pop  mie b ",
    "POP MIE K",
    "TWISKO",
  ].map((name, id) => ({ name, id, opening: id + 10 }))
  const original = structuredClone(rows)
  const pages = reportPages(rows)
  assert.deepEqual(
    pages.map((page) => page.map((item) => item.id)),
    [[6, 7, 5], [1, 2, 8], [0], [4], [3]]
  )
  assert.equal(pages[0][0], rows[6])
  assert.deepEqual(rows, original)
})

test("duplicate names keep their own data and new items follow the form", () => {
  const extras = Array.from({ length: 27 }, (_, id) => ({ name: "Baru " + id }))
  const a = { name: "ABC +", price: 1000 }
  const b = { name: "ABC +", price: 2000 }
  assert.deepEqual(reportPages([extras[0], a, ...extras.slice(1), b]), [
    [a, b],
    extras.slice(0, 26),
    extras.slice(26),
  ])
  assert.deepEqual(reportPages([]), [])
})

test("unfiltered reports use form pages and clamp the page after removal", () => {
  const pages = reportPages([{ name: "PILUS" }, { name: "POP MIE B" }])
  const view = { search: "  ", filter: "Semua", page: 6 }
  assert.deepEqual(visibleReportPage(pages, view), {
    pages: 2,
    currentPage: 2,
    visible: [{ name: "PILUS" }],
  })
  assert.deepEqual(visibleReportPage([], view), {
    pages: 1,
    currentPage: 1,
    visible: [],
  })
})

test("search and stock filters paginate matches across form pages", () => {
  const rows = Array.from({ length: 27 }, (_, index) => ({
    name: "Susu " + index,
    opening: index === 0 ? null : 0,
    checked: index === 26,
  }))
  const pages = reportPages([...rows, { name: "ABC +", opening: 1 }])
  const view = { search: " sUSu ", filter: "Belum dicek", page: 2 }
  assert.deepEqual(visibleReportPage(pages, view), {
    pages: 2,
    currentPage: 2,
    visible: [rows[25]],
  })
  for (const [filter, expected] of [
    ["Stok awal kosong", rows[0]],
    ["Sudah dicek", rows[26]],
  ]) {
    assert.deepEqual(visibleReportPage(pages, { ...view, filter }), {
      pages: 1,
      currentPage: 1,
      visible: [expected],
    })
  }
})

test("stock checks skip completed rows, wrap and exclude the current item", () => {
  const first = { id: "a", checked: false }
  const done = { id: "b", checked: true }
  const last = { id: "c", checked: false }
  const items = [first, done, last]
  assert.equal(nextUnchecked(items, first.id), last)
  assert.equal(nextUnchecked(items, last.id), first)
  assert.equal(nextUnchecked([first, done], first.id), undefined)
})
