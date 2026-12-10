import { describe, expect, it } from "vitest"

import { buildCalendar, googleCalendarLink } from "@/lib/ics"
import type { AppState, Memory } from "@/lib/types"

const memory = (patch: Partial<Memory>): Memory => ({
  id: "m1",
  title: "Prova, de GGTI",
  categoryId: "faculdade",
  x: 0,
  y: 0,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
  ...patch,
})

const state = (memories: Memory[]): AppState => ({
  categories: [{ id: "faculdade", name: "Faculdade", color: "#f59e0b", x: 0, y: 0 }],
  memories,
})

describe("ics", () => {
  it("evento com horário vira UTC e tem alarme", () => {
    const ics = buildCalendar(
      state([memory({ dueDate: "2026-12-15", dueTime: "19:00", remindBefore: 30 })]),
      "America/Sao_Paulo",
      "https://x",
    )
    expect(ics).toContain("DTSTART:20261215T220000Z")
    expect(ics).toContain("TRIGGER:-PT30M")
    expect(ics).toContain("SUMMARY:Prova\\, de GGTI")
    expect(ics).toContain("\r\n")
  })

  it("sem horário vira dia inteiro e ignora concluídas e sem data", () => {
    const ics = buildCalendar(
      state([
        memory({ dueDate: "2026-12-15" }),
        memory({ id: "m2", title: "Feita", dueDate: "2026-12-15", completedAt: "x" }),
        memory({ id: "m3", title: "Sem data" }),
      ]),
      "America/Sao_Paulo",
      "https://x",
    )
    expect(ics).toContain("DTSTART;VALUE=DATE:20261215")
    expect(ics).toContain("DTEND;VALUE=DATE:20261216")
    expect(ics).not.toContain("Feita")
    expect(ics).not.toContain("Sem data")
  })

  it("repetição vira RRULE", () => {
    const ics = buildCalendar(
      state([memory({ dueDate: "2026-12-15", repeat: "weekly" })]),
      "America/Sao_Paulo",
      "https://x",
    )
    expect(ics).toContain("RRULE:FREQ=WEEKLY;BYDAY=TU")
  })

  it("link do Google Agenda já preenchido", () => {
    const link = googleCalendarLink(
      memory({ dueDate: "2026-12-15", dueTime: "19:00", repeat: "monthly" }),
      undefined,
      "America/Sao_Paulo",
      "https://x",
    )!
    const params = new URL(link).searchParams
    expect(params.get("dates")).toBe("20261215T220000Z/20261215T223000Z")
    expect(params.get("recur")).toBe("RRULE:FREQ=MONTHLY;BYMONTHDAY=15")
  })
})
