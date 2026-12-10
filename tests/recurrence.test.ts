import { describe, expect, it } from "vitest"

import { completeRecurring, nextOccurrence } from "@/lib/recurrence"
import type { Memory } from "@/lib/types"

const base: Memory = {
  id: "m1",
  title: "Aluguel",
  categoryId: "pessoal",
  x: 0.5,
  y: 0.5,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
}

describe("nextOccurrence", () => {
  it("dias úteis pulam o fim de semana", () => {
    expect(nextOccurrence("2026-12-11", "weekdays")).toBe("2026-12-14") // sex → seg
  })
  it("mensal respeita o fim do mês e volta ao dia original", () => {
    expect(nextOccurrence("2027-01-31", "monthly", 31)).toBe("2027-02-28")
    expect(nextOccurrence("2027-02-28", "monthly", 31)).toBe("2027-03-31")
  })
})

describe("completeRecurring", () => {
  it("guarda cópia concluída e avança a original", () => {
    const result = completeRecurring(
      { ...base, dueDate: "2026-12-10", repeat: "weekly" },
      "2026-12-10",
    )!
    expect(result.next.dueDate).toBe("2026-12-17")
    expect(result.next.completedAt).toBeUndefined()
    expect(result.done.completedAt).toBeTruthy()
    expect(result.done.repeat).toBeUndefined()
    expect(result.done.id).not.toBe(base.id)
  })

  it("tarefa atrasada pula para a próxima data que ainda não passou", () => {
    const result = completeRecurring(
      { ...base, dueDate: "2026-12-01", repeat: "daily" },
      "2026-12-10",
    )!
    expect(result.next.dueDate).toBe("2026-12-10")
  })

  it("não mexe em tarefa sem repetição", () => {
    expect(completeRecurring({ ...base, dueDate: "2026-12-10" }, "2026-12-10")).toBeNull()
  })
})
