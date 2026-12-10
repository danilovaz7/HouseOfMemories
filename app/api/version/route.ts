export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/** Versão que está no ar agora (ver next.config.ts). */
export function GET() {
  return Response.json(
    { version: process.env.NEXT_PUBLIC_APP_VERSION ?? "dev" },
    { headers: { "Cache-Control": "no-store" } },
  )
}
