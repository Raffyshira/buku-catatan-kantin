import type { SupabaseClient } from "@supabase/supabase-js"
import { loadCatalog } from "./catalog"
import { reportPages } from "./report-order"
import type { SourceReport } from "./monthly-report"

const fields = "month,sheet,revision"

async function latestReport(client: SupabaseClient, month: string) {
  const { data, error } = await client
    .from("monthly_reports")
    .select(fields)
    .lt("month", month)
    .not("sheet->items->0", "is", null)
    .order("month", { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return data as SourceReport | null
}

export async function loadReportCatalog(client: SupabaseClient) {
  return reportPages(await loadCatalog(client)).flat()
}

export async function loadPreview(client: SupabaseClient, month: string) {
  const [products, latest] = await Promise.all([
    loadReportCatalog(client),
    latestReport(client, month),
  ])
  return { products, latest }
}

export type Preview = Awaited<ReturnType<typeof loadPreview>>

export function previewChanged(previous: Preview, next: Preview) {
  return (
    previous.latest?.month !== next.latest?.month ||
    previous.latest?.revision !== next.latest?.revision ||
    JSON.stringify(previous.products) !== JSON.stringify(next.products)
  )
}

export async function loadSources(client: SupabaseClient, months: string[]) {
  if (!months.length) return []
  const { data, error } = await client
    .from("monthly_reports")
    .select(fields)
    .in("month", months)
  if (error) throw error
  return data as SourceReport[]
}

export async function loadAllReports(client: SupabaseClient) {
  const reports: SourceReport[] = []
  const pageSize = 50
  let total = 0
  do {
    const query = client
      .from("monthly_reports")
      .select(fields, reports.length ? undefined : { count: "exact" })
      .order("month")
      .limit(pageSize)
    if (reports.length) query.gt("month", reports[reports.length - 1].month)
    const { data, error, count } = await query
    if (error) throw error
    if (count !== null) total = count
    if (!data.length) break
    reports.push(...data)
  } while (reports.length < total)
  if (reports.length !== total) throw new Error("Daftar laporan berubah.")
  return reports
}
