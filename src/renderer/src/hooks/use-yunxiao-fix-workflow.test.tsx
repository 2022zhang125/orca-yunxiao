// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AgentDotState } from '@/components/agent/status/AgentStateDot'
import { YUNXIAO_FIX_PHASE_SETTLE_MS } from '@/lib/yunxiao-fix-phase-announcement'
import { useYunxiaoFixWorkflow } from './use-yunxiao-fix-workflow'

const mocks = vi.hoisted((): { states: AgentDotState[] } => ({ states: [] }))
vi.mock('@/components/sidebar/workspace-card/activity/useWorktreeAgentRows', () => ({
  useWorktreeAgentRows: (_id: string, active: boolean) => (active ? mocks.states : [])
}))
vi.mock('../../../shared/agent-row-dot-state', () => ({
  agentRowDisplayDotState: (state: AgentDotState) => state
}))

async function settle() {
  await act(() => vi.advanceTimersByTimeAsync(YUNXIAO_FIX_PHASE_SETTLE_MS))
}

beforeEach(() => {
  vi.useFakeTimers()
  mocks.states = []
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('Yunxiao native agent workflow', () => {
  it('shows Todo before an agent reports activity', () => {
    const { result } = renderHook(() => useYunxiaoFixWorkflow('fix-1'))
    expect(result.current.phase).toBe('todo')
    expect(result.current.settledPhase).toBeNull()
  })

  it('follows working, waiting, resumed and normal completion independently of business state', async () => {
    const { result, rerender } = renderHook(() => useYunxiaoFixWorkflow('fix-1'))
    for (const [state, phase] of [
      ['working', 'in-progress'],
      ['waiting', 'in-review'],
      ['working', 'in-progress'],
      ['done', 'completed'],
      ['working', 'in-progress']
    ] as const) {
      mocks.states = [state]
      rerender()
      expect(result.current.phase).toBe(phase)
      await settle()
      expect(result.current.settledPhase).toBe(phase)
    }
  })

  it('debounces notifications without delaying the visible agent phase', async () => {
    mocks.states = ['working']
    const { result, rerender } = renderHook(() => useYunxiaoFixWorkflow('fix-1'))
    await act(() => vi.advanceTimersByTimeAsync(YUNXIAO_FIX_PHASE_SETTLE_MS - 1))
    expect(result.current.phase).toBe('in-progress')
    expect(result.current.settledPhase).toBeNull()
    mocks.states = ['done']
    rerender()
    expect(result.current.phase).toBe('completed')
    await act(() => vi.advanceTimersByTimeAsync(1))
    expect(result.current.settledPhase).toBeNull()
    await settle()
    expect(result.current.settledPhase).toBe('completed')
  })

  it('preserves the last settled phase on disconnect and cancels a pending completion notification', async () => {
    mocks.states = ['working']
    const { result, rerender } = renderHook(() => useYunxiaoFixWorkflow('fix-1'))
    await settle()
    mocks.states = ['done']
    rerender()
    await act(() => vi.advanceTimersByTimeAsync(2_000))
    mocks.states = ['unverifiable']
    rerender()
    await settle()
    expect(result.current).toMatchObject({
      phase: 'in-progress',
      settledPhase: 'in-progress',
      unverifiable: true
    })
    mocks.states = ['done']
    rerender()
    await settle()
    expect(result.current).toMatchObject({
      phase: 'completed',
      settledPhase: 'completed',
      unverifiable: false
    })
  })

  it.each(['failed', 'interrupted', 'permission'] as const)(
    'sends %s to review, never Done',
    async (state) => {
      mocks.states = [state]
      const { result } = renderHook(() => useYunxiaoFixWorkflow('fix-1'))
      await settle()
      expect(result.current).toMatchObject({
        phase: 'in-review',
        settledPhase: 'in-review',
        needsAttention: true
      })
    }
  )

  it('keeps observed completion through an empty or idle snapshot', async () => {
    mocks.states = ['done']
    const { result, rerender } = renderHook(() => useYunxiaoFixWorkflow('fix-1'))
    await settle()
    const cases: AgentDotState[][] = [[], ['idle']]
    for (const states of cases) {
      mocks.states = states
      rerender()
      await settle()
      expect(result.current.phase).toBe('completed')
    }
  })

  it('does not carry completion into another workspace incarnation', async () => {
    mocks.states = ['done']
    const { result, rerender } = renderHook(
      ({ id, instanceId }) => useYunxiaoFixWorkflow(id, instanceId),
      { initialProps: { id: 'fix-1', instanceId: 'old' } }
    )
    await settle()
    mocks.states = []
    rerender({ id: 'fix-1', instanceId: 'new' })
    expect(result.current).toMatchObject({ phase: 'todo', settledPhase: null })
    rerender({ id: 'fix-2', instanceId: 'old' })
    expect(result.current).toMatchObject({ phase: 'todo', settledPhase: null })
  })

  it('does not subscribe to agent rows when no workspace exists', () => {
    mocks.states = ['done']
    const { result } = renderHook(() => useYunxiaoFixWorkflow(null))
    expect(result.current.phase).toBe('todo')
  })
})
