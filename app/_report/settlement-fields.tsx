import { IconPlus, IconTrash } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import {
  amount,
  settlementFields,
  settlementSummary,
  type Settlement,
} from "@/lib/monthly-report"
import { RupiahField } from "@/components/rupiah-field"
import { input } from "./shared"

type SettlementProps = {
  draft: Settlement
  values: Settlement | null
  totalSales: bigint
  disabled: boolean
  onChange: (values: Settlement) => void
}

export function SettlementFields({
  draft,
  values,
  totalSales,
  disabled,
  onChange,
}: SettlementProps) {
  const summary = values && settlementSummary(totalSales, values)
  const extras = draft.extras ?? []
  function updateRow(index: number, patch: { name?: string; amount?: string }) {
    onChange({
      ...draft,
      extras: extras.map((row, i) =>
        i === index ? { ...row, ...patch } : row
      ),
    })
  }
  return (
    <fieldset
      disabled={disabled}
      className="min-w-0 space-y-3 border-2 bg-card px-4 pb-3 shadow-sm"
    >
      <legend className="px-2 font-bold">Rekap setoran</legend>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {settlementFields.map(({ key, label }) => (
          <RupiahField
            key={key}
            label={label}
            value={draft[key] ?? ""}
            onChange={(value) => onChange({ ...draft, [key]: value })}
          />
        ))}
      </div>
      {extras.map((row, index) => (
        <div
          key={index}
          className="grid grid-cols-[1fr_auto] items-end gap-3 sm:grid-cols-[2fr_1fr_auto]"
        >
          <label className="col-span-2 min-w-0 text-sm font-bold sm:col-span-1">
            Nama tambahan {index + 1}
            <input
              className={input}
              value={row.name}
              placeholder="Misalnya, ongkos kirim"
              onChange={(event) =>
                updateRow(index, { name: event.target.value })
              }
            />
          </label>
          <RupiahField
            label={`Nominal ${index + 1}`}
            value={row.amount}
            onChange={(amount) => updateRow(index, { amount })}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-destructive"
            aria-label={`Hapus baris tambahan ${index + 1}`}
            onClick={() =>
              onChange({
                ...draft,
                extras: extras.filter((_, i) => i !== index),
              })
            }
          >
            <IconTrash />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() =>
          onChange({ ...draft, extras: [...extras, { name: "", amount: "" }] })
        }
      >
        <IconPlus /> Tambah baris
      </Button>
      {summary ? (
        <dl
          className="grid gap-3 border-t-2 pt-3 sm:grid-cols-2"
          aria-live="polite"
        >
          <div>
            <dt className="text-sm font-bold">Total setoran</dt>
            <dd className="text-xl font-bold tabular-nums">
              {amount(summary.total)}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-bold">
              Selisih (Total Jual − Total setoran)
            </dt>
            <dd className="text-xl font-bold tabular-nums">
              {amount(summary.difference)}
            </dd>
          </div>
        </dl>
      ) : (
        <p role="alert" className="text-sm font-bold text-destructive">
          Lengkapi nama dan nominal pada setiap baris tambahan yang diisi.
          Gunakan rupiah bulat tanpa tanda minus.
        </p>
      )}
    </fieldset>
  )
}
