import { useMemo } from 'react'
import { indexFixWorktreesByWorkItem } from '@/components/task-page-yunxiao-fix-progress'
import { useAppStore } from '@/store'
import { folderWorkspaceToWorktree } from '../../../shared/folder-workspaces/folder-workspace-worktree'

export function useYunxiaoFixWorktrees() {
  const worktreesByRepo = useAppStore((state) => state.worktreesByRepo)
  const folderWorkspaces = useAppStore((state) => state.folderWorkspaces)
  return useMemo(
    () =>
      indexFixWorktreesByWorkItem([
        ...Object.values(worktreesByRepo).flat(),
        ...folderWorkspaces.map(folderWorkspaceToWorktree)
      ]),
    [worktreesByRepo, folderWorkspaces]
  )
}
