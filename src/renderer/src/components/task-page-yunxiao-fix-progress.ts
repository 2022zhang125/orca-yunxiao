import type { AgentDotState } from '@/components/AgentStateDot'
import type { Worktree } from '../../../shared/worktree/types'
import type { YunxiaoWorkItem } from '../../../shared/yunxiao-types'
import { DEFAULT_WORKSPACE_STATUSES } from '../../../shared/workspace-statuses'

export type YunxiaoFixPhase = (typeof DEFAULT_WORKSPACE_STATUSES)[number]['id']

export type YunxiaoFixProgress = {
  worktreeId: string
  phase: YunxiaoFixPhase
}

/** Fix workspaces are keyed by the defect's serial, which the create stamps. */
export function indexFixWorktreesByWorkItem(worktrees: readonly Worktree[]): Map<string, Worktree> {
  const byWorkItem = new Map<string, Worktree>()
  for (const worktree of worktrees) {
    const linkedTask = worktree.linkedWorkItem
    const serial = (
      worktree.linkedYunxiaoWorkItem ??
      (linkedTask?.provider === 'yunxiao' ? linkedTask.yunxiaoIdentifier : undefined)
    )?.trim()
    // Archived workspaces are finished business; a new fix should be offerable.
    if (!serial || worktree.isArchived) {
      continue
    }
    const existing = byWorkItem.get(serial)
    if (!existing || worktree.lastActivityAt > existing.lastActivityAt) {
      byWorkItem.set(serial, worktree)
    }
  }
  return byWorkItem
}

export function findFixWorktree(
  workItem: YunxiaoWorkItem,
  byWorkItem: ReadonlyMap<string, Worktree>
): Worktree | null {
  return byWorkItem.get(workItem.serialNumber) ?? null
}

export function isYunxiaoFixPhase(status: string | undefined): status is YunxiaoFixPhase {
  return DEFAULT_WORKSPACE_STATUSES.some((candidate) => candidate.id === status)
}

export function fixNeedsAttention(states: readonly AgentDotState[]): boolean {
  return states.some((state) =>
    ['waiting', 'blocked', 'permission', 'interrupted', 'failed'].includes(state)
  )
}

export function inferYunxiaoFixPhase(states: readonly AgentDotState[]): YunxiaoFixPhase | null {
  // A missing host cannot establish a workflow transition.
  if (states.includes('unverifiable')) {
    return null
  }
  if (fixNeedsAttention(states)) {
    return 'in-review'
  }
  if (states.some((state) => state === 'working' || state === 'monitoring')) {
    return 'in-progress'
  }
  if (states.includes('done')) {
    return 'in-review'
  }
  return null
}

export function summarizeFixPhase(
  states: readonly AgentDotState[],
  workspaceStatus?: string
): YunxiaoFixPhase {
  // An agent ending its turn is ready for review; only native completion means Done.
  if (workspaceStatus === 'completed') {
    return 'completed'
  }
  return (
    inferYunxiaoFixPhase(states) ?? (isYunxiaoFixPhase(workspaceStatus) ? workspaceStatus : 'todo')
  )
}
