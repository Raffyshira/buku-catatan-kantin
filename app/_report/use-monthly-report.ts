import { useEffect, useState } from "react"
import { useClient } from "@/components/session"
import type { Product } from "@/lib/catalog"
import {
  appendItems,
  monthLabel,
  stockChanges,
  updateOpening,
  type Candidate,
  type Item,
  type Report,
} from "@/lib/monthly-report"
import {
  loadAllReports,
  loadPreview,
  loadReportCatalog,
  loadSources,
  previewChanged,
  type Preview,
} from "@/lib/report-sources"

const emptyReport: Report = { cashier: "", date: "", items: [] }

export function useMonthlyReport(month: string, onItemsReset: () => void) {
  const client = useClient()
  const [report, setReport] = useState<Report>(emptyReport)
  const [revision, setRevision] = useState(0)
  const [products, setProducts] = useState<Product[]>([])
  const [preview, setPreview] = useState<Preview | null>(null)
  const [previewVersion, setPreviewVersion] = useState(0)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState("")
  const [loadError, setLoadError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const [catalog, sheet] = await Promise.all([
          loadReportCatalog(client),
          client
            .from("monthly_reports")
            .select("sheet,revision")
            .eq("month", month)
            .maybeSingle(),
        ])
        if (!active) return
        if (sheet.error) throw new Error()
        setProducts(catalog)
        setReport(sheet.data?.sheet ?? emptyReport)
        setRevision(sheet.data?.revision ?? 0)
        setReady(true)
        setLoadError(false)
      } catch {
        if (active) setLoadError(true)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [client, month, attempt])

  async function save(update: (r: Report) => Report | Promise<Report | null>) {
    if (!ready || busy) return false
    setBusy(true)
    try {
      const sheet = await update(report)
      if (!sheet) return false
      const query = revision
        ? client
            .from("monthly_reports")
            .update({ sheet, revision: revision + 1 })
            .eq("month", month)
            .eq("revision", revision)
        : client.from("monthly_reports").insert({ month, sheet })
      const result = await query.select("revision").single()
      if (result.error) {
        setStatus(
          ["PGRST116", "23505"].includes(result.error.code)
            ? "Laporan telah berubah. Muat ulang halaman untuk melihat versi terbaru."
            : "Gagal menyimpan laporan. Coba lagi."
        )
        return false
      }
      setReport(sheet)
      setRevision(result.data.revision)
      setStatus("Laporan tersimpan.")
      return true
    } catch {
      setStatus("Gagal menyimpan laporan. Coba lagi.")
      return false
    } finally {
      setBusy(false)
    }
  }

  async function startCopy() {
    if (!ready || busy || preview) return
    setBusy(true)
    setStatus("Memuat sumber barang…")
    try {
      const next = await loadPreview(client, month)
      setProducts(next.products)
      setPreview(next)
      setStatus("")
    } catch {
      setStatus("Gagal memuat sumber barang. Coba salin lagi.")
    } finally {
      setBusy(false)
    }
  }

  async function confirmCopy(rows: Candidate[]) {
    if (!preview || !rows.length) return
    const saved = await save(async (latest) => {
      const next = await loadPreview(client, month)
      if (previewChanged(preview, next)) {
        setPreview(next)
        setProducts(next.products)
        setPreviewVersion((version) => version + 1)
        setStatus(
          "Data sumber berubah. Periksa pratinjau terbaru dan konfirmasi kembali."
        )
        return null
      }
      return appendItems(latest, rows)
    })
    if (saved) {
      setPreview(null)
      onItemsReset()
      setStatus(`${rows.length} barang ditambahkan ke laporan.`)
    }
  }

  async function applyCorrection(item: Item, remaining: number) {
    const source = item.source
    if (
      !source ||
      source.manual ||
      !window.confirm(
        `Ubah stok awal ${item.name} menjadi ${remaining}? Barang ini perlu dicek ulang.`
      )
    )
      return
    await save(async (latest) => {
      const sources = await loadSources(client, [source.month])
      const change = stockChanges(latest, sources).find(
        (change) => change.item.id === item.id
      )
      if (change?.remaining !== remaining) {
        setStatus(
          "Stok sumber berubah lagi. Muat ulang laporan untuk memeriksanya."
        )
        return null
      }
      return {
        ...latest,
        items: latest.items.map((row) =>
          row.id === item.id ? updateOpening(row, remaining) : row
        ),
      }
    })
  }

  async function deleteReport() {
    if (!ready || !revision || busy || preview) return
    const period = monthLabel(month)
    if (
      !window.confirm(
        `Hapus permanen laporan ${period} beserta catatan ${report.items.length} barang?\n\nKatalog barang dan laporan bulan lain tetap tersimpan. Tindakan ini tidak bisa dibatalkan.`
      )
    )
      return

    setBusy(true)
    setStatus(`Menghapus laporan ${period}…`)
    try {
      const { data, error } = await client
        .from("monthly_reports")
        .delete()
        .eq("month", month)
        .eq("revision", revision)
        .select("month")
        .maybeSingle()
      if (error) throw error
      if (!data) {
        setStatus(
          `Laporan ${period} sudah berubah atau dihapus. Muat ulang halaman.`
        )
        return
      }
      setReport(emptyReport)
      setRevision(0)
      onItemsReset()
      setStatus(`Laporan ${period} berhasil dihapus.`)
      return true
    } catch {
      setStatus(
        `Gagal menghapus laporan ${period}. Muat ulang halaman dan coba lagi.`
      )
    } finally {
      setBusy(false)
    }
  }

  async function exportPdf(exportAll: boolean) {
    if (!ready || busy || preview || (!exportAll && !revision)) return
    setBusy(true)
    setStatus("Menyiapkan PDF…")
    try {
      const [{ createReportPdf }, reports] = await Promise.all([
        import("@/lib/report-pdf"),
        exportAll ? loadAllReports(client) : [{ month, sheet: report }],
      ])
      if (!reports.length) {
        setStatus("Belum ada laporan tersimpan untuk diekspor.")
        return
      }
      const pdf = createReportPdf(reports)
      const period = exportAll ? "semua-bulan" : month
      await pdf.save(`laporan-penjualan-${period}.pdf`, { returnPromise: true })
      setStatus(`PDF untuk ${reports.length} bulan siap diunduh.`)
    } catch {
      setStatus("PDF gagal dibuat. Coba ekspor lagi.")
    } finally {
      setBusy(false)
    }
  }

  function cancelCopy() {
    setPreview(null)
    setStatus("")
  }

  function retry() {
    setAttempt((value) => value + 1)
  }

  return {
    report,
    products,
    revision,
    ready,
    busy,
    status,
    setStatus,
    loadError,
    retry,
    save,
    deleteReport,
    exportPdf,
    preview,
    previewVersion,
    startCopy,
    confirmCopy,
    cancelCopy,
    applyCorrection,
  }
}

export type MonthlyReport = ReturnType<typeof useMonthlyReport>
