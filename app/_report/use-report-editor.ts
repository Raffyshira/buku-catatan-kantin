import { useMemo, useState } from "react"
import { removeFromReport, sameProduct, type Item } from "@/lib/monthly-report"
import { nextUnchecked } from "@/lib/report-order"
import type { MonthlyReport } from "./use-monthly-report"

export function useReportEditor(
  month: string,
  sheet: Pick<
    MonthlyReport,
    "report" | "products" | "save" | "setStatus" | "busy" | "preview"
  >,
  orderedItems: Item[]
) {
  const { report, products, save, setStatus, busy, preview } = sheet
  const [editor, setEditor] = useState<{
    id: string
    checking: boolean
  } | null>(null)
  const selectedItem = report.items.find((item) => item.id === editor?.id)
  const availableProducts = useMemo(
    () =>
      products.filter(
        (p) =>
          !report.items.some((i) =>
            sameProduct(i, { productId: p.id, name: p.name })
          )
      ),
    [products, report.items]
  )

  function openItem(id: string, checking: boolean) {
    if (busy || preview) return
    setEditor({ id, checking })
    setStatus("")
  }

  function closeEditor() {
    setEditor(null)
  }

  async function saveItem(item: Item) {
    const saved = await save((latest) => ({
      ...latest,
      items: latest.items.some((entry) => entry.id === item.id)
        ? latest.items.map((entry) => (entry.id === item.id ? item : entry))
        : [...latest.items, item],
    }))
    if (!saved) return
    if (!editor?.checking) {
      closeEditor()
      return
    }
    const next = nextUnchecked(orderedItems, item.id)
    setEditor(next ? { id: next.id, checking: true } : null)
    setStatus(next ? `${item.name} sudah dicek.` : "Semua barang sudah dicek.")
  }

  async function removeItem(item: Item) {
    if (
      busy ||
      !window.confirm(
        `Hapus “${item.name}” beserta catatan stoknya dari laporan ${month}?`
      )
    )
      return
    if (await save((latest) => removeFromReport(latest, item))) {
      if (editor?.id === item.id) closeEditor()
      setStatus(`${item.name} dihapus dari laporan.`)
    }
  }

  return {
    editor,
    selectedItem,
    availableProducts,
    openItem,
    closeEditor,
    saveItem,
    removeItem,
  }
}
