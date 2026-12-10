"use client"

import { useState } from "react"
import {
  Bell,
  CalendarDays,
  CheckCircle2,
  Clock,
  CalendarPlus,
  Repeat2,
  Trash2,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { useIsMobile } from "@/hooks/use-is-mobile"
import { formatDayLong, formatRemindBefore, toDateKey } from "@/lib/dates"
import { addToPhoneCalendar } from "@/lib/client-calendar"
import { REPEAT_OPTIONS } from "@/lib/recurrence"
import {
  DEFAULT_REMIND_BEFORE,
  REMIND_OPTIONS,
  type Category,
  type Memory,
  type Repeat,
} from "@/lib/types"
import { cn } from "@/lib/utils"

export type MemoryDraft = {
  id?: string
  title: string
  notes: string
  categoryId: string
  /** "" = sem data no calendário. */
  dueDate: string
  /** "" = dia inteiro, sem horário. */
  dueTime: string
  /** `null` = lembrete padrão. */
  remindBefore: number | null
  /** "" = não repete. */
  repeat: Repeat | ""
  x?: number
  y?: number
}

function shiftedDayKey(days: number) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return toDateKey(date)
}

type MemorySheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  draft: MemoryDraft | null
  categories: Category[]
  onSave: (draft: MemoryDraft) => Promise<void>
  onComplete?: (id: string) => Promise<void>
  onDelete?: (id: string) => Promise<void>
}

export function MemorySheet({
  open,
  onOpenChange,
  draft,
  categories,
  onSave,
  onComplete,
  onDelete,
}: MemorySheetProps) {
  const isMobile = useIsMobile()

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={isMobile ? "bottom" : "right"}
        className="bg-white/95 backdrop-blur-xl"
      >
        {draft ? (
          <MemoryForm
            key={`${draft.id ?? "new"}-${draft.x ?? 0}-${draft.y ?? 0}-${draft.dueDate}-${draft.dueTime}-${draft.title}`}
            draft={draft}
            categories={categories}
            onOpenChange={onOpenChange}
            onSave={onSave}
            onComplete={onComplete}
            onDelete={onDelete}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  )
}

function MemoryForm({
  draft,
  categories,
  onOpenChange,
  onSave,
  onComplete,
  onDelete,
}: {
  draft: MemoryDraft
  categories: Category[]
  onOpenChange: (open: boolean) => void
  onSave: (draft: MemoryDraft) => Promise<void>
  onComplete?: (id: string) => Promise<void>
  onDelete?: (id: string) => Promise<void>
}) {
  const [title, setTitle] = useState(draft.title)
  const [notes, setNotes] = useState(draft.notes)
  const [categoryId, setCategoryId] = useState(draft.categoryId)
  const [dueDate, setDueDate] = useState(draft.dueDate)
  const [dueTime, setDueTime] = useState(draft.dueTime)
  const [remindBefore, setRemindBefore] = useState<number>(
    draft.remindBefore ?? DEFAULT_REMIND_BEFORE,
  )
  const [repeat, setRepeat] = useState<Repeat | "">(draft.repeat)
  const [saving, setSaving] = useState(false)
  const isEditing = Boolean(draft.id && !draft.id.startsWith("tmp-"))

  async function handleSave() {
    const trimmed = title.trim()
    if (!trimmed || !categoryId) return
    setSaving(true)
    try {
      await onSave({
        ...draft,
        title: trimmed,
        notes: notes.trim(),
        categoryId,
        dueDate,
        dueTime: dueDate ? dueTime : "",
        remindBefore:
          remindBefore === DEFAULT_REMIND_BEFORE ? null : remindBefore,
        repeat: dueDate ? repeat : "",
      })
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!draft.id || !onDelete) return
    setSaving(true)
    try {
      await onDelete(draft.id)
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  async function handleComplete() {
    if (!draft.id || !onComplete) return
    setSaving(true)
    try {
      await onComplete(draft.id)
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <SheetHeader>
        <SheetTitle className="font-heading">
          {isEditing ? "Abrir lembrança" : "Soltar uma lembrança"}
        </SheetTitle>
        <SheetDescription>
          Escreva o que você não quer esquecer. A nuvem fica ligada ao balão
          do tipo escolhido — arraste para organizar o brainstorm.
        </SheetDescription>
      </SheetHeader>
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-4">
        <div className="grid gap-2">
          <Label htmlFor="memory-title">Título</Label>
          <Input
            id="memory-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Ex.: Entregar o relatório"
            maxLength={120}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="memory-notes">Notas</Label>
          <Textarea
            id="memory-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Detalhes opcionais, prazos, o porquê disso existir…"
            maxLength={2000}
            className="min-h-28"
          />
        </div>
        <div className="grid gap-2">
          <Label>Tipo</Label>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                onClick={() => setCategoryId(category.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  categoryId === category.id
                    ? "border-slate-800 bg-slate-800 text-white"
                    : "border-border bg-white text-slate-700 hover:bg-slate-50",
                )}
              >
                <span
                  className="size-2 rounded-full"
                  style={{ background: category.color }}
                />
                {category.name}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="memory-due" className="flex items-center gap-1.5">
            <CalendarDays className="size-3.5 text-slate-500" />
            Data no calendário
          </Label>
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: "Hoje", value: shiftedDayKey(0) },
              { label: "Amanhã", value: shiftedDayKey(1) },
              { label: "Próxima semana", value: shiftedDayKey(7) },
              { label: "Sem data", value: "" },
            ].map((option) => (
              <button
                key={option.label}
                type="button"
                onClick={() => setDueDate(option.value)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  dueDate === option.value
                    ? "border-sky-700 bg-sky-700 text-white"
                    : "border-border bg-white text-slate-700 hover:bg-slate-50",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
          <Input
            id="memory-due"
            type="date"
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
            className="w-full sm:w-56"
          />
          <p className="text-xs text-slate-500">
            {dueDate
              ? `Aparece no calendário em ${formatDayLong(dueDate).toLowerCase()}.`
              : "Fica só no céu, sem dia marcado."}
          </p>
        </div>
        {dueDate ? (
          <div className="grid gap-2">
            <Label htmlFor="memory-time" className="flex items-center gap-1.5">
              <Clock className="size-3.5 text-slate-500" />
              Horário
            </Label>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                id="memory-time"
                type="time"
                value={dueTime}
                onChange={(event) => setDueTime(event.target.value)}
                className="w-36"
              />
              {dueTime ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="rounded-full text-xs"
                  onClick={() => setDueTime("")}
                >
                  Dia inteiro
                </Button>
              ) : (
                <span className="text-xs text-slate-500">Dia inteiro</span>
              )}
            </div>
            {dueTime ? (
              <>
                <Label className="mt-1 flex items-center gap-1.5">
                  <Bell className="size-3.5 text-slate-500" />
                  Avisar
                </Label>
                <div className="flex flex-wrap gap-1.5">
                  {REMIND_OPTIONS.map((minutes) => (
                    <button
                      key={minutes}
                      type="button"
                      onClick={() => setRemindBefore(minutes)}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                        remindBefore === minutes
                          ? "border-sky-700 bg-sky-700 text-white"
                          : "border-border bg-white text-slate-700 hover:bg-slate-50",
                      )}
                    >
                      {formatRemindBefore(minutes)}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-xs text-slate-500">
                Sem horário, ela entra no resumo da manhã das notificações.
              </p>
            )}
            <Label className="mt-1 flex items-center gap-1.5">
              <Repeat2 className="size-3.5 text-slate-500" />
              Repetir
            </Label>
            <div className="flex flex-wrap gap-1.5">
              {[{ value: "" as const, label: "Não repete" }, ...REPEAT_OPTIONS].map(
                (option) => (
                  <button
                    key={option.label}
                    type="button"
                    onClick={() => setRepeat(option.value)}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                      repeat === option.value
                        ? "border-sky-700 bg-sky-700 text-white"
                        : "border-border bg-white text-slate-700 hover:bg-slate-50",
                    )}
                  >
                    {option.label}
                  </button>
                ),
              )}
            </div>
            {repeat ? (
              <p className="text-xs text-slate-500">
                Ao concluir, ela volta sozinha na próxima data e a concluída fica
                no histórico.
              </p>
            ) : null}
            <Button
              type="button"
              variant="outline"
              className="mt-1 w-full rounded-full sm:w-auto"
              disabled={!title.trim()}
              onClick={() => {
                const now = new Date().toISOString()
                addToPhoneCalendar(
                  {
                    id: draft.id ?? crypto.randomUUID(),
                    title: title.trim(),
                    notes: notes.trim() || undefined,
                    categoryId,
                    x: 0,
                    y: 0,
                    createdAt: now,
                    updatedAt: now,
                    dueDate,
                    ...(dueTime ? { dueTime } : {}),
                    remindBefore,
                    ...(repeat ? { repeat } : {}),
                  },
                  categories.find((category) => category.id === categoryId),
                  window.location.href,
                )
              }}
            >
              <CalendarPlus data-icon="inline-start" />
              Pôr na agenda do celular
            </Button>
          </div>
        ) : null}
      </div>
      <SheetFooter className="flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-between">
        {isEditing && draft.id ? (
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            {onComplete ? (
              <Button
                variant="outline"
                className="flex-1 rounded-full border-emerald-200 bg-emerald-50/80 text-emerald-800 hover:bg-emerald-100 sm:flex-none"
                onClick={() => void handleComplete()}
                disabled={saving}
              >
                <CheckCircle2 data-icon="inline-start" />
                Concluir
              </Button>
            ) : null}
            <Button
              variant="destructive"
              className="flex-1 rounded-full sm:flex-none"
              onClick={() => void handleDelete()}
              disabled={saving}
            >
              <Trash2 data-icon="inline-start" />
              Apagar
            </Button>
          </div>
        ) : (
          <span className="hidden sm:block" />
        )}
        <Button
          onClick={() => void handleSave()}
          disabled={saving || !title.trim() || !categoryId}
          className="w-full rounded-full bg-sky-700 text-white hover:bg-sky-800 sm:w-auto"
        >
          {isEditing ? "Guardar" : "Soltar no céu"}
        </Button>
      </SheetFooter>
    </>
  )
}

export function memoryToDraft(memory: Memory): MemoryDraft {
  return {
    id: memory.id,
    title: memory.title,
    notes: memory.notes ?? "",
    categoryId: memory.categoryId,
    dueDate: memory.dueDate ?? "",
    dueTime: memory.dueTime ?? "",
    remindBefore: memory.remindBefore ?? null,
    repeat: memory.repeat ?? "",
    x: memory.x,
    y: memory.y,
  }
}
