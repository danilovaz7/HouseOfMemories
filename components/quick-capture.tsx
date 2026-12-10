"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  CalendarDays,
  Clock,
  Mic,
  MicOff,
  PencilLine,
  Repeat2,
  Send,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { relativeDayLabel } from "@/lib/dates"
import { parseQuickInput, type QuickParse } from "@/lib/quick-parse"
import { repeatLabel } from "@/lib/recurrence"
import type { Category } from "@/lib/types"
import { cn } from "@/lib/utils"

/* Tipos mínimos da Web Speech API (não vêm no lib.dom do TypeScript). */
type SpeechAlternative = { transcript: string }
type SpeechResult = { isFinal: boolean; 0: SpeechAlternative; length: number }
type SpeechEvent = { resultIndex: number; results: ArrayLike<SpeechResult> }
type SpeechRecognitionLike = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: SpeechEvent) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}
type SpeechCtor = new () => SpeechRecognitionLike

function getSpeechCtor(): SpeechCtor | null {
  if (typeof window === "undefined") return null
  const w = window as unknown as {
    SpeechRecognition?: SpeechCtor
    webkitSpeechRecognition?: SpeechCtor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

const ERROR_TEXT: Record<string, string> = {
  "not-allowed": "O navegador bloqueou o microfone. Libere nas permissões do site.",
  "service-not-allowed": "O navegador bloqueou o microfone. Libere nas permissões do site.",
  "no-speech": "Não ouvi nada. Toque no microfone e fale de novo.",
  network: "O reconhecimento de voz precisa de internet.",
  "audio-capture": "Nenhum microfone encontrado.",
}

type QuickCaptureProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  categories: Category[]
  defaultCategoryId?: string
  /** Começa a ouvir assim que abre (atalho "Nova por voz"). */
  autoListen?: boolean
  onCreate: (parsed: QuickParse & { categoryId: string }) => Promise<void>
  onReview: (parsed: QuickParse & { categoryId: string }) => void
}

export function QuickCapture(props: QuickCaptureProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-w-md bg-white/95 backdrop-blur-xl">
        {props.open ? <QuickCaptureBody {...props} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function QuickCaptureBody({
  onOpenChange,
  categories,
  defaultCategoryId,
  autoListen,
  onCreate,
  onReview,
}: QuickCaptureProps) {
  const [text, setText] = useState("")
  const [interim, setInterim] = useState("")
  const [listening, setListening] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [pickedCategory, setPickedCategory] = useState<string | null>(null)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const supported = useMemo(() => getSpeechCtor() !== null, [])

  const parsed = useMemo(
    () => parseQuickInput(`${text} ${interim}`.trim(), categories),
    [categories, interim, text],
  )
  const categoryId =
    pickedCategory ?? parsed.categoryId ?? defaultCategoryId ?? categories[0]?.id
  const category = categories.find((item) => item.id === categoryId)

  function startListening() {
    const Ctor = getSpeechCtor()
    if (!Ctor) return
    setError(null)
    const recognition = new Ctor()
    recognition.lang = "pt-BR"
    recognition.continuous = false
    recognition.interimResults = true
    recognition.onresult = (event) => {
      let finalText = ""
      let partial = ""
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i]
        if (result.isFinal) finalText += result[0].transcript
        else partial += result[0].transcript
      }
      if (finalText) {
        setText((current) => `${current} ${finalText}`.trim())
      }
      setInterim(partial)
    }
    recognition.onerror = (event) => {
      if (event.error !== "aborted") {
        setError(ERROR_TEXT[event.error] ?? "Não deu para ouvir. Tente de novo.")
      }
    }
    recognition.onend = () => {
      setListening(false)
      setInterim("")
      recognitionRef.current = null
    }
    recognitionRef.current = recognition
    try {
      recognition.start()
      setListening(true)
    } catch {
      setListening(false)
    }
  }

  function stopListening() {
    recognitionRef.current?.stop()
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (autoListen && supported) startListening()
    }, 0)
    return () => {
      window.clearTimeout(timer)
      recognitionRef.current?.abort()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const ready = Boolean(parsed.title && categoryId)

  async function create() {
    if (!ready || !categoryId) return
    stopListening()
    setSaving(true)
    try {
      await onCreate({ ...parsed, categoryId })
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  function review() {
    if (!categoryId) return
    stopListening()
    onReview({ ...parsed, categoryId })
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="font-heading">Nova por voz</DialogTitle>
        <DialogDescription>
          Fale a tarefa com o tipo e, se quiser, o dia e a hora. Ex.:{" "}
          <em>“Faculdade, entregar o relatório amanhã às 10h”</em>.
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col items-center gap-3 py-2">
        {supported ? (
          <button
            type="button"
            onClick={listening ? stopListening : startListening}
            aria-label={listening ? "Parar de ouvir" : "Começar a ouvir"}
            className={cn(
              "relative flex size-20 items-center justify-center rounded-full text-white shadow-lg transition-colors",
              listening ? "bg-rose-500" : "bg-sky-700 hover:bg-sky-800",
            )}
          >
            {listening ? (
              <span className="absolute inset-0 animate-ping rounded-full bg-rose-400/50" />
            ) : null}
            {listening ? <MicOff className="relative size-8" /> : <Mic className="size-8" />}
          </button>
        ) : (
          <p className="rounded-2xl bg-amber-50 px-3 py-2 text-center text-xs text-amber-800">
            Este navegador não tem reconhecimento de voz. Use o microfone do
            teclado do celular para ditar no campo abaixo — funciona igual.
          </p>
        )}
        <p className="text-xs text-slate-500">
          {listening ? "Ouvindo… toque para parar" : supported ? "Toque para falar" : ""}
        </p>
      </div>

      <Textarea
        value={interim ? `${text} ${interim}`.trim() : text}
        onChange={(event) => {
          setText(event.target.value)
          setInterim("")
        }}
        placeholder="Ou digite aqui: pessoal comprar pão hoje às 18h"
        className="min-h-20"
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault()
            void create()
          }
        }}
      />

      {error ? <p className="text-xs text-rose-600">{error}</p> : null}

      <div className="flex flex-col gap-2 rounded-2xl border border-slate-100 bg-slate-50/80 p-3">
        <p className="text-sm font-semibold text-slate-800">
          {parsed.title || <span className="text-slate-400">Título da tarefa</span>}
        </p>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {parsed.dueDate ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-sky-800">
              <CalendarDays className="size-3" />
              {relativeDayLabel(parsed.dueDate)}
            </span>
          ) : (
            <span className="rounded-full bg-white px-2 py-0.5 text-slate-500">Sem data</span>
          )}
          {parsed.dueTime ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-sky-800">
              <Clock className="size-3" />
              {parsed.dueTime}
            </span>
          ) : null}
          {parsed.repeat ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-violet-800">
              <Repeat2 className="size-3" />
              {repeatLabel(parsed.repeat)}
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {categories.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPickedCategory(item.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                categoryId === item.id
                  ? "border-slate-800 bg-slate-800 text-white"
                  : "border-border bg-white text-slate-700 hover:bg-slate-50",
              )}
            >
              <span className="size-2 rounded-full" style={{ background: item.color }} />
              {item.name}
            </button>
          ))}
        </div>
        {!parsed.categoryId && !pickedCategory && category ? (
          <p className="text-[11px] text-slate-500">
            Não ouvi o tipo — vai para <strong>{category.name}</strong>. Toque em
            outro para trocar.
          </p>
        ) : null}
      </div>

      <div className="flex gap-2">
        <Button
          variant="outline"
          className="flex-1 rounded-full"
          disabled={!categoryId || saving}
          onClick={review}
        >
          <PencilLine data-icon="inline-start" />
          Revisar
        </Button>
        <Button
          className="flex-1 rounded-full bg-sky-700 text-white hover:bg-sky-800"
          disabled={!ready || saving}
          onClick={() => void create()}
        >
          <Send data-icon="inline-start" />
          Soltar no céu
        </Button>
      </div>
    </>
  )
}
