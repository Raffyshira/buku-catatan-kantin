import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"

export function ReportPagination({
  pages,
  currentPage,
  goToPage,
}: {
  pages: number
  currentPage: number
  goToPage: (page: number) => void
}) {
  if (pages <= 1) return null
  return (
    <nav
      aria-label="Halaman daftar barang"
      className="flex flex-wrap items-center justify-center gap-1.5 pt-1 sm:gap-2"
    >
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-10 min-w-8 p-1 sm:min-w-10"
        aria-label="Halaman sebelumnya"
        disabled={currentPage === 1}
        onClick={() => goToPage(currentPage - 1)}
      >
        <IconChevronLeft className="size-5" aria-hidden="true" />
      </Button>
      {Array.from({ length: pages }, (_, index) => {
        const number = index + 1
        const active = number === currentPage
        return (
          <Button
            key={number}
            type="button"
            variant={active ? "default" : "outline"}
            size="icon"
            className="h-10 min-w-8 p-1 tabular-nums aria-[current=page]:font-bold sm:min-w-10"
            aria-label={`Halaman ${number}`}
            aria-current={active ? "page" : undefined}
            onClick={() => goToPage(number)}
          >
            {number}
          </Button>
        )
      })}
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-10 min-w-8 p-1 sm:min-w-10"
        aria-label="Halaman berikutnya"
        disabled={currentPage === pages}
        onClick={() => goToPage(currentPage + 1)}
      >
        <IconChevronRight className="size-5" aria-hidden="true" />
      </Button>
    </nav>
  )
}
