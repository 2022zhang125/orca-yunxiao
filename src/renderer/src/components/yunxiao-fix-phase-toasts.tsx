import React, { useEffect, useRef } from 'react'
import { toast } from 'sonner'

import { useYunxiaoFixWorkflow } from '@/hooks/use-yunxiao-fix-workflow'
import type { YunxiaoFixPhase } from '@/components/task-page-yunxiao-fix-progress'
import { useYunxiaoFixWorktrees } from '@/hooks/use-yunxiao-fix-worktrees'
import { translate } from '@/i18n/i18n'
import { yunxiaoFixPhaseToastId } from '@/lib/yunxiao-fix-phase-announcement'
import type { Worktree } from '../../../shared/worktree/types'

function FixPhaseToastWatcher({
  worktree,
  serialNumber
}: {
  worktree: Worktree
  serialNumber: string
}): null {
  const worktreeId = worktree.id
  const { settledPhase } = useYunxiaoFixWorkflow(worktreeId, worktree.instanceId)
  const previousPhase = useRef<YunxiaoFixPhase | null>(null)
  useEffect(() => {
    if (settledPhase === null) {
      return
    }
    const previous = previousPhase.current
    previousPhase.current = settledPhase
    // First observation is the baseline: announcing it would replay the current
    // state of every fix workspace on app launch instead of reporting a change.
    if (previous === null || previous === settledPhase) {
      return
    }
    // One toast per workspace: a later phase replaces the message in place
    // rather than stacking another card under it.
    const options = { id: yunxiaoFixPhaseToastId(worktreeId) }
    if (settledPhase === 'in-review') {
      toast.warning(
        translate(
          'auto.components.TaskPage.yunxiao_toast_fix_in_review',
          '{{value0}} agent needs review or input',
          { value0: serialNumber }
        ),
        options
      )
    } else if (settledPhase === 'completed') {
      toast.success(
        translate(
          'auto.components.TaskPage.yunxiao_toast_fix_completed',
          '{{value0}} agent finished this turn',
          { value0: serialNumber }
        ),
        options
      )
    } else if (settledPhase === 'todo') {
      toast.info(
        translate('auto.components.TaskPage.yunxiao_toast_fix_todo', '{{value0}} agent is queued', {
          value0: serialNumber
        }),
        options
      )
    } else {
      toast.info(
        translate(
          'auto.components.TaskPage.yunxiao_toast_fix_working',
          '{{value0}} agent is running again',
          { value0: serialNumber }
        ),
        options
      )
    }
  }, [settledPhase, serialNumber, worktreeId])
  return null
}

/**
 * Bottom-right toasts for 云效 fix-workspace phase changes. Mounted once in App —
 * the Tasks page rows show the same phases inline, but the user has to be told
 * about them from any page, not only while that list is on screen.
 *
 * A finished fix is never removed automatically; it is left for the user to
 * review and delete by hand.
 */
export function YunxiaoFixPhaseToasts(): React.JSX.Element {
  const fixWorktrees = useYunxiaoFixWorktrees()
  return (
    <>
      {[...fixWorktrees].map(([serialNumber, worktree]) => (
        <FixPhaseToastWatcher
          key={`${worktree.id}:${worktree.instanceId ?? ''}`}
          worktree={worktree}
          serialNumber={serialNumber}
        />
      ))}
    </>
  )
}
