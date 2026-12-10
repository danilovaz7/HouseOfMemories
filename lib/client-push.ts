"use client"

export function notificationsSupported() {
  return (
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator
  )
}

export function pushSupported() {
  return notificationsSupported() && "PushManager" in window
}

export function isIOS() {
  if (typeof navigator === "undefined") return false
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  )
}

export function isStandalone() {
  if (typeof window === "undefined") return false
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  )
}

export async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return null
  try {
    return await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    })
  } catch {
    return null
  }
}

export function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/")
  const raw = window.atob(base64)
  const output = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i)
  return output
}

/** Mostra uma notificação local pelo service worker (funciona no Android). */
export async function showLocalNotification(
  title: string,
  options: NotificationOptions & { data?: { url?: string } },
) {
  if (!notificationsSupported() || Notification.permission !== "granted") return
  const registration =
    (await navigator.serviceWorker.getRegistration()) ?? (await registerServiceWorker())
  if (registration) {
    await registration.showNotification(title, {
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      ...options,
    })
  } else {
    new Notification(title, options)
  }
}

/** Evento do Chrome/Android para mostrar o pedido "Instalar app". */
export type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

let deferredInstall: InstallPromptEvent | null = null

/** Chamado uma vez no início: o navegador só dispara o evento no carregamento. */
export function listenForInstallPrompt() {
  if (typeof window === "undefined") return () => undefined
  const onPrompt = (event: Event) => {
    event.preventDefault()
    deferredInstall = event as InstallPromptEvent
    window.dispatchEvent(new Event("hom-install-available"))
  }
  const onInstalled = () => {
    deferredInstall = null
    window.dispatchEvent(new Event("hom-install-available"))
  }
  window.addEventListener("beforeinstallprompt", onPrompt)
  window.addEventListener("appinstalled", onInstalled)
  return () => {
    window.removeEventListener("beforeinstallprompt", onPrompt)
    window.removeEventListener("appinstalled", onInstalled)
  }
}

export function getInstallPrompt() {
  return deferredInstall
}

export function clearInstallPrompt() {
  deferredInstall = null
}
