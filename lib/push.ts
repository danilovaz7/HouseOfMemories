import webpush from "web-push"

import { isValidTimeZone, nowInTimeZone } from "@/lib/dates"
import { dailyDigest, listReminders, reminderBody } from "@/lib/reminders"
import {
  kvDel,
  kvGet,
  kvSet,
  kvSetAdd,
  kvSetMembers,
  kvSetRemove,
  peekState,
} from "@/lib/store"
import { ApiError } from "@/lib/validation"

export type StoredSubscription = {
  endpoint: string
  keys: { p256dh: string; auth: string }
  createdAt: string
}

export type PushRecord = {
  subscriptions: StoredSubscription[]
  timeZone: string
  /** Hora local do resumo do dia (0–23). `null` desliga. */
  digestHour: number | null
  /** Avisos já enviados: chave → ISO. Limpo depois de alguns dias. */
  sent: Record<string, string>
}

export type PushPayload = {
  title: string
  body: string
  tag?: string
  url?: string
}

const INDEX_KEY = "house-of-memories:push-index"
const recordKey = (spaceId: string) => `house-of-memories:push:${spaceId}`

/** Não reenviar avisos muito velhos (ex.: cron parado por horas). */
const CATCH_UP_MS = 3 * 60 * 60_000
const DIGEST_WINDOW_HOURS = 3

let vapidReady: boolean | null = null

export function vapidPublicKey() {
  return process.env.VAPID_PUBLIC_KEY ?? process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null
}

function ensureVapid() {
  if (vapidReady !== null) return vapidReady
  const publicKey = vapidPublicKey()
  const privateKey = process.env.VAPID_PRIVATE_KEY
  if (!publicKey || !privateKey) {
    vapidReady = false
    return false
  }
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT ?? "mailto:house-of-memories@example.com",
    publicKey,
    privateKey,
  )
  vapidReady = true
  return true
}

export function isPushConfigured() {
  return ensureVapid()
}

export async function getPushRecord(spaceId: string): Promise<PushRecord | null> {
  return kvGet<PushRecord>(recordKey(spaceId))
}

export function parseSubscription(value: unknown): StoredSubscription {
  const v = value as Partial<StoredSubscription> | null
  if (
    !v ||
    typeof v.endpoint !== "string" ||
    !v.endpoint.startsWith("https://") ||
    v.endpoint.length > 1000 ||
    typeof v.keys?.p256dh !== "string" ||
    typeof v.keys?.auth !== "string"
  ) {
    throw new ApiError(400, "Inscrição de notificação inválida.")
  }
  return {
    endpoint: v.endpoint,
    keys: { p256dh: v.keys.p256dh, auth: v.keys.auth },
    createdAt: new Date().toISOString(),
  }
}

export async function savePushSettings(
  spaceId: string,
  input: {
    subscription?: StoredSubscription
    timeZone?: unknown
    digestHour?: unknown
  },
) {
  const current: PushRecord = (await getPushRecord(spaceId)) ?? {
    subscriptions: [],
    timeZone: "America/Sao_Paulo",
    digestHour: 8,
    sent: {},
  }
  if (input.subscription) {
    current.subscriptions = [
      ...current.subscriptions.filter((s) => s.endpoint !== input.subscription!.endpoint),
      input.subscription,
    ].slice(-10)
  }
  if (isValidTimeZone(input.timeZone)) current.timeZone = input.timeZone
  if (input.digestHour === null) current.digestHour = null
  else if (
    typeof input.digestHour === "number" &&
    Number.isInteger(input.digestHour) &&
    input.digestHour >= 0 &&
    input.digestHour <= 23
  ) {
    current.digestHour = input.digestHour
  }
  await kvSet(recordKey(spaceId), current)
  if (current.subscriptions.length) await kvSetAdd(INDEX_KEY, spaceId)
  return current
}

export async function removeSubscription(spaceId: string, endpoint: string) {
  const current = await getPushRecord(spaceId)
  if (!current) return
  current.subscriptions = current.subscriptions.filter((s) => s.endpoint !== endpoint)
  if (current.subscriptions.length === 0) {
    await kvDel(recordKey(spaceId))
    await kvSetRemove(INDEX_KEY, spaceId)
    return
  }
  await kvSet(recordKey(spaceId), current)
}

/** Envia para todos os aparelhos do céu; tira os que expiraram. */
export async function sendToSpace(
  spaceId: string,
  record: PushRecord,
  payload: PushPayload,
) {
  if (!ensureVapid()) throw new ApiError(503, "Notificações push não configuradas no servidor.")
  const body = JSON.stringify(payload)
  const alive: StoredSubscription[] = []
  let delivered = 0
  for (const subscription of record.subscriptions) {
    try {
      await webpush.sendNotification(subscription, body, { TTL: 60 * 60, urgency: "high" })
      alive.push(subscription)
      delivered += 1
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode
      if (status !== 404 && status !== 410) alive.push(subscription)
    }
  }
  record.subscriptions = alive
  return delivered
}

/**
 * Passa por todos os céus com notificações e manda o que venceu.
 * Chamado de minuto em minuto (ou a cada 5) por um cron externo.
 */
export async function runReminderSweep(now = new Date()) {
  if (!ensureVapid()) throw new ApiError(503, "Configure VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY.")
  const spaces = await kvSetMembers(INDEX_KEY)
  let sent = 0
  for (const spaceId of spaces) {
    const record = await getPushRecord(spaceId)
    if (!record || record.subscriptions.length === 0) {
      await kvSetRemove(INDEX_KEY, spaceId)
      continue
    }
    const state = await peekState(spaceId)
    if (!state) continue
    let changed = false

    for (const reminder of listReminders(state, record.timeZone)) {
      const late = now.getTime() - reminder.remindAt.getTime()
      if (late < 0) break
      if (late > CATCH_UP_MS || record.sent[reminder.key]) continue
      const delivered = await sendToSpace(spaceId, record, {
        title: reminder.memory.title,
        body: reminderBody(reminder, now),
        tag: `hom-${reminder.key}`,
        url: "/?action=calendar",
      })
      // Falha temporária: tenta de novo na próxima passada.
      if (delivered === 0 && record.subscriptions.length > 0) continue
      record.sent[reminder.key] = now.toISOString()
      changed = true
      sent += 1
    }

    if (record.digestHour !== null) {
      const { time } = nowInTimeZone(record.timeZone, now)
      const hour = Number(time.slice(0, 2))
      if (hour >= record.digestHour && hour < record.digestHour + DIGEST_WINDOW_HOURS) {
        const digest = dailyDigest(state, record.timeZone, now)
        if (digest && !record.sent[digest.key]) {
          const delivered = await sendToSpace(spaceId, record, {
            title: digest.title,
            body: digest.body,
            tag: "hom-digest",
            url: "/?action=calendar",
          })
          if (delivered > 0 || record.subscriptions.length === 0) {
            record.sent[digest.key] = now.toISOString()
          }
          changed = true
          sent += 1
        }
      }
    }

    // Limpa marcas de envio com mais de 3 dias.
    const cutoff = now.getTime() - 3 * 86_400_000
    for (const [key, at] of Object.entries(record.sent)) {
      if (new Date(at).getTime() < cutoff) {
        delete record.sent[key]
        changed = true
      }
    }

    if (record.subscriptions.length === 0) {
      await kvDel(recordKey(spaceId))
      await kvSetRemove(INDEX_KEY, spaceId)
    } else if (changed) {
      await kvSet(recordKey(spaceId), record)
    }
  }
  return { spaces: spaces.length, sent }
}

/** Leva as inscrições de push para o novo id do céu (troca de link). */
export async function movePushRecord(fromSpaceId: string, toSpaceId: string) {
  const record = await getPushRecord(fromSpaceId)
  if (!record) return
  await kvSet(recordKey(toSpaceId), record)
  if (record.subscriptions.length) await kvSetAdd(INDEX_KEY, toSpaceId)
  await kvDel(recordKey(fromSpaceId))
  await kvSetRemove(INDEX_KEY, fromSpaceId)
}
