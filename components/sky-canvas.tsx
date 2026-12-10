"use client"

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { LocateFixed, Minus, Plus } from "lucide-react"

import { BrainstormLinks } from "@/components/brainstorm-links"
import { CategoryBalloon } from "@/components/category-balloon"
import { MemoryBalloon } from "@/components/memory-balloon"
import { SkyBackdrop } from "@/components/sky-backdrop"
import { useIsMobile } from "@/hooks/use-is-mobile"
import { clampRelative } from "@/lib/layout"
import type { Category, Memory } from "@/lib/types"

type SkyCanvasProps = {
  memories: Memory[]
  categories: Category[]
  activeCategoryId: string | "all"
  onMoveMemory: (id: string, x: number, y: number) => void
  onMoveCategory: (id: string, x: number, y: number) => void
  onOpenMemory: (id: string) => void
  onOpenCategory: (id: string) => void
}

const DRAG_THRESHOLD = 6

/**
 * No celular o céu vira um "mapa" maior que a tela, com a mesma proporção
 * do computador: as nuvens ficam no mesmo lugar nos dois aparelhos, em
 * tamanho legível, e você arrasta o fundo para navegar.
 */
const WORLD_WIDTH = 1080
const WORLD_HEIGHT = 720
const ZOOM_MIN = 0.45
const ZOOM_MAX = 1.2
const ZOOM_STEP = 0.15
const ZOOM_DEFAULT = 0.72
const ZOOM_KEY = "hom-sky-zoom"

type DragTarget =
  | { kind: "memory"; id: string }
  | { kind: "category"; id: string }

function readZoom() {
  try {
    const value = Number(window.localStorage.getItem(ZOOM_KEY))
    if (value >= ZOOM_MIN && value <= ZOOM_MAX) return value
  } catch {
    // sem localStorage
  }
  return ZOOM_DEFAULT
}

export function SkyCanvas({
  memories,
  categories,
  activeCategoryId,
  onMoveMemory,
  onMoveCategory,
  onOpenMemory,
  onOpenCategory,
}: SkyCanvasProps) {
  const isMobile = useIsMobile()
  const skyRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState<DragTarget | null>(null)
  const [zoom, setZoom] = useState(ZOOM_DEFAULT)
  const [viewport, setViewport] = useState({ width: 0, height: 0 })
  const centeredRef = useRef(false)
  const pendingCenterRef = useRef<{ x: number; y: number } | null>(null)
  const dragRef = useRef<{
    target: DragTarget
    startX: number
    startY: number
    moved: boolean
    pointerId: number
  } | null>(null)

  // Tamanho do mundo: largura fixa; altura cresce para preencher a tela.
  const worldHeight = Math.max(
    WORLD_HEIGHT,
    viewport.height ? viewport.height / zoom : WORLD_HEIGHT,
  )

  useEffect(() => {
    if (!isMobile) return
    const timer = window.setTimeout(() => setZoom(readZoom()), 0)
    const element = scrollRef.current
    if (!element) return () => window.clearTimeout(timer)
    const observer = new ResizeObserver(() => {
      setViewport({ width: element.clientWidth, height: element.clientHeight })
    })
    observer.observe(element)
    return () => {
      window.clearTimeout(timer)
      observer.disconnect()
    }
  }, [isMobile])

  /** Rola o mapa para deixar o ponto (relativo 0–1) no centro da tela. */
  const scrollToPoint = useCallback(
    (x: number, y: number, smooth = false) => {
      const element = scrollRef.current
      if (!element) return
      element.scrollTo({
        left: x * WORLD_WIDTH * zoom - element.clientWidth / 2,
        top: y * worldHeight * zoom - element.clientHeight / 2,
        behavior: smooth ? "smooth" : "auto",
      })
    },
    [worldHeight, zoom],
  )

  const centerOfSky = useCallback(() => {
    const points = categories.length ? categories : memories
    if (points.length === 0) return { x: 0.5, y: 0.5 }
    const sum = points.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), {
      x: 0,
      y: 0,
    })
    return { x: sum.x / points.length, y: sum.y / points.length }
  }, [categories, memories])

  // Primeira abertura: centraliza nos tipos.
  useLayoutEffect(() => {
    if (!isMobile || centeredRef.current || !viewport.width) return
    centeredRef.current = true
    const center = centerOfSky()
    scrollToPoint(center.x, center.y)
  }, [centerOfSky, isMobile, scrollToPoint, viewport.width])

  // Depois do zoom, volta para o mesmo ponto que estava no centro.
  useLayoutEffect(() => {
    const pending = pendingCenterRef.current
    if (!pending) return
    pendingCenterRef.current = null
    scrollToPoint(pending.x, pending.y)
  }, [scrollToPoint, zoom])

  // Ao filtrar um tipo, leva o mapa até ele.
  useEffect(() => {
    if (!isMobile || activeCategoryId === "all") return
    const hub = categories.find((category) => category.id === activeCategoryId)
    if (hub) scrollToPoint(hub.x, hub.y, true)
    // só quando o filtro muda
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCategoryId, isMobile])

  function currentCenter() {
    const element = scrollRef.current
    if (!element) return { x: 0.5, y: 0.5 }
    return {
      x: (element.scrollLeft + element.clientWidth / 2) / (WORLD_WIDTH * zoom),
      y: (element.scrollTop + element.clientHeight / 2) / (worldHeight * zoom),
    }
  }

  function changeZoom(delta: number) {
    const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, +(zoom + delta).toFixed(2)))
    if (next === zoom) return
    pendingCenterRef.current = currentCenter()
    setZoom(next)
    try {
      window.localStorage.setItem(ZOOM_KEY, String(next))
    } catch {
      // sem localStorage
    }
  }

  function clientToRelative(clientX: number, clientY: number) {
    const rect = skyRef.current?.getBoundingClientRect()
    if (!rect) return { x: 0.5, y: 0.42 }
    return clampRelative(
      (clientX - rect.left) / rect.width,
      (clientY - rect.top) / rect.height,
    )
  }

  function startDrag(
    event: React.PointerEvent<HTMLButtonElement>,
    target: DragTarget,
  ) {
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      target,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
      pointerId: event.pointerId,
    }
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current
    if (!drag) return
    const distance = Math.hypot(
      event.clientX - drag.startX,
      event.clientY - drag.startY,
    )
    if (!drag.moved && distance < DRAG_THRESHOLD) return
    drag.moved = true
    setDragging(drag.target)
    const next = clientToRelative(event.clientX, event.clientY)
    if (drag.target.kind === "memory") {
      onMoveMemory(drag.target.id, next.x, next.y)
    } else {
      onMoveCategory(drag.target.id, next.x, next.y)
    }
  }

  function endDrag(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current
    if (!drag) return
    if (event.pointerId !== drag.pointerId) return
    dragRef.current = null
    setDragging(null)
    if (!drag.moved) {
      if (drag.target.kind === "memory") {
        onOpenMemory(drag.target.id)
      } else {
        onOpenCategory(drag.target.id)
      }
    }
  }

  const counts = new Map<string, number>()
  for (const memory of memories) {
    counts.set(memory.categoryId, (counts.get(memory.categoryId) ?? 0) + 1)
  }

  function isDimmed(categoryId: string) {
    return activeCategoryId !== "all" && categoryId !== activeCategoryId
  }

  const scene = (
    <>
      <SkyBackdrop />
      <BrainstormLinks
        categories={categories}
        memories={memories}
        activeCategoryId={activeCategoryId}
      />
      {categories.map((category) => (
        <CategoryBalloon
          key={category.id}
          category={category}
          memoryCount={counts.get(category.id) ?? 0}
          dimmed={isDimmed(category.id)}
          dragging={dragging?.kind === "category" && dragging.id === category.id}
          onPointerDown={(event) =>
            startDrag(event, { kind: "category", id: category.id })
          }
        />
      ))}
      {memories.map((memory) => {
        const category = categories.find((item) => item.id === memory.categoryId)
        return (
          <MemoryBalloon
            key={memory.id}
            memory={memory}
            category={category}
            dimmed={isDimmed(memory.categoryId)}
            dragging={dragging?.kind === "memory" && dragging.id === memory.id}
            onPointerDown={(event) =>
              startDrag(event, { kind: "memory", id: memory.id })
            }
          />
        )
      })}
    </>
  )

  if (!isMobile) {
    return (
      <div
        className="relative h-dvh w-full touch-none overflow-hidden"
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div ref={skyRef} className="absolute inset-0">
          {scene}
        </div>
      </div>
    )
  }

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#e7f4ff]">
      <div
        ref={scrollRef}
        className="absolute inset-x-0 top-0 bottom-[8.75rem] overflow-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ touchAction: "pan-x pan-y" }}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div
          className="relative"
          style={{ width: WORLD_WIDTH * zoom, height: worldHeight * zoom }}
        >
          <div
            ref={skyRef}
            className="absolute top-0 left-0 origin-top-left"
            style={{
              width: WORLD_WIDTH,
              height: worldHeight,
              transform: `scale(${zoom})`,
            }}
          >
            {scene}
          </div>
        </div>
      </div>

      <div className="absolute right-3 bottom-[9.5rem] z-30 flex flex-col overflow-hidden rounded-2xl border border-white/70 bg-white/80 shadow-lg backdrop-blur-xl">
        <button
          type="button"
          aria-label="Aproximar"
          onClick={() => changeZoom(ZOOM_STEP)}
          disabled={zoom >= ZOOM_MAX}
          className="flex size-10 items-center justify-center text-slate-700 disabled:opacity-35"
        >
          <Plus className="size-4" />
        </button>
        <button
          type="button"
          aria-label="Afastar"
          onClick={() => changeZoom(-ZOOM_STEP)}
          disabled={zoom <= ZOOM_MIN}
          className="flex size-10 items-center justify-center border-t border-slate-200/70 text-slate-700 disabled:opacity-35"
        >
          <Minus className="size-4" />
        </button>
        <button
          type="button"
          aria-label="Centralizar"
          onClick={() => {
            const center = centerOfSky()
            scrollToPoint(center.x, center.y, true)
          }}
          className="flex size-10 items-center justify-center border-t border-slate-200/70 text-slate-700"
        >
          <LocateFixed className="size-4" />
        </button>
      </div>
    </div>
  )
}
