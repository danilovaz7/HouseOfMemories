export type Category = {
  id: string
  name: string
  color: string
  x: number
  y: number
}

export type Memory = {
  id: string
  title: string
  notes?: string
  categoryId: string
  x: number
  y: number
  createdAt: string
  updatedAt: string
  /** Quando definido, a lembrança sai do céu e vai para a lista de concluídas. */
  completedAt?: string
  /** Dia agendado no calendário, no formato local YYYY-MM-DD. */
  dueDate?: string
  /** Horário no dia agendado, no formato local HH:MM. Só vale com dueDate. */
  dueTime?: string
  /** Minutos antes do horário para avisar. 0 = na hora. Ausente = padrão (15). */
  remindBefore?: number
  /** Repete: ao concluir, vai para a próxima data e guarda uma cópia concluída. */
  repeat?: Repeat
  /** Dia do mês original da regra mensal (ex.: 31 continua 31 depois de fevereiro). */
  repeatDay?: number
}

export type Repeat = "daily" | "weekdays" | "weekly" | "monthly"

export const DEFAULT_REMIND_BEFORE = 15
export const REMIND_OPTIONS = [0, 5, 15, 30, 60, 120, 1440] as const

export type AppState = {
  categories: Category[]
  memories: Memory[]
}

export const CATEGORY_COLORS = [
  "#38bdf8",
  "#f59e0b",
  "#fb7185",
  "#c084fc",
  "#34d399",
  "#fb923c",
  "#60a5fa",
  "#f472b6",
  "#a3e635",
  "#22d3ee",
] as const
