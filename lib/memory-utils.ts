import type { Category, Memory } from "@/lib/types"

export function isActiveMemory(memory: Memory) {
  return !memory.completedAt
}

export function isCompletedMemory(memory: Memory) {
  return Boolean(memory.completedAt)
}

export function activeMemories(memories: Memory[]) {
  return memories.filter(isActiveMemory)
}

export function completedMemories(memories: Memory[]) {
  return memories.filter(isCompletedMemory)
}

export function groupCompletedByCategory(
  memories: Memory[],
  categories: Category[],
) {
  const sorted = completedMemories(memories).sort((a, b) => {
    const at = a.completedAt ?? ""
    const bt = b.completedAt ?? ""
    return bt.localeCompare(at)
  })

  const byCategory = new Map<string, Memory[]>()
  for (const memory of sorted) {
    const list = byCategory.get(memory.categoryId) ?? []
    list.push(memory)
    byCategory.set(memory.categoryId, list)
  }

  return categories
    .filter((category) => (byCategory.get(category.id)?.length ?? 0) > 0)
    .map((category) => ({
      category,
      items: byCategory.get(category.id) ?? [],
    }))
}

export function formatCompletedAt(iso: string) {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso))
  } catch {
    return iso
  }
}
