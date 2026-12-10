import { fromDateKey, nowInTimeZone, relativeDayLabel } from "@/lib/dates"
import type { AppState } from "@/lib/types"

export type WidgetItem = {
  id: string
  title: string
  category: string
  color: string
  dueDate: string | null
  dueTime: string | null
  /** "Hoje 10:00", "Amanhã", "Há 2 dias"… */
  label: string
  overdue: boolean
}

export type WidgetData = {
  today: string
  generatedAt: string
  counts: { today: number; overdue: number; upcoming: number; undated: number }
  items: WidgetItem[]
}

/** Atrasadas + próximos `days` dias, em ordem; depois as sem data. */
export function buildWidgetData(
  state: AppState,
  timeZone: string,
  { days = 7, limit = 20, includeUndated = true } = {},
): WidgetData {
  const { dateKey: today } = nowInTimeZone(timeZone)
  const until = fromDateKey(today)
  until.setDate(until.getDate() + days)
  const categories = new Map(state.categories.map((c) => [c.id, c]))
  const active = state.memories.filter((m) => !m.completedAt)

  const dated = active
    .filter((m) => m.dueDate && fromDateKey(m.dueDate) <= until)
    .sort((a, b) =>
      `${a.dueDate}T${a.dueTime ?? "99:99"}`.localeCompare(
        `${b.dueDate}T${b.dueTime ?? "99:99"}`,
      ),
    )
  const undated = active
    .filter((m) => !m.dueDate)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  const pick = includeUndated ? [...dated, ...undated] : dated
  const items = pick.slice(0, limit).map((m): WidgetItem => {
    const category = categories.get(m.categoryId)
    const day = m.dueDate ? relativeDayLabel(m.dueDate, today) : "Sem data"
    return {
      id: m.id,
      title: m.title,
      category: category?.name ?? "",
      color: category?.color ?? "#38bdf8",
      dueDate: m.dueDate ?? null,
      dueTime: m.dueTime ?? null,
      label: m.dueTime ? `${day} ${m.dueTime}` : day,
      overdue: Boolean(m.dueDate && m.dueDate < today),
    }
  })

  return {
    today,
    generatedAt: new Date().toISOString(),
    counts: {
      today: dated.filter((m) => m.dueDate === today).length,
      overdue: dated.filter((m) => (m.dueDate ?? "") < today).length,
      upcoming: dated.filter((m) => (m.dueDate ?? "") > today).length,
      undated: undated.length,
    },
    items,
  }
}
