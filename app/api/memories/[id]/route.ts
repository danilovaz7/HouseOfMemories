import { toDateKey } from "@/lib/dates"
import { completeRecurring } from "@/lib/recurrence"
import { requireSpaceId } from "@/lib/space"
import { mutateState } from "@/lib/store"
import {
  asRecord,
  jsonError,
  parseCompletedFlag,
  parseDueDate,
  parseDueTime,
  parseRemindBefore,
  parseRepeat,
  parseNotes,
  parsePosition,
  parseTitle,
  requireCategory,
  requireMemory,
} from "@/lib/validation"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type RouteContext = { params: Promise<{ id: string }> }

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params
    const body = asRecord(await request.json())
    const title = parseTitle(body, false)
    const notes = parseNotes(body)
    const { x, y } = parsePosition(body)
    const categoryId =
      typeof body.categoryId === "string" ? body.categoryId : undefined
    const completed = parseCompletedFlag(body)
    const dueDate = parseDueDate(body)
    const dueTime = parseDueTime(body)
    const remindBefore = parseRemindBefore(body)
    const repeat = parseRepeat(body)
    const clientToday =
      typeof body.today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.today)
        ? body.today
        : toDateKey(new Date())

    const spaceId = requireSpaceId(request)
    const state = await mutateState(spaceId, (current) => {
      const memory = requireMemory(current.memories, id)
      if (categoryId) requireCategory(current.categories, categoryId)
      if (title !== undefined) memory.title = title
      if (notes !== undefined) memory.notes = notes || undefined
      if (categoryId) memory.categoryId = categoryId
      if (x !== undefined) memory.x = x
      if (y !== undefined) memory.y = y
      if (dueDate === null) {
        delete memory.dueDate
      } else if (dueDate !== undefined) {
        memory.dueDate = dueDate
      }
      if (dueTime === null) {
        delete memory.dueTime
      } else if (dueTime !== undefined) {
        memory.dueTime = dueTime
      }
      if (!memory.dueDate) delete memory.dueTime
      if (remindBefore === null) {
        delete memory.remindBefore
      } else if (remindBefore !== undefined) {
        memory.remindBefore = remindBefore
      }
      if (repeat === null) {
        delete memory.repeat
        delete memory.repeatDay
      } else if (repeat !== undefined) {
        if (repeat !== memory.repeat) delete memory.repeatDay
        memory.repeat = repeat
      }
      if (!memory.dueDate) {
        delete memory.repeat
        delete memory.repeatDay
      }
      const recurring =
        completed === true ? completeRecurring(memory, clientToday) : null
      if (recurring) {
        current.memories = current.memories.map((item) =>
          item.id === id ? recurring.next : item,
        )
        current.memories.push(recurring.done)
        return current
      }
      if (completed === true) {
        memory.completedAt = new Date().toISOString()
      } else if (completed === false) {
        delete memory.completedAt
      }
      memory.updatedAt = new Date().toISOString()
      return current
    })

    return Response.json(state)
  } catch (error) {
    return jsonError(error)
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params
    const spaceId = requireSpaceId(request)
    const state = await mutateState(spaceId, (current) => {
      requireMemory(current.memories, id)
      current.memories = current.memories.filter((memory) => memory.id !== id)
      return current
    })
    return Response.json(state)
  } catch (error) {
    return jsonError(error)
  }
}
