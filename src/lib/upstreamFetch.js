export const UPSTREAM_TIMEOUT_MS = 5000
export const DEFAULT_BACKUP_API_URL = 'https://srv2313953.hstgr.cloud'

const FALLBACK_STATUSES = new Set([401, 403, 429])
const UNAVAILABLE_STATUSES = new Set([401, 403, 429])
const MAIN_API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'https://api.investrent.com.pl'
const BACKUP_API_URL = process.env.NEXT_PUBLIC_BACKUP_API_URL
  ?? (typeof window === 'undefined' ? process.env.BACKUP_API_URL : undefined)
  ?? DEFAULT_BACKUP_API_URL

const isFallbackStatus = status => FALLBACK_STATUSES.has(status) || (status >= 500 && status <= 599)

function backupUrlFor(input, mainApiUrl, backupApiUrl) {
  try {
    const requested = new URL(typeof input === 'string' || input instanceof URL ? input : input.url)
    const main = new URL(mainApiUrl)
    if (requested.origin !== main.origin) return null
    const backup = new URL(backupApiUrl)
    if (backup.protocol !== 'https:' || backup.origin === main.origin) return null
    return new URL(`${requested.pathname}${requested.search}${requested.hash}`, backup).toString()
  } catch {
    return null
  }
}

async function fetchOnce(input, init, fetchImpl, timeoutMs) {
  const controller = new AbortController()
  let timedOut = false
  const callerSignal = init.signal
  const abortFromCaller = () => controller.abort(callerSignal?.reason)
  if (callerSignal?.aborted) throw callerSignal.reason ?? new DOMException('Aborted', 'AbortError')
  callerSignal?.addEventListener('abort', abortFromCaller, { once: true })
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort(new DOMException('Timed out', 'TimeoutError'))
  }, timeoutMs)
  try {
    const response = await fetchImpl(input, { ...init, signal: controller.signal })
    if (isFallbackStatus(response.status)) {
      // These response bodies are irrelevant; don't let a stalled error body delay failover.
      void response.body?.cancel().catch(() => undefined)
      return { response, timedOut: false }
    }
    // Consume a successful/non-failover response once while the timeout is active,
    // then return a fresh Response for the caller to read normally.
    const body = await response.arrayBuffer()
    const emptyBodyStatus = response.status === 204 || response.status === 205 || response.status === 304
    return {
      response: new Response(emptyBodyStatus ? null : body, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      }),
      timedOut: false,
    }
  } catch (error) {
    return { error, timedOut }
  } finally {
    clearTimeout(timer)
    callerSignal?.removeEventListener('abort', abortFromCaller)
  }
}

/** GET data uses bounded attempts per host; non-GET requests are never replayed. */
export async function fetchWithFailover(input, init = {}, options = {}) {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch
  const timeoutMs = options.timeoutMs ?? UPSTREAM_TIMEOUT_MS
  const method = (init.method ?? (typeof input === 'object' ? input.method : undefined) ?? 'GET').toUpperCase()

  if (method !== 'GET') return fetchImpl(input, init)

  const mainApiUrl = options.mainApiUrl ?? MAIN_API_URL
  const backupApiUrl = options.backupApiUrl ?? BACKUP_API_URL
  const backupUrl = backupUrlFor(input, mainApiUrl, backupApiUrl)
  let primary = await fetchOnce(input, init, fetchImpl, timeoutMs)
  if (init.signal?.aborted) throw init.signal.reason ?? new DOMException('Aborted', 'AbortError')

  // Keep the historic short 429 retry on the main API only. A 429 from backup
  // is returned as-is and is never retried against that host.
  for (let retry = 0; retry < 2 && primary.response?.status === 429; retry++) {
    const retryAfter = Number(primary.response.headers.get('retry-after'))
    const delay = Number.isFinite(retryAfter) && retryAfter >= 0
      ? Math.min(retryAfter * 1000, 2000)
      : 300 * (retry + 1)
    await new Promise(resolve => setTimeout(resolve, delay))
    if (init.signal?.aborted) throw init.signal.reason ?? new DOMException('Aborted', 'AbortError')
    primary = await fetchOnce(input, init, fetchImpl, timeoutMs)
  }
  if (primary.response && !isFallbackStatus(primary.response.status)) return primary.response

  const shouldFallback = primary.timedOut || primary.error || (primary.response && isFallbackStatus(primary.response.status))
  if (!shouldFallback || !backupUrl) {
    if (primary.error) throw primary.error
    return primary.response
  }

  const backup = await fetchOnce(backupUrl, init, fetchImpl, timeoutMs)
  if (init.signal?.aborted) throw init.signal.reason ?? new DOMException('Aborted', 'AbortError')
  if (backup.error) throw backup.error
  return backup.response
}

// Koncowa kropka w nazwie DNS wskazuje ten sam host.
const bareHost = address => address.hostname.replace(/\.$/, '')

/** Adres zapasowy dla POST /api/public/leads; null, gdy zapas jest ten sam host (nazwa, niezaleznie od portu) co glowny albo adres jest niepoprawny. */
export function resolveLeadBackupUrl(mainApiUrl = MAIN_API_URL, backupApiUrl = BACKUP_API_URL) {
  try {
    const main = new URL(mainApiUrl)
    const backup = new URL(backupApiUrl)
    if (backup.protocol !== 'https:' || bareHost(backup) === bareHost(main)) return null
    return `${backup.origin}/api/public/leads`
  } catch {
    return null
  }
}

export const isUnavailableStatus = status => UNAVAILABLE_STATUSES.has(status) || (status >= 500 && status <= 599)

export function assertUpstreamAvailable(response) {
  if (isUnavailableStatus(response.status)) {
    const error = new Error(`Upstream unavailable: HTTP ${response.status}`)
    error.name = 'UpstreamUnavailableError'
    throw error
  }
  return response
}

export function handleApiFetchError(error, vercelEnv, warn = console.warn) {
  if (vercelEnv === 'preview') {
    warn('[api] backend niedostępny podczas budowania podglądu; używam pustej odpowiedzi')
    return null
  }
  if (error?.name === 'UpstreamUnavailableError') throw error
  return null
}
