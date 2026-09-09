export function reconcileOrderedItemIds(
  storedOrder: readonly string[] | undefined,
  currentIds: readonly string[]
): string[] {
  const validIds = new Set(currentIds)
  const result: string[] = []
  const included = new Set<string>()
  for (const id of [...(storedOrder ?? []), ...currentIds]) {
    if (validIds.has(id) && !included.has(id)) {
      result.push(id)
      included.add(id)
    }
  }
  return result
}
