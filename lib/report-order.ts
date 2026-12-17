import type { Item } from "./monthly-report"

// Each list follows one populated page of table-penjualan-baru.docx.
const templatePages = [
  [
    "POP MIE B",
    "POP MIE K",
    "POP MIE DOWER",
    "POP MIE GORENG B",
    "POP MIE GORENG K",
    "POP MIE KARI LAVA",
    "POP MIE BAKSO GRT",
  ],
  [
    "ABC +",
    "ABS SUSU",
    "AQUA BESAR",
    "AQUA GELASAN",
    "AQUA TANGGUNG",
    "FLORIDINA",
    "FRESHTEA 300 ML",
    "FRESHTEA 500 ML",
    "INDOMILK",
    "KOPI KAPAL API",
    "MILO B",
    "MILO K",
    "SERU IMUT",
    "SERU TANGGUNG",
    "TEH",
    "TEH PUCUK",
    "WHITE COFFEE",
    "CAPPUCINO",
    "OATSIDE",
    "CHOCO SOES",
    "RICHESSE",
    "POCKY B",
    "BENDERA B",
    "BENDERA K",
    "TWISKO",
  ],
  [
    "2000 JUMBO (138 gr)",
    "2000 K (24 gr)",
    "2000 RENTENG (15 gr)",
    "2000 TANGGUNG (62 gr)",
    "BENG - BENG",
    "CHITATO LITE RENTENG",
    "CRISPY",
    "DUO SUS",
    "GOOD TIME KOTAK",
    "GOOD TIME SAK",
    "HAPPY TOS RENTENG",
    "HAPPY TOS HIJAU",
    "HAPPY TOS MERAH",
    "KACANG KULIT BAWANG H",
    "KACANG ROSTA R",
    "NABATI KECIL",
    "NORIGO RL B",
    "NORI BOOM K (RL)",
    "NORI POP",
    "NYAM - NYAM KOTAK B",
    "NYAM - NYAM KOTAK K",
    "OREO B",
    "OREO K",
    "OREO T",
    "PERMEN SUNDUK",
    "BENG - BENG MAX",
  ],
  [
    "POCKY",
    "PIATOS B (75 gr)",
    "PIATOS T (35 gr)",
    "POTABEE (68 gr)",
    "POTABEE (35 gr)",
    "SIPP (16 gr)",
    "SIPP (50 gr)",
    "TARO JUMBO (130 gr)",
    "TARO (62/68 gr)",
    "TARO (36/32 gr)",
    "TIC - TIC B",
    "TIC - TIC T",
    "TIC - TAC",
    "SARI GANDUM B",
    "SARI GANDUM K",
    "ROMA MALKIST MERAH",
    "ROMA AMBON",
    "ROMA COCO",
    "ROMA / BERRY KEJU",
    "BETTER B",
    "BETTER K",
    "SNAPS",
    "WILLONG/GOPELI/JET Z",
    "Q-TELLA",
    "CHITATO RENTENG BBQ",
    "PIATTOS RL",
  ],
  [
    "PILUS",
    "CHOKI - CHOKI",
    "WAFFLE",
    "CHOCOLATOS",
    "LAYS RL",
    "PIATOS RENTENG",
    "RL MAMASUKA",
    "RL FOOD",
    "SKM",
    "BEBETO",
    "PEMBALUT ISI 2",
    "PAMPERS",
    "TISU B",
    "TISU SAKU",
    "PEMBALUT K",
    "MINYAK KAYU PUTIH",
    "HANSAPLAST",
    "SABUN PADAT",
    "SABUN CAIR",
    "SHAMPOO",
    "CONDITIONER",
    "KRESEK",
    "POTABEE R",
    "TARO R",
    "PIATTOS RL R",
    "GOGORIO",
  ],
]

export const rowsPerPage = 26

function nameKey(name: string) {
  return name.trim().replace(/\s+/g, " ").toLocaleUpperCase("id")
}

const templateNames = new Set(templatePages.flat().map(nameKey))

// Keep the original rows intact, including distinct products with the same name.
export function reportPages<T extends { name: string }>(items: readonly T[]) {
  const byName = new Map<string, T[]>()
  const extras: T[] = []
  for (const item of items) {
    const key = nameKey(item.name)
    if (!templateNames.has(key)) {
      extras.push(item)
      continue
    }
    const rows = byName.get(key)
    if (rows) rows.push(item)
    else byName.set(key, [item])
  }

  const pages: T[][] = []
  function addGroup(rows: T[]) {
    for (let i = 0; i < rows.length; i += rowsPerPage) {
      pages.push(rows.slice(i, i + rowsPerPage))
    }
  }
  for (const names of templatePages) {
    addGroup(names.flatMap((name) => byName.get(nameKey(name)) ?? []))
  }
  addGroup(extras)
  return pages
}

const filteredPageSize = 25

export function visibleReportPage(
  itemPages: Item[][],
  { search, filter, page }: { search: string; filter: string; page: number }
) {
  const query = search.trim().toLocaleLowerCase("id")
  if (!query && filter === "Semua") {
    const pages = Math.max(1, itemPages.length)
    const currentPage = Math.min(page, pages)
    return { pages, currentPage, visible: itemPages[currentPage - 1] ?? [] }
  }

  const matches = itemPages.flat().filter((item) => {
    if (!item.name.toLocaleLowerCase("id").includes(query)) return false
    if (filter === "Stok awal kosong") return item.opening === null
    if (filter === "Semua") return true
    return Boolean(item.checked) === (filter === "Sudah dicek")
  })
  const pages = Math.max(1, Math.ceil(matches.length / filteredPageSize))
  const currentPage = Math.min(page, pages)
  const start = (currentPage - 1) * filteredPageSize
  return {
    pages,
    currentPage,
    visible: matches.slice(start, start + filteredPageSize),
  }
}

export function nextUnchecked(items: Item[], currentId: string) {
  const index = items.findIndex((item) => item.id === currentId)
  return (
    items.slice(index + 1).find((item) => !item.checked) ??
    items.slice(0, index).find((item) => !item.checked)
  )
}
