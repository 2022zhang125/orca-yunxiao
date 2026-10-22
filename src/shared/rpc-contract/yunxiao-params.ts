import { z } from 'zod'
import {
  OptionalFiniteNumber,
  OptionalPlainString,
  OptionalString,
  requiredString
} from './rpc-param-primitives'

export const VALID_FILTERS = ['assigned', 'created', 'all', 'done'] as const
export const VALID_CATEGORIES = ['Req', 'Task', 'Bug'] as const

export const AccountSelection = z
  .object({
    accountId: OptionalString
  })
  .optional()

export const Connect = z.object({
  organizationId: requiredString('Organization ID is required'),
  accessToken: requiredString('Personal access token is required'),
  endpoint: OptionalPlainString
})

export const SelectAccount = z.object({
  accountId: requiredString('Account ID is required')
})

export const SearchWorkItems = z.object({
  query: requiredString('Missing query'),
  limit: OptionalFiniteNumber,
  accountId: OptionalString
})

export const ListWorkItems = z
  .object({
    filter: z.enum(VALID_FILTERS).optional(),
    limit: OptionalFiniteNumber,
    accountId: OptionalString,
    projectId: OptionalString
  })
  .optional()

export const WorkItemId = z.object({
  workItemId: requiredString('Work item ID is required'),
  accountId: OptionalString
})

export const WorkItemFile = z.object({
  workItemId: requiredString('Work item ID is required'),
  fileId: requiredString('File ID is required'),
  accountId: OptionalString
})

export const CreateWorkItem = z.object({
  accountId: OptionalString,
  spaceId: requiredString('Project is required'),
  workItemTypeId: requiredString('Work item type is required'),
  title: requiredString('Title is required'),
  description: OptionalPlainString,
  assigneeUserId: OptionalString
})

export const WorkItemUpdate = z.object({
  workItemId: requiredString('Work item ID is required'),
  accountId: OptionalString,
  updates: z.object({
    title: OptionalString,
    statusId: OptionalString,
    assigneeUserId: z.union([z.string(), z.null()]).optional(),
    priority: z.union([z.string(), z.null()]).optional(),
    labels: z.array(z.string()).optional()
  })
})

export const WorkItemComment = z.object({
  workItemId: requiredString('Work item ID is required'),
  body: requiredString('Comment body is required'),
  accountId: OptionalString
})

export const WorkItemTypes = z.object({
  spaceId: requiredString('Project is required'),
  category: z.enum(VALID_CATEGORIES).optional(),
  accountId: OptionalString
})
