import { describe, expect, it } from 'vitest'
import { observeYunxiaoFixPhase, yunxiaoFixPhaseToastId } from './yunxiao-fix-phase-announcement'

describe('yunxiao fix phase observation', () => {
  it('reports no phase when the rows carry no evidence', () => {
    // Tabs rehydrating, a pruned retained snapshot, or a closed terminal empties
    // the list for a tick; announcing that flipped the fix to "running again".
    expect(observeYunxiaoFixPhase([])).toEqual({ phase: null })
  })

  it('carries the phase its rows show', () => {
    expect(observeYunxiaoFixPhase(['working'])).toEqual({ phase: 'in-progress' })
    expect(observeYunxiaoFixPhase(['working', 'waiting'])).toEqual({ phase: 'in-review' })
  })

  it('requests review when sessions end without claiming completion', () => {
    expect(observeYunxiaoFixPhase(['done', 'done'])).toEqual({ phase: 'in-review' })
    expect(observeYunxiaoFixPhase(['done', 'interrupted'])).toEqual({ phase: 'in-review' })
    expect(observeYunxiaoFixPhase(['idle'])).toEqual({ phase: null })
    expect(observeYunxiaoFixPhase(['unverifiable'], 'in-progress')).toEqual({ phase: null })
    expect(observeYunxiaoFixPhase([], 'completed')).toEqual({ phase: 'completed' })
  })
})

describe('yunxiao fix phase toast id', () => {
  it('gives each workspace one lane so phases replace instead of stack', () => {
    expect(yunxiaoFixPhaseToastId('repo::/wt-a')).toBe('yunxiao-fix-phase:repo::/wt-a')
    expect(yunxiaoFixPhaseToastId('repo::/wt-a')).not.toBe(yunxiaoFixPhaseToastId('repo::/wt-b'))
  })
})
