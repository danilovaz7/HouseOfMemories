"use client"

import { useEffect } from "react"
import { toast } from "sonner"

const CURRENT = process.env.NEXT_PUBLIC_APP_VERSION ?? "dev"
const CHECK_EVERY_MS = 10 * 60_000

async function fetchLiveVersion() {
  try {
    const response = await fetch("/api/version", { cache: "no-store" })
    if (!response.ok) return null
    const body = (await response.json()) as { version?: string }
    return body.version ?? null
  } catch {
    return null
  }
}

async function reloadToLatest() {
  try {
    const registration = await navigator.serviceWorker?.getRegistration()
    await registration?.update()
  } catch {
    // sem service worker: recarregar já basta
  }
  window.location.reload()
}

/**
 * Avisa quando saiu versão nova do site. Abrir o app já pega a versão nova;
 * o aviso cobre o caso do app instalado que ficou aberto em segundo plano.
 */
export function useUpdateCheck() {
  useEffect(() => {
    if (CURRENT === "dev") return
    let shown = false

    const check = async () => {
      if (shown || document.visibilityState !== "visible") return
      const live = await fetchLiveVersion()
      if (!live || live === CURRENT || live === "dev") return
      shown = true
      toast("Nova versão disponível", {
        id: "hom-update",
        description: "Atualize para usar as últimas melhorias.",
        duration: Infinity,
        action: { label: "Atualizar", onClick: () => void reloadToLatest() },
      })
    }

    const first = window.setTimeout(() => void check(), 3_000)
    const interval = window.setInterval(() => void check(), CHECK_EVERY_MS)
    const onVisible = () => void check()
    document.addEventListener("visibilitychange", onVisible)
    window.addEventListener("online", onVisible)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(interval)
      document.removeEventListener("visibilitychange", onVisible)
      window.removeEventListener("online", onVisible)
    }
  }, [])
}
