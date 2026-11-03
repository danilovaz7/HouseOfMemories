const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/

export const WEEKDAY_LABELS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]

export function isDateKey(value: unknown): value is string {
  if (typeof value !== "string") return false
  const match = DATE_KEY_RE.exec(value)
  if (!match) return false
  const [, y, m, d] = match
  const date = new Date(Number(y), Number(m) - 1, Number(d))
  return (
    date.getFullYear() === Number(y) &&
    date.getMonth() === Number(m) - 1 &&
    date.getDate() === Number(d)
  )
}

export function toDateKey(date: Date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

export function fromDateKey(key: string) {
  const [y, m, d] = key.split("-").map(Number)
  return new Date(y, m - 1, d)
}

export function todayKey() {
  return toDateKey(new Date())
}

export function addMonths(date: Date, amount: number) {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1)
}

export function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

/** Six full weeks (Sunday first) so the grid height never jumps between months. */
export function monthGridKeys(month: Date) {
  const first = startOfMonth(month)
  const start = new Date(first)
  start.setDate(first.getDate() - first.getDay())
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(start)
    day.setDate(start.getDate() + index)
    return toDateKey(day)
  })
}

export function formatMonthTitle(month: Date) {
  const label = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
  }).format(month)
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function formatDayLong(key: string) {
  const label = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(fromDateKey(key))
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function formatDayShort(key: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: "short",
  })
    .format(fromDateKey(key))
    .replace(".", "")
}

export function relativeDayLabel(key: string, today = todayKey()) {
  const diff = Math.round(
    (fromDateKey(key).getTime() - fromDateKey(today).getTime()) / 86_400_000,
  )
  if (diff === 0) return "Hoje"
  if (diff === 1) return "Amanhã"
  if (diff === -1) return "Ontem"
  if (diff < 0) return `Há ${-diff} dias`
  if (diff < 7) return `Em ${diff} dias`
  return formatDayShort(key)
}
