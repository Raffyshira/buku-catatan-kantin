import { useState, useMemo } from "react"
import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox"
import { useDebounce } from "@/hooks/use-debounce"
import {
  Combobox,
  ComboboxTrigger,
  ComboboxInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxList,
  ComboboxItem,
} from "@/components/ui/combobox"
import type { Product } from "@/lib/catalog"

export function ProductPicker({
  products,
  product,
  busy,
  onSelect,
}: {
  products: Product[]
  product: Product | undefined
  busy: boolean
  onSelect: (id: string) => void
}) {
  const [search, setSearch] = useState("")
  const query = useDebounce(search, 300)
  const searchPending = search !== "" && search !== query
  const { contains } = ComboboxPrimitive.useFilter()
  const filteredProducts = useMemo(() => {
    if (searchPending) return []
    if (search === "") return products
    return products.filter((entry) => contains(entry.name, query))
  }, [contains, products, query, search, searchPending])

  return (
    <div className="min-w-0 sm:col-span-3">
      <label htmlFor="pilih-barang" className="text-sm font-bold">
        Barang dari daftar
      </label>
      <Combobox
        items={products}
        filteredItems={filteredProducts}
        onInputValueChange={(value) => setSearch(value.trim())}
        value={product ?? null}
        onValueChange={(entry) => onSelect(entry?.id ?? "")}
        itemToStringLabel={(entry) => entry.name}
        itemToStringValue={(entry) => entry.id}
        isItemEqualToValue={(left, right) => left.id === right.id}
        disabled={busy}
        autoHighlight
        required
      >
        <ComboboxTrigger
          id="pilih-barang"
          type="button"
          className="flex min-h-11 w-full items-center justify-between gap-2 rounded border-2 bg-input px-3 text-left shadow-sm"
        >
          <span className="truncate">{product?.name ?? "Pilih barang"}</span>
        </ComboboxTrigger>
        <ComboboxContent className="min-w-0 bg-white">
          <ComboboxInput
            aria-label="Cari nama barang"
            placeholder="Cari nama barang…"
            className="m-2 min-h-10 w-[calc(100%-1rem)] rounded border-2 bg-input px-2"
          />
          <ComboboxEmpty>
            {searchPending ? "Mencari barang…" : "Barang tidak ditemukan."}
          </ComboboxEmpty>
          <ComboboxList>
            {(entry: Product) => (
              <ComboboxItem key={entry.id} value={entry} className="min-h-10">
                {entry.name}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  )
}
