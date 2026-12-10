const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/

const TIME_KEY_RE = /^([01]\d|2[0-3]):([0-5]\d)$/

export function isTimeKey(value: unknown): value is string {
  return typeof value === "string" && TIME_KEY_RE.test(value)
}

export function formatRemindBefore(minutes: number) {
  if (minutes === 0) return "Na hora"
  if (minutes < 60) return `${minutes} min antes`
  if (minutes === 1440) return "1 dia antes"
  if (minutes % 60 === 0) return `${minutes / 60} h antes`
  return `${minutes} min antes`
}

/** Junta data + hora locais numa Date do aparelho. */
export function localDateTime(dateKey: string, time: string) {
  const date = fromDateKey(dateKey)
  const [h, m] = time.split(":").map(Number)
  date.setHours(h, m, 0, 0)
  return date
}

/**
 * Converte data/hora "de parede" num fuso IANA para o instante UTC.
 * Usado no servidor, que roda em UTC, para saber quando avisar.
 */
export function zonedDateTimeToUtc(dateKey: string, time: string, timeZone: string) {
  const [y, mo, d] = dateKey.split("-").map(Number)
  const [h, mi] = time.split(":").map(Number)
  const guess = Date.UTC(y, mo - 1, d, h, mi)
  const offset = timeZoneOffsetMs(new Date(guess), timeZone)
  const first = guess - offset
  const offset2 = timeZoneOffsetMs(new Date(first), timeZone)
  return new Date(guess - offset2)
}

function timeZoneOffsetMs(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date)
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"))
  return asUtc - Math.floor(date.getTime() / 1000) * 1000
}

/** Data (YYYY-MM-DD) e hora (HH:MM) atuais num fuso IANA. */
export function nowInTimeZone(timeZone: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(now)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00"
  return {
    dateKey: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${get("hour")}:${get("minute")}`,
  }
}

export function isValidTimeZone(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 64) return false
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value })
    return true
  } catch {
    return false
  }
}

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
