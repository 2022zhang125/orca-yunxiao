import { defineMethod } from '../core'
import {
  AccountSelection,
  Connect,
  CreateWorkItem,
  ListWorkItems,
  SearchWorkItems,
  SelectAccount,
  WorkItemComment,
  WorkItemFile,
  WorkItemId,
  WorkItemTypes,
  WorkItemUpdate
} from '../../../../shared/rpc-contract/yunxiao-params'

export const YUNXIAO_METHODS = [
  defineMethod({
    name: 'yunxiao.connect',
    permission: 'accounts-admin',
    params: Connect,
    handler: async (params, { runtime }) =>
      runtime.yunxiaoConnect({
        organizationId: params.organizationId.trim(),
        accessToken: params.accessToken.trim(),
        endpoint: params.endpoint?.trim() || undefined
      })
  }),
  defineMethod({
    name: 'yunxiao.disconnect',
    permission: 'accounts-admin',
    params: AccountSelection,
    handler: async (params, { runtime }) => runtime.yunxiaoDisconnect(params?.accountId)
  }),
  defineMethod({
    name: 'yunxiao.selectAccount',
    permission: 'accounts-admin',
    params: SelectAccount,
    handler: async (params, { runtime }) => runtime.yunxiaoSelectAccount(params.accountId.trim())
  }),
  defineMethod({
    name: 'yunxiao.status',
    permission: 'workspace',
    params: null,
    handler: async (_params, { runtime }) => runtime.yunxiaoStatus()
  }),
  defineMethod({
    name: 'yunxiao.testConnection',
    permission: 'workspace',
    params: AccountSelection,
    handler: async (params, { runtime }) => runtime.yunxiaoTestConnection(params?.accountId)
  }),
  defineMethod({
    name: 'yunxiao.searchWorkItems',
    permission: 'workspace',
    params: SearchWorkItems,
    handler: async (params, { runtime }) =>
      runtime.yunxiaoSearchWorkItems(params.query, params.limit, params.accountId)
  }),
  defineMethod({
    name: 'yunxiao.listWorkItems',
    permission: 'workspace',
    params: ListWorkItems,
    handler: async (params, { runtime }) =>
      runtime.yunxiaoListWorkItems(
        params?.filter,
        params?.limit,
        params?.accountId,
        params?.projectId
      )
  }),
  defineMethod({
    name: 'yunxiao.getWorkItem',
    permission: 'workspace',
    params: WorkItemId,
    handler: async (params, { runtime }) =>
      runtime.yunxiaoGetWorkItem(params.workItemId.trim(), params.accountId)
  }),
  defineMethod({
    name: 'yunxiao.getWorkItemFile',
    permission: 'workspace',
    params: WorkItemFile,
    handler: async (params, { runtime }) =>
      runtime.yunxiaoGetWorkItemFile(
        params.workItemId.trim(),
        params.fileId.trim(),
        params.accountId
      )
  }),
  defineMethod({
    name: 'yunxiao.createWorkItem',
    permission: 'workspace',
    params: CreateWorkItem,
    handler: async (params, { runtime }) =>
      runtime.yunxiaoCreateWorkItem({
        accountId: params.accountId,
        spaceId: params.spaceId.trim(),
        workItemTypeId: params.workItemTypeId.trim(),
        title: params.title.trim(),
        description: params.description?.trim() || undefined,
        assigneeUserId: params.assigneeUserId
      })
  }),
  defineMethod({
    name: 'yunxiao.updateWorkItem',
    permission: 'workspace',
    params: WorkItemUpdate,
    handler: async (params, { runtime }) =>
      runtime.yunxiaoUpdateWorkItem(params.workItemId.trim(), params.updates, params.accountId)
  }),
  defineMethod({
    name: 'yunxiao.addWorkItemComment',
    permission: 'workspace',
    params: WorkItemComment,
    handler: async (params, { runtime }) =>
      runtime.yunxiaoAddWorkItemComment(
        params.workItemId.trim(),
        params.body.trim(),
        params.accountId
      )
  }),
  defineMethod({
    name: 'yunxiao.workItemComments',
    permission: 'workspace',
    params: WorkItemId,
    handler: async (params, { runtime }) =>
      runtime.yunxiaoWorkItemComments(params.workItemId.trim(), params.accountId)
  }),
  defineMethod({
    name: 'yunxiao.listProjects',
    permission: 'workspace',
    params: AccountSelection,
    handler: async (params, { runtime }) => runtime.yunxiaoListProjects(params?.accountId)
  }),
  defineMethod({
    name: 'yunxiao.listWorkItemTypes',
    permission: 'workspace',
    params: WorkItemTypes,
    handler: async (params, { runtime }) =>
      runtime.yunxiaoListWorkItemTypes(params.spaceId.trim(), params.category, params.accountId)
  })
]
