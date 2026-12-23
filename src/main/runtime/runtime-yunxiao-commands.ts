import type {
  YunxiaoAccountSelection,
  YunxiaoConnectArgs,
  YunxiaoCreateWorkItemArgs,
  YunxiaoWorkItemCategory,
  YunxiaoWorkItemFilter,
  YunxiaoWorkItemUpdate
} from '../../shared/yunxiao-types'
import {
  connect as connectYunxiao,
  disconnect as disconnectYunxiao,
  getStatus as getYunxiaoStatus,
  selectAccount as selectYunxiaoAccount,
  testConnection as testYunxiaoConnection
} from '../yunxiao/client'
import {
  getWorkItem as getYunxiaoWorkItem,
  getWorkItemComments as getYunxiaoWorkItemComments,
  getWorkItemFile as getYunxiaoWorkItemFile,
  listWorkItems as listYunxiaoWorkItems,
  searchWorkItems as searchYunxiaoWorkItems
} from '../yunxiao/work-items'
import {
  addWorkItemComment as addYunxiaoWorkItemComment,
  createWorkItem as createYunxiaoWorkItem,
  updateWorkItem as updateYunxiaoWorkItem
} from '../yunxiao/work-item-mutations'
import {
  listProjects as listYunxiaoProjects,
  listWorkItemTypes as listYunxiaoWorkItemTypes
} from '../yunxiao/projects'

export class RuntimeYunxiaoCommands {
  yunxiaoConnect(args: YunxiaoConnectArgs): ReturnType<typeof connectYunxiao> {
    return connectYunxiao(args)
  }

  async yunxiaoDisconnect(accountId?: string): Promise<{ ok: true }> {
    await disconnectYunxiao(accountId)
    return { ok: true }
  }

  yunxiaoSelectAccount(accountId: YunxiaoAccountSelection): ReturnType<typeof getYunxiaoStatus> {
    return selectYunxiaoAccount(accountId)
  }

  yunxiaoStatus(): ReturnType<typeof getYunxiaoStatus> {
    return getYunxiaoStatus()
  }

  yunxiaoTestConnection(accountId?: string): ReturnType<typeof testYunxiaoConnection> {
    return testYunxiaoConnection(accountId)
  }

  yunxiaoSearchWorkItems(
    query: string,
    limit = 30,
    accountId?: YunxiaoAccountSelection
  ): ReturnType<typeof searchYunxiaoWorkItems> {
    return searchYunxiaoWorkItems(query, Math.min(Math.max(1, limit), 100), accountId)
  }

  yunxiaoListWorkItems(
    filter?: YunxiaoWorkItemFilter,
    limit = 30,
    accountId?: YunxiaoAccountSelection,
    projectId?: string
  ): ReturnType<typeof listYunxiaoWorkItems> {
    return listYunxiaoWorkItems(filter, Math.min(Math.max(1, limit), 100), accountId, projectId)
  }

  yunxiaoGetWorkItem(
    workItemId: string,
    accountId?: string
  ): ReturnType<typeof getYunxiaoWorkItem> {
    return getYunxiaoWorkItem(workItemId, accountId)
  }

  yunxiaoGetWorkItemFile(
    workItemId: string,
    fileId: string,
    accountId?: string
  ): ReturnType<typeof getYunxiaoWorkItemFile> {
    return getYunxiaoWorkItemFile(workItemId, fileId, accountId)
  }

  yunxiaoCreateWorkItem(args: YunxiaoCreateWorkItemArgs): ReturnType<typeof createYunxiaoWorkItem> {
    return createYunxiaoWorkItem(args)
  }

  yunxiaoUpdateWorkItem(
    workItemId: string,
    updates: YunxiaoWorkItemUpdate,
    accountId?: string
  ): ReturnType<typeof updateYunxiaoWorkItem> {
    return updateYunxiaoWorkItem(workItemId, updates, accountId)
  }

  yunxiaoAddWorkItemComment(
    workItemId: string,
    body: string,
    accountId?: string
  ): ReturnType<typeof addYunxiaoWorkItemComment> {
    return addYunxiaoWorkItemComment(workItemId, body, accountId)
  }

  yunxiaoWorkItemComments(
    workItemId: string,
    accountId?: string
  ): ReturnType<typeof getYunxiaoWorkItemComments> {
    return getYunxiaoWorkItemComments(workItemId, accountId)
  }

  yunxiaoListProjects(accountId?: YunxiaoAccountSelection): ReturnType<typeof listYunxiaoProjects> {
    return listYunxiaoProjects(accountId)
  }

  yunxiaoListWorkItemTypes(
    spaceId: string,
    category?: YunxiaoWorkItemCategory,
    accountId?: string
  ): ReturnType<typeof listYunxiaoWorkItemTypes> {
    return listYunxiaoWorkItemTypes(spaceId, category, accountId)
  }
}
