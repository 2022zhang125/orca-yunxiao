import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'

import { useYunxiaoFixWorktrees } from '@/hooks/use-yunxiao-fix-worktrees'
import type { YunxiaoDefectAttachment } from '@/components/task-page-yunxiao-defect-report'
import { getTaskPageRepoSourceContext } from '@/components/task-page/task-page-source-context'
import { useDeferredLoadingIndicator } from '@/hooks/use-deferred-loading-indicator'
import { translate } from '@/i18n/i18n'
import type { LinkedWorkItemSummary } from '@/lib/workspace/creation/new-workspace'
import {
  getLinkedWorkItemSuggestedName,
  getLinkedWorkItemWorkspaceName
} from '../../../../../shared/workspace/naming/workspace-name'
import { getProviderRuntimeContextKey } from '@/runtime/hosts/observations/provider-runtime-context'
import { runBackgroundWorktreeCreation } from '@/lib/workspace/creation/worktree-creation-flow'
import { activateAndRevealWorktree } from '@/lib/workspace/activation/worktree-activation'
import {
  buildYunxiaoFixWorkspaceRequest,
  YUNXIAO_FIX_AGENT
} from '@/lib/yunxiao-fix-workspace-request'
import { yunxiaoGetWorkItemFile } from '@/runtime/runtime-yunxiao-client'
import { useAppStore } from '@/store'
import { getSettingsFocusedExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import { isGitRepoKind } from '../../../../../shared/repository/repo-kind'
import {
  getTaskSourceRuntimeSettings,
  normalizeTaskSourceContext
} from '../../../../../shared/work-items/task-source-context'
import type { YunxiaoWorkItem, YunxiaoWorkItemFile } from '../../../../../shared/yunxiao-types'
import { useYunxiaoProjectWorkItems } from './use-yunxiao-project-work-items'

function getYunxiaoWorkItemWorkspaceSeed(workItem: YunxiaoWorkItem): string {
  const linkedWorkItem: LinkedWorkItemSummary = {
    type: 'issue',
    provider: 'yunxiao',
    number: 0,
    title: `${workItem.serialNumber} ${workItem.title}`,
    url: workItem.url,
    yunxiaoIdentifier: workItem.serialNumber
  }
  return (
    getLinkedWorkItemWorkspaceName(linkedWorkItem)?.seedName ??
    getLinkedWorkItemSuggestedName(linkedWorkItem)
  )
}

function selectFixRepo() {
  const store = useAppStore.getState()
  const activeRepo = store.activeRepoId
    ? (store.repos.find((repo) => repo.id === store.activeRepoId) ?? null)
    : null
  if (activeRepo && isGitRepoKind(activeRepo)) {
    return activeRepo
  }
  const gitRepos = store.repos.filter((repo) => isGitRepoKind(repo))
  return gitRepos.length === 1 ? gitRepos[0] : null
}

export function useTaskPageYunxiao() {
  const settings = useAppStore((state) => state.settings)
  const repos = useAppStore((state) => state.repos)
  const openModal = useAppStore((state) => state.openModal)
  const fixWorktrees = useYunxiaoFixWorktrees()
  const yunxiaoStatus = useAppStore((state) => state.yunxiaoStatus)
  const yunxiaoStatusChecked = useAppStore((state) => state.yunxiaoStatusChecked)
  const yunxiaoStatusContextKey = useAppStore((state) => state.yunxiaoStatusContextKey)
  const checkYunxiaoConnection = useAppStore((state) => state.checkYunxiaoConnection)
  const fetchYunxiaoWorkItem = useAppStore((state) => state.fetchYunxiaoWorkItem)
  const listRefreshNonce = useAppStore((state) => state.yunxiaoListRefreshNonce)
  const [connectOpen, setConnectOpen] = useState(false)

  const providerRuntimeContextKey = getProviderRuntimeContextKey(settings)
  const statusCurrent = yunxiaoStatusContextKey === providerRuntimeContextKey
  const statusReady = statusCurrent && yunxiaoStatusChecked
  const connected = statusCurrent && yunxiaoStatus.connected
  const selectedAccountId = yunxiaoStatus.selectedAccountId ?? yunxiaoStatus.activeAccountId ?? null

  const sourceContext = useMemo(() => {
    const firstRepoContext = repos
      .filter((repo) => isGitRepoKind(repo))
      .map((repo) => getTaskPageRepoSourceContext(repo, 'github'))
      .find((context) => context !== null)
    return normalizeTaskSourceContext({
      provider: 'yunxiao',
      projectId: firstRepoContext?.projectId ?? 'account-backed-task-source',
      hostId: getSettingsFocusedExecutionHostId(settings),
      providerIdentity: {
        provider: 'yunxiao',
        accountId: selectedAccountId === 'all' ? null : selectedAccountId,
        organizationId: yunxiaoStatus.viewer?.organizationId ?? null,
        organizationName: yunxiaoStatus.viewer?.organizationName ?? null
      },
      accountLabel: yunxiaoStatus.viewer?.organizationName ?? null
    })
  }, [repos, selectedAccountId, settings, yunxiaoStatus.viewer])

  const projectWorkItems = useYunxiaoProjectWorkItems({
    connected,
    status: yunxiaoStatus,
    selectedAccountId,
    sourceContext,
    listRefreshNonce
  })
  const loadingVisible = useDeferredLoadingIndicator(projectWorkItems.loading)

  const fixWorktreeIdBySerial = useMemo(() => {
    const result = new Map<string, string>()
    for (const [serial, worktree] of fixWorktrees) {
      result.set(serial, worktree.id)
    }
    return result
  }, [fixWorktrees])

  useEffect(() => {
    if (!statusReady) {
      void checkYunxiaoConnection()
    }
  }, [checkYunxiaoConnection, statusReady])

  const openComposer = useCallback(
    (workItem: YunxiaoWorkItem): void => {
      const linkedWorkItem: LinkedWorkItemSummary = {
        type: 'issue',
        provider: 'yunxiao',
        number: 0,
        title: `${workItem.serialNumber} ${workItem.title}`,
        url: workItem.url,
        yunxiaoIdentifier: workItem.serialNumber
      }
      openModal('new-workspace-composer', {
        linkedWorkItem,
        taskSourceContext: sourceContext,
        prefilledName: getYunxiaoWorkItemWorkspaceSeed(workItem),
        telemetrySource: 'sidebar'
      })
    },
    [openModal, sourceContext]
  )

  const ensureFixAgent = useCallback((): boolean => {
    const detectedAgentIds = useAppStore.getState().detectedAgentIds
    if (!detectedAgentIds || detectedAgentIds.includes(YUNXIAO_FIX_AGENT)) {
      return true
    }
    toast.error(
      translate(
        'auto.components.TaskPage.yunxiao_fix_agent_missing',
        'Claude is not available on this host, so the fix cannot start automatically.'
      )
    )
    return false
  }, [])

  const fixWorkItem = useCallback(
    (workItem: YunxiaoWorkItem): void => {
      const store = useAppStore.getState()
      store.recordFeatureInteraction('yunxiao-tasks')
      const repo = selectFixRepo()
      if (!repo) {
        openComposer(workItem)
        return
      }
      if (ensureFixAgent()) {
        runBackgroundWorktreeCreation(
          buildYunxiaoFixWorkspaceRequest({
            workItem,
            repo,
            store,
            taskSourceContext: sourceContext
          })
        )
      }
    },
    [ensureFixAgent, openComposer, sourceContext]
  )

  const batchFixWorkItems = useCallback(
    (items: YunxiaoWorkItem[]): void => {
      const store = useAppStore.getState()
      store.recordFeatureInteraction('yunxiao-tasks')
      const repo = selectFixRepo()
      if (!repo) {
        toast.error(
          translate(
            'auto.components.TaskPage.yunxiao_batch_fix_no_repo',
            'Select an active repo first so the fixes know where to run.'
          )
        )
        return
      }
      if (!ensureFixAgent()) {
        return
      }
      for (const workItem of items) {
        runBackgroundWorktreeCreation(
          buildYunxiaoFixWorkspaceRequest({
            workItem,
            repo,
            store,
            taskSourceContext: sourceContext
          })
        )
      }
    },
    [ensureFixAgent, sourceContext]
  )

  const loadWorkItemDetail = useCallback(
    (workItem: YunxiaoWorkItem) =>
      fetchYunxiaoWorkItem(workItem.id, workItem.accountId ?? null, { sourceContext }),
    [fetchYunxiaoWorkItem, sourceContext]
  )
  const resolveAttachment = useCallback(
    (
      workItem: YunxiaoWorkItem,
      attachment: YunxiaoDefectAttachment
    ): Promise<YunxiaoWorkItemFile | null> => {
      if (!attachment.fileId) {
        return Promise.resolve({ id: attachment.src, name: attachment.name, url: attachment.src })
      }
      return yunxiaoGetWorkItemFile(
        getTaskSourceRuntimeSettings(sourceContext),
        workItem.id,
        attachment.fileId,
        workItem.accountId ?? null
      )
    },
    [sourceContext]
  )

  return {
    statusReady,
    connected,
    status: yunxiaoStatus,
    selectedAccountId,
    projects: projectWorkItems.projects,
    reorderProjects: projectWorkItems.reorderProjects,
    activeProject: projectWorkItems.activeProject,
    activeProjectKey: projectWorkItems.activeProjectKey,
    setActiveProjectKey: projectWorkItems.setActiveProjectKey,
    workItems: projectWorkItems.workItems,
    loading: projectWorkItems.loading,
    loadingVisible,
    error: projectWorkItems.error,
    searchInput: projectWorkItems.searchInput,
    setSearchInput: projectWorkItems.setSearchInput,
    refresh: projectWorkItems.refresh,
    connectOpen,
    setConnectOpen,
    fixWorktreeIdBySerial,
    fixWorkItem,
    batchFixWorkItems,
    loadWorkItemDetail,
    resolveAttachment,
    viewFixWorkspace: activateAndRevealWorktree
  }
}
