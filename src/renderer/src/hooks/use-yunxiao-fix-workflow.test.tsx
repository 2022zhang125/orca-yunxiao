// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AgentDotState } from '@/components/AgentStateDot'
import { YUNXIAO_FIX_PHASE_SETTLE_MS } from '@/lib/yunxiao-fix-phase-announcement'
import type { Worktree } from '../../../shared/worktree/types'
import { useYunxiaoFixWorkflow } from './use-yunxiao-fix-workflow'

const mocks = vi.hoisted(() => ({
  states: [] as AgentDotState[],
  updateWorktreeMeta: vi.fn().mockResolvedValue({ ok: true }),
  error: vi.fn()
}))

vi.mock('@/components/sidebar/useWorktreeAgentRows', () => ({
  useWorktreeAgentRows: () => mocks.states
}))
vi.mock('@/components/sidebar/worktree-card-agent-summary', () => ({
  getAgentDotState: (state: AgentDotState) => state
}))
vi.mock('@/store', () => ({
  useAppStore: (selector: (state: unknown) => unknown) =>
    selector({ repos: [], updateWorktreeMeta: mocks.updateWorktreeMeta })
}))
vi.mock('sonner', () => ({ toast: { error: mocks.error } }))

function workspace(workspaceStatus = 'todo'): Worktree {
  return {
    id: 'fix-1',
    repoId: 'repo-1',
    hostId: 'ssh:remote',
    workspaceStatus,
    displayName: 'Fix',
    comment: '',
    linkedIssue: null,
    linkedPR: null,
    linkedLinearIssue: null,
    isArchived: false,
    isUnread: false,
    isPinned: false,
    sortOrder: 0,
    lastActivityAt: 0,
    path: '/work/fix',
    head: 'abc',
    branch: 'fix',
    isBare: false,
    isMainWorktree: false
  }
}

async function settle() {
  await act(() => vi.advanceTimersByTimeAsync(YUNXIAO_FIX_PHASE_SETTLE_MS))
}

beforeEach(() => {
  vi.useFakeTimers()
  mocks.states = []
  mocks.updateWorktreeMeta.mockReset().mockResolvedValue({ ok: true })
  mocks.error.mockReset()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('Yunxiao native workspace workflow', () => {
  it('debounces transitions and writes to the execution host through native metadata', async () => {
    mocks.states = ['working']
    const { rerender } = renderHook(useYunxiaoFixWorkflow, { initialProps: workspace() })
    await act(() => vi.advanceTimersByTimeAsync(YUNXIAO_FIX_PHASE_SETTLE_MS - 1))
    expect(mocks.updateWorktreeMeta).not.toHaveBeenCalled()
    await act(() => vi.advanceTimersByTimeAsync(1))
    expect(mocks.updateWorktreeMeta).toHaveBeenLastCalledWith(
      'fix-1',
      { workspaceStatus: 'in-progress' },
      expect.objectContaining({ executionHostId: 'ssh:remote', shouldApply: expect.any(Function) })
    )
    const shouldApply = mocks.updateWorktreeMeta.mock.calls[0][2].shouldApply
    expect(shouldApply(workspace())).toBe(true)
    expect(shouldApply(workspace('completed'))).toBe(false)
    expect(shouldApply({ ...workspace(), instanceId: 'replacement' })).toBe(false)
    expect(shouldApply(undefined)).toBe(false)
    rerender(workspace('in-progress'))
    await settle()
    expect(mocks.updateWorktreeMeta).toHaveBeenCalledTimes(1)
    mocks.states = ['done']
    rerender(workspace('in-progress'))
    await settle()
    expect(mocks.updateWorktreeMeta).toHaveBeenLastCalledWith(
      'fix-1',
      { workspaceStatus: 'in-review' },
      expect.objectContaining({ executionHostId: 'ssh:remote', shouldApply: expect.any(Function) })
    )
    mocks.states = ['working']
    rerender(workspace('in-review'))
    await settle()
    expect(mocks.updateWorktreeMeta).toHaveBeenCalledTimes(3)
    expect(mocks.updateWorktreeMeta).toHaveBeenLastCalledWith(
      'fix-1',
      { workspaceStatus: 'in-progress' },
      expect.objectContaining({ executionHostId: 'ssh:remote', shouldApply: expect.any(Function) })
    )
  })

  it.each(['completed', 'custom-status'])('preserves an explicit %s status', async (status) => {
    mocks.states = ['working']
    const { result } = renderHook(useYunxiaoFixWorkflow, { initialProps: workspace(status) })
    await settle()
    expect(mocks.updateWorktreeMeta).not.toHaveBeenCalled()
    if (status === 'completed') {
      expect(result.current).toBe('completed')
    }
  })

  it('cancels pending changes on disconnect and debounces recovered evidence again', async () => {
    mocks.states = ['working']
    const { rerender } = renderHook(useYunxiaoFixWorkflow, { initialProps: workspace() })
    await act(() => vi.advanceTimersByTimeAsync(2_000))
    mocks.states = ['unverifiable']
    rerender(workspace())
    await settle()
    expect(mocks.updateWorktreeMeta).not.toHaveBeenCalled()
    mocks.states = ['working']
    rerender(workspace())
    await act(() => vi.advanceTimersByTimeAsync(2_000))
    expect(mocks.updateWorktreeMeta).not.toHaveBeenCalled()
    await settle()
    expect(mocks.updateWorktreeMeta).toHaveBeenCalledTimes(1)
  })

  it.each(['failed', 'interrupted', 'permission'] as const)(
    'sends %s to review, never Done',
    async (state) => {
      mocks.states = [state]
      const { result } = renderHook(useYunxiaoFixWorkflow, {
        initialProps: workspace('in-progress')
      })
      await settle()
      expect(result.current).toBe('in-review')
      expect(mocks.updateWorktreeMeta).toHaveBeenLastCalledWith(
        'fix-1',
        { workspaceStatus: 'in-review' },
        expect.objectContaining({
          executionHostId: 'ssh:remote',
          shouldApply: expect.any(Function)
        })
      )
    }
  )

  it('keeps persisted state when rows are absent or idle', async () => {
    const { result, rerender } = renderHook(useYunxiaoFixWorkflow, {
      initialProps: workspace('in-review')
    })
    await settle()
    expect(result.current).toBe('in-review')
    mocks.states = ['idle']
    rerender(workspace('in-review'))
    await settle()
    expect(mocks.updateWorktreeMeta).not.toHaveBeenCalled()
  })

  it('reports a failed write once without repeatedly retrying on renders', async () => {
    mocks.states = ['working']
    mocks.updateWorktreeMeta.mockResolvedValue({ ok: false, error: 'offline' })
    const { rerender } = renderHook(useYunxiaoFixWorkflow, { initialProps: workspace() })
    await settle()
    rerender(workspace())
    await settle()
    expect(mocks.error).toHaveBeenCalledTimes(1)
    expect(mocks.updateWorktreeMeta).toHaveBeenCalledTimes(1)
  })
})
