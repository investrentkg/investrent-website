export const UPSTREAM_TIMEOUT_MS: number
export const DEFAULT_BACKUP_API_URL: string
export function isUnavailableStatus(status: number): boolean
export function assertUpstreamAvailable(response: Response): Response
export function handleApiFetchError(
  error: unknown,
  vercelEnv: string | undefined,
  warn?: (message: string) => void,
): null

export interface FetchWithFailoverOptions {
  fetchImpl?: typeof fetch
  timeoutMs?: number
  mainApiUrl?: string
  backupApiUrl?: string
}

export function fetchWithFailover(
  input: RequestInfo | URL,
  init?: RequestInit,
  options?: FetchWithFailoverOptions,
): Promise<Response>

export function resolveLeadBackupUrl(mainApiUrl?: string, backupApiUrl?: string): string | null
