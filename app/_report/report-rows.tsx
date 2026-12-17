import { IconTrash } from "@tabler/icons-react"
import { ItemNotes } from "@/components/report-copy"
import { Button } from "@/components/ui/button"
import { stock, amount, type Item } from "@/lib/monthly-report"

export function DetailRow({
  item,
  edit,
  remove,
  busy,
}: {
  item: Item
  edit: () => void
  remove: () => void
  busy: boolean
}) {
  const parts = [
    item.opening ?? "—",
    ...item.receipts.map((receipt) => receipt.quantity),
  ]
  const { available, invalid, sold, sales, purchaseCost } = stock(item)

  return (
    <tr className="border-t-2 text-sm">
      <th scope="row" className="px-3 py-3 text-left">
        <button
          type="button"
          onClick={edit}
          className="cursor-pointer font-bold underline underline-offset-4"
        >
          {item.name}
        </button>
        <ItemNotes item={item} />
        {invalid && (
          <p className="mt-1 text-xs text-destructive">
            Periksa sisa dan cacat
          </p>
        )}
      </th>
      <td data-label="Harga jual" className="px-3 py-3">
        {amount(item.price)}
      </td>
      <td data-label="Stok tersedia" className="px-3 py-3">
        {parts.join(" + ")}
        {parts.length > 1 && available !== null && ` = ${available}`}
        {item.damaged > 0 && (
          <span className="block text-xs text-muted-foreground">
            Cacat {item.damaged}
          </span>
        )}
      </td>
      <td data-label="Sisa" className="px-3 py-3">
        {item.remaining ?? "—"}
      </td>
      <td data-label="Laku" className="px-3 py-3">
        {sold ?? "—"}
      </td>
      <td data-label="Total laku" className="px-3 py-3">
        {amount(sales)}
      </td>
      <td data-label="Harga beli" className="px-3 py-3">
        {amount(item.cost)}
      </td>
      <td data-label="Total beli" className="px-3 py-3">
        {amount(purchaseCost)}
      </td>
      <td data-label="Aksi" className="px-2">
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="text-destructive"
          disabled={busy}
          onClick={remove}
          aria-label={`Hapus ${item.name} dari laporan`}
        >
          <IconTrash />
        </Button>
      </td>
    </tr>
  )
}

export function SummaryRow({
  item,
  edit,
  check,
  busy,
}: {
  item: Item
  edit: () => void
  check: () => void
  busy: boolean
}) {
  return (
    <tr className="border-t-2 text-sm">
      <th scope="row" className="px-3 py-2 text-left">
        <button
          className="font-bold underline underline-offset-4"
          onClick={check}
        >
          {item.name}
        </button>
        <ItemNotes item={item} />
        <span className="ml-2 font-normal md:hidden">
          Awal {item.opening ?? "—"} · Sisa {item.remaining ?? "—"}
        </span>
      </th>
      <td className="hidden px-3 md:table-cell">{item.opening ?? "—"}</td>
      <td className="hidden px-3 md:table-cell">{item.remaining ?? "—"}</td>
      <td className="px-3 py-1">
        {item.checked ? "Sudah dicek" : "Belum dicek"}
      </td>
      <td className="px-3 py-1">
        <div className="flex flex-wrap gap-x-3">
          <button
            className="min-h-9 cursor-pointer underline"
            disabled={busy}
            onClick={edit}
          >
            {item.opening === null ? "Isi stok awal" : "Ubah stok awal"}
          </button>
          <button
            className="min-h-9 cursor-pointer underline"
            disabled={busy}
            onClick={check}
          >
            Cek stok
          </button>
        </div>
      </td>
    </tr>
  )
}
