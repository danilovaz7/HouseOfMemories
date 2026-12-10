import {
  getPushRecord,
  isPushConfigured,
  parseSubscription,
  removeSubscription,
  savePushSettings,
  vapidPublicKey,
} from "@/lib/push"
import { requireSpaceId } from "@/lib/space"
import { asRecord, jsonError } from "@/lib/validation"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/** Estado das notificações deste céu e a chave pública VAPID. */
export async function GET(request: Request) {
  try {
    const spaceId = requireSpaceId(request)
    const record = await getPushRecord(spaceId)
    return Response.json({
      configured: isPushConfigured(),
      publicKey: vapidPublicKey(),
      devices: record?.subscriptions.length ?? 0,
      endpoints: record?.subscriptions.map((s) => s.endpoint) ?? [],
      digestHour: record ? record.digestHour : 8,
      timeZone: record?.timeZone ?? null,
    })
  } catch (error) {
    return jsonError(error)
  }
}

/** Inscreve este aparelho e/ou muda preferências (fuso, resumo diário). */
export async function POST(request: Request) {
  try {
    const spaceId = requireSpaceId(request)
    const body = asRecord(await request.json())
    const record = await savePushSettings(spaceId, {
      subscription: body.subscription ? parseSubscription(body.subscription) : undefined,
      timeZone: body.timeZone,
      digestHour: body.digestHour,
    })
    return Response.json({
      devices: record.subscriptions.length,
      digestHour: record.digestHour,
    })
  } catch (error) {
    return jsonError(error)
  }
}

export async function DELETE(request: Request) {
  try {
    const spaceId = requireSpaceId(request)
    const body = asRecord(await request.json())
    if (typeof body.endpoint === "string") {
      await removeSubscription(spaceId, body.endpoint)
    }
    return Response.json({ ok: true })
  } catch (error) {
    return jsonError(error)
  }
}
