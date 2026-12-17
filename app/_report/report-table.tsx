import { useRef } from "react"
import { Button } from "@/components/ui/button"
import type { Item } from "@/lib/monthly-report"
import { visibleReportPage } from "@/lib/report-order"
import { ReportPagination } from "./report-pagination"
import { DetailRow, SummaryRow } from "./report-rows"
import { input } from "./shared"

export const initialView = {
  search: "",
  filter: "Semua",
  page: 1,
  details: false,
}

const detailColumns = [
  "Nama barang",
  "Harga",
  "Stok awal + pengambilan",
  "Sisa",
  "Laku",
  "Total laku",
  "Beli",
  "Total beli",
  "Aksi",
]

const summaryColumns = ["Nama barang", "Stok awal", "Sisa", "Status", "Aksi"]

export function ReportTable({
  itemPages,
  view,
  setView,
  busy,
  openItem,
  removeItem,
}: {
  itemPages: Item[][]
  view: typeof initialView
  setView: (view: typeof initialView) => void
  busy: boolean
  openItem: (id: string, check: boolean) => void
  removeItem: (item: Item) => void
}) {
  const tableRef = useRef<HTMLDivElement>(null)

  const { search, filter, details } = view
  const { pages, currentPage, visible } = visibleReportPage(itemPages, view)
  const columns = details ? detailColumns : summaryColumns

  function goToPage(target: number) {
    if (target === currentPage) return
    setView({ ...view, page: target })
    const table = tableRef.current
    if (table && table.getBoundingClientRect().top < 0) {
      table.focus({ preventScroll: true })
      table.scrollIntoView({ block: "start" })
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-0 basis-full text-sm font-bold sm:flex-1">
          Cari barang
          <input
            type="search"
            className={input}
            value={search}
            onChange={(e) =>
              setView({ ...view, search: e.target.value, page: 1 })
            }
          />
        </label>
        <label className="min-w-0 flex-[1_1_11rem] text-sm font-bold sm:flex-none">
          Status
          <select
            className={input}
            value={filter}
            onChange={(e) =>
              setView({ ...view, filter: e.target.value, page: 1 })
            }
          >
            {["Semua", "Belum dicek", "Sudah dicek", "Stok awal kosong"].map(
              (label) => (
                <option key={label}>{label}</option>
              )
            )}
          </select>
        </label>
        <Button
          variant="outline"
          className="grow sm:grow-0"
          aria-pressed={details}
          onClick={() => setView({ ...view, details: !details })}
        >
          {details ? "Tampilkan ringkasan" : "Tampilkan rincian"}
        </Button>
      </div>
      <div
        ref={tableRef}
        className="scroll-mt-4 overflow-x-auto border-2 bg-card shadow-md"
        role="region"
        aria-label="Tabel daftar barang"
        tabIndex={0}
      >
        <table className="report-table w-full text-left tabular-nums">
          <thead className="bg-primary">
            <tr>
              {columns.map((column) => (
                <th key={column} scope="col" className="px-3 py-3 text-sm">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((item) =>
              details ? (
                <DetailRow
                  key={item.id}
                  item={item}
                  edit={() => openItem(item.id, false)}
                  remove={() => void removeItem(item)}
                  busy={busy}
                />
              ) : (
                <SummaryRow
                  key={item.id}
                  item={item}
                  busy={busy}
                  edit={() => openItem(item.id, false)}
                  check={() => openItem(item.id, true)}
                />
              )
            )}
            {visible.length === 0 && (
              <tr>
                <td
                  className="border-t-2 p-4 text-muted-foreground"
                  colSpan={columns.length}
                >
                  {itemPages.length
                    ? "Tidak ada barang yang cocok."
                    : "Belum ada barang untuk bulan ini."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <ReportPagination
        pages={pages}
        currentPage={currentPage}
        goToPage={goToPage}
      />
    </>
  )
}
