const thousands = new Intl.NumberFormat("id-ID")

export function formatRupiahDigits(value: string) {
  return /^\d+$/.test(value) ? thousands.format(BigInt(value)) : value
}

export function editRupiah(
  previous: string,
  text: string,
  cursor: number,
  inputType: string,
  inserted: string | null
) {
  // Only ignore existing grouping dots when editing digits. Validate pasted amounts intact.
  const editingDigits =
    /^\d*$/.test(previous) &&
    (inputType.startsWith("delete") ||
      (inputType === "insertText" && /^\d+$/.test(inserted ?? "")))
  const raw = text.trim().replace(/^Rp\s*/i, "")
  if (
    !/^[\d.]*$/.test(raw) ||
    (!editingDigits && !/^(?:\d*|\d{1,3}(?:\.\d{3})+)$/.test(raw))
  ) {
    return { value: text, cursor }
  }

  const digits = raw.replaceAll(".", "")
  const value = digits ? BigInt(digits).toString() : ""
  const formatted = formatRupiahDigits(value)
  // Anchor the caret to the digits on its right when grouping changes.
  let right = text.slice(cursor).replace(/\D/g, "").length
  let position = formatted.length
  while (right > 0 && position > 0) {
    position--
    if (formatted[position] !== ".") right--
  }
  if (
    inputType === "deleteContentBackward" &&
    previous === value &&
    formatted[cursor] === "."
  ) {
    position = cursor
  }
  return { value, cursor: position }
}

export function parseProductPrice(value: FormDataEntryValue | null) {
  if (
    typeof value !== "string" ||
    !/^(?:\d{1,9}|\d{1,3}(?:\.\d{3}){1,2})$/.test(value)
  ) {
    return null
  }
  return Number(value.replaceAll(".", ""))
}
