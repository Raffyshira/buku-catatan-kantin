import { editRupiah, formatRupiahDigits } from "@/lib/rupiah"

export function RupiahField({
  label,
  name,
  required,
  value,
  onChange,
}: {
  label: string
  name?: string
  required?: boolean
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label className="min-w-0 text-sm font-bold">
      {label}
      <span className="sr-only"> (Rp)</span>
      <span className="relative block">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground"
        >
          Rp
        </span>
        <input
          className="block min-h-10 w-full border-2 bg-input py-1.5 pr-2 pl-10 text-right text-base tabular-nums"
          name={name}
          required={required}
          inputMode="numeric"
          placeholder="0"
          value={formatRupiahDigits(value)}
          onChange={(event) => {
            const field = event.currentTarget
            const { inputType, data } = event.nativeEvent as InputEvent
            const result = editRupiah(
              value,
              field.value,
              field.selectionStart ?? field.value.length,
              inputType ?? "",
              data
            )
            field.value = formatRupiahDigits(result.value)
            field.setSelectionRange(result.cursor, result.cursor)
            onChange(result.value)
          }}
        />
      </span>
    </label>
  )
}
