import { writeOwnerOnlyFileDurable } from '../filesystem/owner-only-durable-file-write'
import { createHash } from 'node:crypto'
import { mkdir, readFile, stat, rm } from 'node:fs/promises'
import { isYunxiaoRecord } from './yunxiao-record'
import { homedir } from 'node:os'
import { join } from 'node:path'
import {
  CredentialDecryptionError,
  readStoredCredentialToken,
  writeEncryptedCredential
} from '../credentials/integration-credential-file'
import {
  YUNXIAO_DEFAULT_ENDPOINT,
  type YunxiaoAccount,
  type YunxiaoAccountSelection
} from '../../shared/yunxiao-types'

export type YunxiaoAccountFile = {
  version: 1
  activeAccountId: string | null
  selectedAccountId: YunxiaoAccountSelection | null
  accounts: YunxiaoAccount[]
}

let accountFile: Promise<YunxiaoAccountFile> | undefined
let writes = Promise.resolve()
const cachedTokens = new Map<string, string>()
// Why: decrypt failures are recorded per account so getStatus can explain
// failing reads without re-touching the keychain on every status poll.
const credentialErrors = new Map<string, string>()

function getOrcaDir(): string {
  return join(homedir(), '.orca')
}

function getAccountFilePath(): string {
  return join(getOrcaDir(), 'yunxiao-accounts.json')
}

function getTokenDir(): string {
  return join(getOrcaDir(), 'yunxiao-tokens')
}

function getTokenPath(accountId: string): string {
  return join(getTokenDir(), `${Buffer.from(accountId).toString('base64url')}.enc`)
}

function emptyAccountFile(): YunxiaoAccountFile {
  return { version: 1, activeAccountId: null, selectedAccountId: null, accounts: [] }
}

async function hasStoredToken(accountId: string): Promise<boolean> {
  if (cachedTokens.has(accountId)) {
    return true
  }
  try {
    return (await stat(getTokenPath(accountId))).size > 0
  } catch {
    return false
  }
}

export function getCredentialError(accountId: string): string | undefined {
  return credentialErrors.get(accountId)
}

function normalizeAccount(record: unknown): YunxiaoAccount | null {
  if (!isYunxiaoRecord(record)) {
    return null
  }
  if (
    typeof record.id !== 'string' ||
    typeof record.organizationId !== 'string' ||
    typeof record.userId !== 'string'
  ) {
    return null
  }
  return {
    id: record.id,
    endpoint: typeof record.endpoint === 'string' ? record.endpoint : YUNXIAO_DEFAULT_ENDPOINT,
    organizationId: record.organizationId,
    organizationName:
      typeof record.organizationName === 'string' ? record.organizationName : record.organizationId,
    userId: record.userId,
    displayName: typeof record.displayName === 'string' ? record.displayName : record.userId,
    email: typeof record.email === 'string' ? record.email : null
  }
}

export async function accountsWithTokens(accounts: YunxiaoAccount[]): Promise<YunxiaoAccount[]> {
  const result: YunxiaoAccount[] = []
  for (const account of accounts) {
    if (await hasStoredToken(account.id)) {
      result.push(account)
    }
  }
  return result
}

async function readAccountFileFromDisk(): Promise<YunxiaoAccountFile> {
  try {
    const parsed: unknown = JSON.parse(await readFile(getAccountFilePath(), 'utf8'))
    if (!isYunxiaoRecord(parsed) || !Array.isArray(parsed.accounts)) {
      return emptyAccountFile()
    }
    const accounts = await accountsWithTokens(
      parsed.accounts.map(normalizeAccount).filter((account) => account !== null)
    )
    return {
      version: 1,
      ...resolveSelection(accounts, parsed.activeAccountId, parsed.selectedAccountId),
      accounts
    }
  } catch {
    return emptyAccountFile()
  }
}

function resolveSelection(
  accounts: readonly YunxiaoAccount[],
  activeCandidate: unknown,
  selectedCandidate: unknown
): { activeAccountId: string | null; selectedAccountId: YunxiaoAccountSelection | null } {
  const activeAccountId =
    typeof activeCandidate === 'string' && accounts.some((entry) => entry.id === activeCandidate)
      ? activeCandidate
      : (accounts[0]?.id ?? null)
  const selectedAccountId =
    selectedCandidate === 'all' ||
    (typeof selectedCandidate === 'string' &&
      accounts.some((entry) => entry.id === selectedCandidate))
      ? selectedCandidate
      : activeAccountId
  return { activeAccountId, selectedAccountId }
}

export function getAccountFile(): Promise<YunxiaoAccountFile> {
  return (accountFile ??= readAccountFileFromDisk())
}

// Keep each token change and account selection in the same write queue.
export function updateAccountFile(
  change: (file: YunxiaoAccountFile) => Promise<YunxiaoAccountFile> | YunxiaoAccountFile
): Promise<void> {
  const write = writes.then(async () => {
    const current = await getAccountFile()
    const file = await change(current)
    if (file === current) {
      return
    }
    const accounts = await accountsWithTokens(file.accounts)
    const next: YunxiaoAccountFile = {
      version: 1,
      ...resolveSelection(accounts, file.activeAccountId, file.selectedAccountId),
      accounts
    }
    await writeOwnerOnlyFileDurable(getAccountFilePath(), JSON.stringify(next, null, 2))
    accountFile = Promise.resolve(next)
  })
  writes = write.catch(() => {})
  return write
}

export async function readToken(accountId: string): Promise<string | null> {
  const cached = cachedTokens.get(accountId)
  if (cached !== undefined) {
    return cached
  }
  const path = getTokenPath(accountId)
  try {
    const raw = await readFile(path)
    const token = await readStoredCredentialToken('Yunxiao', raw)
    if (token) {
      cachedTokens.set(accountId, token)
    }
    credentialErrors.delete(accountId)
    return token
  } catch (error) {
    if (error instanceof CredentialDecryptionError) {
      credentialErrors.set(accountId, error.message)
      throw error
    }
    return null
  }
}

export async function saveToken(accountId: string, accessToken: string): Promise<void> {
  await mkdir(getTokenDir(), { recursive: true, mode: 0o700 })
  await writeEncryptedCredential('Yunxiao', getTokenPath(accountId), accessToken)
  cachedTokens.set(accountId, accessToken)
  credentialErrors.delete(accountId)
}

export async function deleteToken(accountId: string): Promise<void> {
  await rm(getTokenPath(accountId), { force: true })
  cachedTokens.delete(accountId)
  credentialErrors.delete(accountId)
}

export function normalizeYunxiaoEndpoint(endpoint: string | null | undefined): string {
  const trimmed = endpoint?.trim()
  if (!trimmed) {
    return YUNXIAO_DEFAULT_ENDPOINT
  }
  const withProtocol = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  const url = new URL(withProtocol)
  url.pathname = url.pathname.replace(/\/+$/, '')
  url.search = ''
  url.hash = ''
  return url.toString().replace(/\/$/, '')
}

export function getAccountId(endpoint: string, organizationId: string, userId: string): string {
  return createHash('sha256')
    .update(`${endpoint}\n${organizationId}\n${userId}`)
    .digest('base64url')
    .slice(0, 24)
}
