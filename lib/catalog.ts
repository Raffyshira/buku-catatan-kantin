import type { SupabaseClient } from "@supabase/supabase-js"

export type Product = {
  id: string
  name: string
  sale_price: number
  cost_price: number
}
export const productFields = "id,name,sale_price,cost_price"

export async function loadCatalog(
  client: SupabaseClient,
  signal?: AbortSignal
) {
  const catalog: Product[] = []
  const fetchSize = 500
  let total = 0
  do {
    const offset = catalog.length
    const query = client
      .from("products")
      .select(productFields, offset === 0 ? { count: "exact" } : undefined)
      .order("name")
      .order("id")
      .range(offset, offset + fetchSize - 1)
    if (signal) query.abortSignal(signal)
    const { data, error, count } = await query
    if (error) throw error
    if (count !== null) total = count
    if (!data.length) break
    catalog.push(...data)
  } while (catalog.length < total)

  if (
    catalog.length !== total ||
    new Set(catalog.map((p) => p.id)).size !== total
  ) {
    throw new Error("Katalog berubah saat dimuat.")
  }
  return catalog
}
