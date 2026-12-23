import { isYunxiaoRecord } from './yunxiao-record'
import { CredentialDecryptionError } from '../credentials/integration-credential-file'
import {
  deleteToken,
  getAccountFile,
  getAccountId,
  getCredentialError,
  accountsWithTokens,
  normalizeYunxiaoEndpoint,
  readToken,
  saveToken,
  updateAccountFile
} from './account-store'
import { acquire, release, requestWithToken, yunxiaoRequest } from './request'
import type { YunxiaoClientForAccount } from './request'
import type {
  YunxiaoAccount,
  YunxiaoAccountSelection,
  YunxiaoConnectArgs,
  YunxiaoConnectionStatus,
  YunxiaoOrganization,
  YunxiaoViewer
} from '../../shared/yunxiao-types'

export { acquire, release, yunxiaoRequest, isAuthError, YunxiaoApiError } from './request'
export type { YunxiaoClientForAccount } from './request'
export { normalizeYunxiaoEndpoint } from './account-store'

function accountToViewer(account: YunxiaoAccount | null): YunxiaoViewer | null {
  if (!account) {
    return null
  }
  return {
    userId: account.userId,
    displayName: account.displayName,
    email: account.email ?? null,
    organizationId: account.organizationId,
    organizationName: account.organizationName
  }
}

function toViewer(
  data: unknown,
  organizationId: string,
  organizationName: string
): YunxiaoViewer | null {
  if (!isYunxiaoRecord(data)) {
    return null
  }
  const user = isYunxiaoRecord(data.user) ? data.user : data
  const userId = user.id ?? user.userId
  if (typeof userId !== 'string' || !userId) {
    return null
  }
  const name = user.name ?? user.nickName
  return {
    userId,
    displayName: typeof name === 'string' ? name : userId,
    email: typeof user.email === 'string' ? user.email : null,
    organizationId,
    organizationName
  }
}

function normalizeOrganizations(data: unknown): YunxiaoOrganization[] {
  const list = Array.isArray(data)
    ? data
    : isYunxiaoRecord(data) && Array.isArray(data.result)
      ? data.result
      : []
  return list.flatMap((record: unknown) => {
    if (!isYunxiaoRecord(record)) {
      return []
    }
    const id = typeof record.id === 'string' ? record.id : String(record.id ?? '')
    if (!id) {
      return []
    }
    return [{ id, name: typeof record.name === 'string' ? record.name : id }]
  })
}

/** Lists the organizations the token can reach, so Connect can label the account. */
export async function listOrganizations(
  endpoint: string,
  accessToken: string
): Promise<YunxiaoOrganization[]> {
  return normalizeOrganizations(
    await requestWithToken(endpoint, accessToken, '/oapi/v1/platform/organizations')
  )
}

export async function getClients(
  selection?: YunxiaoAccountSelection | null
): Promise<YunxiaoClientForAccount[]> {
  const file = await getAccountFile()
  const selected = selection ?? file.selectedAccountId ?? file.activeAccountId
  const isAllSelection = selected === 'all'
  const accounts = isAllSelection
    ? file.accounts
    : file.accounts.filter((account) => account.id === (selected ?? file.activeAccountId))

  const clients: YunxiaoClientForAccount[] = []
  for (const account of accounts) {
    let token: string | null
    try {
      token = await readToken(account.id)
    } catch (error) {
      // Why: under an 'all' selection one un-decryptable account must not
      // collapse reads for the healthy ones. readToken already recorded the
      // per-account credentialError for getStatus to surface.
      if (isAllSelection && error instanceof CredentialDecryptionError) {
        continue
      }
      throw error
    }
    if (token) {
      clients.push({ account, accessToken: token })
    }
  }
  return clients
}

export async function getStatus(): Promise<YunxiaoConnectionStatus> {
  const file = await getAccountFile()
  const accounts = await accountsWithTokens(file.accounts)
  const activeAccount =
    accounts.find((account) => account.id === file.activeAccountId) ?? accounts[0] ?? null
  const credentialError = accounts
    .map((account) => getCredentialError(account.id))
    .find((message) => message !== undefined)
  return {
    connected: accounts.length > 0,
    viewer: accountToViewer(activeAccount),
    accounts,
    activeAccountId: activeAccount?.id ?? null,
    selectedAccountId: file.selectedAccountId ?? activeAccount?.id ?? null,
    ...(credentialError ? { credentialError } : {})
  }
}

export async function connect(
  args: YunxiaoConnectArgs
): Promise<{ ok: true; viewer: YunxiaoViewer } | { ok: false; error: string }> {
  let endpoint: string
  try {
    endpoint = normalizeYunxiaoEndpoint(args.endpoint)
  } catch {
    return { ok: false, error: 'Enter a valid 云效 OpenAPI endpoint.' }
  }

  const organizationId = args.organizationId.trim()
  const accessToken = args.accessToken.trim()
  if (!organizationId) {
    return { ok: false, error: 'Organization ID is required.' }
  }
  if (!accessToken) {
    return { ok: false, error: 'Personal access token is required.' }
  }

  await acquire()
  try {
    const organizations = await listOrganizations(endpoint, accessToken).catch(() => [])
    const organizationName =
      organizations.find((organization) => organization.id === organizationId)?.name ??
      organizationId
    const viewer = toViewer(
      await requestWithToken(endpoint, accessToken, '/oapi/v1/platform/user'),
      organizationId,
      organizationName
    )
    if (!viewer) {
      return { ok: false, error: 'Could not read the 云效 user for this token.' }
    }
    const id = getAccountId(endpoint, organizationId, viewer.userId)
    await updateAccountFile(async (file) => {
      await saveToken(id, accessToken)
      return {
        version: 1,
        activeAccountId: id,
        selectedAccountId: id,
        accounts: [
          {
            id,
            endpoint,
            organizationId,
            organizationName,
            userId: viewer.userId,
            displayName: viewer.displayName,
            email: viewer.email
          },
          ...file.accounts.filter((entry) => entry.id !== id)
        ]
      }
    })
    return { ok: true, viewer }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Connection failed.' }
  } finally {
    release()
  }
}

export function disconnect(accountId?: string): Promise<void> {
  return updateAccountFile(async (file) => {
    const ids = accountId ? [accountId] : file.accounts.map((account) => account.id)
    for (const id of ids) {
      await deleteToken(id)
    }
    return { ...file, accounts: file.accounts.filter((account) => !ids.includes(account.id)) }
  })
}

export async function selectAccount(
  accountId: YunxiaoAccountSelection
): Promise<YunxiaoConnectionStatus> {
  await updateAccountFile((file) => {
    if (accountId !== 'all' && !file.accounts.some((account) => account.id === accountId)) {
      return file
    }
    return {
      ...file,
      activeAccountId: accountId === 'all' ? file.activeAccountId : accountId,
      selectedAccountId: accountId
    }
  })
  return getStatus()
}

export async function testConnection(
  accountId?: string
): Promise<{ ok: true; viewer: YunxiaoViewer } | { ok: false; error: string }> {
  let client: YunxiaoClientForAccount | undefined
  try {
    client = (await getClients(accountId))[0]
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Connection failed.' }
  }
  if (!client) {
    return { ok: false, error: 'Not connected to 云效.' }
  }
  await acquire()
  try {
    const viewer = toViewer(
      await yunxiaoRequest(client, '/oapi/v1/platform/user'),
      client.account.organizationId,
      client.account.organizationName
    )
    return viewer
      ? { ok: true, viewer }
      : { ok: false, error: 'Could not read the 云效 user for this token.' }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Connection failed.' }
  } finally {
    release()
  }
}
