"use client"

import { buildSingleEvent, googleCalendarLink } from "@/lib/ics"
import { isIOS } from "@/lib/client-push"
import type { Category, Memory } from "@/lib/types"

function deviceTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone
}

/** Baixa o .ics de uma tarefa (o iPhone abre direto no Calendário). */
export function downloadEventFile(memory: Memory, category: Category | undefined, appUrl: string) {
  const ics = buildSingleEvent(memory, category, deviceTimeZone(), appUrl)
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = `${memory.title.replace(/[^\p{L}\p{N} _-]/gu, "").slice(0, 40) || "tarefa"}.ics`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** No iPhone baixa o .ics; nos demais abre o Google Agenda preenchido. */
export function addToPhoneCalendar(
  memory: Memory,
  category: Category | undefined,
  appUrl: string,
) {
  if (isIOS()) {
    downloadEventFile(memory, category, appUrl)
    return
  }
  const link = googleCalendarLink(memory, category, deviceTimeZone(), appUrl)
  if (link) window.open(link, "_blank", "noopener")
}

export function calendarFeedUrls(origin: string, spaceId: string) {
  const tz = encodeURIComponent(deviceTimeZone())
  const https = `${origin}/api/calendar?s=${spaceId}&tz=${tz}`
  const webcal = https.replace(/^https?:/, "webcal:")
  return {
    https,
    webcal,
    google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`,
  }
}
