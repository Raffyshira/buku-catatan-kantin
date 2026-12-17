import { Button } from "@/components/ui/button"
import { amount, type salesSummary, type Item } from "@/lib/monthly-report"

export function ReportSummary({
  items,
  sales,
  editing,
  busy,
  showMissing,
  check,
}: {
  items: Item[]
  sales: ReturnType<typeof salesSummary>
  editing: boolean
  busy: boolean
  showMissing: () => void
  check: (id: string) => void
}) {
  const missingCount = items.filter((item) => item.opening === null).length
  const checkedCount = items.filter((item) => item.checked).length
  const firstUnchecked = items.find((item) => !item.checked)
  return (
    <>
      <div
        className="space-y-2 border-2 bg-card px-4 py-3 shadow-sm"
        aria-live="polite"
      >
        <dl className="grid divide-y-2 sm:grid-cols-2 sm:divide-x-2 sm:divide-y-0">
          <div className="pb-3 sm:pr-4 sm:pb-0">
            <dt className="font-bold">Total Jual Semua Barang</dt>
            <dd className="text-2xl font-bold tabular-nums">
              {amount(sales.total)}
            </dd>
          </div>
          <div className="pt-3 sm:pt-0 sm:pl-4">
            <dt className="font-bold">Total Beli Semua Barang</dt>
            <dd className="text-2xl font-bold tabular-nums">
              {amount(sales.totalCost)}
            </dd>
          </div>
        </dl>
        {sales.missingCost > 0 && (
          <p className="text-sm text-muted-foreground">
            {sales.missingCost} barang belum masuk Total Beli karena harga beli
            belum diisi.
          </p>
        )}
        {sales.excluded > 0 && (
          <p className="text-sm text-muted-foreground">
            {sales.excluded} barang belum dihitung karena data stok belum
            lengkap atau tidak valid.
          </p>
        )}
        {missingCount > 0 && !editing && (
          <button
            className="cursor-pointer text-sm font-bold underline"
            onClick={showMissing}
          >
            Lihat {missingCount} barang tanpa stok awal
          </button>
        )}
      </div>
      {items.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-y-2 py-3">
          <p className="font-semibold tabular-nums">
            {checkedCount} dari {items.length} barang sudah dicek
          </p>
          {!editing && firstUnchecked && (
            <Button
              type="button"
              disabled={busy}
              onClick={() => check(firstUnchecked.id)}
            >
              Lanjut cek
            </Button>
          )}
        </div>
      )}
    </>
  )
}
