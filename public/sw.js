/*
 * Service worker do House of Memories:
 * - recebe push e abre o app no clique;
 * - guarda o app e a última leitura do céu para abrir sem internet.
 */

const CACHE = "hom-v2"
const SHELL = ["/", "/widget", "/manifest.webmanifest", "/icons/icon-192.png"]

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
      await self.clients.claim()
    })(),
  )
})

/** Chave de cache por céu: /api/state vem com o céu no cabeçalho, não na URL. */
function cacheKeyFor(request) {
  const url = new URL(request.url)
  if (url.pathname === "/api/state") {
    const space = request.headers.get("x-space-id") || "cookie"
    return `${url.origin}/__offline/state/${space}`
  }
  return request
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE)
  const key = cacheKeyFor(request)
  try {
    const response = await fetch(request)
    if (response.ok) cache.put(key, response.clone())
    return response
  } catch (error) {
    const cached = await cache.match(key, { ignoreSearch: request.mode === "navigate" })
    if (cached) return cached
    if (request.mode === "navigate") {
      const shell = await cache.match("/")
      if (shell) return shell
    }
    throw error
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE)
  const cached = await cache.match(request)
  if (cached) return cached
  const response = await fetch(request)
  if (response.ok) cache.put(request, response.clone())
  return response
}

self.addEventListener("fetch", (event) => {
  const { request } = event
  if (request.method !== "GET") return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (url.pathname === "/api/state" || url.pathname === "/api/widget") {
    event.respondWith(networkFirst(request))
    return
  }
  if (url.pathname.startsWith("/api/")) return
  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request))
    return
  }
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(request))
  }
})

self.addEventListener("push", (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { title: "House of Memories", body: event.data ? event.data.text() : "" }
  }
  const title = data.title || "House of Memories"
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      tag: data.tag,
      renotify: Boolean(data.tag),
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      data: { url: data.url || "/" },
      vibrate: [80, 40, 80],
    }),
  )
})

self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  const target = new URL(
    (event.notification.data && event.notification.data.url) || "/",
    self.location.origin,
  )
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true })
      for (const client of windows) {
        if (new URL(client.url).origin === target.origin && "focus" in client) {
          await client.focus()
          if ("navigate" in client) {
            const current = new URL(client.url)
            target.searchParams.forEach((value, key) => current.searchParams.set(key, value))
            return client.navigate(current.toString())
          }
          return
        }
      }
      return self.clients.openWindow(target.toString())
    })(),
  )
})
