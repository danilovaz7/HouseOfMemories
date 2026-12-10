import { requireSpaceId } from "@/lib/space"
import { getState } from "@/lib/store"
import { jsonError } from "@/lib/validation"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  try {
    const spaceId = requireSpaceId(request)
    const state = await getState(spaceId)
    return Response.json(state)
  } catch (error) {
    return jsonError(error)
  }
}
