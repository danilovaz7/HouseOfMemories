import { fromDateKey, toDateKey } from "@/lib/dates"
import type { Memory, Repeat } from "@/lib/types"

export const REPEAT_OPTIONS: { value: Repeat; label: string }[] = [
  { value: "daily", label: "Todo dia" },
  { value: "weekdays", label: "Dias úteis" },
  { value: "weekly", label: "Toda semana" },
  { value: "monthly", label: "Todo mês" },
]

export function isRepeat(value: unknown): value is Repeat {
  return REPEAT_OPTIONS.some((option) => option.value === value)
}

export function repeatLabel(repeat: Repeat) {
  return REPEAT_OPTIONS.find((option) => option.value === repeat)?.label ?? ""
}

/** Próxima data depois de `dateKey` para a regra. Mensal respeita o fim do mês. */
export function nextOccurrence(dateKey: string, repeat: Repeat, anchorDay?: number) {
  const date = fromDateKey(dateKey)
  switch (repeat) {
    case "daily":
      date.setDate(date.getDate() + 1)
      break
    case "weekdays":
      do {
        date.setDate(date.getDate() + 1)
      } while (date.getDay() === 0 || date.getDay() === 6)
      break
    case "weekly":
      date.setDate(date.getDate() + 7)
      break
    case "monthly": {
      const day = anchorDay ?? date.getDate()
      const year = date.getFullYear()
      const month = date.getMonth() + 1
      const last = new Date(year, month + 1, 0).getDate()
      return toDateKey(new Date(year, month, Math.min(day, last)))
    }
  }
  return toDateKey(date)
}

/** Primeira ocorrência a partir de hoje (inclusive), para criar pela voz. */
export function firstOccurrenceFrom(todayKey: string, repeat: Repeat) {
  const date = fromDateKey(todayKey)
  if (repeat === "weekdays") {
    while (date.getDay() === 0 || date.getDay() === 6) date.setDate(date.getDate() + 1)
  }
  return toDateKey(date)
}

/**
 * Concluir uma tarefa que se repete: guarda uma cópia concluída (histórico)
 * e empurra a original para a próxima data que ainda não passou.
 */
export function completeRecurring(
  memory: Memory,
  today: string,
  now = new Date().toISOString(),
): { done: Memory; next: Memory } | null {
  if (!memory.repeat || !memory.dueDate) return null
  const anchor = memory.repeatDay ?? fromDateKey(memory.dueDate).getDate()
  let dueDate = nextOccurrence(memory.dueDate, memory.repeat, anchor)
  let guard = 0
  while (dueDate < today && guard < 400) {
    dueDate = nextOccurrence(dueDate, memory.repeat, anchor)
    guard += 1
  }
  const done: Memory = {
    ...memory,
    id: crypto.randomUUID(),
    completedAt: now,
    updatedAt: now,
  }
  delete done.repeat
  delete done.repeatDay
  const next: Memory = {
    ...memory,
    dueDate,
    updatedAt: now,
    ...(memory.repeat === "monthly" ? { repeatDay: anchor } : {}),
  }
  return { done, next }
}
