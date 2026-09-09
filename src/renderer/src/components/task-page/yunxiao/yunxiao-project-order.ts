import { reconcileOrderedItemIds } from '@/lib/ordered-item-ids'
import type { YunxiaoProject } from '../../../../../shared/yunxiao-types'
import { getYunxiaoProjectKey } from './yunxiao-project-work-items'

const STORAGE_PREFIX = 'orca.yunxiao.project-order.v1:'

export function loadYunxiaoProjectOrder(scope: string): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_PREFIX + scope) ?? '[]')
    return Array.isArray(raw)
      ? [...new Set(raw.filter((id): id is string => typeof id === 'string'))]
      : []
  } catch {
    return []
  }
}

export function saveYunxiaoProjectOrder(scope: string, order: readonly string[]): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + scope, JSON.stringify(order))
  } catch {
    // Sorting remains available when device storage cannot be written.
  }
}

export function orderYunxiaoProjects(
  projects: readonly YunxiaoProject[],
  order: readonly string[]
): YunxiaoProject[] {
  const byKey = new Map(projects.map((project) => [getYunxiaoProjectKey(project), project]))
  return reconcileOrderedItemIds(order, [...byKey.keys()]).map((key) => byKey.get(key)!)
}
