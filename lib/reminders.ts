import { nowInTimeZone, zonedDateTimeToUtc } from "@/lib/dates"
import { DEFAULT_REMIND_BEFORE, type AppState, type Category, type Memory } from "@/lib/types"

export type DueReminder = {
  key: string
  memory: Memory
  category?: Category
  remindAt: Date
  startsAt: Date
}

/** Chave estável do aviso: muda se a data, hora ou antecedência mudar. */
export function reminderKey(memory: Memory) {
  const before = memory.remindBefore ?? DEFAULT_REMIND_BEFORE
  return `${memory.id}:${memory.dueDate}T${memory.dueTime}:${before}`
}

/** Todas as tarefas ativas com dia + horário, e quando avisar cada uma. */
export function listReminders(state: AppState, timeZone: string): DueReminder[] {
  const categories = new Map(state.categories.map((c) => [c.id, c]))
  const out: DueReminder[] = []
  for (const memory of state.memories) {
    if (memory.completedAt || !memory.dueDate || !memory.dueTime) continue
    const startsAt = zonedDateTimeToUtc(memory.dueDate, memory.dueTime, timeZone)
    const before = memory.remindBefore ?? DEFAULT_REMIND_BEFORE
    out.push({
      key: reminderKey(memory),
      memory,
      category: categories.get(memory.categoryId),
      startsAt,
      remindAt: new Date(startsAt.getTime() - before * 60_000),
    })
  }
  return out.sort((a, b) => a.remindAt.getTime() - b.remindAt.getTime())
}

export function reminderBody(reminder: DueReminder, now = new Date()) {
  const minutes = Math.round((reminder.startsAt.getTime() - now.getTime()) / 60_000)
  const when =
    minutes <= 0
      ? `agora (${reminder.memory.dueTime})`
      : minutes < 60
        ? `em ${minutes} min (${reminder.memory.dueTime})`
        : minutes < 1440
          ? `às ${reminder.memory.dueTime}`
          : `amanhã às ${reminder.memory.dueTime}`
  const type = reminder.category ? `${reminder.category.name} · ` : ""
  return `${type}${when}`
}

/** Resumo do dia para quem tem tarefas sem horário. */
export function dailyDigest(state: AppState, timeZone: string, now = new Date()) {
  const { dateKey } = nowInTimeZone(timeZone, now)
  const active = state.memories.filter((m) => !m.completedAt && m.dueDate)
  const today = active.filter((m) => m.dueDate === dateKey)
  const overdue = active.filter((m) => (m.dueDate ?? "") < dateKey)
  if (today.length === 0 && overdue.length === 0) return null
  const parts: string[] = []
  if (today.length) {
    const sorted = [...today].sort((a, b) =>
      (a.dueTime ?? "99").localeCompare(b.dueTime ?? "99"),
    )
    parts.push(
      sorted
        .slice(0, 4)
        .map((m) => (m.dueTime ? `${m.dueTime} ${m.title}` : m.title))
        .join(" · ") + (today.length > 4 ? ` +${today.length - 4}` : ""),
    )
  }
  if (overdue.length) {
    parts.push(`${overdue.length} atrasada${overdue.length > 1 ? "s" : ""}`)
  }
  return {
    key: `digest:${dateKey}`,
    title:
      today.length === 1
        ? "Hoje: 1 tarefa"
        : today.length
          ? `Hoje: ${today.length} tarefas`
          : "Tarefas atrasadas",
    body: parts.join(" — "),
  }
}
