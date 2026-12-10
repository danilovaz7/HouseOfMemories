"use client"

import { useMemo, useRef, useState, type MutableRefObject } from "react"
import { AnimatePresence, motion } from "framer-motion"
import {
  AlertCircle,
  CalendarPlus,
  CalendarX2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CloudSun,
  Plus,
} from "lucide-react"

import { SkyBackdrop } from "@/components/sky-backdrop"
import { Button } from "@/components/ui/button"
import {
  addMonths,
  formatDayLong,
  formatMonthTitle,
  fromDateKey,
  monthGridKeys,
  relativeDayLabel,
  startOfMonth,
  todayKey,
  WEEKDAY_LABELS,
} from "@/lib/dates"
import type { Category, Memory } from "@/lib/types"
import { cn } from "@/lib/utils"

type CalendarBoardProps = {
  categories: Category[]
  memories: Memory[]
  activeCategoryId: string | "all"
  onOpenMemory: (id: string) => void
  onCreateOnDay: (dayKey: string) => void
  onSchedule: (id: string, dayKey: string | null) => Promise<void>
}

const DRAG_MIME = "application/x-house-memory"
const MAX_CHIPS = 3

export function CalendarBoard({
  categories,
  memories,
  activeCategoryId,
  onOpenMemory,
  onCreateOnDay,
  onSchedule,
}: CalendarBoardProps) {
  const today = todayKey()
  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const [direction, setDirection] = useState(0)
  const [selectedDay, setSelectedDay] = useState(today)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<string | null>(null)
  const draggingIdRef = useRef<string | null>(null)
  const suppressClickRef = useRef(false)

  const categoryById = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories],
  )

  const visible = useMemo(
    () =>
      memories.filter(
        (memory) =>
          activeCategoryId === "all" || memory.categoryId === activeCategoryId,
      ),
    [activeCategoryId, memories],
  )

  const { activeByDay, completedByDay, unscheduled, overdue } = useMemo(() => {
    const active = new Map<string, Memory[]>()
    const done = new Map<string, Memory[]>()
    const loose: Memory[] = []
    const late: Memory[] = []
    for (const memory of visible) {
      if (!memory.dueDate) {
        if (!memory.completedAt) loose.push(memory)
        continue
      }
      const target = memory.completedAt ? done : active
      const list = target.get(memory.dueDate) ?? []
      list.push(memory)
      target.set(memory.dueDate, list)
      if (!memory.completedAt && memory.dueDate < today) late.push(memory)
    }
    const byTime = (a: Memory, b: Memory) =>
      (a.dueTime ?? "99:99").localeCompare(b.dueTime ?? "99:99")
    active.forEach((list) => list.sort(byTime))
    late.sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""))
    loose.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    return {
      activeByDay: active,
      completedByDay: done,
      unscheduled: loose,
      overdue: late,
    }
  }, [today, visible])

  const gridKeys = useMemo(() => monthGridKeys(month), [month])
  const monthPrefix = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`
  const monthTaskCount = useMemo(() => {
    let total = 0
    for (const [key, list] of activeByDay) {
      if (key.startsWith(monthPrefix)) total += list.length
    }
    return total
  }, [activeByDay, monthPrefix])

  function goToMonth(amount: number) {
    setDirection(amount)
    setMonth((current) => addMonths(current, amount))
  }

  function goToToday() {
    const now = startOfMonth(new Date())
    setDirection(now > month ? 1 : now < month ? -1 : 0)
    setMonth(now)
    setSelectedDay(today)
  }

  function selectDay(key: string) {
    setSelectedDay(key)
    const day = fromDateKey(key)
    if (
      day.getMonth() !== month.getMonth() ||
      day.getFullYear() !== month.getFullYear()
    ) {
      setDirection(day > month ? 1 : -1)
      setMonth(startOfMonth(day))
    }
  }

  function readDraggedId(event: React.DragEvent) {
    return (
      event.dataTransfer.getData(DRAG_MIME) ||
      event.dataTransfer.getData("text/plain") ||
      draggingIdRef.current ||
      draggingId
    )
  }

  function dropOn(key: string | null, event: React.DragEvent) {
    event.preventDefault()
    const id = readDraggedId(event)
    setDropTarget(null)
    setDraggingId(null)
    if (!id) return
    const memory = memories.find((item) => item.id === id)
    if (!memory || (memory.dueDate ?? null) === key) return
    void onSchedule(id, key)
    if (key) setSelectedDay(key)
  }

  function dragHandlers(id: string) {
    return {
      draggable: true,
      onDragStart: (event: React.DragEvent) => {
        event.stopPropagation()
        draggingIdRef.current = id
        suppressClickRef.current = false
        event.dataTransfer.setData(DRAG_MIME, id)
        event.dataTransfer.setData("text/plain", id)
        event.dataTransfer.effectAllowed = "move"
        setDraggingId(id)
      },
      onDragEnd: () => {
        draggingIdRef.current = null
        setDraggingId(null)
        setDropTarget(null)
        suppressClickRef.current = true
        window.setTimeout(() => {
          suppressClickRef.current = false
        }, 0)
      },
    }
  }

  const selectedActive = activeByDay.get(selectedDay) ?? []
  const selectedDone = completedByDay.get(selectedDay) ?? []

  return (
    <div className="relative h-dvh w-full overflow-hidden">
      <div className="absolute inset-0">
        <SkyBackdrop />
      </div>
      <div className="relative z-10 h-full overflow-y-auto overscroll-contain px-3 pt-44 pb-10 max-md:pt-5 max-md:pb-56 sm:px-4">
        <div className="mx-auto grid w-full max-w-6xl gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <section className="overflow-hidden rounded-3xl border border-white/70 bg-white/65 shadow-[0_20px_60px_-32px_rgba(30,80,140,0.5)] backdrop-blur-xl">
            <header className="flex flex-wrap items-center gap-2 border-b border-white/70 px-4 py-3 sm:px-5">
              <div className="mr-auto min-w-0">
                <h2 className="font-heading text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">
                  {formatMonthTitle(month)}
                </h2>
                <p className="text-xs text-slate-500">
                  {monthTaskCount === 0
                    ? "Nenhuma tarefa marcada neste mês"
                    : `${monthTaskCount} ${monthTaskCount === 1 ? "tarefa marcada" : "tarefas marcadas"} neste mês`}
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="rounded-full border-white/80 bg-white/70"
                onClick={goToToday}
              >
                Hoje
              </Button>
              <div className="flex items-center rounded-full border border-white/80 bg-white/70 p-0.5">
                <Button
                  size="icon-sm"
                  variant="ghost"
                  className="rounded-full"
                  aria-label="Mês anterior"
                  onClick={() => goToMonth(-1)}
                >
                  <ChevronLeft />
                </Button>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  className="rounded-full"
                  aria-label="Próximo mês"
                  onClick={() => goToMonth(1)}
                >
                  <ChevronRight />
                </Button>
              </div>
            </header>

            <div className="grid grid-cols-7 border-b border-white/60 bg-white/40 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
              {WEEKDAY_LABELS.map((label) => (
                <div key={label} className="py-2">
                  {label}
                </div>
              ))}
            </div>

            <div className="relative overflow-hidden">
              <AnimatePresence mode="popLayout" initial={false} custom={direction}>
                <motion.div
                  key={monthPrefix}
                  custom={direction}
                  initial={{ opacity: 0, x: direction * 40 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: direction * -40 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                  className="grid grid-cols-7"
                >
                  {gridKeys.map((key) => {
                    const day = fromDateKey(key)
                    const inMonth = day.getMonth() === month.getMonth()
                    const items = activeByDay.get(key) ?? []
                    const doneCount = completedByDay.get(key)?.length ?? 0
                    const isToday = key === today
                    const isSelected = key === selectedDay
                    const isPast = key < today
                    const isDropTarget = dropTarget === key

                    return (
                      <div
                        key={key}
                        role="button"
                        tabIndex={0}
                        aria-label={`${formatDayLong(key)}, ${items.length} tarefas`}
                        aria-pressed={isSelected}
                        onClick={() => selectDay(key)}
                        onDoubleClick={() => onCreateOnDay(key)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault()
                            selectDay(key)
                          }
                        }}
                        onDragEnter={(event) => {
                          event.preventDefault()
                          event.stopPropagation()
                        }}
                        onDragOver={(event) => {
                          event.preventDefault()
                          event.stopPropagation()
                          event.dataTransfer.dropEffect = "move"
                          if (dropTarget !== key) setDropTarget(key)
                        }}
                        onDragLeave={(event) => {
                          if (
                            event.currentTarget.contains(
                              event.relatedTarget as Node | null,
                            )
                          ) {
                            return
                          }
                          if (dropTarget === key) setDropTarget(null)
                        }}
                        onDrop={(event) => {
                          event.stopPropagation()
                          dropOn(key, event)
                        }}
                        className={cn(
                          "group relative flex min-h-[3.75rem] cursor-pointer flex-col gap-1 border-r border-b border-white/60 p-1 text-left outline-none transition-colors sm:min-h-[6.75rem] sm:p-1.5",
                          "focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-inset",
                          inMonth ? "bg-white/35" : "bg-white/10 text-slate-400",
                          isSelected && "bg-sky-100/70",
                          isDropTarget && "bg-sky-200/70 ring-2 ring-sky-500 ring-inset",
                          !isSelected && !isDropTarget && "hover:bg-white/60",
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={cn(
                              "flex size-6 items-center justify-center rounded-full text-xs font-semibold sm:size-7",
                              isToday
                                ? "bg-sky-700 text-white shadow-sm"
                                : inMonth
                                  ? isPast
                                    ? "text-slate-500"
                                    : "text-slate-800"
                                  : "text-slate-400",
                            )}
                          >
                            {day.getDate()}
                          </span>
                          <button
                            type="button"
                            aria-label={`Nova tarefa em ${formatDayLong(key)}`}
                            onClick={(event) => {
                              event.stopPropagation()
                              onCreateOnDay(key)
                            }}
                            className="hidden size-6 items-center justify-center rounded-full text-slate-500 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-white hover:text-sky-700 focus-visible:opacity-100 sm:flex"
                          >
                            <Plus className="size-3.5" />
                          </button>
                        </div>

                        <div className="hidden flex-col gap-1 sm:flex">
                          {items.slice(0, MAX_CHIPS).map((memory) => (
                            <TaskChip
                              key={memory.id}
                              memory={memory}
                              category={categoryById.get(memory.categoryId)}
                              overdue={isPast}
                              dragging={draggingId === memory.id}
                              onOpen={() => onOpenMemory(memory.id)}
                              suppressClickRef={suppressClickRef}
                              {...dragHandlers(memory.id)}
                            />
                          ))}
                          {items.length > MAX_CHIPS ? (
                            <span className="px-1.5 text-[11px] font-medium text-slate-500">
                              +{items.length - MAX_CHIPS} mais
                            </span>
                          ) : null}
                          {items.length === 0 && doneCount > 0 ? (
                            <span className="flex items-center gap-1 px-1.5 text-[11px] text-emerald-700/80">
                              <CheckCircle2 className="size-3" />
                              {doneCount} {doneCount === 1 ? "feita" : "feitas"}
                            </span>
                          ) : null}
                        </div>

                        {items.length > 0 ? (
                          <div className="mt-auto flex flex-wrap justify-center gap-0.5 sm:hidden">
                            {items.slice(0, 4).map((memory) => (
                              <span
                                key={memory.id}
                                className="size-1.5 rounded-full"
                                style={{
                                  background:
                                    categoryById.get(memory.categoryId)?.color ??
                                    "#38bdf8",
                                }}
                              />
                            ))}
                          </div>
                        ) : null}
                      </div>
                    )
                  })}
                </motion.div>
              </AnimatePresence>
            </div>
            <p className="hidden px-5 py-2.5 text-[11px] text-slate-500 sm:block">
              Arraste uma tarefa para outro dia. Clique duas vezes num dia para
              criar uma tarefa nele.
            </p>
          </section>

          <aside className="flex flex-col gap-4">
            <section className="rounded-3xl border border-white/70 bg-white/70 p-4 shadow-[0_16px_48px_-30px_rgba(30,80,140,0.45)] backdrop-blur-xl">
              <div className="mb-3 flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold tracking-wide text-sky-700 uppercase">
                    {relativeDayLabel(selectedDay, today)}
                  </p>
                  <h3 className="font-heading text-base leading-tight font-semibold text-slate-900">
                    {formatDayLong(selectedDay)}
                  </h3>
                </div>
                <Button
                  size="sm"
                  className="rounded-full bg-sky-700 text-white hover:bg-sky-800"
                  onClick={() => onCreateOnDay(selectedDay)}
                >
                  <CalendarPlus data-icon="inline-start" />
                  Nova
                </Button>
              </div>

              {selectedActive.length === 0 && selectedDone.length === 0 ? (
                <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-dashed border-slate-200 bg-white/50 px-4 py-6 text-center">
                  <CloudSun className="size-5 text-sky-600" />
                  <p className="text-sm font-medium text-slate-700">Dia livre</p>
                  <p className="text-xs text-slate-500">
                    Crie uma tarefa ou traga uma da lista sem data.
                  </p>
                </div>
              ) : (
                <ul className="flex flex-col gap-1.5">
                  <AnimatePresence initial={false}>
                    {selectedActive.map((memory) => (
                      <AgendaRow
                        key={memory.id}
                        memory={memory}
                        category={categoryById.get(memory.categoryId)}
                        overdue={selectedDay < today}
                        onOpen={() => onOpenMemory(memory.id)}
                        suppressClickRef={suppressClickRef}
                        actionLabel="Tirar deste dia"
                        actionIcon={<CalendarX2 className="size-3.5" />}
                        onAction={() => void onSchedule(memory.id, null)}
                        {...dragHandlers(memory.id)}
                      />
                    ))}
                  </AnimatePresence>
                  {selectedDone.map((memory) => (
                    <li
                      key={memory.id}
                      className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm text-slate-500"
                    >
                      <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                      <span className="truncate line-through decoration-slate-300">
                        {memory.title}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {overdue.length > 0 ? (
              <section className="rounded-3xl border border-rose-200/80 bg-rose-50/75 p-4 shadow-[0_16px_48px_-30px_rgba(160,40,60,0.4)] backdrop-blur-xl">
                <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-rose-800">
                  <AlertCircle className="size-4" />
                  Atrasadas
                  <span className="ml-auto rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold">
                    {overdue.length}
                  </span>
                </h3>
                <ul className="flex flex-col gap-1">
                  {overdue.slice(0, 5).map((memory) => (
                    <li key={memory.id}>
                      <button
                        type="button"
                        onClick={() => selectDay(memory.dueDate!)}
                        className="flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-sm text-rose-900 transition-colors hover:bg-white/70"
                      >
                        <span
                          className="size-2 shrink-0 rounded-full"
                          style={{
                            background:
                              categoryById.get(memory.categoryId)?.color ??
                              "#fb7185",
                          }}
                        />
                        <span className="min-w-0 flex-1 truncate">
                          {memory.title}
                        </span>
                        <span className="shrink-0 text-[11px] text-rose-700/80">
                          {relativeDayLabel(memory.dueDate!, today)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section
              onDragOver={(event) => {
                event.preventDefault()
                if (dropTarget !== "none") setDropTarget("none")
              }}
              onDragLeave={() => {
                if (dropTarget === "none") setDropTarget(null)
              }}
              onDrop={(event) => dropOn(null, event)}
              className={cn(
                "rounded-3xl border border-white/70 bg-white/60 p-4 shadow-[0_16px_48px_-30px_rgba(30,80,140,0.4)] backdrop-blur-xl transition-colors",
                dropTarget === "none" && "border-sky-400 bg-sky-50/80",
              )}
            >
              <h3 className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                Sem data
                <span className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                  {unscheduled.length}
                </span>
              </h3>
              <p className="mb-3 text-xs text-slate-500">
                Nuvens do céu ainda sem dia. Arraste para o calendário ou marque
                para o dia selecionado.
              </p>
              {unscheduled.length === 0 ? (
                <p className="rounded-2xl bg-white/60 px-3 py-4 text-center text-xs text-slate-500">
                  Tudo tem data. Bela organização.
                </p>
              ) : (
                <ul className="flex max-h-72 flex-col gap-1.5 overflow-y-auto pr-1">
                  <AnimatePresence initial={false}>
                    {unscheduled.map((memory) => (
                      <AgendaRow
                        key={memory.id}
                        memory={memory}
                        category={categoryById.get(memory.categoryId)}
                        onOpen={() => onOpenMemory(memory.id)}
                        suppressClickRef={suppressClickRef}
                        actionLabel={`Marcar para ${relativeDayLabel(selectedDay, today).toLowerCase()}`}
                        actionIcon={<CalendarPlus className="size-3.5" />}
                        onAction={() => void onSchedule(memory.id, selectedDay)}
                        {...dragHandlers(memory.id)}
                      />
                    ))}
                  </AnimatePresence>
                </ul>
              )}
            </section>
          </aside>
        </div>
      </div>
    </div>
  )
}

type DragProps = {
  draggable: boolean
  onDragStart: (event: React.DragEvent) => void
  onDragEnd: () => void
}

function TaskChip({
  memory,
  category,
  overdue,
  dragging,
  onOpen,
  suppressClickRef,
  ...drag
}: {
  memory: Memory
  category?: Category
  overdue: boolean
  dragging: boolean
  onOpen: () => void
  suppressClickRef: MutableRefObject<boolean>
} & DragProps) {
  const color = category?.color ?? "#38bdf8"
  return (
    <div
      role="button"
      tabIndex={0}
      {...drag}
      title={memory.title}
      onClick={(event) => {
        event.stopPropagation()
        if (suppressClickRef.current) return
        onOpen()
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          event.stopPropagation()
          onOpen()
        }
      }}
      onDoubleClick={(event) => event.stopPropagation()}
      className={cn(
        "flex w-full cursor-grab items-center gap-1.5 truncate rounded-full px-2 py-1 text-left text-[11px] leading-none font-semibold text-slate-800 ring-1 ring-white/80 transition-[transform,opacity] hover:-translate-y-px active:cursor-grabbing",
        dragging && "opacity-40",
        overdue && "ring-rose-300",
      )}
      style={{
        background: `linear-gradient(135deg, rgba(255,255,255,0.95), color-mix(in srgb, ${color} 34%, white))`,
        boxShadow: `0 6px 12px -10px color-mix(in srgb, ${color} 70%, #1e3a5f)`,
      }}
    >
      <span
        className="size-1.5 shrink-0 rounded-full"
        style={{ background: overdue ? "#e11d48" : color }}
      />
      <span className="truncate">{memory.title}</span>
    </div>
  )
}

function AgendaRow({
  memory,
  category,
  overdue,
  onOpen,
  suppressClickRef,
  actionLabel,
  actionIcon,
  onAction,
  ...drag
}: {
  memory: Memory
  category?: Category
  overdue?: boolean
  onOpen: () => void
  suppressClickRef: MutableRefObject<boolean>
  actionLabel: string
  actionIcon: React.ReactNode
  onAction: () => void
} & DragProps) {
  const color = category?.color ?? "#38bdf8"
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.16 }}
      className="group flex items-center gap-1 rounded-2xl bg-white/80 pr-1 ring-1 ring-slate-100 transition-shadow hover:shadow-sm"
    >
      <div
        role="button"
        tabIndex={0}
        {...drag}
        onClick={() => {
          if (suppressClickRef.current) return
          onOpen()
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault()
            onOpen()
          }
        }}
        className="flex min-w-0 flex-1 cursor-grab items-center gap-2.5 py-2 pl-2.5 text-left active:cursor-grabbing"
      >
        <span
          className="h-8 w-1 shrink-0 rounded-full"
          style={{ background: color }}
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-slate-900">
            {memory.dueTime ? (
              <span className="mr-1.5 font-mono text-[11px] font-semibold text-sky-700">
                {memory.dueTime}
              </span>
            ) : null}
            {memory.title}
          </span>
          <span className="flex items-center gap-1.5 text-[11px] text-slate-500">
            {category?.name ?? "Sem tipo"}
            {overdue ? (
              <span className="font-semibold text-rose-600">· atrasada</span>
            ) : null}
          </span>
        </span>
      </div>
      <Button
        size="icon-sm"
        variant="ghost"
        className="shrink-0 rounded-full text-slate-500 hover:text-sky-700"
        aria-label={actionLabel}
        title={actionLabel}
        onClick={onAction}
      >
        {actionIcon}
      </Button>
    </motion.li>
  )
}
