import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
export const statuses = ["pending", "approved", "scheduled", "rejected", "completed", "cancelled"]
export function Choice({
  label,
  value,
  values,
  change,
}: {
  label: string
  value: string
  values: string[]
  change: (v: string) => void
}) {
  return (
    <Select value={value} onValueChange={change}>
      <SelectTrigger aria-label={label} className="min-w-28 h-9 capitalize rounded-xl">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {values.map((v) => (
          <SelectItem key={v} value={v} className="capitalize">
            {v}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
export function Pager({ page, count, change }: { page: number; count: number; change: (v: number) => void }) {
  if (count <= 8) return null
  return (
    <div className="flex justify-between items-center gap-1 text-xs">
      <Button size="sm" variant="outline" disabled={!page} onClick={() => change(page - 1)}>
        Previous
      </Button>
      <span aria-live="polite">
        Page {page + 1} of {Math.ceil(count / 8)}
      </span>
      <Button size="sm" variant="outline" disabled={(page + 1) * 8 >= count} onClick={() => change(page + 1)}>
        Next
      </Button>
    </div>
  )
}
