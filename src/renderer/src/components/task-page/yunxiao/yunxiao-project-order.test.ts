// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  loadYunxiaoProjectOrder,
  orderYunxiaoProjects,
  saveYunxiaoProjectOrder
} from './yunxiao-project-order'

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('Yunxiao project order', () => {
  it('preserves saved positions, drops unavailable IDs and appends new projects', () => {
    const alpha = { id: 'alpha', name: 'Alpha', accountId: 'a' }
    const beta = { id: 'beta', name: 'Beta', accountId: 'a' }
    const gamma = { id: 'gamma', name: 'Gamma', accountId: 'b' }
    expect(
      orderYunxiaoProjects([alpha, beta, gamma], ['a:beta', 'removed', 'a:beta', 'a:alpha'])
    ).toEqual([beta, alpha, gamma])
  })

  it('persists order separately for each runtime and account scope', () => {
    saveYunxiaoProjectOrder('local/a', ['a:beta', 'a:alpha'])
    saveYunxiaoProjectOrder('remote/a', ['a:alpha', 'a:beta'])
    expect(loadYunxiaoProjectOrder('local/a')).toEqual(['a:beta', 'a:alpha'])
    expect(loadYunxiaoProjectOrder('remote/a')).toEqual(['a:alpha', 'a:beta'])
    expect(loadYunxiaoProjectOrder('local/b')).toEqual([])
  })

  it('handles malformed or unavailable device storage', () => {
    localStorage.setItem('orca.yunxiao.project-order.v1:a', '{bad')
    expect(loadYunxiaoProjectOrder('a')).toEqual([])
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })
    expect(() => saveYunxiaoProjectOrder('a', ['alpha'])).not.toThrow()
  })
})
