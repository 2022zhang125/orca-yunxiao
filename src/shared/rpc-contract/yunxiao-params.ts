import { lazyZodSchema } from '../schema/lazy-zod-schema'
import { z } from 'zod'
import {
  OptionalFiniteNumber,
  OptionalPlainString,
  OptionalString,
  requiredString
} from './rpc-param-primitives'

export const VALID_FILTERS = ['assigned', 'created', 'all', 'done'] as const
export const VALID_CATEGORIES = ['Req', 'Task', 'Bug'] as const

export const AccountSelection = lazyZodSchema(() =>
  z
    .object({
      accountId: OptionalString
    })
    .optional()
)

export const Connect = lazyZodSchema(() =>
  z.object({
    organizationId: requiredString('Organization ID is required'),
    accessToken: requiredString('Personal access token is required'),
    endpoint: OptionalPlainString
  })
)

export const SelectAccount = lazyZodSchema(() =>
  z.object({
    accountId: requiredString('Account ID is required')
  })
)

export const SearchWorkItems = lazyZodSchema(() =>
  z.object({
    query: requiredString('Missing query'),
    limit: OptionalFiniteNumber,
    accountId: OptionalString
  })
)

export const ListWorkItems = lazyZodSchema(() =>
  z
    .object({
      filter: z.enum(VALID_FILTERS).optional(),
      limit: OptionalFiniteNumber,
      accountId: OptionalString,
      projectId: OptionalString
    })
    .optional()
)

export const WorkItemId = lazyZodSchema(() =>
  z.object({
    workItemId: requiredString('Work item ID is required'),
    accountId: OptionalString
  })
)

export const WorkItemFile = lazyZodSchema(() =>
  z.object({
    workItemId: requiredString('Work item ID is required'),
    fileId: requiredString('File ID is required'),
    accountId: OptionalString
  })
)

export const CreateWorkItem = lazyZodSchema(() =>
  z.object({
    accountId: OptionalString,
    spaceId: requiredString('Project is required'),
    workItemTypeId: requiredString('Work item type is required'),
    title: requiredString('Title is required'),
    description: OptionalPlainString,
    assigneeUserId: OptionalString
  })
)

export const WorkItemUpdate = lazyZodSchema(() =>
  z.object({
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
)

export const WorkItemComment = lazyZodSchema(() =>
  z.object({
    workItemId: requiredString('Work item ID is required'),
    body: requiredString('Comment body is required'),
    accountId: OptionalString
  })
)

export const WorkItemTypes = lazyZodSchema(() =>
  z.object({
    spaceId: requiredString('Project is required'),
    category: z.enum(VALID_CATEGORIES).optional(),
    accountId: OptionalString
  })
)
