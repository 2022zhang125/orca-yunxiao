// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ComponentProps } from 'react'
import type { AgentDotState } from '@/components/agent/status/AgentStateDot'
import { TooltipProvider } from '@/components/ui/tooltip'
import { YunxiaoWorkItemRow } from './task-page-yunxiao-work-item-row'

const mocks = vi.hoisted(() => ({
  states: [] as AgentDotState[],
  workspaceStatus: 'completed'
}))
vi.mock('../../../cli/selectors', () => ({
  useWorktreeById: () => ({
    id: 'fix-1',
    instanceId: 'instance-1',
    workspaceStatus: mocks.workspaceStatus
  })
}))
vi.mock('@/components/sidebar/workspace-card/activity/useWorktreeAgentRows', () => ({
  useWorktreeAgentRows: () => mocks.states
}))
vi.mock('@/components/sidebar/workspace-card/activity/worktree-card-agent-summary', () => ({
  getAgentDotState: (state: AgentDotState) => state
}))
vi.mock('@/components/task-page-yunxiao-work-item-detail', () => ({
  TaskPageYunxiaoWorkItemDetail: () => null
}))
vi.mock('@/components/task-page-yunxiao-work-item-row-actions', () => ({
  YunxiaoWorkItemRowActions: () => null
}))

function props(): ComponentProps<typeof YunxiaoWorkItemRow> {
  return {
    workItem: {
      id: 'bug-1',
      serialNumber: 'BUG-1',
      title: 'Fix login',
      url: '',
      project: { id: 'project-1', name: 'Project' },
      workItemType: { id: 'bug', name: 'Bug', category: 'Bug' },
      status: { id: 'closed', name: 'Bug closed', stage: 'done' },
      labels: [],
      createdAt: '2026-09-16T00:00:00Z',
      updatedAt: '2026-09-16T00:00:00Z'
    },
    formatUpdatedAt: () => 'Today',
    onFixWorkItem: vi.fn(),
    selected: false,
    showOrganizationContext: false,
    expanded: false,
    onToggleExpanded: vi.fn(),
    loadDetail: vi.fn(),
    resolveAttachment: vi.fn(),
    checked: false,
    onToggleChecked: vi.fn(),
    fixWorktreeId: 'fix-1',
    onViewFixWorkspace: vi.fn()
  }
}

beforeEach(() => {
  mocks.workspaceStatus = 'completed'
  mocks.states = ['working']
})
afterEach(cleanup)

describe('task row agent status is separate from Bug and workspace status', () => {
  it('keeps a working agent In progress even when the Bug and workspace are marked Done', () => {
    const { container, rerender } = render(
      <TooltipProvider>
        <YunxiaoWorkItemRow {...props()} />
      </TooltipProvider>
    )
    expect(container.querySelector('[data-fix-phase]')?.getAttribute('data-fix-phase')).toBe(
      'in-progress'
    )
    expect(screen.getAllByText('Bug closed').length).toBeGreaterThan(0)
    mocks.workspaceStatus = 'in-review'
    const next = props()
    next.workItem.status = { id: 'open', name: 'Bug open', stage: 'todo' }
    rerender(
      <TooltipProvider>
        <YunxiaoWorkItemRow {...next} />
      </TooltipProvider>
    )
    expect(container.querySelector('[data-fix-phase]')?.getAttribute('data-fix-phase')).toBe(
      'in-progress'
    )
    expect(screen.getAllByText('Bug open').length).toBeGreaterThan(0)
  })

  it('shows Agent Done when the native agent finishes even if the Bug remains open', () => {
    mocks.states = ['done']
    mocks.workspaceStatus = 'in-progress'
    const next = props()
    next.workItem.status = { id: 'open', name: 'Bug open', stage: 'todo' }
    const { container } = render(
      <TooltipProvider>
        <YunxiaoWorkItemRow {...next} />
      </TooltipProvider>
    )
    expect(container.querySelector('[data-fix-phase]')?.getAttribute('data-fix-phase')).toBe(
      'completed'
    )
    expect(screen.getAllByText('Bug open').length).toBeGreaterThan(0)
    expect(container.querySelector('[data-fix-phase]')?.textContent).toContain('Agent')
  })
})
