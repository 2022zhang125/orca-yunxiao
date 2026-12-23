import type {
  YunxiaoAccountSelection,
  YunxiaoComment,
  YunxiaoConnectionStatus,
  YunxiaoCreateWorkItemArgs,
  YunxiaoCreateWorkItemResult,
  YunxiaoMutationResult,
  YunxiaoProject,
  YunxiaoViewer,
  YunxiaoWorkItem,
  YunxiaoWorkItemCategory,
  YunxiaoWorkItemFile,
  YunxiaoWorkItemFilter,
  YunxiaoWorkItemType,
  YunxiaoWorkItemUpdate
} from '../../../shared/yunxiao-types'
import { callRuntimeRpc } from './rpc/calls/runtime-rpc-call'
import type { TaskSourceContext } from '../../../shared/work-items/task-source-context'
import type { RuntimeClientTarget } from '../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { taskSourceRuntimeTarget } from '@/lib/work-items/task-source-runtime-target'
import { isRuntimeProviderSearchQueryWithinLimit } from './issue-search/runtime-provider-search-bounds'

type YunxiaoSource = RuntimeClientTarget | TaskSourceContext | null

export type YunxiaoConnectResult =
  | { ok: true; viewer: YunxiaoViewer }
  | { ok: false; error: string }
export type YunxiaoCommentResult = { ok: true; id: string } | { ok: false; error: string }

function getYunxiaoRuntimeTarget(source: YunxiaoSource): RuntimeClientTarget {
  return !source || source.kind === 'task-source' ? taskSourceRuntimeTarget(source) : source
}

export async function yunxiaoStatus(source: YunxiaoSource): Promise<YunxiaoConnectionStatus> {
  const target = getYunxiaoRuntimeTarget(source)
  return target.kind === 'environment'
    ? callRuntimeRpc<YunxiaoConnectionStatus>(target, 'yunxiao.status', undefined, {
        timeoutMs: 15_000
      })
    : window.api.yunxiao.status()
}

export async function yunxiaoConnect(
  source: YunxiaoSource,
  args: { organizationId: string; accessToken: string; endpoint?: string }
): Promise<YunxiaoConnectResult> {
  const target = getYunxiaoRuntimeTarget(source)
  return target.kind === 'environment'
    ? callRuntimeRpc<YunxiaoConnectResult>(target, 'yunxiao.connect', args, { timeoutMs: 30_000 })
    : window.api.yunxiao.connect(args)
}

export async function yunxiaoDisconnect(
  source: YunxiaoSource,
  accountId?: string | null
): Promise<void> {
  const target = getYunxiaoRuntimeTarget(source)
  if (target.kind === 'environment') {
    await callRuntimeRpc<{ ok: true }>(
      target,
      'yunxiao.disconnect',
      accountId ? { accountId } : undefined,
      { timeoutMs: 15_000 }
    )
    return
  }
  await window.api.yunxiao.disconnect(accountId ? { accountId } : undefined)
}

export async function yunxiaoSelectAccount(
  source: YunxiaoSource,
  accountId: YunxiaoAccountSelection
): Promise<YunxiaoConnectionStatus> {
  const target = getYunxiaoRuntimeTarget(source)
  return target.kind === 'environment'
    ? callRuntimeRpc<YunxiaoConnectionStatus>(
        target,
        'yunxiao.selectAccount',
        { accountId },
        { timeoutMs: 15_000 }
      )
    : window.api.yunxiao.selectAccount({ accountId })
}

export async function yunxiaoTestConnection(
  source: YunxiaoSource,
  accountId?: string | null
): Promise<YunxiaoConnectResult> {
  const target = getYunxiaoRuntimeTarget(source)
  return target.kind === 'environment'
    ? callRuntimeRpc<YunxiaoConnectResult>(
        target,
        'yunxiao.testConnection',
        accountId ? { accountId } : undefined,
        { timeoutMs: 30_000 }
      )
    : window.api.yunxiao.testConnection(accountId ? { accountId } : undefined)
}

export async function yunxiaoSearchWorkItems(
  source: YunxiaoSource,
  query: string,
  limit?: number,
  accountId?: YunxiaoAccountSelection | null
): Promise<YunxiaoWorkItem[]> {
  if (!isRuntimeProviderSearchQueryWithinLimit(query)) {
    return []
  }
  const target = getYunxiaoRuntimeTarget(source)
  const args = { query, limit, accountId: accountId ?? undefined }
  return target.kind === 'environment'
    ? callRuntimeRpc<YunxiaoWorkItem[]>(target, 'yunxiao.searchWorkItems', args, {
        timeoutMs: 30_000
      })
    : window.api.yunxiao.searchWorkItems(args)
}

export async function yunxiaoListWorkItems(
  source: YunxiaoSource,
  filter?: YunxiaoWorkItemFilter,
  limit?: number,
  accountId?: YunxiaoAccountSelection | null,
  projectId?: string
): Promise<YunxiaoWorkItem[]> {
  const target = getYunxiaoRuntimeTarget(source)
  const args = { filter, limit, accountId: accountId ?? undefined, projectId }
  return target.kind === 'environment'
    ? callRuntimeRpc<YunxiaoWorkItem[]>(target, 'yunxiao.listWorkItems', args, {
        timeoutMs: 30_000
      })
    : window.api.yunxiao.listWorkItems(args)
}

export async function yunxiaoGetWorkItem(
  source: YunxiaoSource,
  workItemId: string,
  accountId?: string | null
): Promise<YunxiaoWorkItem | null> {
  const target = getYunxiaoRuntimeTarget(source)
  const args = { workItemId, accountId: accountId ?? undefined }
  return target.kind === 'environment'
    ? callRuntimeRpc<YunxiaoWorkItem | null>(target, 'yunxiao.getWorkItem', args, {
        timeoutMs: 30_000
      })
    : window.api.yunxiao.getWorkItem(args)
}

export async function yunxiaoGetWorkItemFile(
  source: YunxiaoSource,
  workItemId: string,
  fileId: string,
  accountId?: string | null
): Promise<YunxiaoWorkItemFile | null> {
  const target = getYunxiaoRuntimeTarget(source)
  const args = { workItemId, fileId, accountId: accountId ?? undefined }
  return target.kind === 'environment'
    ? callRuntimeRpc<YunxiaoWorkItemFile | null>(target, 'yunxiao.getWorkItemFile', args, {
        timeoutMs: 30_000
      })
    : window.api.yunxiao.getWorkItemFile(args)
}

export async function yunxiaoCreateWorkItem(
  source: YunxiaoSource,
  args: YunxiaoCreateWorkItemArgs
): Promise<YunxiaoCreateWorkItemResult> {
  const target = getYunxiaoRuntimeTarget(source)
  return target.kind === 'environment'
    ? callRuntimeRpc<YunxiaoCreateWorkItemResult>(target, 'yunxiao.createWorkItem', args, {
        timeoutMs: 30_000
      })
    : window.api.yunxiao.createWorkItem(args)
}

export async function yunxiaoUpdateWorkItem(
  source: YunxiaoSource,
  workItemId: string,
  updates: YunxiaoWorkItemUpdate,
  accountId?: string | null
): Promise<YunxiaoMutationResult> {
  const target = getYunxiaoRuntimeTarget(source)
  const args = { workItemId, updates, accountId: accountId ?? undefined }
  return target.kind === 'environment'
    ? callRuntimeRpc<YunxiaoMutationResult>(target, 'yunxiao.updateWorkItem', args, {
        timeoutMs: 30_000
      })
    : window.api.yunxiao.updateWorkItem(args)
}

export async function yunxiaoAddWorkItemComment(
  source: YunxiaoSource,
  workItemId: string,
  body: string,
  accountId?: string | null
): Promise<YunxiaoCommentResult> {
  const target = getYunxiaoRuntimeTarget(source)
  const args = { workItemId, body, accountId: accountId ?? undefined }
  return target.kind === 'environment'
    ? callRuntimeRpc<YunxiaoCommentResult>(target, 'yunxiao.addWorkItemComment', args, {
        timeoutMs: 30_000
      })
    : window.api.yunxiao.addWorkItemComment(args)
}

export async function yunxiaoWorkItemComments(
  source: YunxiaoSource,
  workItemId: string,
  accountId?: string | null
): Promise<YunxiaoComment[]> {
  const target = getYunxiaoRuntimeTarget(source)
  const args = { workItemId, accountId: accountId ?? undefined }
  return target.kind === 'environment'
    ? callRuntimeRpc<YunxiaoComment[]>(target, 'yunxiao.workItemComments', args, {
        timeoutMs: 30_000
      })
    : window.api.yunxiao.workItemComments(args)
}

export async function yunxiaoListProjects(
  source: YunxiaoSource,
  accountId?: YunxiaoAccountSelection | null
): Promise<YunxiaoProject[]> {
  const target = getYunxiaoRuntimeTarget(source)
  return target.kind === 'environment'
    ? callRuntimeRpc<YunxiaoProject[]>(
        target,
        'yunxiao.listProjects',
        accountId ? { accountId } : undefined,
        { timeoutMs: 30_000 }
      )
    : window.api.yunxiao.listProjects(accountId ? { accountId } : undefined)
}

export async function yunxiaoListWorkItemTypes(
  source: YunxiaoSource,
  spaceId: string,
  category?: YunxiaoWorkItemCategory,
  accountId?: string | null
): Promise<YunxiaoWorkItemType[]> {
  const target = getYunxiaoRuntimeTarget(source)
  const args = { spaceId, category, accountId: accountId ?? undefined }
  return target.kind === 'environment'
    ? callRuntimeRpc<YunxiaoWorkItemType[]>(target, 'yunxiao.listWorkItemTypes', args, {
        timeoutMs: 30_000
      })
    : window.api.yunxiao.listWorkItemTypes(args)
}
