"use client"

import { useMemo, useState } from "react"
import { CloudOff, RefreshCw } from "lucide-react"
import { toast } from "sonner"

import { CalendarBoard } from "@/components/calendar-board"
import { CategoryManager } from "@/components/category-manager"
import { CompletedBoard } from "@/components/completed-board"
import { copySpaceLink } from "@/components/space-welcome"
import {
  MemorySheet,
  memoryToDraft,
  type MemoryDraft,
} from "@/components/memory-sheet"
import { SkyCanvas } from "@/components/sky-canvas"
import { Toolbar, type AppView } from "@/components/toolbar"
import { Button } from "@/components/ui/button"
import { useIsMobile } from "@/hooks/use-is-mobile"
import { useSky } from "@/hooks/use-sky"
import { shortSpaceLabel } from "@/lib/client-space"
import { formatDayLong, todayKey } from "@/lib/dates"
import { findMemoryPositionNearCategory } from "@/lib/layout"
import {
  activeMemories,
  completedMemories,
} from "@/lib/memory-utils"
import type { AppState } from "@/lib/types"

export function SkyApp({
  spaceId,
  initialState,
  onLeaveSpace,
}: {
  spaceId: string
  initialState: AppState
  onLeaveSpace: () => void
}) {
  const isMobile = useIsMobile()
  const sky = useSky(spaceId, initialState)
  const [view, setView] = useState<AppView>("sky")
  const [filter, setFilter] = useState<string | "all">("all")
  const [sheetOpen, setSheetOpen] = useState(false)
  const [typesOpen, setTypesOpen] = useState(false)
  const [draft, setDraft] = useState<MemoryDraft | null>(null)

  const categories = sky.state.categories
  const allMemories = sky.state.memories
  const memories = useMemo(
    () => activeMemories(allMemories),
    [allMemories],
  )
  const completedCount = useMemo(
    () => completedMemories(allMemories).length,
    [allMemories],
  )

  const matchCount = useMemo(() => {
    if (filter === "all") return memories.length
    return memories.filter((memory) => memory.categoryId === filter).length
  }, [filter, memories])

  function openCreateForCategory(categoryId: string, dueDate = "") {
    const category = categories.find((item) => item.id === categoryId)
    if (!category) return
    const spot = findMemoryPositionNearCategory(
      category,
      memories,
      [],
      isMobile,
    )
    setDraft({
      title: "",
      notes: "",
      categoryId,
      dueDate,
      x: spot.x,
      y: spot.y,
    })
    setSheetOpen(true)
  }

  function openCreate(dueDate = "") {
    const categoryId = filter === "all" ? categories[0]?.id : filter
    if (!categoryId) {
      setTypesOpen(true)
      return
    }
    openCreateForCategory(categoryId, dueDate)
  }

  async function handleSchedule(id: string, dueDate: string | null) {
    await sky.scheduleMemory(id, dueDate)
    toast.success(
      dueDate
        ? `Marcada para ${formatDayLong(dueDate).toLowerCase()}.`
        : "Tirada do calendário — continua no céu.",
    )
  }

  function openExisting(id: string) {
    const memory = memories.find((item) => item.id === id)
    if (!memory) return
    setDraft(memoryToDraft(memory))
    setSheetOpen(true)
  }

  async function saveDraft(next: MemoryDraft) {
    if (next.id) {
      await sky.updateMemory(next.id, {
        title: next.title,
        notes: next.notes,
        categoryId: next.categoryId,
        dueDate: next.dueDate || null,
      })
      return
    }
    await sky.createMemory({
      title: next.title,
      notes: next.notes,
      categoryId: next.categoryId,
      x: next.x,
      y: next.y,
      dueDate: next.dueDate || undefined,
      compact: isMobile,
    })
  }

  async function handleComplete(id: string) {
    await sky.completeMemory(id)
    toast.success("Lembrança concluída — veja em Concluídas.")
  }

  async function handleRestore(id: string) {
    await sky.reopenMemory(id)
    toast.success("De volta ao céu.")
    setView("sky")
  }

  async function handleDeleteCompleted(id: string) {
    await sky.deleteMemory(id)
    toast.success("Lembrança apagada.")
  }

  return (
    <div className="relative min-h-dvh">
      {view === "sky" ? (
        <>
          <SkyCanvas
            memories={memories}
            categories={categories}
            activeCategoryId={filter}
            onMoveMemory={sky.moveMemory}
            onMoveCategory={sky.moveCategory}
            onOpenMemory={openExisting}
            onOpenCategory={openCreateForCategory}
          />

          {sky.status === "error" ? (
            <div className="pointer-events-none fixed inset-x-0 top-24 z-40 flex justify-center px-3 max-md:top-auto max-md:bottom-28">
              <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-rose-200 bg-white/90 px-3 py-2 text-sm text-rose-700 shadow-lg backdrop-blur-xl">
                <CloudOff className="size-4" />
                Sem conexão com o céu.
                <Button size="sm" variant="ghost" onClick={() => void sky.load()}>
                  <RefreshCw data-icon="inline-start" />
                  Tentar de novo
                </Button>
              </div>
            </div>
          ) : null}

          {memories.length === 0 ? (
            <StatusCard className="pointer-events-none">
              <p className="font-heading text-lg font-semibold">Céu calmo</p>
              <p className="max-w-xs text-sm text-slate-600">
                Clique em um balão de tipo para soltar a primeira nuvem de tarefa,
                ou use Nova lembrança na barra.
              </p>
            </StatusCard>
          ) : null}

          {memories.length > 0 && matchCount === 0 && filter !== "all" ? (
            <StatusCard className="pointer-events-none">
              <p className="font-heading text-sm font-semibold">
                Nenhuma nuvem neste tipo
              </p>
              <p className="text-xs text-slate-600">
                Clique no balão do tipo para adicionar uma tarefa ligada a ele.
              </p>
            </StatusCard>
          ) : null}

          <p className="pointer-events-none fixed bottom-4 left-1/2 z-30 hidden -translate-x-1/2 text-xs text-slate-600/80 md:block max-md:hidden">
            Arraste o balão do tipo ou as nuvens. Clique no tipo para nova tarefa.
          </p>
        </>
      ) : view === "calendar" ? (
        <CalendarBoard
          categories={categories}
          memories={allMemories}
          activeCategoryId={filter}
          onOpenMemory={openExisting}
          onCreateOnDay={(dayKey) => openCreate(dayKey)}
          onSchedule={handleSchedule}
        />
      ) : (
        <CompletedBoard
          categories={categories}
          memories={allMemories}
          onRestore={handleRestore}
          onDelete={handleDeleteCompleted}
        />
      )}

      <Toolbar
        spaceLabel={shortSpaceLabel(spaceId)}
        view={view}
        completedCount={completedCount}
        categories={categories}
        activeCategoryId={filter}
        onViewChange={setView}
        onFilter={setFilter}
        onAdd={() => openCreate(view === "calendar" ? todayKey() : "")}
        onManageTypes={() => setTypesOpen(true)}
        onCopyLink={() => copySpaceLink(spaceId)}
        onLeaveSpace={onLeaveSpace}
      />

      <MemorySheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        draft={draft}
        categories={categories}
        onSave={saveDraft}
        onComplete={handleComplete}
        onDelete={sky.deleteMemory}
      />

      <CategoryManager
        open={typesOpen}
        onOpenChange={setTypesOpen}
        categories={categories}
        onCreate={sky.createCategory}
        onUpdate={sky.updateCategory}
        onDelete={sky.deleteCategory}
      />
    </div>
  )
}

function StatusCard({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center px-4">
      <div
        className={`pointer-events-auto flex flex-col items-center gap-2 rounded-3xl border border-white/70 bg-white/70 px-6 py-5 text-center shadow-[0_20px_50px_-24px_rgba(30,80,140,0.45)] backdrop-blur-xl ${className ?? ""}`}
      >
        {children}
      </div>
    </div>
  )
}
