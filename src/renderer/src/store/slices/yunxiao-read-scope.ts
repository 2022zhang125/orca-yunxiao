import { taskSourceRuntimeTarget } from '@/lib/work-items/task-source-runtime-target'
import {
  runtimeTargetForOwnerEnvironment,
  runtimeTargetEnvironmentId
} from '@/runtime/rpc/targets/runtime-client-target'
import type { RuntimeClientTarget } from '../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import type {
  YunxiaoAccountSelection,
  YunxiaoConnectionStatus
} from '../../../../shared/yunxiao-types'
import type { CacheEntry } from '../github/cache/cache-model'
import { getEnvironmentRuntimeContextKey } from '@/runtime/hosts/observations/provider-runtime-context'
import {
  getTaskSourceCacheScope,
  type TaskSourceContext
} from '../../../../shared/work-items/task-source-context'

const CACHE_TTL = 60_000
const MAX_CACHE_ENTRIES = 500

export type YunxiaoReadOptions = { sourceContext?: TaskSourceContext | null }

export type InflightYunxiaoReadRequest<T> = {
  promise: Promise<T>
  contextKey: string
  mutationGeneration: number
}

export type YunxiaoReadScope = {
  target: RuntimeClientTarget
  contextKey: string
  cachePrefix: string | null
  explicitSource: boolean
}

export function isFresh<T>(entry: CacheEntry<T> | undefined): entry is CacheEntry<T> {
  return entry !== undefined && Date.now() - entry.fetchedAt < CACHE_TTL
}

export function evictStaleEntries<T>(
  cache: Record<string, CacheEntry<T>>,
  maxEntries = MAX_CACHE_ENTRIES
): Record<string, CacheEntry<T>> {
  const keys = Object.keys(cache)
  if (keys.length <= maxEntries) {
    return cache
  }
  const sorted = keys.sort((a, b) => (cache[a]?.fetchedAt ?? 0) - (cache[b]?.fetchedAt ?? 0))
  const pruned: Record<string, CacheEntry<T>> = {}
  for (const key of sorted.slice(sorted.length - maxEntries)) {
    pruned[key] = cache[key]
  }
  return pruned
}

export function looksLikeYunxiaoAuthError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  // Why: 云效 403 commonly means organization/permission gaps while the saved
  // token is still valid; do not flip Settings back to disconnected.
  return /authenticat|unauthorized|401/i.test(message)
}

export function getSelectedAccountId(
  status: YunxiaoConnectionStatus
): YunxiaoAccountSelection | null {
  return status.selectedAccountId ?? status.activeAccountId ?? null
}

export function shouldRefreshStatusAfterRead(
  accountId: YunxiaoAccountSelection | null | undefined,
  status: YunxiaoConnectionStatus
): boolean {
  // Why: 'all' reads can hide per-account decrypt failures, and a visible
  // credential error may have been cleared by a successful credential read.
  return accountId === 'all' || status.credentialError !== undefined
}

let mutationGeneration = 0
let statusReadGeneration = 0

export function beginYunxiaoMutation(): number {
  mutationGeneration += 1
  return mutationGeneration
}

export function currentYunxiaoMutationGeneration(): number {
  return mutationGeneration
}

export function isCurrentYunxiaoMutation(generation: number): boolean {
  return generation === mutationGeneration
}

export function beginYunxiaoStatusRead(): number {
  statusReadGeneration += 1
  return statusReadGeneration
}

export function isCurrentYunxiaoStatusRead(generation: number): boolean {
  return generation === statusReadGeneration
}

export function isCurrentYunxiaoRuntimeContext(
  contextKey: string,
  environmentId: string | null
): boolean {
  return getEnvironmentRuntimeContextKey(environmentId) === contextKey
}

export function canWriteYunxiaoReadResult(
  contextKey: string,
  requestMutationGeneration: number,
  environmentId: string | null,
  explicitSource = false
): boolean {
  return (
    requestMutationGeneration === mutationGeneration &&
    (explicitSource || isCurrentYunxiaoRuntimeContext(contextKey, environmentId))
  )
}

export function getYunxiaoReadScope(
  environmentId: string | null,
  sourceContext?: TaskSourceContext | null
): YunxiaoReadScope {
  if (!sourceContext) {
    return {
      target: runtimeTargetForOwnerEnvironment(environmentId),
      contextKey: getEnvironmentRuntimeContextKey(environmentId),
      cachePrefix: null,
      explicitSource: false
    }
  }
  const target = taskSourceRuntimeTarget(sourceContext)
  const cachePrefix = getTaskSourceCacheScope(sourceContext)
  return {
    target,
    contextKey: `${getEnvironmentRuntimeContextKey(runtimeTargetEnvironmentId(target))}::${cachePrefix}`,
    cachePrefix,
    explicitSource: true
  }
}

export function scopedYunxiaoCacheKey(scope: YunxiaoReadScope, key: string): string {
  return scope.cachePrefix ? `${scope.cachePrefix}::${key}` : key
}
