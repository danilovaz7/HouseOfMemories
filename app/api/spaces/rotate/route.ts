import { movePushRecord } from "@/lib/push"
import { createSpaceId, requireSpaceId, spaceCookieHeader } from "@/lib/space"
import { createSpaceState, deleteSpaceState, getState } from "@/lib/store"
import { jsonError } from "@/lib/validation"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * Gera um link novo para o mesmo céu e invalida o antigo.
 * Use se o link vazou: quem tinha o antigo perde o acesso.
 */
export async function POST(request: Request) {
  try {
    const oldId = requireSpaceId(request)
    const state = await getState(oldId)
    const newId = createSpaceId()
    const created = await createSpaceState(newId, state)
    await movePushRecord(oldId, newId)
    await deleteSpaceState(oldId)
    return Response.json(
      { spaceId: newId, state: created },
      { headers: { "Set-Cookie": spaceCookieHeader(newId) } },
    )
  } catch (error) {
    return jsonError(error)
  }
}
