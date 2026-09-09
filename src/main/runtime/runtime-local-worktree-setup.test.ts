import { describe, expect, it, vi } from 'vitest'

vi.mock('../hooks', () => ({
  loadHooks: () => null,
  getEffectiveHooks: () => ({ scripts: { setup: 'pnpm install' } }),
  runHook: vi.fn(async () => ({ success: true }))
}))

import { runHook } from '../hooks'
import { prepareRuntimeLocalWorktreeSetup } from './runtime-local-worktree-setup'

describe('prepareRuntimeLocalWorktreeSetup with shared dependencies', () => {
  it.each([
    { directories: ['node_modules'], decision: 'skip', runsSetup: false },
    { directories: [], decision: 'run', runsSetup: true }
  ])(
    'uses $decision when directories are $directories',
    async ({ directories, decision, runsSetup }) => {
      vi.mocked(runHook).mockClear()
      const result = await prepareRuntimeLocalWorktreeSetup({
        request: { runHooks: true, shareDependencyDirectories: true },
        repo: { id: 'repo-1', path: '/repo' },
        worktreePath: '/worktrees/fix',
        settings: {},
        runtimeTarget: undefined,
        shouldUseSetupRunner: false,
        sharedDependencyDirectories: directories
      } as never)

      expect(result.effectiveDecision).toBe(decision)
      expect(result.shouldRunSetup).toBe(runsSetup)
      expect(runHook).toHaveBeenCalledTimes(runsSetup ? 1 : 0)
    }
  )
})
