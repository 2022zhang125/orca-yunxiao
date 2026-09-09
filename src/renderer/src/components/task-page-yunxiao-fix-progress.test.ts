import { describe, expect, it } from 'vitest'
import { indexFixWorktreesByWorkItem, summarizeFixPhase } from './task-page-yunxiao-fix-progress'
import type { Worktree } from '../../../shared/worktree/types'

function worktree(overrides: Partial<Worktree> & { id: string }): Worktree {
  return {
    repoId: 'repo',
    path: `/tmp/${overrides.id}`,
    branch: 'main',
    displayName: overrides.id,
    comment: '',
    linkedIssue: null,
    linkedPR: null,
    linkedLinearIssue: null,
    isArchived: false,
    isUnread: false,
    isPinned: false,
    sortOrder: 0,
    lastActivityAt: 0,
    ...overrides
  } as Worktree
}

describe('yunxiao fix workspace lookup', () => {
  it('recognizes native linked task references used by folder workspaces', () => {
    const index = indexFixWorktreesByWorkItem([
      worktree({
        id: 'folder:fix',
        linkedWorkItem: {
          provider: 'yunxiao',
          type: 'issue',
          number: 0,
          title: 'Fix',
          url: '',
          yunxiaoIdentifier: 'BUG-42'
        }
      })
    ])
    expect(index.get('BUG-42')?.id).toBe('folder:fix')
  })

  it('indexes a workspace by the defect serial its create stamped', () => {
    const index = indexFixWorktreesByWorkItem([
      worktree({ id: 'wt-1', linkedYunxiaoWorkItem: 'RTOH-76' }),
      worktree({ id: 'wt-2' })
    ])
    expect(index.get('RTOH-76')?.id).toBe('wt-1')
    expect(index.size).toBe(1)
  })

  it('keeps the most recently active workspace when a defect was fixed twice', () => {
    const index = indexFixWorktreesByWorkItem([
      worktree({ id: 'old', linkedYunxiaoWorkItem: 'RTOH-76', lastActivityAt: 10 }),
      worktree({ id: 'new', linkedYunxiaoWorkItem: 'RTOH-76', lastActivityAt: 20 })
    ])
    expect(index.get('RTOH-76')?.id).toBe('new')
  })

  it('ignores archived workspaces so the fix can be offered again', () => {
    const index = indexFixWorktreesByWorkItem([
      worktree({ id: 'wt-1', linkedYunxiaoWorkItem: 'RTOH-76', isArchived: true })
    ])
    expect(index.has('RTOH-76')).toBe(false)
  })
})

describe('yunxiao fix phase', () => {
  it('uses native Todo before the agent starts', () => {
    expect(summarizeFixPhase([])).toBe('todo')
    expect(summarizeFixPhase(['idle'], 'todo')).toBe('todo')
  })

  it('keeps working and monitoring agents in progress', () => {
    expect(summarizeFixPhase(['working', 'done'])).toBe('in-progress')
    expect(summarizeFixPhase(['monitoring'])).toBe('in-progress')
  })

  it.each(['waiting', 'blocked', 'permission', 'interrupted', 'failed', 'done'] as const)(
    'sends %s to review instead of declaring the fix completed',
    (state) => expect(summarizeFixPhase([state], 'in-progress')).toBe('in-review')
  )

  it('keeps attention visible when a second agent is working', () => {
    expect(summarizeFixPhase(['working', 'waiting'])).toBe('in-review')
  })

  it('preserves native status when evidence is empty, idle or unverifiable', () => {
    expect(summarizeFixPhase([], 'in-review')).toBe('in-review')
    expect(summarizeFixPhase(['idle'], 'in-progress')).toBe('in-progress')
    expect(summarizeFixPhase(['done', 'unverifiable'], 'in-progress')).toBe('in-progress')
  })

  it('requires explicit native completion for Done', () => {
    expect(summarizeFixPhase(['done'], 'in-progress')).toBe('in-review')
    expect(summarizeFixPhase([], 'completed')).toBe('completed')
    expect(summarizeFixPhase(['working'], 'completed')).toBe('completed')
  })
})
