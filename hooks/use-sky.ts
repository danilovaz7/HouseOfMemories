"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import {
  findFreePosition,
  findMemoryPositionNearCategory,
} from "@/lib/layout"
import { activeMemories } from "@/lib/memory-utils"
import { todayKey } from "@/lib/dates"
import { completeRecurring } from "@/lib/recurrence"
import type { AppState, Category, Memory, Repeat } from "@/lib/types"

export type MemoryUpdatePatch = Partial<
  Pick<Memory, "title" | "notes" | "categoryId" | "x" | "y">
> & {
  completed?: boolean
  /** `null` remove a data do calendário. */
  dueDate?: string | null
  /** `null` remove o horário. */
  dueTime?: string | null
  /** `null` volta ao lembrete padrão. */
  remindBefore?: number | null
  /** `null` deixa de repetir. */
  repeat?: Repeat | null
}

type Status = "ready" | "error"

async function parseError(response: Response) {
  try {
    const body = (await response.json()) as { error?: string }
    return body.error || "Não foi possível falar com o céu."
  } catch {
    return "Não foi possível falar com o céu."
  }
}

function requestState(
  spaceId: string,
  url: string,
  init?: RequestInit,
): Promise<AppState> {
  return fetch(url, {
    cache: "no-store",
    ...init,
    headers: {
      "Content-Type": "application/json",
      "X-Space-Id": spaceId,
      ...(init?.headers ?? {}),
    },
  }).then(async (response) => {
    if (!response.ok) {
      throw new Error(await parseError(response))
    }
    return (await response.json()) as AppState
  })
}

export function useSky(spaceId: string, initialState: AppState) {
  const [state, setState] = useState<AppState>(initialState)
  const [status, setStatus] = useState<Status>("ready")
  const stateRef = useRef(initialState)
  useEffect(() => {
    stateRef.current = state
  }, [state])
  /** Estado mais recente, para ler depois de um await. */
  const latest = useCallback(() => stateRef.current, [])
  const memoryTimers = useRef(new Map<string, number>())
  const categoryTimers = useRef(new Map<string, number>())

  const apply = useCallback((next: AppState) => {
    stateRef.current = next
    setState(next)
    setStatus("ready")
  }, [])

  const load = useCallback(async () => {
    try {
      const next = await requestState(spaceId, "/api/state")
      apply(next)
    } catch {
      setStatus("error")
    }
  }, [apply, spaceId])

  useEffect(() => {
    const mem = memoryTimers.current
    const cat = categoryTimers.current
    return () => {
      mem.forEach((timer) => window.clearTimeout(timer))
      cat.forEach((timer) => window.clearTimeout(timer))
    }
  }, [])

  const createMemory = useCallback(
    async (input: {
      title: string
      notes?: string
      categoryId: string
      x?: number
      y?: number
      dueDate?: string
      dueTime?: string
      remindBefore?: number
      repeat?: Repeat
      compact?: boolean
    }) => {
      const category = state.categories.find((item) => item.id === input.categoryId)
      const position =
        input.x !== undefined && input.y !== undefined
          ? { x: input.x, y: input.y }
          : category
            ? findMemoryPositionNearCategory(
                category,
                activeMemories(state.memories),
                [],
                input.compact,
              )
            : findFreePosition(activeMemories(state.memories))
      const optimistic: Memory = {
        id: `tmp-${crypto.randomUUID()}`,
        title: input.title,
        notes: input.notes,
        categoryId: input.categoryId,
        x: position.x,
        y: position.y,
        ...(input.dueDate ? { dueDate: input.dueDate } : {}),
        ...(input.dueDate && input.dueTime ? { dueTime: input.dueTime } : {}),
        ...(input.remindBefore !== undefined
          ? { remindBefore: input.remindBefore }
          : {}),
        ...(input.dueDate && input.repeat ? { repeat: input.repeat } : {}),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      setState((current) => ({
        ...current,
        memories: [...current.memories, optimistic],
      }))
      try {
        const next = await requestState(spaceId, "/api/memories", {
          method: "POST",
          body: JSON.stringify({
            title: input.title,
            notes: input.notes,
            categoryId: input.categoryId,
            dueDate: input.dueDate,
            dueTime: input.dueTime,
            remindBefore: input.remindBefore,
            repeat: input.repeat,
            ...position,
          }),
        })
        apply(next)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Falha ao criar.")
        await load()
        throw error
      }
    },
    [apply, load, spaceId, state.categories, state.memories],
  )

  const updateMemory = useCallback(
    async (id: string, patch: MemoryUpdatePatch) => {
      const memory = state.memories.find((item) => item.id === id)
      let fullPatch: MemoryUpdatePatch = { ...patch }
      const others = activeMemories(
        state.memories.filter((item) => item.id !== id),
      )

      if (
        memory &&
        patch.categoryId &&
        patch.categoryId !== memory.categoryId &&
        patch.x === undefined &&
        patch.y === undefined
      ) {
        const hub = state.categories.find(
          (category) => category.id === patch.categoryId,
        )
        if (hub) {
          const spot = findMemoryPositionNearCategory(hub, others)
          fullPatch = { ...fullPatch, x: spot.x, y: spot.y }
        }
      }

      if (memory && patch.completed === false) {
        const hub = state.categories.find(
          (category) => category.id === memory.categoryId,
        )
        if (hub && fullPatch.x === undefined && fullPatch.y === undefined) {
          const spot = findMemoryPositionNearCategory(hub, others)
          fullPatch = { ...fullPatch, x: spot.x, y: spot.y }
        }
      }

      const today = todayKey()
      setState((current) => {
        const target = current.memories.find((item) => item.id === id)
        const recurring =
          fullPatch.completed === true && target
            ? completeRecurring(target, today)
            : null
        if (recurring) {
          return {
            ...current,
            memories: [
              ...current.memories.map((item) => (item.id === id ? recurring.next : item)),
              { ...recurring.done, id: `tmp-${recurring.done.id}` },
            ],
          }
        }
        return {
        ...current,
        memories: current.memories.map((item) => {
          if (item.id !== id) return item
          const next: Memory = {
            ...item,
            updatedAt: new Date().toISOString(),
          }
          if (fullPatch.title !== undefined) next.title = fullPatch.title
          if (fullPatch.notes !== undefined) {
            next.notes = fullPatch.notes || undefined
          }
          if (fullPatch.categoryId !== undefined) {
            next.categoryId = fullPatch.categoryId
          }
          if (fullPatch.x !== undefined) next.x = fullPatch.x
          if (fullPatch.y !== undefined) next.y = fullPatch.y
          if (fullPatch.dueDate === null) {
            delete next.dueDate
          } else if (fullPatch.dueDate !== undefined) {
            next.dueDate = fullPatch.dueDate
          }
          if (fullPatch.dueTime === null) {
            delete next.dueTime
          } else if (fullPatch.dueTime !== undefined) {
            next.dueTime = fullPatch.dueTime
          }
          if (!next.dueDate) delete next.dueTime
          if (fullPatch.remindBefore === null) {
            delete next.remindBefore
          } else if (fullPatch.remindBefore !== undefined) {
            next.remindBefore = fullPatch.remindBefore
          }
          if (fullPatch.repeat === null) {
            delete next.repeat
            delete next.repeatDay
          } else if (fullPatch.repeat !== undefined) {
            if (fullPatch.repeat !== next.repeat) delete next.repeatDay
            next.repeat = fullPatch.repeat
          }
          if (!next.dueDate) {
            delete next.repeat
            delete next.repeatDay
          }
          if (fullPatch.completed === true) {
            next.completedAt = new Date().toISOString()
          } else if (fullPatch.completed === false) {
            delete next.completedAt
          }
          return next
        }),
        }
      })
      try {
        const next = await requestState(spaceId, `/api/memories/${id}`, {
          method: "PATCH",
          body: JSON.stringify(
            fullPatch.completed === true ? { ...fullPatch, today } : fullPatch,
          ),
        })
        apply(next)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Falha ao salvar.")
        await load()
        throw error
      }
    },
    [apply, load, spaceId, state.categories, state.memories],
  )

  const completeMemory = useCallback(
    async (id: string) => {
      await updateMemory(id, { completed: true })
    },
    [updateMemory],
  )

  const reopenMemory = useCallback(
    async (id: string) => {
      await updateMemory(id, { completed: false })
    },
    [updateMemory],
  )

  const scheduleMemory = useCallback(
    async (id: string, dueDate: string | null) => {
      await updateMemory(id, { dueDate })
    },
    [updateMemory],
  )

  const moveMemory = useCallback(
    (id: string, x: number, y: number) => {
      setState((current) => ({
        ...current,
        memories: current.memories.map((memory) =>
          memory.id === id ? { ...memory, x, y } : memory,
        ),
      }))
      const existing = memoryTimers.current.get(id)
      if (existing) window.clearTimeout(existing)
      const timer = window.setTimeout(() => {
        memoryTimers.current.delete(id)
        void (async () => {
          try {
            const next = await requestState(spaceId, `/api/memories/${id}`, {
              method: "PATCH",
              body: JSON.stringify({ x, y }),
            })
            apply(next)
          } catch {
            toast.error("Não deu para guardar a posição. Tentando de novo…")
            void load()
          }
        })()
      }, 380)
      memoryTimers.current.set(id, timer)
    },
    [apply, load, spaceId],
  )

  const moveCategory = useCallback(
    (id: string, x: number, y: number) => {
      setState((current) => {
        const category = current.categories.find((item) => item.id === id)
        if (!category) return current
        const dx = x - category.x
        const dy = y - category.y
        return {
          ...current,
          categories: current.categories.map((item) =>
            item.id === id ? { ...item, x, y } : item,
          ),
          memories: current.memories.map((memory) =>
            memory.categoryId === id
              ? { ...memory, x: memory.x + dx, y: memory.y + dy }
              : memory,
          ),
        }
      })
      const existing = categoryTimers.current.get(id)
      if (existing) window.clearTimeout(existing)
      const timer = window.setTimeout(() => {
        categoryTimers.current.delete(id)
        void (async () => {
          try {
            const next = await requestState(spaceId, `/api/categories/${id}`, {
              method: "PATCH",
              body: JSON.stringify({ x, y }),
            })
            apply(next)
          } catch {
            toast.error("Não deu para mover o ramo. Tentando de novo…")
            void load()
          }
        })()
      }, 380)
      categoryTimers.current.set(id, timer)
    },
    [apply, load, spaceId],
  )

  const deleteMemory = useCallback(
    async (id: string) => {
      setState((current) => ({
        ...current,
        memories: current.memories.filter((memory) => memory.id !== id),
      }))
      try {
        const next = await requestState(spaceId, `/api/memories/${id}`, {
          method: "DELETE",
        })
        apply(next)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Falha ao apagar.")
        await load()
        throw error
      }
    },
    [apply, load, spaceId],
  )

  const createCategory = useCallback(
    async (input: { name: string; color: string }) => {
      try {
        const next = await requestState(spaceId, "/api/categories", {
          method: "POST",
          body: JSON.stringify(input),
        })
        apply(next)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Falha ao criar tipo.")
        throw error
      }
    },
    [apply, spaceId],
  )

  const updateCategory = useCallback(
    async (id: string, patch: Partial<Pick<Category, "name" | "color">>) => {
      setState((current) => ({
        ...current,
        categories: current.categories.map((category) =>
          category.id === id ? { ...category, ...patch } : category,
        ),
      }))
      try {
        const next = await requestState(spaceId, `/api/categories/${id}`, {
          method: "PATCH",
          body: JSON.stringify(patch),
        })
        apply(next)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Falha ao editar tipo.")
        await load()
        throw error
      }
    },
    [apply, load, spaceId],
  )

  const deleteCategory = useCallback(
    async (id: string) => {
      try {
        const next = await requestState(spaceId, `/api/categories/${id}`, {
          method: "DELETE",
        })
        apply(next)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Falha ao apagar tipo.")
        throw error
      }
    },
    [apply, spaceId],
  )

  return {
    state,
    latest,
    status,
    load,
    createMemory,
    updateMemory,
    moveMemory,
    moveCategory,
    deleteMemory,
    createCategory,
    updateCategory,
    deleteCategory,
    completeMemory,
    reopenMemory,
    scheduleMemory,
  }
}
