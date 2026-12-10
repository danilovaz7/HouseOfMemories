"use client"

import { useEffect } from "react"
import { ThemeProvider } from "next-themes"

import { listenForInstallPrompt, registerServiceWorker } from "@/lib/client-push"

import { Toaster } from "@/components/ui/sonner"

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Necessário para instalar como app e receber avisos.
    void registerServiceWorker()
    return listenForInstallPrompt()
  }, [])

  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      {children}
      <Toaster position="top-center" richColors />
    </ThemeProvider>
  )
}
