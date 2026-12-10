import type { Metadata, Viewport } from "next"
import { Fraunces, Nunito } from "next/font/google"

import { Providers } from "@/components/providers"

import "./globals.css"

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
})

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
})

export const metadata: Metadata = {
  title: "House of Memories",
  description:
    "Um mapa mental no céu: solte balões do que você não quer esquecer que existe.",
  appleWebApp: {
    capable: true,
    title: "Memories",
    statusBarStyle: "default",
  },
}

export const viewport: Viewport = {
  themeColor: "#38bdf8",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={`${nunito.variable} ${fraunces.variable} h-full antialiased`}
    >
      <body className="h-full overflow-hidden">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
