import { translate } from '@/i18n/i18n'
import type { Translate } from '@/i18n/use-translate'
import type { PendingWorktreeCreation } from './pending-worktree-creation'

/** The checkout meter to show, or null. Gated on the live phase so a value left
 *  from an earlier attempt never shows under another phase or on an error. */
export function getVisibleCheckoutProgress(
  entry: Pick<PendingWorktreeCreation, 'status' | 'phase' | 'checkoutProgress'>
): NonNullable<PendingWorktreeCreation['checkoutProgress']> | null {
  return entry.status === 'creating' && entry.phase === 'creating'
    ? (entry.checkoutProgress ?? null)
    : null
}

/** Share in-progress copy between panel/sidebar; callers handle errors. */
export function getCreationProgressLabel(
  entry: Pick<
    PendingWorktreeCreation,
    'status' | 'phase' | 'indeterminate' | 'request' | 'checkoutProgress' | 'environmentCheck'
  >,
  t: Translate = translate
): string {
  if (entry.phase === 'queued') {
    return t('auto.lib.pendingWorktreeCreation.waitingToStart', 'Waiting to start…')
  }
  const checkout = getVisibleCheckoutProgress(entry)
  if (checkout) {
    return t(
      'auto.lib.pendingWorktreeCreation.checkingOutFiles',
      'Checking out files… {{percent}}%',
      { percent: checkout.percent }
    )
  }
  if (entry.phase === 'provisioning-vm') {
    if (entry.environmentCheck?.status === 'failed') {
      return t('auto.lib.pendingWorktreeCreation.vmChecksFailed', 'Environment checks failed')
    }
    return entry.environmentCheck
      ? t('auto.lib.pendingWorktreeCreation.checkingVmEnvironment', 'Checking VM environment…')
      : t('auto.lib.pendingWorktreeCreation.provisioningVm', 'Provisioning VM…')
  }
  if (entry.indeterminate) {
    return t('auto.lib.pendingWorktreeCreation.settingUpWorkspace', 'Setting up your workspace…')
  }
  if (entry.phase === 'preparing') {
    return t('auto.lib.pendingWorktreeCreation.preparingWorkspace', 'Preparing workspace…')
  }
  return entry.phase === 'creating'
    ? t('auto.lib.pendingWorktreeCreation.creatingWorktree', 'Creating worktree…')
    : t('auto.lib.pendingWorktreeCreation.fetchingBaseBranch', 'Fetching base branch…')
}
