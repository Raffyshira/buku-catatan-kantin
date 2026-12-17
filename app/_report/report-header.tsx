import { useRef, useState, type FormEvent } from "react"
import { IconFileTypePdf, IconTrash } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import {
  monthLabel,
  parseSettlement,
  settlementFields,
  type Settlement,
} from "@/lib/monthly-report"
import { SettlementFields } from "./settlement-fields"
import { input } from "./shared"
import type { MonthlyReport } from "./use-monthly-report"

const monthNames = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
]

type PeriodProps = { month: string; setMonth: (month: string) => void }

function ReportPeriod({
  month,
  setMonth,
  busy,
}: PeriodProps & { busy: boolean }) {
  const [year, monthNumber] = month.split("-")
  const firstYear = Math.max(1, Math.min(Number(year) - 10, 9979))

  return (
    <div className="flex w-full gap-3 sm:w-auto">
      <label className="flex-1 text-sm font-bold sm:flex-none">
        Bulan laporan
        <select
          className={input}
          disabled={busy}
          value={monthNumber}
          onChange={(event) => setMonth(`${year}-${event.target.value}`)}
        >
          {monthNames.map((name, index) => (
            <option key={name} value={String(index + 1).padStart(2, "0")}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm font-bold">
        Tahun laporan
        <select
          className={input}
          disabled={busy}
          value={year}
          onChange={(event) => setMonth(`${event.target.value}-${monthNumber}`)}
        >
          {Array.from({ length: 21 }, (_, index) => {
            const value = String(firstYear + index).padStart(4, "0")
            return <option key={value}>{value}</option>
          })}
        </select>
      </label>
    </div>
  )
}

type HeaderProps = PeriodProps & {
  totalSales: bigint
  editing: boolean
  sheet: Pick<
    MonthlyReport,
    | "report"
    | "ready"
    | "busy"
    | "revision"
    | "preview"
    | "save"
    | "deleteReport"
    | "exportPdf"
    | "setStatus"
  >
}

export function ReportHeader({
  month,
  setMonth,
  editing,
  sheet,
  totalSales,
}: HeaderProps) {
  const {
    report,
    ready,
    busy,
    revision,
    preview,
    save,
    deleteReport,
    setStatus,
  } = sheet

  const [exportAll, setExportAll] = useState(false)
  const headerForm = useRef<HTMLFormElement>(null)

  const [draft, setDraft] = useState<Settlement | null>(null)
  const settlement = parseSettlement(draft ?? report.settlement ?? {})
  const savedExtras = report.settlement?.extras ?? []
  const changed =
    !settlement ||
    (settlement.extras?.length ?? 0) !== savedExtras.length ||
    savedExtras.some(({ name, amount }, i) => {
      const row = settlement.extras?.[i]
      return row?.name !== name || row.amount !== amount
    }) ||
    settlementFields.some(
      ({ key }) => settlement[key] !== report.settlement?.[key]
    )

  function changeMonth(next: string) {
    if (
      changed &&
      !window.confirm(
        "Perubahan rekap setoran belum disimpan. Tetap ganti bulan?"
      )
    )
      return
    setMonth(next)
  }

  const canDeleteReport = ready && revision > 0 && !busy && !editing && !preview

  function exportPdf() {
    if (!ready || busy || editing || preview) return
    if (headerForm.current) {
      const data = new FormData(headerForm.current)
      if (
        changed ||
        String(data.get("cashier")).trim() !== report.cashier ||
        data.get("date") !== report.date
      ) {
        setStatus(
          "Klik Simpan lembar sebelum mengekspor PDF agar semua perubahan masuk ke laporan."
        )
        return
      }
    }

    void sheet.exportPdf(exportAll)
  }

  async function saveHeader(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    if (!settlement) return
    const saved = await save((latest) => ({
      ...latest,
      settlement,
      cashier: String(data.get("cashier") ?? "").trim(),
      date: String(data.get("date") ?? ""),
    }))
    if (saved) setDraft(null)
  }

  return (
    <section className="space-y-3" aria-labelledby="report-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="report-heading" className="font-head text-xl">
          Lembar bulanan
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Periode ekspor PDF"
            className="min-h-10 border-2 bg-input px-2 text-sm"
            value={exportAll ? "all" : "selected"}
            onChange={(event) => setExportAll(event.target.value === "all")}
            disabled={busy}
          >
            <option value="selected">Bulan terpilih</option>
            <option value="all">Semua bulan</option>
          </select>
          <Button
            type="button"
            disabled={
              !ready ||
              busy ||
              Boolean(editing || preview) ||
              (!exportAll && !revision)
            }
            onClick={exportPdf}
          >
            <IconFileTypePdf aria-hidden="true" /> Ekspor PDF
          </Button>
        </div>
      </div>
      <form ref={headerForm} onSubmit={saveHeader} className="space-y-3">
        <div
          className="flex flex-wrap items-end gap-3"
          key={month + String(ready) + String(revision > 0)}
        >
          <ReportPeriod month={month} setMonth={changeMonth} busy={busy} />
          <label className="text-sm font-bold">
            Nama kasir
            <input
              className={input}
              name="cashier"
              maxLength={120}
              defaultValue={report.cashier}
            />
          </label>
          <label className="text-sm font-bold">
            Tanggal laporan
            <input
              className={input}
              name="date"
              type="date"
              defaultValue={report.date}
            />
          </label>
        </div>
        <SettlementFields
          draft={draft ?? report.settlement ?? {}}
          values={settlement}
          totalSales={totalSales}
          disabled={!ready || busy || Boolean(preview)}
          onChange={setDraft}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button
            disabled={!ready || busy || Boolean(preview) || !settlement}
            type="submit"
          >
            Simpan lembar
          </Button>
          {changed && (
            <span className="text-sm">Rekap setoran belum disimpan.</span>
          )}
          <Button
            type="button"
            variant="destructive"
            className="sm:ml-auto"
            disabled={!canDeleteReport}
            onClick={async () => {
              if (await deleteReport()) setDraft(null)
            }}
          >
            <IconTrash aria-hidden="true" />
            Hapus laporan {monthLabel(month)}
          </Button>
        </div>
      </form>
    </section>
  )
}
