import { runReminderSweep } from "@/lib/push"
import { jsonError } from "@/lib/validation"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 60

/**
 * Dispara os avisos vencidos. Chame a cada 1–5 minutos com
 * `Authorization: Bearer <CRON_SECRET>` (ou `?key=<CRON_SECRET>`).
 * O Vercel Cron já manda esse cabeçalho sozinho quando CRON_SECRET existe.
 */
async function handle(request: Request) {
  try {
    const secret = process.env.CRON_SECRET
    if (!secret) {
      return Response.json({ error: "Defina CRON_SECRET." }, { status: 503 })
    }
    const url = new URL(request.url)
    const auth = request.headers.get("authorization")
    if (auth !== `Bearer ${secret}` && url.searchParams.get("key") !== secret) {
      return Response.json({ error: "Não autorizado." }, { status: 401 })
    }
    const result = await runReminderSweep()
    return Response.json({ ok: true, ...result })
  } catch (error) {
    return jsonError(error)
  }
}

export const GET = handle
export const POST = handle
