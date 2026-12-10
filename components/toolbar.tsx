"use client"

import {
  Bell,
  CalendarDays,
  CheckCircle2,
  Cloud,
  Link2,
  ListTodo,
  LogOut,
  Mic,
  MoreHorizontal,
  Plus,
  Tags,
  type LucideIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { Category } from "@/lib/types"
import { cn } from "@/lib/utils"

export type AppView = "list" | "sky" | "calendar" | "completed"

type ToolbarProps = {
  spaceLabel?: string
  view: AppView
  completedCount: number
  categories: Category[]
  activeCategoryId: string | "all"
  onViewChange: (view: AppView) => void
  onFilter: (id: string | "all") => void
  onAdd: () => void
  onVoice: () => void
  onNotifications: () => void
  onManageTypes: () => void
  onCopyLink: () => void
  onLeaveSpace: () => void
}

export function Toolbar({
  spaceLabel,
  view,
  completedCount,
  categories,
  activeCategoryId,
  onViewChange,
  onFilter,
  onAdd,
  onVoice,
  onNotifications,
  onManageTypes,
  onCopyLink,
  onLeaveSpace,
}: ToolbarProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-40 flex justify-center px-3 max-md:top-auto max-md:bottom-0 max-md:px-0">
      {/* No celular vira um painel sólido no rodapé, separado do conteúdo. */}
      <div className="pointer-events-auto flex max-w-[min(960px,100%)] flex-col items-center gap-2 md:gap-3 max-md:w-full max-md:max-w-none max-md:flex-col-reverse max-md:gap-2 max-md:rounded-t-3xl max-md:border-t max-md:border-slate-200 max-md:bg-white max-md:px-3 max-md:pt-2.5 max-md:pb-[max(0.6rem,env(safe-area-inset-bottom))] max-md:shadow-[0_-10px_30px_-8px_rgba(15,40,80,0.28)]">
        <div className="flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-full border border-white/50 bg-white/45 p-1 shadow-[0_10px_30px_-20px_rgba(30,80,140,0.5)] backdrop-blur-lg max-md:grid max-md:w-full max-md:grid-cols-4 max-md:gap-1 max-md:rounded-2xl max-md:border-0 max-md:bg-slate-100 max-md:shadow-none max-md:backdrop-blur-none">
          <ViewChip
            label="Lista"
            icon={ListTodo}
            active={view === "list"}
            onClick={() => onViewChange("list")}
          />
          <ViewChip
            label="Céu"
            icon={Cloud}
            active={view === "sky"}
            onClick={() => onViewChange("sky")}
          />
          <ViewChip
            label="Calendário"
            shortLabel="Agenda"
            icon={CalendarDays}
            active={view === "calendar"}
            onClick={() => onViewChange("calendar")}
          />
          <ViewChip
            label="Concluídas"
            shortLabel="Feitas"
            icon={CheckCircle2}
            active={view === "completed"}
            badge={completedCount > 0 ? completedCount : undefined}
            onClick={() => onViewChange("completed")}
          />
        </div>
        <div className="flex items-center gap-2 rounded-full border border-white/60 bg-white/55 px-2 py-2 shadow-[0_12px_40px_-18px_rgba(30,80,140,0.55)] backdrop-blur-xl max-md:w-full max-md:justify-between max-md:gap-1 max-md:border-0 max-md:bg-transparent max-md:p-0 max-md:shadow-none max-md:backdrop-blur-none">
          <div className="hidden items-center gap-2 pl-3 pr-1 sm:flex">
            <Cloud className="size-4 text-sky-700" />
            <span className="font-heading text-sm font-semibold tracking-tight text-slate-800">
              House of Memories
            </span>
            {spaceLabel ? (
              <span
                className="hidden rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-medium text-slate-500 lg:inline"
                title="Confira se o código bate com ?s= no celular"
              >
                {spaceLabel}…
              </span>
            ) : null}
          </div>
          {view !== "completed" ? (
            <Button
              size="sm"
              className="rounded-full bg-sky-700 px-3 text-white hover:bg-sky-800 max-md:h-9 max-md:px-4"
              onClick={onAdd}
            >
              <Plus data-icon="inline-start" />
              <span className="max-sm:hidden">
                {view === "calendar" ? "Nova tarefa" : "Nova lembrança"}
              </span>
              <span className="sm:hidden">Nova</span>
            </Button>
          ) : (
            <span className="hidden items-center gap-1.5 px-2 text-xs font-medium text-emerald-800 sm:inline-flex">
              <CheckCircle2 className="size-3.5" />
              Lista de concluídas
            </span>
          )}
          <Button
            size="sm"
            className="rounded-full bg-rose-500 px-3 text-white hover:bg-rose-600 max-md:h-9 max-md:px-4"
            onClick={onVoice}
            title="Criar tarefa falando ou digitando uma frase"
          >
            <Mic data-icon="inline-start" />
            Voz
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="rounded-full text-slate-700 hover:bg-white/70 max-sm:px-2 max-md:size-9 max-md:hover:bg-slate-100"
            onClick={onNotifications}
            title="Avisos, agenda e link"
          >
            <Bell data-icon="inline-start" />
            <span className="max-md:sr-only">Ajustes</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="rounded-full text-slate-700 hover:bg-white/70 max-sm:px-2 max-md:size-9 max-md:hover:bg-slate-100 max-md:hidden"
            onClick={onManageTypes}
          >
            <Tags data-icon="inline-start" />
            <span className="max-sm:sr-only">Tipos</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="rounded-full text-slate-700 hover:bg-white/70 max-sm:px-2 max-md:size-9 max-md:hover:bg-slate-100 max-md:hidden"
            onClick={onCopyLink}
            title="Copiar link do seu céu privado"
          >
            <Link2 data-icon="inline-start" />
            <span className="max-sm:sr-only">Copiar link</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="rounded-full text-slate-700 hover:bg-white/70 max-sm:px-2 max-md:size-9 max-md:hover:bg-slate-100 max-md:hidden"
            onClick={onLeaveSpace}
            title="Sair deste céu e abrir outro link"
          >
            <LogOut data-icon="inline-start" />
            <span className="max-sm:sr-only">Sair</span>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Mais opções"
              className="hidden size-9 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100 max-md:inline-flex"
            >
              <MoreHorizontal className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="end" className="w-48">
              <DropdownMenuItem className="py-2.5" onClick={onManageTypes}>
                <Tags />
                Tipos
              </DropdownMenuItem>
              <DropdownMenuItem className="py-2.5" onClick={onCopyLink}>
                <Link2 />
                Copiar link do céu
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="py-2.5" onClick={onLeaveSpace}>
                <LogOut />
                Sair deste céu
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {view !== "completed" ? (
          <div className="flex max-w-full items-center gap-1.5 overflow-x-auto rounded-full border border-white/50 bg-white/45 p-1 shadow-[0_10px_30px_-20px_rgba(30,80,140,0.5)] backdrop-blur-lg max-md:w-full max-md:rounded-none max-md:border-0 max-md:border-b max-md:border-slate-100 max-md:bg-transparent max-md:px-0 max-md:pt-0 max-md:pb-2 max-md:shadow-none max-md:backdrop-blur-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <FilterChip
              label="Todos"
              active={activeCategoryId === "all"}
              onClick={() => onFilter("all")}
            />
            {categories.map((category) => (
              <FilterChip
                key={category.id}
                label={category.name}
                color={category.color}
                active={activeCategoryId === category.id}
                onClick={() => onFilter(category.id)}
              />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}

function ViewChip({
  label,
  shortLabel,
  icon: Icon,
  active,
  badge,
  onClick,
}: {
  label: string
  /** Rótulo curto da barra do celular, para caber com fonte grande. */
  shortLabel?: string
  icon: LucideIcon
  active: boolean
  badge?: number
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      aria-label={label}
      className={cn(
        "relative inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
        "max-md:min-w-0 max-md:shrink max-md:flex-col max-md:justify-center max-md:gap-0.5 max-md:rounded-xl max-md:px-1 max-md:py-1.5 max-md:text-[0.7rem] max-md:leading-tight",
        active
          ? "bg-slate-800 text-white shadow-sm"
          : "text-slate-700 hover:bg-white/80 max-md:text-slate-600",
      )}
    >
      <Icon className="hidden size-[1.15rem] max-md:block" aria-hidden />
      <span className={cn("max-md:w-full max-md:truncate", shortLabel && "max-md:hidden")}>
        {label}
      </span>
      {shortLabel ? (
        <span className="hidden w-full truncate md:hidden max-md:block">{shortLabel}</span>
      ) : null}
      {badge !== undefined ? (
        <span
          className={cn(
            "min-w-5 rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none",
            "max-md:absolute max-md:top-0.5 max-md:left-1/2 max-md:ml-2 max-md:min-w-4 max-md:px-1 max-md:text-[9px]",
            active ? "bg-white/20 text-white max-md:bg-sky-500" : "bg-slate-200 text-slate-700 max-md:bg-sky-600 max-md:text-white",
          )}
        >
          {badge > 99 ? "99+" : badge}
        </span>
      ) : null}
    </button>
  )
}

function FilterChip({
  label,
  color,
  active,
  onClick,
}: {
  label: string
  color?: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors",
        active
          ? "bg-slate-800 text-white"
          : "text-slate-700 hover:bg-white/80",
      )}
    >
      {color ? (
        <span
          className="size-2 rounded-full ring-1 ring-white/80"
          style={{ background: color }}
        />
      ) : null}
      {label}
    </button>
  )
}
