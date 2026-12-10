import type { NextConfig } from "next"

/**
 * Versão do app embutida no build. Na Vercel é o commit; em outros lugares,
 * a hora do build. O app compara com /api/version para avisar que há
 * versão nova (útil quando o app instalado fica aberto em segundo plano).
 */
const appVersion =
  process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ??
  process.env.VERCEL_DEPLOYMENT_ID ??
  `build-${Date.now()}`

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_APP_VERSION: appVersion,
  },
}

export default nextConfig
