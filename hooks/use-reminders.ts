"use client"

import { useEffect } from "react"

import { notificationsSupported, showLocalNotification } from "@/lib/client-push"
import { listReminders, reminderBody } from "@/lib/reminders"
import type { AppState } from "@/lib/types"

const FIRED_KEY = "hom-fired-reminders"
/** Se o app abrir até 30 min depois do aviso, ainda avisa. */
const CATCH_UP_MS = 30 * 60_000
/** setTimeout só para avisos das próximas 24 h (o navegador pode dormir). */
const HORIZON_MS = 24 * 60 * 60_000

function readFired(): Record<string, number> {
  try {
    return JSON.parse(window.localStorage.getItem(FIRED_KEY) ?? "{}")
  } catch {
    return {}
  }
}

function markFired(key: string) {
  try {
    const fired = readFired()
    const cutoff = Date.now() - 3 * 86_400_000
    for (const [k, at] of Object.entries(fired)) if (at < cutoff) delete fired[k]
    fired[key] = Date.now()
    window.localStorage.setItem(FIRED_KEY, JSON.stringify(fired))
  } catch {
    // sem localStorage: pode repetir um aviso, sem problema
  }
}

/**
 * Avisos locais enquanto o app está aberto (ou em segundo plano recente).
 * Não depende de servidor; o push do servidor cobre o app fechado.
 * A mesma `tag` evita aviso duplicado quando os dois chegam.
 */
export function useReminders(spaceId: string, state: AppState) {
  useEffect(() => {
    if (!notificationsSupported()) return
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
    const timers: number[] = []

    const schedule = () => {
      timers.splice(0).forEach((t) => window.clearTimeout(t))
      if (Notification.permission !== "granted") return
      const fired = readFired()
      const now = Date.now()
      for (const reminder of listReminders(state, timeZone)) {
        if (fired[reminder.key]) continue
        const wait = reminder.remindAt.getTime() - now
        if (wait < -CATCH_UP_MS) continue
        if (wait > HORIZON_MS) break
        const fire = () => {
          if (readFired()[reminder.key]) return
          markFired(reminder.key)
          void showLocalNotification(reminder.memory.title, {
            body: reminderBody(reminder),
            tag: `hom-${reminder.key}`,
            data: { url: "/?action=calendar" },
          })
        }
        timers.push(window.setTimeout(fire, Math.max(0, wait)))
      }
    }

    schedule()
    const onVisible = () => {
      if (document.visibilityState === "visible") schedule()
    }
    document.addEventListener("visibilitychange", onVisible)
    window.addEventListener("hom-notifications-changed", schedule)
    return () => {
      timers.forEach((t) => window.clearTimeout(t))
      document.removeEventListener("visibilitychange", onVisible)
      window.removeEventListener("hom-notifications-changed", schedule)
    }
  }, [spaceId, state])
}
