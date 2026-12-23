import { useEffect } from 'react'

import { useYunxiaoConnectionRefresh } from '@/runtime/hosts/observations/use-integration-provider-status-refresh'
import { installBackgroundPollInterval } from '@/lib/background-poll-interval'
import {
  createYunxiaoChangePoll,
  YUNXIAO_CHANGE_POLL_INTERVAL_MS
} from '@/lib/yunxiao-work-item-change-poll'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { appStoreActions } from '@/store/actions'

export function YunxiaoWorkItemChangePoller(): null {
  useYunxiaoConnectionRefresh()
  const watching = useAppStoreKey('yunxiaoStatus', (status) => status.connected)
  const environmentId = useAppStoreKey('yunxiaoEnvironmentId')
  const { listYunxiaoWorkItems, invalidateYunxiaoWorkItemLists } = appStoreActions
  useEffect(() => {
    if (!watching) {
      return
    }
    const poll = createYunxiaoChangePoll({
      invalidate: () => invalidateYunxiaoWorkItemLists(),
      read: (filter, limit) => listYunxiaoWorkItems(filter, limit)
    })
    return installBackgroundPollInterval({
      run: poll,
      intervalMs: YUNXIAO_CHANGE_POLL_INTERVAL_MS
    })
  }, [invalidateYunxiaoWorkItemLists, listYunxiaoWorkItems, watching, environmentId])

  return null
}
