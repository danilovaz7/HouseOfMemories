"use client"

import { useCallback, useEffect, useState } from "react"
import {
  Bell,
  BellOff,
  BellRing,
  CalendarDays,
  Copy,
  Download,
  KeyRound,
  Share,
  Smartphone,
} from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  clearInstallPrompt,
  getInstallPrompt,
  type InstallPromptEvent,
  isIOS,
  isStandalone,
  notificationsSupported,
  pushSupported,
  registerServiceWorker,
  showLocalNotification,
  urlBase64ToUint8Array,
} from "@/lib/client-push"
import { persistSpaceId } from "@/lib/client-space"
import type { AppState } from "@/lib/types"
import { calendarFeedUrls } from "@/lib/client-calendar"
import { cn } from "@/lib/utils"

type PushInfo = {
  configured: boolean
  publicKey: string | null
  devices: number
  endpoints: string[]
  digestHour: number | null
}

const DIGEST_OPTIONS: { label: string; value: number | null }[] = [
  { label: "Desligado", value: null },
  { label: "6h", value: 6 },
  { label: "7h", value: 7 },
  { label: "8h", value: 8 },
  { label: "9h", value: 9 },
]

function api(spaceId: string, init?: RequestInit) {
  return {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "X-Space-Id": spaceId,
      ...(init?.headers ?? {}),
    },
  }
}

export function NotificationSettings({
  open,
  onOpenChange,
  spaceId,
  onSpaceChanged,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  spaceId: string
  onSpaceChanged: (spaceId: string, state: AppState) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto bg-white/95 backdrop-blur-xl">
        <DialogHeader>
          <DialogTitle className="font-heading">Ajustes</DialogTitle>
          <DialogDescription>
            Avisos antes de cada tarefa, instalar no celular e ver tudo na
            agenda do aparelho.
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <SettingsBody
            spaceId={spaceId}
            onSpaceChanged={(id, state) => {
              onOpenChange(false)
              onSpaceChanged(id, state)
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function SettingsBody({
  spaceId,
  onSpaceChanged,
}: {
  spaceId: string
  onSpaceChanged: (spaceId: string, state: AppState) => void
}) {
  const [confirmRotate, setConfirmRotate] = useState(false)
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(() =>
    getInstallPrompt(),
  )
  useEffect(() => {
    const update = () => setInstallPrompt(getInstallPrompt())
    window.addEventListener("hom-install-available", update)
    return () => window.removeEventListener("hom-install-available", update)
  }, [])
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(
    () => (notificationsSupported() ? Notification.permission : "unsupported"),
  )
  const [info, setInfo] = useState<PushInfo | null>(null)
  const [thisDevice, setThisDevice] = useState(false)
  const [busy, setBusy] = useState(false)
  const ios = isIOS()
  const standalone = isStandalone()
  const needsInstall = ios && !standalone

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/push", api(spaceId, { cache: "no-store" }))
      if (!response.ok) return
      const body = (await response.json()) as PushInfo
      setInfo(body)
      if (pushSupported()) {
        const registration = await navigator.serviceWorker.getRegistration()
        const sub = await registration?.pushManager.getSubscription()
        setThisDevice(Boolean(sub && body.endpoints.includes(sub.endpoint)))
      }
    } catch {
      // offline: mostra só a parte local
    }
  }, [spaceId])

  useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), 0)
    return () => window.clearTimeout(timer)
  }, [refresh])

  async function enable() {
    if (!notificationsSupported()) return
    setBusy(true)
    try {
      const result = await Notification.requestPermission()
      setPermission(result)
      if (result !== "granted") {
        toast.error("Permissão negada. Libere as notificações nas configurações do site.")
        return
      }
      window.dispatchEvent(new Event("hom-notifications-changed"))
      const registration = await registerServiceWorker()
      if (registration && pushSupported() && info?.configured && info.publicKey) {
        await navigator.serviceWorker.ready
        const subscription =
          (await registration.pushManager.getSubscription()) ??
          (await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(info.publicKey),
          }))
        const response = await fetch(
          "/api/push",
          api(spaceId, {
            method: "POST",
            body: JSON.stringify({
              subscription: subscription.toJSON(),
              timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            }),
          }),
        )
        if (!response.ok) throw new Error("Não deu para registrar este aparelho.")
        toast.success("Avisos ligados neste aparelho, mesmo com o app fechado.")
      } else {
        toast.success("Avisos ligados enquanto o app estiver aberto.")
      }
      await refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Falha ao ligar os avisos.")
    } finally {
      setBusy(false)
    }
  }

  async function disableThisDevice() {
    setBusy(true)
    try {
      const registration = await navigator.serviceWorker.getRegistration()
      const sub = await registration?.pushManager.getSubscription()
      if (sub) {
        await fetch(
          "/api/push",
          api(spaceId, { method: "DELETE", body: JSON.stringify({ endpoint: sub.endpoint }) }),
        )
        await sub.unsubscribe()
      }
      toast.success("Este aparelho não recebe mais avisos com o app fechado.")
      await refresh()
    } finally {
      setBusy(false)
    }
  }

  async function sendTest() {
    setBusy(true)
    try {
      if (thisDevice) {
        const response = await fetch("/api/push/test", api(spaceId, { method: "POST" }))
        const body = (await response.json()) as { error?: string; delivered?: number }
        if (!response.ok) throw new Error(body.error)
        toast.success("Teste enviado. Pode bloquear a tela para ver chegar.")
      } else {
        await showLocalNotification("House of Memories", {
          body: "Teste ok — os avisos vão aparecer assim.",
          tag: "hom-test",
        })
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Falha no teste.")
    } finally {
      setBusy(false)
    }
  }

  async function setDigest(value: number | null) {
    setInfo((current) => (current ? { ...current, digestHour: value } : current))
    await fetch(
      "/api/push",
      api(spaceId, {
        method: "POST",
        body: JSON.stringify({
          digestHour: value,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      }),
    )
  }

  async function rotateLink() {
    setBusy(true)
    try {
      const response = await fetch("/api/spaces/rotate", api(spaceId, { method: "POST" }))
      const body = (await response.json()) as {
        spaceId?: string
        state?: AppState
        error?: string
      }
      if (!response.ok || !body.spaceId || !body.state) {
        throw new Error(body.error ?? "Não deu para trocar o link.")
      }
      persistSpaceId(body.spaceId)
      try {
        await navigator.clipboard.writeText(
          `${window.location.origin}/?s=${body.spaceId}`,
        )
      } catch {
        // sem permissão de área de transferência
      }
      toast.success("Link novo criado e copiado. O antigo parou de funcionar.", {
        description: "Abra o link novo nos outros aparelhos e assine a agenda de novo, se usar.",
      })
      onSpaceChanged(body.spaceId, body.state)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Falha ao trocar o link.")
    } finally {
      setBusy(false)
      setConfirmRotate(false)
    }
  }

  const feed = calendarFeedUrls(window.location.origin, spaceId)

  async function install() {
    if (!installPrompt) return
    await installPrompt.prompt()
    const choice = await installPrompt.userChoice
    if (choice.outcome === "accepted") {
      toast.success("Instalado! Abra pelo ícone na tela inicial.")
    }
    setInstallPrompt(null)
    clearInstallPrompt()
  }

  async function copy(text: string, message: string) {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(message)
    } catch {
      toast.error("Não deu para copiar.")
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* --------- Notificações --------- */}
      <section className="flex flex-col gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
        <div className="flex items-center gap-2">
          {permission === "granted" ? (
            <BellRing className="size-4 text-emerald-600" />
          ) : permission === "denied" ? (
            <BellOff className="size-4 text-rose-600" />
          ) : (
            <Bell className="size-4 text-slate-500" />
          )}
          <p className="text-sm font-semibold text-slate-800">
            {permission === "unsupported"
              ? needsInstall
                ? "Instale o app para ter avisos"
                : "Este navegador não mostra notificações"
              : permission === "granted"
                ? thisDevice
                  ? "Avisos ligados (mesmo com o app fechado)"
                  : "Avisos ligados com o app aberto"
                : permission === "denied"
                  ? "Notificações bloqueadas"
                  : "Avisos desligados"}
          </p>
        </div>

        {needsInstall ? (
          <div className="flex gap-2 rounded-xl bg-amber-50 p-2.5 text-xs text-amber-900">
            <Share className="mt-0.5 size-4 shrink-0" />
            <p>
              No iPhone, os avisos só funcionam com o app na tela de início: toque
              em <strong>Compartilhar</strong> → <strong>Adicionar à Tela de
              Início</strong> e abra por lá.
            </p>
          </div>
        ) : null}

        {permission === "denied" ? (
          <p className="text-xs text-slate-600">
            Libere em Configurações do site (cadeado na barra de endereço) →
            Notificações → Permitir. Depois volte aqui.
          </p>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {permission !== "unsupported" &&
          permission !== "denied" &&
          (permission !== "granted" || (!thisDevice && info?.configured)) ? (
            <Button
              className="rounded-full bg-sky-700 text-white hover:bg-sky-800"
              disabled={busy}
              onClick={() => void enable()}
            >
              <Bell data-icon="inline-start" />
              {permission === "granted" ? "Avisar com o app fechado" : "Ligar avisos"}
            </Button>
          ) : null}
          {permission === "granted" ? (
            <Button
              variant="outline"
              className="rounded-full"
              disabled={busy}
              onClick={() => void sendTest()}
            >
              Enviar teste
            </Button>
          ) : null}
          {thisDevice ? (
            <Button
              variant="ghost"
              className="rounded-full text-slate-600"
              disabled={busy}
              onClick={() => void disableThisDevice()}
            >
              Desligar neste aparelho
            </Button>
          ) : null}
        </div>

        {info && !info.configured && permission === "granted" ? (
          <p className="text-[11px] text-slate-500">
            O servidor ainda não tem as chaves de push (VAPID). Até configurar, os
            avisos chegam só com o app aberto ou em segundo plano recente.
          </p>
        ) : null}

        {thisDevice ? (
          <div className="grid gap-1.5">
            <p className="text-xs font-medium text-slate-700">Resumo do dia</p>
            <div className="flex flex-wrap gap-1.5">
              {DIGEST_OPTIONS.map((option) => (
                <button
                  key={option.label}
                  type="button"
                  onClick={() => void setDigest(option.value)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                    info?.digestHour === option.value
                      ? "border-sky-700 bg-sky-700 text-white"
                      : "border-border bg-white text-slate-700 hover:bg-slate-50",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-500">
              Lista o que é para hoje e quantas estão atrasadas.
              {info && info.devices > 1 ? ` ${info.devices} aparelhos inscritos.` : ""}
            </p>
          </div>
        ) : null}
      </section>

      {/* --------- Instalar --------- */}
      {!standalone ? (
        <section className="flex flex-col gap-2.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
          <div className="flex items-center gap-2">
            <Smartphone className="size-4 text-sky-700" />
            <p className="text-sm font-semibold text-slate-800">Instalar no celular</p>
          </div>
          {installPrompt ? (
            <>
              <p className="text-xs text-slate-600">
                Ganha um ícone na tela inicial e abre como app.
              </p>
              <Button
                className="rounded-full bg-sky-700 text-white hover:bg-sky-800"
                onClick={() => void install()}
              >
                <Download data-icon="inline-start" />
                Instalar app
              </Button>
            </>
          ) : ios ? (
            <p className="text-xs text-slate-600">
              Toque em <strong>Compartilhar</strong> <Share className="inline size-3" /> na
              barra do Safari e depois em <strong>Adicionar à Tela de Início</strong>.
            </p>
          ) : (
            <p className="text-xs text-slate-600">
              Abra o menu <strong>⋮</strong> do navegador e toque em{" "}
              <strong>Instalar app</strong> ou <strong>Adicionar à tela inicial</strong>.
            </p>
          )}
        </section>
      ) : null}

      {/* --------- Agenda --------- */}
      <section className="flex flex-col gap-2.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
        <div className="flex items-center gap-2">
          <CalendarDays className="size-4 text-sky-700" />
          <p className="text-sm font-semibold text-slate-800">Ver na agenda do celular</p>
        </div>
        <p className="text-xs text-slate-600">
          Suas tarefas com data aparecem como uma agenda à parte no Google Agenda
          ou no Calendário do iPhone, e se atualizam sozinhas.
        </p>
        <div className="flex flex-wrap gap-2">
          {ios ? (
            <Button
              variant="outline"
              className="rounded-full"
              onClick={() => {
                window.location.href = feed.webcal
              }}
            >
              <CalendarDays data-icon="inline-start" />
              Assinar no iPhone
            </Button>
          ) : (
            <Button
              variant="outline"
              className="rounded-full"
              onClick={() => window.open(feed.google, "_blank", "noopener")}
            >
              <CalendarDays data-icon="inline-start" />
              Adicionar ao Google Agenda
            </Button>
          )}
          <Button
            variant="ghost"
            className="rounded-full"
            onClick={() => void copy(feed.https, "Link da agenda copiado.")}
          >
            <Copy data-icon="inline-start" />
            Copiar link
          </Button>
        </div>
        <p className="text-[11px] text-slate-500">
          O Google atualiza agendas assinadas algumas vezes por dia, então use os
          avisos acima para lembretes na hora. Para uma tarefa específica com
          alarme da própria agenda, abra a tarefa e toque em{" "}
          <strong>Pôr na agenda do celular</strong>. O link dá acesso de leitura
          às suas tarefas: não compartilhe.
        </p>
      </section>

      {/* --------- Link / segurança --------- */}
      <section className="flex flex-col gap-2.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
        <div className="flex items-center gap-2">
          <KeyRound className="size-4 text-slate-600" />
          <p className="text-sm font-semibold text-slate-800">Link do céu</p>
        </div>
        <p className="text-xs text-slate-600">
          O link funciona como senha. Se ele vazou, gere um novo: as tarefas
          continuam iguais e o link antigo para de abrir.
        </p>
        {confirmRotate ? (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="destructive"
              className="rounded-full"
              disabled={busy}
              onClick={() => void rotateLink()}
            >
              Sim, invalidar o link antigo
            </Button>
            <Button
              variant="ghost"
              className="rounded-full"
              disabled={busy}
              onClick={() => setConfirmRotate(false)}
            >
              Cancelar
            </Button>
          </div>
        ) : (
          <Button
            variant="outline"
            className="justify-start rounded-full"
            onClick={() => setConfirmRotate(true)}
          >
            <KeyRound data-icon="inline-start" />
            Gerar link novo
          </Button>
        )}
      </section>
    </div>
  )
}
