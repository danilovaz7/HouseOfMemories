import { isValidTimeZone } from "@/lib/dates"
import { getPushRecord } from "@/lib/push"
import { parseSpaceId, readSpaceIdFromRequest } from "@/lib/space"
import { peekState } from "@/lib/store"
import { ApiError, jsonError } from "@/lib/validation"
import { buildWidgetData } from "@/lib/widget-data"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * Dados enxutos para widgets (Scriptable, KWGT, página /widget).
 * Aceita o céu por `?s=` porque apps de widget não mandam cabeçalhos.
 * Parâmetros: `days` (1–31), `limit` (1–50), `undated=0`, `tz`.
 */
export async function GET(request: Request) {
  try {
    const url = new URL(request.url)
    const spaceId =
      parseSpaceId(url.searchParams.get("s")) ?? readSpaceIdFromRequest(request)
    if (!spaceId) throw new ApiError(401, "Informe o céu com ?s=.")
    const state = await peekState(spaceId)
    if (!state) throw new ApiError(404, "Céu não encontrado.")

    const tzParam = url.searchParams.get("tz")
    const timeZone = isValidTimeZone(tzParam)
      ? tzParam
      : ((await getPushRecord(spaceId))?.timeZone ?? "America/Sao_Paulo")
    const days = Math.min(31, Math.max(1, Number(url.searchParams.get("days")) || 7))
    const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit")) || 20))

    const data = buildWidgetData(state, timeZone, {
      days,
      limit,
      includeUndated: url.searchParams.get("undated") !== "0",
    })
    return Response.json(data, {
      headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
    })
  } catch (error) {
    return jsonError(error)
  }
}
