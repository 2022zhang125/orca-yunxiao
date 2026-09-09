import {
  inferYunxiaoFixPhase,
  isYunxiaoFixPhase,
  type YunxiaoFixPhase
} from '../components/task-page-yunxiao-fix-progress'
import type { AgentDotState } from '@/components/AgentStateDot'

/**
 * How long a phase has to hold before it is announced.
 *
 * The phase is a projection of agent rows that legitimately churn — hook pings,
 * stale decay, title-derived rows, tabs rehydrating — so a single real event
 * passes through several intermediate readings. Announcing each one stacked
 * three toasts on what the user experienced as one change.
 */
export const YUNXIAO_FIX_PHASE_SETTLE_MS = 4_000

export type YunxiaoFixPhaseObservation = {
  /** `null` when the rows carry no evidence, so the last phase stands. */
  phase: YunxiaoFixPhase | null
}

/** One workspace owns one phase toast; a newer phase replaces it, not stacks. */
export function yunxiaoFixPhaseToastId(worktreeId: string): string {
  return `yunxiao-fix-phase:${worktreeId}`
}

// Missing agent evidence falls back only to an explicitly persisted native status.
export function observeYunxiaoFixPhase(
  states: readonly AgentDotState[],
  workspaceStatus?: string
): YunxiaoFixPhaseObservation {
  if (workspaceStatus === 'completed') {
    return { phase: 'completed' }
  }
  if (states.includes('unverifiable')) {
    return { phase: null }
  }
  return {
    phase:
      inferYunxiaoFixPhase(states) ?? (isYunxiaoFixPhase(workspaceStatus) ? workspaceStatus : null)
  }
}
