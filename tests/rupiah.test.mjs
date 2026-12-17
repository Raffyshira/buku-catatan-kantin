import assert from "node:assert/strict"
import test from "node:test"
import {
  editRupiah,
  formatRupiahDigits,
  parseProductPrice,
} from "../lib/rupiah.ts"
import { parseSettlement, settlementSummary } from "../lib/monthly-report.ts"

test("group digits as they are typed and preserve the exact amount", () => {
  let value = ""
  for (const digit of "1500000") {
    const text = formatRupiahDigits(value) + digit
    const edited = editRupiah(value, text, text.length, "insertText", digit)
    value = edited.value
    assert.equal(edited.cursor, formatRupiahDigits(value).length)
  }
  assert.equal(formatRupiahDigits(value), "1.500.000")
  assert.equal(
    settlementSummary(1600000n, parseSettlement({ deposit: value })).difference,
    100000n
  )
  assert.equal(formatRupiahDigits("9007199254740993"), "9.007.199.254.740.993")
})

test("keep the caret by the edited digit and allow clearing", () => {
  assert.deepEqual(editRupiah("12000", "12.3000", 4, "insertText", "3"), {
    value: "123000",
    cursor: 4,
  })
  assert.deepEqual(
    editRupiah("12000", "12000", 2, "deleteContentBackward", null),
    { value: "12000", cursor: 2 }
  )
  assert.deepEqual(
    editRupiah("1000", "1.00", 4, "deleteContentBackward", null),
    { value: "100", cursor: 3 }
  )
  assert.deepEqual(editRupiah("1000", "", 0, "deleteContentBackward", null), {
    value: "",
    cursor: 0,
  })
})

test("pastes with Rp and grouping work without reinterpreting invalid amounts", () => {
  const paste = (text) =>
    editRupiah("1000", text, text.length, "insertFromPaste", text).value
  assert.equal(paste("Rp 150.000"), "150000")
  assert.equal(paste("Rp150.000"), "150000")
  for (const text of ["1.5", "150,00", "-75000"]) {
    assert.equal(parseSettlement({ expenses: paste(text) }), null)
  }
})

test("catalog prices retain the original integer range when formatted", () => {
  for (const price of [0, 975, 14215, 1000000, 999999999]) {
    assert.equal(parseProductPrice(formatRupiahDigits(String(price))), price)
  }
  for (const invalid of [
    null,
    "",
    "-1",
    "1.50",
    "1,5",
    "1.000.000.000",
    "1000000000",
  ]) {
    assert.equal(parseProductPrice(invalid), null)
  }
})
