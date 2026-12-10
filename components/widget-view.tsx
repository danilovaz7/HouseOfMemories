"use client"

import { useCallback, useEffect, useState } from "react"
import { AlertCircle, CalendarDays, Cloud, Mic, RefreshCw } from "lucide-react"

import { readStoredSpaceId } from "@/lib/client-space"
import type { WidgetData } from "@/lib/widget-data"
import { cn } from "@/lib/utils"

/**
 * Agenda compacta: próximas tarefas em lista, para abrir do atalho na tela
 * inicial ou como base de widget. Atualiza sozinha a cada minuto.
 */
export function WidgetView() {
  const [spaceId, setSpaceId] = useState<string | null>(null)
  const [data, setData] = useState<WidgetData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async (id: string) => {
    setLoading(true)
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
      const response = await fetch(
        `/api/widget?s=${id}&days=14&limit=40&tz=${encodeURIComponent(tz)}`,
        { cache: "no-store" },
      )
      if (!response.ok) throw new Error("Céu não encontrado. Confira o link.")
      setData((await response.json()) as WidgetData)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sem conexão.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const id = readStoredSpaceId()
    const timer = window.setTimeout(() => {
      setSpaceId(id)
      if (!id) {
        setLoading(false)
        setError("Abra pelo link do widget (com ?s=) ou entre no seu céu antes.")
        return
      }
      void load(id)
    }, 0)
    if (!id) return () => window.clearTimeout(timer)
    const interval = window.setInterval(() => void load(id), 60_000)
    const onVisible = () => {
      if (document.visibilityState === "visible") void load(id)
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      window.clearTimeout(timer)
      window.clearInterval(interval)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [load])

  const appUrl = spaceId ? `/?s=${spaceId}` : "/?"
  const groups = groupByLabel(data)

  return (
    <main className="min-h-dvh overflow-y-auto bg-gradient-to-b from-sky-100 via-sky-50 to-indigo-100 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-28">
      <header className="mx-auto mb-4 flex max-w-md items-center gap-2">
        <Cloud className="size-5 text-sky-700" />
        <h1 className="font-heading text-lg font-semibold text-slate-900">Próximas</h1>
        {data ? (
          <span className="ml-1 text-xs text-slate-500">
            {data.counts.today} hoje
            {data.counts.overdue ? ` · ${data.counts.overdue} atrasadas` : ""}
          </span>
        ) : null}
        <button
          type="button"
          onClick={() => spaceId && void load(spaceId)}
          className="ml-auto rounded-full p-2 text-slate-600 hover:bg-white/70"
          aria-label="Atualizar"
        >
          <RefreshCw className={cn("size-4", loading && "animate-spin")} />
        </button>
      </header>

      <div className="mx-auto flex max-w-md flex-col gap-4">
        {error ? (
          <p className="flex items-center gap-2 rounded-2xl bg-white/80 p-4 text-sm text-rose-700">
            <AlertCircle className="size-4" />
            {error}
          </p>
        ) : null}

        {data && data.items.length === 0 ? (
          <p className="rounded-2xl bg-white/70 p-6 text-center text-sm text-slate-600">
            Nada pela frente. Céu calmo ☁️
          </p>
        ) : null}

        {groups.map(([label, items]) => (
          <section key={label}>
            <h2
              className={cn(
                "mb-1.5 px-1 text-[11px] font-semibold tracking-wide uppercase",
                items[0]?.overdue ? "text-rose-600" : "text-sky-700",
              )}
            >
              {label}
            </h2>
            <ul className="flex flex-col gap-1.5">
              {items.map((item) => (
                <li key={item.id}>
                  <a
                    href={`${appUrl}&action=calendar`}
                    className="flex items-center gap-3 rounded-2xl border border-white/70 bg-white/75 px-3 py-2.5 shadow-sm backdrop-blur"
                  >
                    <span
                      className="h-8 w-1 shrink-0 rounded-full"
                      style={{ background: item.color }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-900">
                        {item.title}
                      </span>
                      <span className="text-[11px] text-slate-500">{item.category}</span>
                    </span>
                    {item.dueTime ? (
                      <span className="font-mono text-xs font-semibold text-sky-700">
                        {item.dueTime}
                      </span>
                    ) : null}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <nav className="fixed inset-x-0 bottom-0 flex justify-center gap-2 px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <a
          href={`${appUrl}&action=voice`}
          className="inline-flex items-center gap-2 rounded-full bg-rose-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg"
        >
          <Mic className="size-4" />
          Nova por voz
        </a>
        <a
          href={`${appUrl}&action=calendar`}
          className="inline-flex items-center gap-2 rounded-full bg-white/90 px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-lg"
        >
          <CalendarDays className="size-4" />
          Calendário
        </a>
      </nav>
    </main>
  )
}

function groupByLabel(data: WidgetData | null) {
  if (!data) return []
  const map = new Map<string, WidgetData["items"]>()
  for (const item of data.items) {
    const key = item.overdue ? "Atrasadas" : item.label.replace(/\s\d{2}:\d{2}$/, "")
    const list = map.get(key) ?? []
    list.push(item)
    map.set(key, list)
  }
  return Array.from(map.entries())
}
