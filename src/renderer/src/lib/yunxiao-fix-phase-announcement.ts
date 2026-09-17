// Agent rows can churn during rehydration and stale decay; notify only after a stable reading.
export const YUNXIAO_FIX_PHASE_SETTLE_MS = 4_000

export function yunxiaoFixPhaseToastId(worktreeId: string): string {
  return `yunxiao-fix-phase:${worktreeId}`
}
