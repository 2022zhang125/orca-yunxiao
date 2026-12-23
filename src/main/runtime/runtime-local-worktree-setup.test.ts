import type * as HookConfig from '../workspace-hooks/effective-hook-config'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Repo } from '../../shared/repository/repo-types'
import { getDefaultRepoHookSettings } from '../../shared/workspace-setup/repo-hook-settings-defaults'

const mocks = vi.hoisted(() => ({
  effectiveHooks: vi.fn(),
  runHook: vi.fn()
}))

vi.mock('../workspace-hooks/hooks', () => ({
  loadHooksAsync: async () => null,
  runHook: mocks.runHook
}))

vi.mock('../workspace-hooks/effective-hook-config', async (importOriginal) => ({
  ...(await importOriginal<typeof HookConfig>()),
  getEffectiveHooksFromConfig: mocks.effectiveHooks
}))

import { prepareRuntimeLocalWorktreeSetup } from './workspaces/creation/runtime-local-worktree-setup'

const askRepo: Repo = {
  id: 'repo-1',
  path: '/repo',
  displayName: 'Repo',
  badgeColor: '#000000',
  addedAt: 0,
  hookSettings: { ...getDefaultRepoHookSettings(), setupRunPolicy: 'ask' }
}

function prepare(
  request: {
    setupDecision?: 'run' | 'skip' | 'inherit'
    runHooks?: boolean
    shareDependencyDirectories?: boolean
  } = {},
  sharedDependencyDirectories: string[] = []
) {
  return prepareRuntimeLocalWorktreeSetup({
    request,
    repo: askRepo,
    worktreePath: '/worktrees/app',
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: settings are read only by the setup runner, which this in-process path never builds.
    settings: {} as never,
    runtimeTarget: undefined,
    shouldUseSetupRunner: false,
    sharedDependencyDirectories
  })
}

describe('runtime create setup for a hook the new branch added', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.runHook.mockResolvedValue({ success: true, output: '' })
    mocks.effectiveHooks.mockReturnValue({ scripts: { setup: 'pnpm install' } })
  })

  it('skips setup with a warning instead of failing a create that already added the worktree', async () => {
    const result = await prepare()

    expect(result.shouldRunSetup).toBe(false)
    expect(result.warning).toContain('pass --setup run to run it')
    expect(mocks.runHook).not.toHaveBeenCalled()
  })

  it('still runs setup when the caller decided to', async () => {
    const result = await prepare({ setupDecision: 'run' })

    expect(result.shouldRunSetup).toBe(true)
    expect(mocks.runHook).toHaveBeenCalledOnce()
  })

  it.each([
    { directories: ['node_modules'], effectiveDecision: 'skip', runsSetup: false },
    { directories: [], effectiveDecision: 'run', runsSetup: true }
  ])(
    'uses $effectiveDecision when shared dependency directories are $directories',
    async ({ directories, effectiveDecision, runsSetup }) => {
      const result = await prepare(
        { runHooks: true, shareDependencyDirectories: true },
        directories
      )

      expect(result.effectiveDecision).toBe(effectiveDecision)
      expect(result.shouldRunSetup).toBe(runsSetup)
      expect(mocks.runHook).toHaveBeenCalledTimes(runsSetup ? 1 : 0)
    }
  )
})
