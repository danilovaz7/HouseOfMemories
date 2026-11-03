import { parseSpaceId, SPACE_QUERY, SPACE_STORAGE_KEY } from "@/lib/space"

export function readStoredSpaceId(): string | null {
  if (typeof window === "undefined") return null
  const fromUrl = parseSpaceId(
    new URLSearchParams(window.location.search).get(SPACE_QUERY),
  )
  if (fromUrl) {
    persistSpaceId(fromUrl)
    return fromUrl
  }
  return parseSpaceId(window.localStorage.getItem(SPACE_STORAGE_KEY))
}

export function clearStoredSpace() {
  if (typeof window === "undefined") return
  window.localStorage.removeItem(SPACE_STORAGE_KEY)
  const url = new URL(window.location.href)
  url.searchParams.delete(SPACE_QUERY)
  const next = `${url.pathname}${url.search}${url.hash}`
  window.history.replaceState({}, "", next || "/")
}

export async function leaveCurrentSpace() {
  clearStoredSpace()
  try {
    await fetch("/api/spaces/leave", { method: "POST" })
  } catch {
    // local clear is enough for switching spaces in the browser
  }
}

export function persistSpaceId(spaceId: string) {
  window.localStorage.setItem(SPACE_STORAGE_KEY, spaceId)
  const url = new URL(window.location.href)
  url.searchParams.set(SPACE_QUERY, spaceId)
  window.history.replaceState({}, "", url.toString())
}

export function buildSpaceUrl(spaceId: string) {
  const url = new URL(window.location.origin)
  url.searchParams.set(SPACE_QUERY, spaceId)
  return url.toString()
}

export function shortSpaceLabel(spaceId: string) {
  return spaceId.slice(0, 8)
}

export function extractSpaceIdFromInput(raw: string) {
  const trimmed = raw.trim()
  if (!trimmed) return null
  try {
    const asUrl = new URL(trimmed)
    const fromQuery = parseSpaceId(asUrl.searchParams.get(SPACE_QUERY))
    if (fromQuery) return fromQuery
  } catch {
    // not a URL
  }
  return parseSpaceId(trimmed)
}
