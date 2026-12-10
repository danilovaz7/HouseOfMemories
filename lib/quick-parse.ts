import { toDateKey } from "@/lib/dates"
import type { Category, Repeat } from "@/lib/types"

/**
 * Entende uma frase falada ou digitada, como
 * "faculdade entregar o relatório amanhã às 10h"
 * e separa tipo, dia, horário e o título que sobra.
 * Roda só no aparelho, sem serviço externo.
 */
export type QuickParse = {
  title: string
  categoryId?: string
  dueDate?: string
  dueTime?: string
  repeat?: Repeat
}

const WEEKDAYS: Record<string, number> = {
  domingo: 0,
  segunda: 1,
  terca: 2,
  quarta: 3,
  quinta: 4,
  sexta: 5,
  sabado: 6,
}

const MONTHS: Record<string, number> = {
  janeiro: 1,
  fevereiro: 2,
  marco: 3,
  abril: 4,
  maio: 5,
  junho: 6,
  julho: 7,
  agosto: 8,
  setembro: 9,
  outubro: 10,
  novembro: 11,
  dezembro: 12,
}

const NUMBER_WORDS: Record<string, number> = {
  uma: 1,
  um: 1,
  duas: 2,
  dois: 2,
  tres: 3,
  quatro: 4,
  cinco: 5,
  seis: 6,
  sete: 7,
  oito: 8,
  nove: 9,
  dez: 10,
  onze: 11,
  doze: 12,
}

/** Minúsculas sem acento, com o MESMO tamanho do texto original. */
function fold(text: string) {
  return Array.from(text)
    .map((char) => {
      const base = char.normalize("NFD").replace(/[̀-ͯ]/g, "")
      return (base.length === 1 ? base : char).toLowerCase()
    })
    .join("")
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

type Cut = { start: number; end: number }

function addDays(base: Date, days: number) {
  const date = new Date(base.getFullYear(), base.getMonth(), base.getDate())
  date.setDate(date.getDate() + days)
  return date
}

export function parseQuickInput(
  raw: string,
  categories: Category[],
  now = new Date(),
): QuickParse {
  const text = raw.replace(/\s+/g, " ").trim()
  const folded = fold(text)
  const cuts: Cut[] = []
  const result: QuickParse = { title: "" }

  function take(re: RegExp) {
    const match = re.exec(folded)
    if (!match) return null
    const overlaps = cuts.some(
      (cut) => match.index < cut.end && match.index + match[0].length > cut.start,
    )
    if (overlaps) return null
    cuts.push({ start: match.index, end: match.index + match[0].length })
    return match
  }

  // ---- Tipo / categoria (nome mais longo primeiro) ----
  const sorted = [...categories].sort((a, b) => b.name.length - a.name.length)
  for (const category of sorted) {
    const name = escapeRegExp(fold(category.name.trim())).replace(/\s+/g, "\\s+")
    if (!name) continue
    const match = take(
      new RegExp(
        `(?:^|\\s)(?:(?:na|no|em|pra|para|de|da|do)\\s+)?(?:(?:categoria|tipo|lista)\\s+(?:de\\s+)?)?${name}(?=$|[\\s,.:;!?])[,:.]?`,
      ),
    )
    if (match) {
      result.categoryId = category.id
      break
    }
  }

  // ---- Dia ----
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  let date: Date | null = null

  // ---- Repetição ("todo dia", "toda segunda", "todo dia 10") ----
  let repeatDate: Date | null = null
  let rm = take(
    /(?:^|\s)(?:todo\s+dia\s+util|todos\s+os\s+dias\s+uteis|(?:nos\s+|em\s+)?dias\s+uteis|de\s+segunda\s+a\s+sexta)(?=$|\W)/,
  )
  if (rm) {
    result.repeat = "weekdays"
    repeatDate = new Date(today)
    while (repeatDate.getDay() === 0 || repeatDate.getDay() === 6) {
      repeatDate.setDate(repeatDate.getDate() + 1)
    }
  }
  if (!result.repeat) {
    rm = take(/(?:^|\s)todo\s+(?:o\s+)?(?:dia\s+(\d{1,2})(?:\s+do\s+mes)?|mes)(?=$|\W)|(?:^|\s)mensalmente(?=$|\W)/)
    if (rm) {
      result.repeat = "monthly"
      const day = rm[1] ? Number(rm[1]) : today.getDate()
      let candidate = new Date(today.getFullYear(), today.getMonth(), day)
      if (candidate < today) candidate = new Date(today.getFullYear(), today.getMonth() + 1, day)
      if (day >= 1 && day <= 31) repeatDate = candidate
    }
  }
  if (!result.repeat) {
    rm = take(/(?:^|\s)(?:todo\s+dia|todos\s+os\s+dias|diariamente)(?=$|\W)/)
    if (rm) {
      result.repeat = "daily"
      repeatDate = today
    }
  }
  if (!result.repeat) {
    rm = take(
      /(?:^|\s)(?:toda|todas\s+as)\s+(domingo|segunda|terca|quarta|quinta|sexta|sabado)s?(?:[\s-]feiras?)?(?=$|\W)|(?:^|\s)todos\s+os\s+(domingo|sabado)s(?=$|\W)/,
    )
    if (rm) {
      result.repeat = "weekly"
      const target = WEEKDAYS[rm[1] ?? rm[2]]
      repeatDate = addDays(today, (target - today.getDay() + 7) % 7)
    }
  }
  if (!result.repeat) {
    rm = take(/(?:^|\s)(?:toda\s+semana|semanalmente)(?=$|\W)/)
    if (rm) {
      result.repeat = "weekly"
      repeatDate = today
    }
  }

  let m = take(/(?:^|\s)(?:para\s+|pra\s+)?depois\s+de\s+amanha(?=$|\W)/)
  if (m) date = addDays(today, 2)

  if (!date) {
    m = take(/(?:^|\s)(?:para\s+|pra\s+)?(?:hoje|hj)(?:\s+(?:a\s+noite|de\s+noite|a\s+tarde|de\s+manha))?(?=$|\W)/)
    if (m) date = today
  }
  if (!date) {
    m = take(/(?:^|\s)(?:para\s+|pra\s+)?amanha(?=$|\W)/)
    if (m) date = addDays(today, 1)
  }
  if (!date) {
    m = take(/(?:^|\s)(?:(?:na|para\s+a|pra)\s+)?(?:proxima\s+semana|semana\s+que\s+vem)(?=$|\W)/)
    if (m) date = addDays(today, 7)
  }
  if (!date) {
    m = take(
      /(?:^|\s)(?:(?:na|no|nesta|neste|nessa|nesse|esta|este|essa|esse|para\s+a|para\s+o|pra|ate)\s+)?(?:(proxima|proximo)\s+)?(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:[\s-]feira)?(?:\s+que\s+vem)?(?=$|\W)/,
    )
    if (m) {
      const target = WEEKDAYS[m[2]]
      let diff = (target - today.getDay() + 7) % 7
      if (diff === 0) diff = 7
      date = addDays(today, diff)
    }
  }
  if (!date) {
    m = take(/(?:^|\s)(?:(?:no|para\s+o|pra|ate\s+o)\s+)?(?:dia\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=$|\W)/)
    if (m) {
      const day = Number(m[1])
      const month = Number(m[2])
      let year = m[3] ? Number(m[3]) : today.getFullYear()
      if (year < 100) year += 2000
      const candidate = new Date(year, month - 1, day)
      if (!m[3] && candidate < today) candidate.setFullYear(year + 1)
      if (candidate.getDate() === day) date = candidate
    }
  }
  if (!date) {
    m = take(
      /(?:^|\s)(?:(?:no|para\s+o|pra|ate\s+o)\s+)?dia\s+(\d{1,2})(?:\s+de\s+(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro))?(?=$|\W)/,
    )
    if (m) {
      const day = Number(m[1])
      let candidate: Date
      if (m[2]) {
        candidate = new Date(today.getFullYear(), MONTHS[m[2]] - 1, day)
        if (candidate < today) candidate.setFullYear(today.getFullYear() + 1)
      } else {
        candidate = new Date(today.getFullYear(), today.getMonth(), day)
        if (candidate < today) {
          candidate = new Date(today.getFullYear(), today.getMonth() + 1, day)
        }
      }
      if (candidate.getDate() === day) date = candidate
    }
  }

  // ---- Horário ----
  let time: string | null = null
  m = take(/(?:^|\s)(?:(?:as|ao|a)\s+)?meio[\s-]dia(?:\s+e\s+meia)?(?=$|\W)/)
  if (m) time = /meia/.test(m[0]) ? "12:30" : "12:00"

  if (!time) {
    m = take(/(?:^|\s)(?:(?:as|ao|a)\s+)?meia[\s-]noite(?=$|\W)/)
    if (m) time = "00:00"
  }
  if (!time) {
    // "às 10", "10h", "10h30", "10:30", "às 3 da tarde", "às três e meia"
    const timeRe =
      /(?:^|\s)(?:(as|ate\s+as|por\s+volta\s+das)\s+)?(\d{1,2}|uma|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze)(?:(?::|h)(\d{2})|\s*(h|hrs?|horas?)(?:\s*(?:e\s+)?(\d{1,2}))?)?(?:\s+e\s+(meia|\d{1,2}(?:\s+minutos?)?))?(?:\s+(?:da|de)\s+(manha|tarde|noite|madrugada))?(?=$|\W)/g
    let tm: RegExpExecArray | null
    while (!time && (tm = timeRe.exec(folded))) {
      const match = tm
      const hasPrefix = Boolean(match[1])
      const hasSuffix = Boolean(match[3] || match[4] || match[6] || match[7])
      const overlaps = cuts.some(
        (cut) => match.index < cut.end && match.index + match[0].length > cut.start,
      )
      if (overlaps || (!hasPrefix && !hasSuffix)) continue
      let hour = /^\d+$/.test(match[2]) ? Number(match[2]) : NUMBER_WORDS[match[2]]
      let minute = 0
      if (match[3]) minute = Number(match[3])
      else if (match[5]) minute = Number(match[5])
      if (match[6]) minute = match[6] === "meia" ? 30 : parseInt(match[6], 10)
      const period = match[7]
      if ((period === "tarde" || period === "noite") && hour < 12) hour += 12
      if (hour > 23 || minute > 59) continue
      time = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`
      cuts.push({ start: match.index, end: match.index + match[0].length })
    }
  }

  if (!date && repeatDate) date = repeatDate

  if (time && !date) {
    // Só horário: hoje se ainda não passou, senão amanhã.
    const [h, min] = time.split(":").map(Number)
    const at = new Date(today)
    at.setHours(h, min)
    date = at.getTime() > now.getTime() ? today : addDays(today, 1)
  }

  if (date && time && result.repeat && date.getTime() === today.getTime()) {
    // "todo dia às 7h" falado às 8h: começa na próxima ocorrência.
    const [h, min] = time.split(":").map(Number)
    const at = new Date(today)
    at.setHours(h, min)
    if (at.getTime() <= now.getTime()) {
      const step = result.repeat === "weekly" ? 7 : 1
      date = addDays(today, step)
      if (result.repeat === "weekdays") {
        while (date.getDay() === 0 || date.getDay() === 6) date = addDays(date, 1)
      }
      if (result.repeat === "monthly") {
        date = new Date(today.getFullYear(), today.getMonth() + 1, today.getDate())
      }
    }
  }

  if (date) result.dueDate = toDateKey(date)
  if (time) result.dueTime = time

  // ---- Título: o que sobrou ----
  cuts.sort((a, b) => a.start - b.start)
  let title = ""
  let cursor = 0
  for (const cut of cuts) {
    title += `${text.slice(cursor, cut.start)} `
    cursor = cut.end
  }
  title += text.slice(cursor)

  title = title
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .trim()
    .replace(/^(?:(?:me\s+)?lembr(?:ar|e|a)(?:-me)?\s+(?:de\s+|que\s+)?|anota(?:r)?\s+(?:a[ií]\s+)?(?:que\s+)?|(?:eu\s+)?(?:preciso|tenho\s+que|tenho\s+de)\s+)/i, "")
    .replace(/^[,.;:\-–\s]+|[,;:\-–\s]+$/g, "")
    .replace(/\s+(?:para|pra|de|da|do|no|na|em|as|às|e|que|ate|até)$/i, "")
    .replace(/[,.;:]$/, "")
    .trim()

  result.title = title ? title.charAt(0).toUpperCase() + title.slice(1) : ""
  return result
}
