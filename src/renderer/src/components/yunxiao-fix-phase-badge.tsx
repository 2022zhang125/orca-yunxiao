import { AlertCircle } from 'lucide-react'
import { getWorkspaceStatusVisualMeta } from '@/components/sidebar/workspace-status/presentation/workspace-status'
import { translate } from '@/i18n/i18n'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import type { YunxiaoFixPhase } from './task-page-yunxiao-fix-progress'

export function getYunxiaoFixPhaseLabel(phase: YunxiaoFixPhase): string {
  switch (phase) {
    case 'todo':
      return translate('auto.components.TaskPage.yunxiao_phase_todo', 'Todo')
    case 'in-progress':
      return translate('auto.components.TaskPage.yunxiao_phase_in_progress', 'In progress')
    case 'in-review':
      return translate('auto.components.TaskPage.yunxiao_phase_in_review', 'In review')
    case 'completed':
      return translate('auto.components.TaskPage.yunxiao_phase_done', 'Done')
  }
}

export function YunxiaoFixPhaseBadge({
  phase,
  needsAttention,
  unverifiable
}: {
  phase: YunxiaoFixPhase
  needsAttention: boolean
  unverifiable: boolean
}) {
  const t = useTranslate()
  const { icon: Icon, tone } = getWorkspaceStatusVisualMeta(phase)
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border/50 bg-muted/35 px-1.5 py-0.5 text-[11px]"
      data-fix-phase={phase}
    >
      <Icon className={cn('size-3', tone)} />
      <span>
        {t('auto.components.TaskPage.yunxiao_phase_agent', 'Agent')}:{' '}
        {getYunxiaoFixPhaseLabel(phase)}
      </span>
      {unverifiable ? (
        <span className="text-muted-foreground">
          · {t('auto.components.TaskPage.yunxiao_phase_unverifiable', 'Not reporting')}
        </span>
      ) : needsAttention ? (
        <AlertCircle
          className="size-3 text-status-warning"
          aria-label={t('auto.components.TaskPage.yunxiao_phase_attention', 'Needs attention')}
        />
      ) : null}
    </span>
  )
}
