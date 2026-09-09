// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { YunxiaoProjectTabs, YUNXIAO_PROJECT_DRAG_DELAY_MS } from './yunxiao-project-tabs'

const projects = [
  { id: 'alpha', name: 'Alpha', accountId: 'a' },
  { id: 'beta', name: 'Beta', accountId: 'a' }
]

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: HTMLElement) {
      const left = this.textContent === 'Beta' ? 120 : 0
      return {
        x: left,
        y: 0,
        left,
        right: left + 100,
        top: 0,
        bottom: 32,
        width: 100,
        height: 32,
        toJSON: () => ({})
      }
    }
  )
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

function mount() {
  const onSelect = vi.fn()
  const onReorder = vi.fn()
  render(
    <YunxiaoProjectTabs
      projects={projects}
      activeProjectKey="a:alpha"
      showOrganization={false}
      onSelect={onSelect}
      onReorder={onReorder}
    />
  )
  return { onSelect, onReorder }
}

function pointer(
  type: 'pointerDown' | 'pointerMove' | 'pointerUp',
  element: Element | Document,
  x: number
) {
  fireEvent[type](element, {
    clientX: x,
    clientY: 16,
    button: 0,
    pointerId: 1,
    pointerType: 'mouse',
    isPrimary: true
  })
}

describe('Yunxiao project tabs', () => {
  it('switches projects on a normal click without reordering', () => {
    const { onSelect, onReorder } = mount()
    fireEvent.click(screen.getByRole('tab', { name: 'Beta' }))
    expect(onSelect).toHaveBeenCalledWith('a:beta')
    expect(onReorder).not.toHaveBeenCalled()
  })

  it('supports keyboard reordering while retaining native tab selection', () => {
    const { onSelect, onReorder } = mount()
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Alpha' }), {
      key: 'ArrowRight',
      altKey: true
    })
    expect(onReorder).toHaveBeenCalledWith(['a:beta', 'a:alpha'])
    expect(onSelect).not.toHaveBeenCalled()
    expect(screen.getByRole('tab', { name: 'Alpha' }).getAttribute('aria-selected')).toBe('true')
  })

  it('does not reorder on a short press', async () => {
    const { onReorder } = mount()
    pointer('pointerDown', screen.getByRole('tab', { name: 'Alpha' }), 50)
    await act(() => vi.advanceTimersByTimeAsync(YUNXIAO_PROJECT_DRAG_DELAY_MS - 1))
    pointer('pointerUp', document, 170)
    expect(onReorder).not.toHaveBeenCalled()
  })

  it('reorders after holding and dragging without changing the active project', async () => {
    const { onSelect, onReorder } = mount()
    const alpha = screen.getByRole('tab', { name: 'Alpha' })
    pointer('pointerDown', alpha, 50)
    await act(() => vi.advanceTimersByTimeAsync(YUNXIAO_PROJECT_DRAG_DELAY_MS))
    pointer('pointerMove', document, 170)
    pointer('pointerUp', document, 170)
    fireEvent.click(alpha)
    expect(onReorder).toHaveBeenCalledWith(['a:beta', 'a:alpha'])
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('cancels a long-press drag on Escape', async () => {
    const { onReorder } = mount()
    pointer('pointerDown', screen.getByRole('tab', { name: 'Alpha' }), 50)
    await act(() => vi.advanceTimersByTimeAsync(YUNXIAO_PROJECT_DRAG_DELAY_MS))
    pointer('pointerMove', document, 170)
    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' })
    pointer('pointerUp', document, 170)
    expect(onReorder).not.toHaveBeenCalled()
  })
})
