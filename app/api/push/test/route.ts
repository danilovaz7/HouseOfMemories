import { getPushRecord, sendToSpace } from "@/lib/push"
import { requireSpaceId } from "@/lib/space"
import { ApiError, jsonError } from "@/lib/validation"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  try {
    const spaceId = requireSpaceId(request)
    const record = await getPushRecord(spaceId)
    if (!record || record.subscriptions.length === 0) {
      throw new ApiError(400, "Nenhum aparelho inscrito ainda.")
    }
    const delivered = await sendToSpace(spaceId, record, {
      title: "House of Memories",
      body: "Teste ok — os avisos vão chegar assim.",
      tag: "hom-test",
      url: "/",
    })
    return Response.json({ delivered })
  } catch (error) {
    return jsonError(error)
  }
}
