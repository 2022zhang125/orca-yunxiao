import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { useWorktreeAgentRows } from '@/components/sidebar/useWorktreeAgentRows'
import { getAgentDotState } from '@/components/sidebar/worktree-card-agent-summary'
import {
  inferYunxiaoFixPhase,
  isYunxiaoFixPhase,
  type YunxiaoFixPhase
} from '@/components/task-page-yunxiao-fix-progress'
import { translate } from '@/i18n/i18n'
import {
  YUNXIAO_FIX_PHASE_SETTLE_MS,
  observeYunxiaoFixPhase
} from '@/lib/yunxiao-fix-phase-announcement'
import { useAppStore } from '@/store'
import { getWorktreeExecutionHostId } from '../../../shared/execution-host'
import type { Worktree } from '../../../shared/worktree/types'

export function useYunxiaoFixWorkflow(worktree: Worktree): YunxiaoFixPhase | null {
  const worktreeId = worktree.id
  const repo = useAppStore((state) =>
    state.repos.find((candidate) => candidate.id === worktree.repoId)
  )
  const executionHostId = getWorktreeExecutionHostId(worktree, repo)
  const agentRows = useWorktreeAgentRows(worktreeId)
  const states = agentRows.map(getAgentDotState)
  const automaticPhase = inferYunxiaoFixPhase(states)
  const updateWorktreeMeta = useAppStore((state) => state.updateWorktreeMeta)
  const observedPhase = observeYunxiaoFixPhase(states, worktree.workspaceStatus).phase
  const [settledPhase, setSettledPhase] = useState<YunxiaoFixPhase | null>(null)
  useEffect(() => {
    if (observedPhase === null) {
      return
    }
    // Persist only stable agent evidence, respecting explicit completion and custom statuses.
    const timer = setTimeout(() => {
      setSettledPhase(observedPhase)
      if (
        !automaticPhase ||
        worktree.workspaceStatus === 'completed' ||
        worktree.workspaceStatus === automaticPhase ||
        (worktree.workspaceStatus && !isYunxiaoFixPhase(worktree.workspaceStatus))
      ) {
        return
      }
      void updateWorktreeMeta(
        worktreeId,
        { workspaceStatus: automaticPhase },
        {
          executionHostId,
          shouldApply: (current) =>
            Boolean(current) &&
            current?.instanceId === worktree.instanceId &&
            current?.workspaceStatus === worktree.workspaceStatus
        }
      ).then((result) => {
        if (!result.ok) {
          toast.error(
            translate(
              'auto.components.TaskPage.yunxiao_phase_update_failed',
              'Could not update the fix workspace status.'
            )
          )
        }
      })
    }, YUNXIAO_FIX_PHASE_SETTLE_MS)
    return () => clearTimeout(timer)
  }, [
    automaticPhase,
    observedPhase,
    updateWorktreeMeta,
    executionHostId,
    worktree.instanceId,
    worktree.workspaceStatus,
    worktreeId
  ])
  return settledPhase
}
