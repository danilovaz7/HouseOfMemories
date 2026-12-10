import { fromDateKey, toDateKey, zonedDateTimeToUtc } from "@/lib/dates"
import { DEFAULT_REMIND_BEFORE, type AppState, type Category, type Memory } from "@/lib/types"

/**
 * Converte tarefas em eventos de agenda (iCalendar / .ics).
 * Usado para assinar o céu no Google Agenda / Apple Calendário e para
 * adicionar uma tarefa só à agenda do celular, com alarme.
 */

const EVENT_MINUTES = 30

function escapeText(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;")
}

/** Linhas de no máximo 75 caracteres, como pede o formato. */
function fold(line: string) {
  if (line.length <= 75) return line
  const parts: string[] = []
  let rest = line
  parts.push(rest.slice(0, 75))
  rest = rest.slice(75)
  while (rest.length) {
    parts.push(` ${rest.slice(0, 74)}`)
    rest = rest.slice(74)
  }
  return parts.join("\r\n")
}

function utcStamp(date: Date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")
}

function dateStamp(dateKey: string) {
  return dateKey.replace(/-/g, "")
}

const WEEKDAY_CODES = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"]

export function repeatRule(memory: Memory) {
  if (!memory.repeat || !memory.dueDate) return null
  switch (memory.repeat) {
    case "daily":
      return "FREQ=DAILY"
    case "weekdays":
      return "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR"
    case "weekly":
      return `FREQ=WEEKLY;BYDAY=${WEEKDAY_CODES[fromDateKey(memory.dueDate).getDay()]}`
    case "monthly":
      return `FREQ=MONTHLY;BYMONTHDAY=${memory.repeatDay ?? fromDateKey(memory.dueDate).getDate()}`
  }
}

/** Início e fim do evento: com horário vira 30 min; sem horário, dia inteiro. */
export function eventTimes(memory: Memory, timeZone: string) {
  if (!memory.dueDate) return null
  if (memory.dueTime) {
    const start = zonedDateTimeToUtc(memory.dueDate, memory.dueTime, timeZone)
    const end = new Date(start.getTime() + EVENT_MINUTES * 60_000)
    return { allDay: false as const, start, end }
  }
  const next = fromDateKey(memory.dueDate)
  next.setDate(next.getDate() + 1)
  return { allDay: true as const, startKey: memory.dueDate, endKey: toDateKey(next) }
}

function eventLines(
  memory: Memory,
  category: Category | undefined,
  timeZone: string,
  appUrl: string,
) {
  const times = eventTimes(memory, timeZone)
  if (!times) return []
  const lines = [
    "BEGIN:VEVENT",
    `UID:${memory.id}@house-of-memories`,
    `DTSTAMP:${utcStamp(new Date(memory.updatedAt || Date.now()))}`,
    `SUMMARY:${escapeText(memory.title)}`,
  ]
  if (times.allDay) {
    lines.push(`DTSTART;VALUE=DATE:${dateStamp(times.startKey)}`)
    lines.push(`DTEND;VALUE=DATE:${dateStamp(times.endKey)}`)
    lines.push("TRANSP:TRANSPARENT")
  } else {
    lines.push(`DTSTART:${utcStamp(times.start)}`)
    lines.push(`DTEND:${utcStamp(times.end)}`)
  }
  const rule = repeatRule(memory)
  if (rule) lines.push(`RRULE:${rule}`)
  const description = [category ? `Tipo: ${category.name}` : "", memory.notes ?? ""]
    .filter(Boolean)
    .join("\n\n")
  if (description) lines.push(`DESCRIPTION:${escapeText(description)}`)
  if (category) lines.push(`CATEGORIES:${escapeText(category.name)}`)
  lines.push(`URL:${appUrl}`)
  if (!times.allDay) {
    const before = memory.remindBefore ?? DEFAULT_REMIND_BEFORE
    lines.push(
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escapeText(memory.title)}`,
      `TRIGGER:-PT${before}M`,
      "END:VALARM",
    )
  }
  lines.push("END:VEVENT")
  return lines
}

function wrap(lines: string[], name?: string) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//House of Memories//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...(name
      ? [
          `X-WR-CALNAME:${escapeText(name)}`,
          // Pede aos apps que atualizem a assinatura com frequência.
          "REFRESH-INTERVAL;VALUE=DURATION:PT15M",
          "X-PUBLISHED-TTL:PT15M",
        ]
      : []),
    ...lines,
    "END:VCALENDAR",
  ]
    .map(fold)
    .join("\r\n")
    .concat("\r\n")
}

/** Calendário completo do céu: tarefas ativas com data. */
export function buildCalendar(state: AppState, timeZone: string, appUrl: string) {
  const categories = new Map(state.categories.map((c) => [c.id, c]))
  const lines = state.memories
    .filter((memory) => !memory.completedAt && memory.dueDate)
    .flatMap((memory) =>
      eventLines(memory, categories.get(memory.categoryId), timeZone, appUrl),
    )
  return wrap(lines, "House of Memories")
}

/** Um evento só, para baixar e abrir na agenda do aparelho. */
export function buildSingleEvent(
  memory: Memory,
  category: Category | undefined,
  timeZone: string,
  appUrl: string,
) {
  return wrap(eventLines(memory, category, timeZone, appUrl))
}

/** Link do Google Agenda já preenchido (abre o app no Android). */
export function googleCalendarLink(
  memory: Memory,
  category: Category | undefined,
  timeZone: string,
  appUrl: string,
) {
  const times = eventTimes(memory, timeZone)
  if (!times) return null
  const dates = times.allDay
    ? `${dateStamp(times.startKey)}/${dateStamp(times.endKey)}`
    : `${utcStamp(times.start)}/${utcStamp(times.end)}`
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: memory.title,
    dates,
    details: [category ? `Tipo: ${category.name}` : "", memory.notes ?? "", appUrl]
      .filter(Boolean)
      .join("\n\n"),
    ctz: timeZone,
  })
  const rule = repeatRule(memory)
  if (rule) params.set("recur", `RRULE:${rule}`)
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}
