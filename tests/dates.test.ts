import { describe, expect, it } from "vitest"

import { nowInTimeZone, zonedDateTimeToUtc } from "@/lib/dates"
import { listReminders } from "@/lib/reminders"

describe("fusos", () => {
  it("converte horário de São Paulo para UTC", () => {
    expect(zonedDateTimeToUtc("2026-12-10", "09:00", "America/Sao_Paulo").toISOString()).toBe(
      "2026-12-10T12:00:00.000Z",
    )
  })
  it("lê data e hora locais num fuso", () => {
    expect(nowInTimeZone("America/Sao_Paulo", new Date("2026-12-10T02:30:00Z"))).toEqual({
      dateKey: "2026-12-09",
      time: "23:30",
    })
  })
  it("calcula quando avisar com antecedência padrão de 15 min", () => {
    const [reminder] = listReminders(
      {
        categories: [],
        memories: [
          {
            id: "a",
            title: "Prova",
            categoryId: "x",
            x: 0,
            y: 0,
            createdAt: "",
            updatedAt: "",
            dueDate: "2026-12-10",
            dueTime: "10:00",
          },
        ],
      },
      "America/Sao_Paulo",
    )
    expect(reminder.remindAt.toISOString()).toBe("2026-12-10T12:45:00.000Z")
  })
})
