"use client"

import { useMemo } from "react"
import { CheckCircle2, RotateCcw, Trash2 } from "lucide-react"

import { SkyBackdrop } from "@/components/sky-backdrop"
import { Button } from "@/components/ui/button"
import {
  formatCompletedAt,
  groupCompletedByCategory,
} from "@/lib/memory-utils"
import type { Category, Memory } from "@/lib/types"
import { cn } from "@/lib/utils"

type CompletedBoardProps = {
  categories: Category[]
  memories: Memory[]
  onRestore: (id: string) => Promise<void>
  onDelete: (id: string) => Promise<void>
}

export function CompletedBoard({
  categories,
  memories,
  onRestore,
  onDelete,
}: CompletedBoardProps) {
  const groups = useMemo(
    () => groupCompletedByCategory(memories, categories),
    [categories, memories],
  )

  const total = useMemo(
    () => groups.reduce((sum, group) => sum + group.items.length, 0),
    [groups],
  )

  return (
    <div className="relative h-dvh w-full overflow-hidden">
      <div className="absolute inset-0 max-md:bottom-[8.75rem]">
        <SkyBackdrop />
      </div>
      <div className="relative z-10 h-full overflow-y-auto overscroll-contain px-4 pb-24 pt-24 max-md:pb-36 max-md:pt-20">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
          <header className="rounded-3xl border border-white/70 bg-white/65 px-5 py-4 shadow-[0_16px_48px_-28px_rgba(30,80,140,0.45)] backdrop-blur-xl">
            <div className="flex items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-600/15 text-emerald-700">
                <CheckCircle2 className="size-5" />
              </div>
              <div>
                <h2 className="font-heading text-xl font-semibold tracking-tight text-slate-900">
                  Concluídas
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Tarefas que saíram do céu, organizadas por tipo. Reabra no mapa
                  ou apague de vez.
                </p>
              </div>
            </div>
          </header>

          {total === 0 ? (
            <div className="rounded-3xl border border-dashed border-white/80 bg-white/50 px-6 py-12 text-center backdrop-blur-md">
              <p className="font-heading text-base font-semibold text-slate-800">
                Nada concluído ainda
              </p>
              <p className="mt-2 text-sm text-slate-600">
                Ao editar uma lembrança no céu, use &quot;Concluir&quot; para
                guardá-la aqui sem apagar.
              </p>
            </div>
          ) : (
            groups.map(({ category, items }) => (
              <section
                key={category.id}
                className="overflow-hidden rounded-3xl border border-white/70 bg-white/70 shadow-[0_12px_40px_-24px_rgba(30,80,140,0.4)] backdrop-blur-xl"
              >
                <div
                  className="flex items-center gap-2 border-b border-white/60 px-4 py-3"
                  style={{
                    background: `linear-gradient(90deg, ${category.color}22, transparent)`,
                  }}
                >
                  <span
                    className="size-2.5 rounded-full ring-2 ring-white/80"
                    style={{ background: category.color }}
                  />
                  <h3 className="font-heading text-sm font-semibold text-slate-900">
                    {category.name}
                  </h3>
                  <span className="ml-auto text-xs font-medium text-slate-500">
                    {items.length}{" "}
                    {items.length === 1 ? "tarefa" : "tarefas"}
                  </span>
                </div>
                <ul className="divide-y divide-slate-100/80">
                  {items.map((memory) => (
                    <CompletedRow
                      key={memory.id}
                      memory={memory}
                      accent={category.color}
                      onRestore={() => onRestore(memory.id)}
                      onDelete={() => onDelete(memory.id)}
                    />
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

function CompletedRow({
  memory,
  accent,
  onRestore,
  onDelete,
}: {
  memory: Memory
  accent: string
  onRestore: () => void
  onDelete: () => void
}) {
  return (
    <li
      className="flex flex-col gap-3 border-l-4 px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between"
      style={{ borderLeftColor: accent }}
    >
      <div className="min-w-0 flex-1">
        <p className="font-medium text-slate-900">{memory.title}</p>
        {memory.notes ? (
          <p className="mt-1 line-clamp-2 text-sm text-slate-600">
            {memory.notes}
          </p>
        ) : null}
        {memory.completedAt ? (
          <p className="mt-2 text-xs text-slate-500">
            Concluída em {formatCompletedAt(memory.completedAt)}
          </p>
        ) : null}
      </div>
      <div className="flex shrink-0 flex-wrap gap-2 sm:pt-0.5">
        <Button
          size="sm"
          variant="outline"
          className={cn(
            "rounded-full border-slate-200 bg-white/80 text-slate-700",
          )}
          onClick={() => void onRestore()}
        >
          <RotateCcw data-icon="inline-start" />
          Reabrir no céu
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="rounded-full text-rose-700 hover:bg-rose-50 hover:text-rose-800"
          onClick={() => void onDelete()}
        >
          <Trash2 data-icon="inline-start" />
          Apagar
        </Button>
      </div>
    </li>
  )
}
