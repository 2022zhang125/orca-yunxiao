import { describe, expect, it } from 'vitest'
import { yunxiaoFixPhaseToastId } from './yunxiao-fix-phase-announcement'

describe('yunxiao fix phase toast id', () => {
  it('gives each workspace one lane so phases replace instead of stack', () => {
    expect(yunxiaoFixPhaseToastId('repo::/wt-a')).toBe('yunxiao-fix-phase:repo::/wt-a')
    expect(yunxiaoFixPhaseToastId('repo::/wt-a')).not.toBe(yunxiaoFixPhaseToastId('repo::/wt-b'))
  })
})
