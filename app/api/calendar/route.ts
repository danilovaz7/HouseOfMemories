import { isValidTimeZone } from "@/lib/dates"
import { buildCalendar } from "@/lib/ics"
import { getPushRecord } from "@/lib/push"
import { parseSpaceId } from "@/lib/space"
import { peekState } from "@/lib/store"
import { ApiError, jsonError } from "@/lib/validation"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * Feed .ics do céu para assinar no Google Agenda ou no Calendário do iPhone.
 * Leva o céu em `?s=` porque os apps de agenda não mandam cabeçalhos.
 */
export async function GET(request: Request) {
  try {
    const url = new URL(request.url)
    const spaceId = parseSpaceId(url.searchParams.get("s"))
    if (!spaceId) throw new ApiError(401, "Informe o céu com ?s=.")
    const state = await peekState(spaceId)
    if (!state) throw new ApiError(404, "Céu não encontrado.")

    const tzParam = url.searchParams.get("tz")
    const timeZone = isValidTimeZone(tzParam)
      ? tzParam
      : ((await getPushRecord(spaceId))?.timeZone ?? "America/Sao_Paulo")

    const body = buildCalendar(state, timeZone, `${url.origin}/?s=${spaceId}`)
    return new Response(body, {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'inline; filename="house-of-memories.ics"',
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex",
      },
    })
  } catch (error) {
    return jsonError(error)
  }
}
