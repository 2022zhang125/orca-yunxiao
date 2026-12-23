import type { AppState } from '../types'
import type {
  YunxiaoAccountSelection,
  YunxiaoConnectionStatus,
  YunxiaoViewer
} from '../../../../shared/yunxiao-types'
import {
  yunxiaoConnect,
  yunxiaoDisconnect,
  yunxiaoSelectAccount,
  yunxiaoStatus,
  yunxiaoTestConnection
} from '@/runtime/runtime-yunxiao-client'
import { getEnvironmentRuntimeContextKey } from '@/runtime/hosts/observations/provider-runtime-context'
import { runtimeTargetForOwnerEnvironment } from '@/runtime/rpc/targets/runtime-client-target'
import { translate } from '@/i18n/i18n'
import {
  beginYunxiaoMutation,
  beginYunxiaoStatusRead,
  currentYunxiaoMutationGeneration,
  getSelectedAccountId,
  isCurrentYunxiaoMutation,
  isCurrentYunxiaoRuntimeContext,
  isCurrentYunxiaoStatusRead
} from './yunxiao-read-scope'

type ConnectResult = { ok: true; viewer: YunxiaoViewer } | { ok: false; error: string }

type StoreApi = {
  set: (partial: Partial<AppState>) => void
  get: () => AppState
  clearInflight: () => void
}

const DISCONNECTED: YunxiaoConnectionStatus = { connected: false, viewer: null }

function statusChanged(prev: YunxiaoConnectionStatus, next: YunxiaoConnectionStatus): boolean {
  return (
    prev.connected !== next.connected ||
    prev.credentialError !== next.credentialError ||
    prev.viewer?.userId !== next.viewer?.userId ||
    getSelectedAccountId(prev) !== getSelectedAccountId(next) ||
    (prev.accounts?.length ?? 0) !== (next.accounts?.length ?? 0)
  )
}

export function createYunxiaoConnectionActions({ set, get, clearInflight }: StoreApi): {
  checkYunxiaoConnection: (environmentId?: string | null) => Promise<void>
  connectYunxiao: (args: {
    organizationId: string
    accessToken: string
    endpoint?: string
  }) => Promise<ConnectResult>
  testYunxiaoConnection: (accountId?: string | null) => Promise<ConnectResult>
  selectYunxiaoAccount: (accountId: YunxiaoAccountSelection) => Promise<void>
  disconnectYunxiao: (accountId?: string | null) => Promise<void>
} {
  const settleStatus = (status: YunxiaoConnectionStatus, contextKey: string): void => {
    if (statusChanged(get().yunxiaoStatus, status)) {
      set({
        yunxiaoStatus: status,
        yunxiaoStatusChecked: true,
        yunxiaoStatusContextKey: contextKey
      })
    } else if (!get().yunxiaoStatusChecked || get().yunxiaoStatusContextKey !== contextKey) {
      set({ yunxiaoStatusChecked: true, yunxiaoStatusContextKey: contextKey })
    }
  }

  return {
    checkYunxiaoConnection: async (environmentId = get().yunxiaoEnvironmentId) => {
      const target = runtimeTargetForOwnerEnvironment(environmentId)
      const contextKey = getEnvironmentRuntimeContextKey(environmentId)
      const statusRead = beginYunxiaoStatusRead()
      const mutation = currentYunxiaoMutationGeneration()
      if (get().yunxiaoStatusContextKey !== contextKey) {
        clearInflight()
        set({
          yunxiaoEnvironmentId: environmentId,
          yunxiaoStatus: DISCONNECTED,
          yunxiaoStatusChecked: false,
          yunxiaoStatusContextKey: contextKey,
          yunxiaoWorkItemCache: {},
          yunxiaoSearchCache: {}
        })
      }
      const stale = (): boolean =>
        !isCurrentYunxiaoMutation(mutation) ||
        !isCurrentYunxiaoStatusRead(statusRead) ||
        !isCurrentYunxiaoRuntimeContext(contextKey, get().yunxiaoEnvironmentId)
      try {
        const status = await yunxiaoStatus(target)
        if (!stale()) {
          settleStatus(status, contextKey)
        }
      } catch {
        if (!stale()) {
          settleStatus(
            get().yunxiaoStatus.connected ? DISCONNECTED : get().yunxiaoStatus,
            contextKey
          )
        }
      }
    },

    connectYunxiao: async (args) => {
      const generation = beginYunxiaoMutation()
      const environmentId = get().yunxiaoEnvironmentId
      const target = runtimeTargetForOwnerEnvironment(environmentId)
      const contextKey = getEnvironmentRuntimeContextKey(environmentId)
      try {
        const result = await yunxiaoConnect(target, args)
        if (!result.ok) {
          return result
        }
        if (
          !isCurrentYunxiaoMutation(generation) ||
          !isCurrentYunxiaoRuntimeContext(contextKey, get().yunxiaoEnvironmentId)
        ) {
          return {
            ok: false as const,
            error: translate(
              'auto.store.slices.yunxiao.connection_superseded',
              'Yunxiao connection was superseded by a newer request.'
            )
          }
        }
        set({
          yunxiaoStatus: { connected: true, viewer: result.viewer },
          yunxiaoStatusChecked: true,
          yunxiaoStatusContextKey: contextKey
        })
        void get().checkYunxiaoConnection()
        return result
      } catch (error) {
        return {
          ok: false as const,
          error: error instanceof Error ? error.message : 'Connection failed'
        }
      }
    },

    testYunxiaoConnection: async (accountId) => {
      const generation = beginYunxiaoMutation()
      const environmentId = get().yunxiaoEnvironmentId
      const target = runtimeTargetForOwnerEnvironment(environmentId)
      const contextKey = getEnvironmentRuntimeContextKey(environmentId)
      try {
        const result = await yunxiaoTestConnection(target, accountId)
        if (
          !isCurrentYunxiaoMutation(generation) ||
          !isCurrentYunxiaoRuntimeContext(contextKey, get().yunxiaoEnvironmentId)
        ) {
          return result
        }
        const status = await yunxiaoStatus(target)
        if (
          isCurrentYunxiaoMutation(generation) &&
          isCurrentYunxiaoRuntimeContext(contextKey, get().yunxiaoEnvironmentId)
        ) {
          set({
            yunxiaoStatus: status,
            yunxiaoStatusChecked: true,
            yunxiaoStatusContextKey: contextKey
          })
        }
        return result
      } catch (error) {
        return { ok: false as const, error: error instanceof Error ? error.message : 'Test failed' }
      }
    },

    selectYunxiaoAccount: async (accountId) => {
      const generation = beginYunxiaoMutation()
      const environmentId = get().yunxiaoEnvironmentId
      const target = runtimeTargetForOwnerEnvironment(environmentId)
      const contextKey = getEnvironmentRuntimeContextKey(environmentId)
      const status = await yunxiaoSelectAccount(target, accountId)
      if (
        !isCurrentYunxiaoMutation(generation) ||
        !isCurrentYunxiaoRuntimeContext(contextKey, get().yunxiaoEnvironmentId)
      ) {
        return
      }
      clearInflight()
      set({
        yunxiaoStatus: status,
        yunxiaoWorkItemCache: {},
        yunxiaoSearchCache: {},
        yunxiaoStatusChecked: true,
        yunxiaoStatusContextKey: contextKey
      })
    },

    disconnectYunxiao: async (accountId) => {
      const generation = beginYunxiaoMutation()
      const environmentId = get().yunxiaoEnvironmentId
      const target = runtimeTargetForOwnerEnvironment(environmentId)
      const contextKey = getEnvironmentRuntimeContextKey(environmentId)
      const stale = (): boolean =>
        !isCurrentYunxiaoMutation(generation) ||
        !isCurrentYunxiaoRuntimeContext(contextKey, get().yunxiaoEnvironmentId)
      await yunxiaoDisconnect(target, accountId)
      if (stale()) {
        return
      }
      clearInflight()
      const status = await yunxiaoStatus(target)
      if (stale()) {
        return
      }
      set({
        yunxiaoStatus: status.connected ? status : DISCONNECTED,
        yunxiaoWorkItemCache: {},
        yunxiaoSearchCache: {},
        yunxiaoStatusChecked: true,
        yunxiaoStatusContextKey: contextKey
      })
    }
  }
}
