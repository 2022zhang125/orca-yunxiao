import { useEffect, useState } from 'react'
import { useWorktreeAgentRows } from '@/components/sidebar/workspace-card/activity/useWorktreeAgentRows'
import { agentRowDisplayDotState as getAgentDotState } from '@/lib/agent-status/presentation/agent-row-dot-state'
import {
  fixNeedsAttention,
  summarizeFixPhase,
  type YunxiaoFixPhase
} from '@/components/task-page-yunxiao-fix-progress'
import { YUNXIAO_FIX_PHASE_SETTLE_MS } from '@/lib/yunxiao-fix-phase-announcement'

type SettledAgentPhase = {
  worktreeId: string | null
  instanceId: string | undefined
  phase: YunxiaoFixPhase
}

export function useYunxiaoFixWorkflow(worktreeId: string | null, instanceId?: string) {
  const agentRows = useWorktreeAgentRows(worktreeId ?? '', worktreeId !== null)
  const states = agentRows.map(getAgentDotState)
  const observedPhase = summarizeFixPhase(states)
  const [settled, setSettled] = useState<SettledAgentPhase | null>(null)
  const settledPhase =
    settled?.worktreeId === worktreeId && settled?.instanceId === instanceId ? settled.phase : null

  useEffect(() => {
    if (observedPhase === null) {
      return
    }
    // Only stable agent evidence triggers a notification; missing reports preserve the last phase.
    const timer = setTimeout(() => {
      setSettled({ worktreeId, instanceId, phase: observedPhase })
    }, YUNXIAO_FIX_PHASE_SETTLE_MS)
    return () => clearTimeout(timer)
  }, [observedPhase, worktreeId, instanceId])

  return {
    phase: observedPhase ?? settledPhase ?? 'todo',
    settledPhase,
    needsAttention: fixNeedsAttention(states),
    unverifiable: states.includes('unverifiable')
  }
}
