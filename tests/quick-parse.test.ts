import { describe, expect, it } from "vitest"

import { parseQuickInput } from "@/lib/quick-parse"
import type { Category } from "@/lib/types"

const cats: Category[] = [
  { id: "faculdade", name: "Faculdade", color: "#f59e0b", x: 0, y: 0 },
  { id: "afazeres", name: "A fazeres", color: "#38bdf8", x: 0, y: 0 },
  { id: "pendencias", name: "Pendências", color: "#fb7185", x: 0, y: 0 },
  { id: "pessoal", name: "Pessoal", color: "#c084fc", x: 0, y: 0 },
]
// Quinta-feira, 10/12/2026, 08:40
const now = new Date(2026, 11, 10, 8, 40)
const parse = (text: string) => parseQuickInput(text, cats, now)

describe("parseQuickInput", () => {
  it("entende tipo, amanhã e horário", () => {
    expect(parse("Faculdade entregar o relatório de GGTI amanhã às 10h")).toEqual({
      title: "Entregar o relatório de GGTI",
      categoryId: "faculdade",
      dueDate: "2026-12-11",
      dueTime: "10:00",
    })
  })

  it("não confunde número do título com horário", () => {
    expect(parse("categoria pessoal comprar 2 pães às 18:30")).toMatchObject({
      title: "Comprar 2 pães",
      categoryId: "pessoal",
      dueTime: "18:30",
    })
    expect(parse("ver 3 episódios")).toEqual({ title: "Ver 3 episódios" })
  })

  it("dia da semana, tarde e meia", () => {
    expect(parse("ligar pro dentista segunda que vem às 9 e meia")).toMatchObject({
      dueDate: "2026-12-14",
      dueTime: "09:30",
    })
    expect(parse("reunião às três da tarde na faculdade")).toMatchObject({
      categoryId: "faculdade",
      dueTime: "15:00",
    })
  })

  it("datas escritas", () => {
    expect(parse("mandar o currículo 15/01").dueDate).toBe("2027-01-15")
    expect(parse("comprar presente dia 24 de dezembro").dueDate).toBe("2026-12-24")
    expect(parse("renovar CNH dia 20").dueDate).toBe("2026-12-20")
    expect(parse("lavar o carro depois de amanhã").dueDate).toBe("2026-12-12")
  })

  it("prefere o nome de tipo mais longo e tira palavras de comando", () => {
    expect(parse("lembrar de pagar o boleto da faculdade sexta, pendências")).toMatchObject({
      title: "Pagar o boleto da faculdade",
      categoryId: "pendencias",
      dueDate: "2026-12-11",
    })
  })

  it("repetições", () => {
    expect(parse("pagar aluguel todo dia 5")).toMatchObject({
      repeat: "monthly",
      dueDate: "2027-01-05",
    })
    expect(parse("aula de haskell toda terça às 19h")).toMatchObject({
      repeat: "weekly",
      dueDate: "2026-12-15",
      dueTime: "19:00",
    })
    // "todo dia às 7h" falado às 8h40 começa amanhã
    expect(parse("academia todo dia às 7h")).toMatchObject({
      repeat: "daily",
      dueDate: "2026-12-11",
    })
    expect(parse("checar email dias úteis às 9").repeat).toBe("weekdays")
  })
})
