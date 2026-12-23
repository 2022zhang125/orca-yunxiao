import { describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  createWorktreeCopiedPaths: vi.fn(),
  createWorktreeLinkedPaths: vi.fn(),
  createWorktreeSharedPaths: vi.fn(),
  resolveWorktreeIncludePaths: vi.fn(async () => []),
  resolveWorktreeSharedDirectories: vi.fn(async (): Promise<string[]> => []),
  resolveWorktreeDependencyDirectories: vi.fn(async (): Promise<string[]> => [])
}))

vi.mock('../ipc/worktrees/linked-paths/worktree-symlinks', () => ({
  createWorktreeCopiedPaths: mocks.createWorktreeCopiedPaths,
  createWorktreeLinkedPaths: mocks.createWorktreeLinkedPaths,
  createWorktreeSharedPaths: mocks.createWorktreeSharedPaths
}))
vi.mock('../git/worktrees/content-paths/worktree-include-file', () => ({
  resolveWorktreeIncludePaths: mocks.resolveWorktreeIncludePaths
}))
vi.mock('../git/worktrees/content-paths/worktree-shared-directories', () => ({
  resolveWorktreeSharedDirectories: mocks.resolveWorktreeSharedDirectories
}))
vi.mock('../git/worktree-dependency-directories', () => ({
  resolveWorktreeDependencyDirectories: mocks.resolveWorktreeDependencyDirectories
}))

import { materializeRuntimeLocalWorktree } from './workspaces/creation/runtime-local-worktree-materialization'
import { createWorktreeCreateTimingRecorder } from '../workspaces/creation/worktree-create-timing'
import type { HostWorktreeTarget } from '../../shared/worktree/host-qualified-identity'

describe('materializeRuntimeLocalWorktree', () => {
  it('preserves the linked Yunxiao item and shares each dependency directory once', async () => {
    mocks.resolveWorktreeSharedDirectories.mockResolvedValueOnce(['node_modules', '.cache'])
    mocks.resolveWorktreeDependencyDirectories.mockResolvedValueOnce(['node_modules'])
    const store = {
      getRepos: () => [],
      getProjectHostSetups: () => [],
      setWorktreeMeta: vi.fn((_id, updates) => ({ ...updates, hostId: 'local' }))
    }
    const result = await materializeRuntimeLocalWorktree({
      request: { linkedYunxiaoWorkItem: 'bug-123', shareDependencyDirectories: true },
      repo: { id: 'repo-1', path: '/repo', symlinkPaths: [] },
      store,
      settings: { workspaceDir: '/worktrees', nestWorkspaces: true },
      created: { path: '/worktrees/fix', head: 'abc123', branch: 'fix' },
      remoteTrackingBase: null,
      sparseDirectories: [],
      checkoutExistingBranch: false,
      baseBranch: 'main',
      branchName: 'fix',
      effectiveRequestedName: 'fix',
      effectiveSanitizedName: 'fix',
      localWorktreeGitOptions: { wslDistro: 'Ubuntu' },
      onMetadataPersisted: () => null,
      timing: createWorktreeCreateTimingRecorder()
      // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the test supplies every field read by this focused materialization path.
    } as never)

    expect(result.worktree.linkedYunxiaoWorkItem).toBe('bug-123')
    expect(result.sharedDependencyDirectories).toEqual(['node_modules'])
    expect(mocks.resolveWorktreeDependencyDirectories).toHaveBeenCalledWith('/repo', {
      wslDistro: 'Ubuntu'
    })
    expect(mocks.createWorktreeSharedPaths).toHaveBeenCalledWith('/repo', '/worktrees/fix', [
      '.cache',
      'node_modules'
    ])
  })

  it('records lineage immediately after metadata and before filesystem setup', async () => {
    const order: string[] = []
    mocks.createWorktreeLinkedPaths.mockImplementationOnce(async () => {
      order.push('filesystem')
      throw new Error('link failed')
    })
    const store = {
      getRepos: () => [],
      getProjectHostSetups: () => [],
      setWorktreeMeta: vi.fn((_target: HostWorktreeTarget, updates) => ({
        ...updates,
        hostId: 'local'
      }))
    }

    await expect(
      materializeRuntimeLocalWorktree({
        request: {},
        repo: {
          id: 'repo-1',
          path: '/repo',
          displayName: 'Repo',
          badgeColor: '#000000',
          addedAt: 1,
          symlinkPaths: ['node_modules']
        },
        store,
        settings: { workspaceDir: '/worktrees', nestWorkspaces: true },
        created: {
          path: '/worktrees/app',
          head: 'abc123',
          branch: 'feature/app',
          isBare: false,
          isMainWorktree: false
        },
        remoteTrackingBase: null,
        sparseDirectories: [],
        checkoutExistingBranch: false,
        baseBranch: 'main',
        branchName: 'feature/app',
        effectiveRequestedName: 'app',
        effectiveSanitizedName: 'app',
        localWorktreeGitOptions: {},
        onMetadataPersisted: () => {
          order.push('metadata')
          return null
        },
        timing: createWorktreeCreateTimingRecorder()
        // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the test supplies every field read before its intentional filesystem failure.
      } as never)
    ).rejects.toThrow('link failed')

    expect(order).toEqual(['metadata', 'filesystem'])
  })
})
