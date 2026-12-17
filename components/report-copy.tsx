"use client"

import { useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { useClient } from "@/components/session"
import { loadSources, type Preview } from "@/lib/report-sources"
import {
  amount,
  copyPlan,
  monthLabel,
  previousMonth,
  stockChanges,
  stock,
  type Candidate,
  type Item,
  type Report,
  type SourceReport,
} from "@/lib/monthly-report"

export function ItemNotes({ item }: { item: Item | Candidate }) {
  const old = item.previousPrices
  return (
    <div className="space-y-0.5 text-xs font-medium">
      {item.newProduct && <p>Barang baru</p>}
      {item.discontinued && <p>Sudah dihapus dari katalog · Harga terakhir</p>}
      {item.opening === null && (
        <p className="font-bold text-amber-900">Stok awal perlu diisi</p>
      )}
      {old && (
        <p>
          Harga berubah
          {old.price !== item.price && (
            <>
              {" "}
              · Jual {amount(old.price)} → {amount(item.price)}
            </>
          )}
          {old.cost !== item.cost && (
            <>
              {" "}
              · Beli {amount(old.cost)} → {amount(item.cost)}
            </>
          )}
        </p>
      )}
    </div>
  )
}

function priority(row: Candidate) {
  if (row.removed || row.discontinued) return 2
  if (row.newProduct || row.previousPrices || row.opening === null) return 1
  return 0
}

export function CopyPreview({
  month,
  report,
  preview,
  busy,
  cancel,
  confirm,
}: {
  month: string
  report: Report
  preview: Preview
  busy: boolean
  cancel: () => void
  confirm: (rows: Candidate[]) => void
}) {
  const { latest, products } = preview
  const gap = latest && latest.month !== previousMonth(month)
  const [choice, setChoice] = useState(gap ? "" : latest ? "report" : "catalog")
  const source = choice === "report" ? latest : null
  const { candidates, skipped } = useMemo(
    () => copyPlan(report, products, source),
    [report, products, source]
  )
  const [selection, setSelection] = useState<Record<number, boolean>>({})
  const reviewRows = candidates
    .map((row, index) => ({ row, index }))
    .sort((a, b) => priority(b.row) - priority(a.row))
  const selected = candidates.filter(
    (row, index) => selection[index] ?? !row.removed
  )
  const summary = [
    ["Akan ditambahkan", selected.length],
    ["Sudah ada", skipped.length],
    ["Barang baru", selected.filter((row) => row.newProduct).length],
    ["Harga berubah", selected.filter((row) => row.previousPrices).length],
    [
      "Stok awal perlu diisi",
      selected.filter((row) => row.opening === null).length,
    ],
    ["Dihapus dari katalog", selected.filter((row) => row.discontinued).length],
  ]
  return (
    <section
      className="space-y-4 border-2 bg-card p-4 shadow-md sm:p-6"
      aria-labelledby="copy-title"
    >
      <h3 id="copy-title" className="font-head text-lg">
        Salin barang ke {monthLabel(month)}
      </h3>
      {gap && (
        <p className="text-sm">
          Tidak ada barang dalam laporan {monthLabel(previousMonth(month))}.
          Pilih sumber untuk melanjutkan.
        </p>
      )}
      {!latest && (
        <p className="text-sm">
          Belum ada laporan sebelumnya yang berisi barang.
        </p>
      )}
      <fieldset disabled={busy} className="flex flex-wrap gap-3 text-sm">
        <legend className="mb-2 font-bold">Sumber barang</legend>
        {latest && (
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="source"
              checked={choice === "report"}
              onChange={() => {
                setChoice("report")
                setSelection({})
              }}
            />
            Laporan {monthLabel(latest.month)} dan katalog terbaru
          </label>
        )}
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name="source"
            checked={choice === "catalog"}
            onChange={() => {
              setChoice("catalog")
              setSelection({})
            }}
          />
          Katalog saja · Stok awal kosong
        </label>
      </fieldset>
      {choice && (
        <>
          <h4 className="font-bold">Pratinjau</h4>
          <dl className="grid grid-cols-2 gap-3 bg-muted p-3 text-sm sm:grid-cols-3">
            {summary.map(([label, count]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd className="text-xl font-bold">{count}</dd>
              </div>
            ))}
          </dl>
          {source && (
            <p className="text-sm">
              Stok awal diambil dari sisa yang sudah dicek pada{" "}
              {monthLabel(source.month)}. Harga mengikuti katalog terbaru.
            </p>
          )}
          {skipped.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer font-bold">
                {skipped.length} barang sudah ada dan akan dilewati
              </summary>
              <p className="mt-2 max-h-32 overflow-y-auto">
                {skipped.join(", ")}
              </p>
            </details>
          )}
          {candidates.length > 0 ? (
            <ul
              aria-label="Rincian barang"
              className="max-h-80 divide-y-2 overflow-y-auto border-2 text-sm"
            >
              {reviewRows.map(({ row, index }) => (
                <li
                  key={index}
                  className="flex flex-wrap items-center justify-between gap-2 p-3"
                >
                  <div className="min-w-0 wrap-anywhere">
                    <strong>{row.name}</strong>
                    <ItemNotes item={row} />
                    <p className="text-muted-foreground">
                      Jual {amount(row.price)} · Beli {amount(row.cost)} · Stok
                      awal {row.opening ?? "—"}
                    </p>
                  </div>
                  {(row.removed || row.discontinued) && (
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        disabled={busy}
                        checked={selected.includes(row)}
                        onChange={(event) =>
                          setSelection({
                            ...selection,
                            [index]: event.target.checked,
                          })
                        }
                      />
                      {row.removed
                        ? `Masukkan kembali ${row.name} yang dihapus dari laporan`
                        : `Sertakan ${row.name}`}
                    </label>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p>Semua barang yang tersedia sudah ada di laporan ini.</p>
          )}
        </>
      )}
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          disabled={busy || !choice || !selected.length}
          onClick={() => confirm(selected)}
        >
          {busy
            ? "Memeriksa data…"
            : choice
              ? `Salin ${selected.length} barang`
              : "Salin barang"}
        </Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={cancel}>
          Batal
        </Button>
      </div>
    </section>
  )
}

export function SourceChanges({
  report,
  busy,
  apply,
}: {
  report: Report
  busy: boolean
  apply: (item: Item, remaining: number) => void
}) {
  const client = useClient()
  const [sources, setSources] = useState<SourceReport[]>([])
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const months = [
      ...new Set(
        report.items.flatMap((item) => (item.source ? [item.source.month] : []))
      ),
    ]
    if (!months.length) return
    let request = 0
    async function refresh() {
      const current = ++request
      try {
        const data = await loadSources(client, months)
        if (current === request) {
          setSources(data)
          setFailed(false)
        }
      } catch {
        if (current === request) setFailed(true)
      }
    }
    void refresh()
    window.addEventListener("focus", refresh)
    return () => {
      request++
      window.removeEventListener("focus", refresh)
    }
  }, [client, report.items, attempt])
  if (failed)
    return (
      <p role="alert">
        Gagal memeriksa stok bulan sumber.{" "}
        <button className="underline" onClick={() => setAttempt(attempt + 1)}>
          Coba lagi
        </button>
      </p>
    )
  const changes = stockChanges(report, sources)
  if (!changes.length) return null
  return (
    <section
      className="space-y-2 border-2 bg-accent p-4 text-sm"
      aria-label="Selisih stok"
    >
      <h3 className="font-bold">
        Stok bulan sumber berubah ({changes.length})
      </h3>
      <ul className="max-h-64 divide-y overflow-y-auto">
        {changes.map(({ item, source, remaining }) => (
          <li
            className="flex flex-wrap items-center justify-between gap-2 py-2"
            key={item.id}
          >
            <div>
              <strong>{item.name}</strong> · Sisa {monthLabel(source.month)}{" "}
              {source.remaining ?? "—"} → {remaining ?? "belum terverifikasi"}
              <p>
                Stok awal {item.opening ?? "—"}
                {source.manual && " · Koreksi manual dipertahankan"}
              </p>
              {!source.manual &&
                remaining !== null &&
                stock({ ...item, opening: remaining }).invalid && (
                  <p>
                    Periksa kembali sisa dan cacat setelah memperbarui stok.
                  </p>
                )}
            </div>
            {!source.manual && remaining !== null && (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => apply(item, remaining)}
              >
                Gunakan stok awal {remaining}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
