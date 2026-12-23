import { useMemo } from 'react'
import { indexFixWorktreesByWorkItem } from '@/components/task-page-yunxiao-fix-progress'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { folderWorkspaceToWorktree } from '../../../shared/folder-workspaces/folder-workspace-worktree'

export function useYunxiaoFixWorktrees() {
  const worktreesByRepo = useAppStoreKey('worktreesByRepo')
  const folderWorkspaces = useAppStoreKey('folderWorkspaces')
  return useMemo(
    () =>
      indexFixWorktreesByWorkItem([
        ...Object.values(worktreesByRepo).flat(),
        ...folderWorkspaces.map(folderWorkspaceToWorktree)
      ]),
    [worktreesByRepo, folderWorkspaces]
  )
}
