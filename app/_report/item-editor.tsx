import { useState, type FormEvent } from "react"
import { ItemNotes } from "@/components/report-copy"
import { Button } from "@/components/ui/button"
import type { Product } from "@/lib/catalog"
import { amount, newId, openingSource, type Item } from "@/lib/monthly-report"
import { input } from "./shared"
import { ProductPicker } from "./product-picker"
import { ReceiptFields } from "./receipt-fields"

function numberValue(data: FormData, key: string) {
  const value = String(data.get(key) ?? "")
  return value === "" ? null : Number(value)
}

export function ItemEditor({
  item,
  month,
  products,
  checking,
  busy,
  save,
  close,
}: {
  item?: Item
  month: string
  products: Product[]
  checking: boolean
  busy: boolean
  save: (item: Item) => void
  close: () => void
}) {
  const [chosen, setChosen] = useState("")
  const [receipts, setReceipts] = useState(item?.receipts ?? [])
  const product = products.find((p) => p.id === chosen)
  const selection =
    item ??
    (product && {
      productId: product.id,
      name: product.name,
      price: product.sale_price,
      cost: product.cost_price,
    })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    if (!selection) return
    const opening = numberValue(data, "opening")
    if (opening === null && checking) return
    const remaining = numberValue(data, "remaining")
    const damaged = numberValue(data, "damaged") ?? 0
    const available =
      (opening ?? 0) +
      receipts.reduce((total, entry) => total + entry.quantity, 0)
    if (checking && (remaining === null || remaining + damaged > available)) {
      const field = event.currentTarget.elements.namedItem(
        "remaining"
      ) as HTMLInputElement
      field.setCustomValidity(
        "Sisa ditambah barang cacat melebihi stok tersedia. Periksa kembali jumlahnya."
      )
      field.reportValidity()
      field.setCustomValidity("")
      return
    }
    save({
      ...selection,
      source: item ? openingSource(item, opening) : undefined,
      id: item?.id ?? newId(),
      opening,
      remaining,
      damaged,
      checked:
        checking ||
        Boolean(
          item?.checked &&
          opening === item.opening &&
          remaining === item.remaining &&
          damaged === item.damaged &&
          JSON.stringify(receipts) === JSON.stringify(item.receipts)
        ),
      receipts,
    })
  }

  return (
    <form onSubmit={submit} className="border-2 bg-card p-4 shadow-md sm:p-6">
      <h2 className="font-head text-xl">
        {checking && item
          ? `Cek stok · ${item.name}`
          : item
            ? `Ubah ${item.name}`
            : "Tambah barang"}
      </h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {!item && (
          <ProductPicker
            products={products}
            product={product}
            busy={busy}
            onSelect={setChosen}
          />
        )}
        {item && (
          <div className="sm:col-span-3">
            <ItemNotes item={item} />
          </div>
        )}
        {selection && (
          <p className="text-sm sm:col-span-3">
            Harga jual {amount(selection.price)} · Harga beli{" "}
            {amount(selection.cost)}
          </p>
        )}
        {[
          {
            key: "opening",
            label: "Stok awal",
            value: item ? item.opening : 0,
            required: checking || item?.opening !== null,
          },
          {
            key: "remaining",
            label: "Sisa",
            required: checking,
            value: item?.remaining,
          },
        ].map((field) => (
          <label key={field.key} className="text-sm font-semibold">
            {field.label}
            <input
              className={input}
              type="number"
              inputMode="numeric"
              min="0"
              max="999999999"
              step="1"
              autoFocus={Boolean(item) && field.key === "opening"}
              name={field.key}
              required={field.required}
              defaultValue={field.value ?? ""}
            />
          </label>
        ))}
      </div>

      <ReceiptFields
        item={item}
        month={month}
        receipts={receipts}
        setReceipts={setReceipts}
      />
      <div className="mt-6 flex flex-wrap gap-3">
        <Button disabled={busy} type="submit">
          {checking ? "Simpan & lanjut" : "Simpan barang"}
        </Button>
        <Button disabled={busy} type="button" variant="ghost" onClick={close}>
          {checking ? "Kembali ke daftar" : "Batal"}
        </Button>
      </div>
    </form>
  )
}
