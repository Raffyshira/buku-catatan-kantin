"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { IconCopy } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { CopyPreview, SourceChanges } from "@/components/report-copy"
import { salesSummary } from "@/lib/monthly-report"
import { reportPages } from "@/lib/report-order"
import { ItemEditor } from "./_report/item-editor"
import { ReportHeader } from "./_report/report-header"
import { ReportSummary } from "./_report/report-summary"
import { ReportTable, initialView } from "./_report/report-table"
import { today } from "./_report/shared"
import { useMonthlyReport } from "./_report/use-monthly-report"
import { useReportEditor } from "./_report/use-report-editor"

export default function Page() {
  const [month, setMonth] = useState(() => today().slice(0, 7))
  return <ReportSheet key={month} month={month} setMonth={setMonth} />
}

function ReportSheet({
  month,
  setMonth,
}: {
  month: string
  setMonth: (m: string) => void
}) {
  const [view, setView] = useState(initialView)

  function resetView(filter = initialView.filter) {
    setView((current) => ({ ...initialView, filter, details: current.details }))
  }

  const sheet = useMonthlyReport(month, resetView)
  const { report, ready, busy, status, loadError, products, preview } = sheet
  const sales = useMemo(() => salesSummary(report.items), [report.items])
  const itemPages = useMemo(() => reportPages(report.items), [report.items])
  const orderedItems = useMemo(() => itemPages.flat(), [itemPages])
  const {
    editor,
    selectedItem,
    availableProducts,
    openItem,
    closeEditor,
    saveItem,
    removeItem,
  } = useReportEditor(month, sheet, orderedItems)
  const editing = Boolean(editor)
  const showTable = ready && !preview && !editing

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-8 sm:py-12">
      <header className="border-b-2 pb-5">
        <h1 className="font-head text-3xl sm:text-5xl">Buku Catatan Kantin</h1>
      </header>

      <ReportHeader
        month={month}
        setMonth={setMonth}
        editing={editing}
        sheet={sheet}
        totalSales={sales.total}
      />
      <section className="space-y-3" aria-labelledby="items-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="items-heading" className="font-head text-xl">
            Daftar barang
          </h2>
          {!preview && (
            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={!ready || busy || editing}
                onClick={sheet.startCopy}
              >
                <IconCopy aria-hidden="true" /> Salin barang
              </Button>
              <Button
                type="button"
                disabled={
                  !ready || busy || editing || !availableProducts.length
                }
                onClick={() => openItem("new", false)}
              >
                Tambah barang
              </Button>
            </div>
          )}
        </div>
        <p role="status" className="text-sm font-medium">
          {status}
        </p>
        {preview && (
          <CopyPreview
            key={sheet.previewVersion}
            month={month}
            report={report}
            preview={preview}
            busy={busy}
            cancel={sheet.cancelCopy}
            confirm={sheet.confirmCopy}
          />
        )}
        {showTable && !report.items.length && (
          <p className="border-2 bg-accent p-3 text-sm">
            Mulai bulan ini dengan <strong>Salin barang</strong> dari laporan
            sebelumnya atau katalog. Kamu juga bisa menambahkan barang satu per
            satu.
          </p>
        )}
        {showTable && (
          <SourceChanges
            report={report}
            busy={busy}
            apply={sheet.applyCorrection}
          />
        )}
        {loadError && (
          <p role="alert">
            Gagal memuat data.{" "}
            <button className="underline" onClick={sheet.retry}>
              Coba lagi
            </button>
          </p>
        )}
        {!ready && !loadError && <p role="status">Memuat laporan…</p>}
        {ready && !preview && !products.length && (
          <Link href="/barang" className="underline">
            Isi daftar barang terlebih dahulu
          </Link>
        )}

        {ready && !preview && (
          <ReportSummary
            items={orderedItems}
            sales={sales}
            editing={editing}
            busy={busy}
            showMissing={() => resetView("Stok awal kosong")}
            check={(id) => openItem(id, true)}
          />
        )}
        {editor && (
          <ItemEditor
            key={editor.id}
            checking={editor.checking}
            item={selectedItem}
            month={month}
            products={availableProducts}
            busy={busy}
            close={closeEditor}
            save={saveItem}
          />
        )}
        {showTable && (
          <ReportTable
            itemPages={itemPages}
            view={view}
            setView={setView}
            busy={busy}
            openItem={openItem}
            removeItem={removeItem}
          />
        )}
      </section>
    </main>
  )
}
