"use client"

import { RupiahField } from "@/components/rupiah-field"
import { parseProductPrice } from "@/lib/rupiah"
import { useClient } from "@/components/session"
import { useDebounce } from "@/hooks/use-debounce"
import { type SupabaseClient } from "@supabase/supabase-js"
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react"
import { useEffect, useMemo, useState, type FormEvent } from "react"
import { Button } from "@/components/ui/button"
import { loadCatalog, productFields, type Product } from "@/lib/catalog"

const pageSize = 20
const input = "block min-h-10 w-full border-2 bg-input px-2 py-1.5 text-base"
const currency = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
})

function PriceField({
  label,
  name,
  initial,
}: {
  label: string
  name: "sale_price" | "cost_price"
  initial?: number
}) {
  const [value, setValue] = useState(String(initial ?? ""))
  return (
    <RupiahField
      label={label}
      name={name}
      value={value}
      onChange={setValue}
      required
    />
  )
}

function Catalog({ client }: { client: SupabaseClient }) {
  const [products, setProducts] = useState<Product[]>([])
  const [search, setSearch] = useState("")
  const query = useDebounce(search.trim().toLocaleLowerCase("id"), 300)
  const [pagination, setPagination] = useState({ query, page: 1 })
  const visibleProducts = useMemo(
    () =>
      query
        ? products.filter((item) =>
            item.name.toLocaleLowerCase("id").includes(query)
          )
        : products,
    [products, query]
  )
  const totalProducts = visibleProducts.length
  const pageCount = Math.max(1, Math.ceil(totalProducts / pageSize))
  const currentPage =
    pagination.query === query ? Math.min(pagination.page, pageCount) : 1
  const pageStart = (currentPage - 1) * pageSize
  const pageProducts = visibleProducts.slice(pageStart, pageStart + pageSize)
  if (pagination.query !== query || pagination.page !== currentPage) {
    setPagination({ query, page: currentPage })
  }

  const [editing, setEditing] = useState<Product | "new" | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [status, setStatus] = useState("")

  useEffect(() => {
    const abort = new AbortController()

    async function load() {
      try {
        const catalog = await loadCatalog(client, abort.signal)
        if (abort.signal.aborted) return
        setProducts(catalog)
        setLoadError(false)
      } catch {
        if (!abort.signal.aborted) setLoadError(true)
      } finally {
        if (!abort.signal.aborted) setLoading(false)
      }
    }

    void load()
    return () => abort.abort()
  }, [client, attempt])

  function edit(product: Product | "new" | null) {
    setEditing(product)
    setError("")
    setStatus("")
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editing || busy) return
    const form = new FormData(event.currentTarget)
    const record = {
      name: String(form.get("name") ?? "").trim(),
      sale_price: parseProductPrice(form.get("sale_price")),
      cost_price: parseProductPrice(form.get("cost_price")),
    }
    if (!record.name) {
      setError("Isi nama barang.")
      return
    }
    if (record.sale_price === null || record.cost_price === null) {
      setError(
        "Isi harga jual dan harga beli dengan rupiah bulat dari Rp0 sampai Rp999.999.999."
      )
      return
    }
    setError("")
    setBusy(true)

    try {
      const query =
        editing === "new"
          ? client.from("products").insert(record)
          : client.from("products").update(record).eq("id", editing.id)
      const { data, error } = await query.select(productFields).single()
      if (error) {
        setError(
          error.code === "23505"
            ? "Nama barang ini sudah ada."
            : "Barang gagal disimpan. Silakan coba lagi."
        )
        return
      }
      setProducts((previous) =>
        [...previous.filter((product) => product.id !== data.id), data].sort(
          (a, b) => a.name.localeCompare(b.name, "id")
        )
      )
      setEditing(null)
      setStatus("Barang tersimpan.")
    } catch {
      setError("Barang gagal disimpan. Silakan coba lagi.")
    } finally {
      setBusy(false)
    }
  }

  async function removeProduct(item: Product) {
    if (
      busy ||
      !window.confirm(
        `Hapus “${item.name}” dari daftar barang? Laporan yang sudah disimpan tetap menyimpan rinciannya.`
      )
    )
      return
    setBusy(true)
    setStatus("")
    setError("")
    try {
      const result = await client
        .from("products")
        .delete()
        .eq("id", item.id)
        .select("id")
        .single()
      if (result.error) throw result.error
      setProducts((previous) =>
        previous.filter((product) => product.id !== item.id)
      )
      if (editing !== "new" && editing?.id === item.id) setEditing(null)
      setStatus(`${item.name} dihapus dari daftar barang.`)
    } catch {
      setError("Barang gagal dihapus. Muat ulang daftar dan coba lagi.")
    } finally {
      setBusy(false)
    }
  }

  const product = editing === "new" ? null : editing
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-0 grow text-sm font-bold">
          Cari nama barang
          <input
            type="search"
            className={input}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <Button
          type="button"
          disabled={busy || loading || loadError}
          onClick={() => edit("new")}
        >
          Tambah barang
        </Button>
      </div>
      {editing && (
        <form
          key={editing === "new" ? "new" : editing.id}
          onSubmit={save}
          className="space-y-4 border-2 bg-card p-4 shadow-md"
        >
          <h2 className="font-head text-lg">
            {product ? "Ubah barang" : "Tambah barang"}
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-sm font-bold">
              Nama barang
              <input
                className={input}
                name="name"
                maxLength={120}
                defaultValue={product?.name}
                required
              />
            </label>
            <PriceField
              label="Harga jual"
              name="sale_price"
              initial={product?.sale_price}
            />
            <PriceField
              label="Harga beli"
              name="cost_price"
              initial={product?.cost_price}
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={busy}>
              {busy ? "Menyimpan…" : "Simpan barang"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => edit(null)}
            >
              Batal
            </Button>
          </div>
        </form>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {status && (
        <p role="status" className="text-sm">
          {status}
        </p>
      )}
      {loading && <p role="status">Memuat daftar barang…</p>}
      {loadError && !loading && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert">Daftar barang gagal dimuat.</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setLoading(true)
              setAttempt(attempt + 1)
            }}
          >
            Coba lagi
          </Button>
        </div>
      )}
      {!loading && !loadError && (
        <div className="overflow-x-auto border-2 bg-card shadow-md">
          <table className="w-full text-left text-sm tabular-nums">
            <thead className="bg-primary">
              <tr>
                {["Nama barang", "Harga jual", "Harga beli", "Aksi"].map(
                  (label) => (
                    <th key={label} scope="col" className="px-3 py-3">
                      {label}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {pageProducts.map((item) => (
                <tr key={item.id} className="border-t-2">
                  <th scope="row" className="px-3 py-3">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => edit(item)}
                      className="cursor-pointer font-bold underline underline-offset-4"
                    >
                      {item.name}
                    </button>
                  </th>
                  <td className="px-3 py-3 whitespace-nowrap">
                    {currency.format(item.sale_price)}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    {currency.format(item.cost_price)}
                  </td>
                  <td className="px-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="min-h-11 text-destructive"
                      disabled={busy}
                      aria-label={`Hapus ${item.name}`}
                      onClick={() => void removeProduct(item)}
                    >
                      Hapus
                    </Button>
                  </td>
                </tr>
              ))}
              {totalProducts === 0 && (
                <tr>
                  <td colSpan={4} className="border-t-2 p-4">
                    {products.length
                      ? "Tidak ada barang yang cocok."
                      : "Belum ada barang."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      {!loading && !loadError && totalProducts > 0 && (
        <nav
          aria-label="Halaman daftar barang"
          className="flex flex-wrap items-center justify-between gap-3 text-sm"
        >
          <p role="status">
            Barang {pageStart + 1}–{pageStart + pageProducts.length} dari{" "}
            {totalProducts}
          </p>
          {pageCount > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Halaman sebelumnya"
                disabled={currentPage === 1}
                onClick={() => setPagination({ query, page: currentPage - 1 })}
              >
                <IconChevronLeft className="size-5" aria-hidden="true" />
              </Button>
              <span>
                Halaman {currentPage} dari {pageCount}
              </span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Halaman berikutnya"
                disabled={currentPage === pageCount}
                onClick={() => setPagination({ query, page: currentPage + 1 })}
              >
                <IconChevronRight className="size-5" aria-hidden="true" />
              </Button>
            </div>
          )}
        </nav>
      )}
    </div>
  )
}

export default function ProductsPage() {
  const client = useClient()
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-8">
      <h1 className="font-head text-3xl sm:text-5xl">Daftar Barang</h1>
      <Catalog client={client} />
    </main>
  )
}
