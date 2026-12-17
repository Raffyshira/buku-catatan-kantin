import { Button } from "@/components/ui/button"
import { newId, type Item } from "@/lib/monthly-report"
import { input, today } from "./shared"

export function ReceiptFields({
  item,
  month,
  receipts,
  setReceipts,
}: {
  item: Item | undefined
  month: string
  receipts: Item["receipts"]
  setReceipts: (receipts: Item["receipts"]) => void
}) {
  const currentDate = today()
  const dateDefault = currentDate.startsWith(month)
    ? currentDate
    : `${month}-01`
  const [year, monthNumber] = month.split("-").map(Number)
  const lastDay = new Date(year, monthNumber, 0).getDate()

  function updateReceipt(
    id: string,
    changes: Partial<Pick<Item["receipts"][number], "quantity" | "date">>
  ) {
    setReceipts(
      receipts.map((entry) =>
        entry.id === id ? { ...entry, ...changes } : entry
      )
    )
  }

  return (
    <details
      open={Boolean(item?.damaged || item?.receipts.length)}
      className="mt-4"
    >
      <summary className="cursor-pointer font-semibold">
        Pengambilan gudang dan barang cacat
      </summary>
      <label className="mt-3 block text-sm">
        Cacat
        <input
          className={input}
          name="damaged"
          type="number"
          min="0"
          max="999999999"
          defaultValue={item?.damaged ?? 0}
        />
      </label>
      <fieldset className="mt-5 min-w-0 border-t-2 pt-3">
        <legend className="pr-2 font-bold">Pengambilan dari gudang</legend>
        <div className="space-y-3">
          {receipts.map((receipt, index) => (
            <div
              key={receipt.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.6fr)_auto]"
            >
              <label className="col-span-2 min-w-0 text-sm sm:col-span-1">
                Tanggal
                <input
                  className={input + " max-w-full min-w-0"}
                  type="date"
                  required
                  min={`${month}-01`}
                  max={`${month}-${lastDay}`}
                  value={receipt.date}
                  onChange={(event) =>
                    updateReceipt(receipt.id, { date: event.target.value })
                  }
                />
              </label>
              <label className="min-w-0 text-sm">
                Jumlah
                <input
                  className={input}
                  type="number"
                  inputMode="numeric"
                  required
                  min="1"
                  max="999999999"
                  step="1"
                  value={receipt.quantity || ""}
                  onChange={(event) =>
                    updateReceipt(receipt.id, {
                      quantity: Number(event.target.value),
                    })
                  }
                />
              </label>
              <Button
                type="button"
                variant="ghost"
                aria-label={`Hapus pengambilan ${index + 1}`}
                onClick={() =>
                  setReceipts(
                    receipts.filter((entry) => entry.id !== receipt.id)
                  )
                }
              >
                Hapus
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setReceipts([
                ...receipts,
                { id: newId(), date: dateDefault, quantity: 0 },
              ])
            }
          >
            Tambah pengambilan
          </Button>
        </div>
      </fieldset>
    </details>
  )
}
