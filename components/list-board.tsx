"use client"

import { useMemo, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { Circle, CircleCheck, CloudSun, Repeat2, Search, X } from "lucide-react"

import { SkyBackdrop } from "@/components/sky-backdrop"
import { fromDateKey, relativeDayLabel, toDateKey, todayKey } from "@/lib/dates"
import type { Category, Memory } from "@/lib/types"
import { cn } from "@/lib/utils"

type ListBoardProps = {
  categories: Category[]
  memories: Memory[]
  activeCategoryId: string | "all"
  onOpenMemory: (id: string) => void
  onComplete: (id: string) => Promise<void>
}

type Group = { key: string; label: string; tone?: "late" | "today"; items: Memory[] }

function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
}

function sortByWhen(a: Memory, b: Memory) {
  return `${a.dueDate ?? "9999"}T${a.dueTime ?? "99:99"}`.localeCompare(
    `${b.dueDate ?? "9999"}T${b.dueTime ?? "99:99"}`,
  )
}

/**
 * Visão de lista: o que fazer agora, sem precisar caçar nuvens no céu.
 * Agrupa por quando vence e tem busca por título e notas.
 */
export function ListBoard({
  categories,
  memories,
  activeCategoryId,
  onOpenMemory,
  onComplete,
}: ListBoardProps) {
  const [query, setQuery] = useState("")
  const [completing, setCompleting] = useState<Set<string>>(new Set())
  const today = todayKey()

  const categoryById = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories],
  )

  const groups = useMemo(() => {
    const q = normalize(query.trim())
    const tomorrow = fromDateKey(today)
    tomorrow.setDate(tomorrow.getDate() + 1)
    const week = fromDateKey(today)
    week.setDate(week.getDate() + 7)
    const tomorrowKey = toDateKey(tomorrow)
    const weekTime = week.getTime()

    const visible = memories
      .filter((m) => !m.completedAt)
      .filter((m) => activeCategoryId === "all" || m.categoryId === activeCategoryId)
      .filter(
        (m) =>
          !q ||
          normalize(m.title).includes(q) ||
          normalize(m.notes ?? "").includes(q) ||
          normalize(categoryById.get(m.categoryId)?.name ?? "").includes(q),
      )
      .sort(sortByWhen)

    const buckets: Group[] = [
      { key: "late", label: "Atrasadas", tone: "late", items: [] },
      { key: "today", label: "Hoje", tone: "today", items: [] },
      { key: "tomorrow", label: "Amanhã", items: [] },
      { key: "week", label: "Próximos 7 dias", items: [] },
      { key: "later", label: "Mais pra frente", items: [] },
      { key: "none", label: "Sem data", items: [] },
    ]
    const byKey = new Map(buckets.map((b) => [b.key, b]))
    for (const memory of visible) {
      const due = memory.dueDate
      let key = "none"
      if (due) {
        if (due < today) key = "late"
        else if (due === today) key = "today"
        else if (due === tomorrowKey) key = "tomorrow"
        else if (fromDateKey(due).getTime() <= weekTime) key = "week"
        else key = "later"
      }
      byKey.get(key)!.items.push(memory)
    }
    // Sem data: as mais novas primeiro.
    byKey.get("none")!.items.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    return buckets.filter((bucket) => bucket.items.length > 0)
  }, [activeCategoryId, categoryById, memories, query, today])

  async function complete(id: string) {
    setCompleting((current) => new Set(current).add(id))
    try {
      await onComplete(id)
    } finally {
      setCompleting((current) => {
        const next = new Set(current)
        next.delete(id)
        return next
      })
    }
  }

  const total = groups.reduce((sum, group) => sum + group.items.length, 0)

  return (
    <div className="relative h-dvh w-full overflow-hidden">
      <SkyBackdrop />
      <div className="relative z-10 h-full overflow-y-auto overscroll-contain px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-56 md:pt-44 md:pb-16">
        <div className="mx-auto flex max-w-xl flex-col gap-4">
          <label className="flex items-center gap-2 rounded-full border border-white/70 bg-white/80 px-4 py-2.5 shadow-sm backdrop-blur-xl">
            <Search className="size-4 text-slate-500" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar tarefa, nota ou tipo"
              className="min-w-0 flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"
            />
            {query ? (
              <button
                type="button"
                aria-label="Limpar busca"
                onClick={() => setQuery("")}
                className="rounded-full p-0.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="size-4" />
              </button>
            ) : null}
          </label>

          {total === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-3xl border border-white/70 bg-white/70 px-6 py-8 text-center backdrop-blur-xl">
              <CloudSun className="size-6 text-sky-600" />
              <p className="font-heading text-base font-semibold text-slate-800">
                {query ? "Nada encontrado" : "Céu calmo"}
              </p>
              <p className="text-sm text-slate-600">
                {query
                  ? "Tente outra palavra."
                  : "Use Voz ou Nova para soltar uma tarefa."}
              </p>
            </div>
          ) : null}

          {groups.map((group) => (
            <section key={group.key}>
              <h2
                className={cn(
                  "mb-1.5 flex items-center gap-2 px-1 text-[11px] font-semibold tracking-wide uppercase",
                  group.tone === "late"
                    ? "text-rose-600"
                    : group.tone === "today"
                      ? "text-sky-700"
                      : "text-slate-600",
                )}
              >
                {group.label}
                <span className="rounded-full bg-white/70 px-1.5 py-0.5 text-[10px]">
                  {group.items.length}
                </span>
              </h2>
              <ul className="flex flex-col gap-1.5">
                <AnimatePresence initial={false}>
                  {group.items.map((memory) => {
                    const category = categoryById.get(memory.categoryId)
                    const busy = completing.has(memory.id)
                    return (
                      <motion.li
                        key={memory.id}
                        layout
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: 40 }}
                        className="flex items-center gap-1 rounded-2xl border border-white/70 bg-white/80 pr-3 shadow-sm backdrop-blur"
                      >
                        <button
                          type="button"
                          aria-label={`Concluir ${memory.title}`}
                          disabled={busy || memory.id.startsWith("tmp-")}
                          onClick={() => void complete(memory.id)}
                          className="flex size-12 shrink-0 items-center justify-center text-slate-400 transition-colors hover:text-emerald-600"
                        >
                          {busy ? (
                            <CircleCheck className="size-5 text-emerald-600" />
                          ) : (
                            <Circle className="size-5" style={{ color: category?.color }} />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenMemory(memory.id)}
                          className="flex min-w-0 flex-1 items-center gap-2 py-2.5 text-left"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-slate-900">
                              {memory.title}
                            </span>
                            <span className="flex items-center gap-1.5 text-[11px] text-slate-500">
                              <span
                                className="size-1.5 rounded-full"
                                style={{ background: category?.color }}
                              />
                              {category?.name ?? "Sem tipo"}
                              {memory.dueDate && group.key !== "today" ? (
                                <span
                                  className={cn(
                                    group.key === "late" && "font-semibold text-rose-600",
                                  )}
                                >
                                  · {relativeDayLabel(memory.dueDate, today)}
                                </span>
                              ) : null}
                              {memory.repeat ? (
                                <Repeat2 className="size-3 text-violet-600" />
                              ) : null}
                            </span>
                          </span>
                          {memory.dueTime ? (
                            <span className="font-mono text-xs font-semibold text-sky-700">
                              {memory.dueTime}
                            </span>
                          ) : null}
                        </button>
                      </motion.li>
                    )
                  })}
                </AnimatePresence>
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
