export const UPSTREAM_TIMEOUT_MS = 4000
export const DEFAULT_BACKUP_API_URL = 'https://srv2313953.hstgr.cloud'

const FALLBACK_STATUSES = new Set([502, 503, 504])
const MAIN_API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'https://api.investrent.com.pl'
const BACKUP_API_URL = process.env.NEXT_PUBLIC_BACKUP_API_URL
  ?? (typeof window === 'undefined' ? process.env.BACKUP_API_URL : undefined)
  ?? DEFAULT_BACKUP_API_URL

function backupUrlFor(input, mainApiUrl, backupApiUrl) {
  try {
    const requested = new URL(typeof input === 'string' ? input : input.url)
    const main = new URL(mainApiUrl)
    if (requested.origin !== main.origin) return null
    const backup = new URL(backupApiUrl)
    if (backup.protocol !== 'https:') return null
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
    // Keep the timeout active through the response body, not only until headers arrive.
    await response.clone().arrayBuffer()
    return { response, timedOut: false }
  } catch (error) {
    return { error, timedOut }
  } finally {
    clearTimeout(timer)
    callerSignal?.removeEventListener('abort', abortFromCaller)
  }
}

/** GET data uses one 4-second attempt per host; non-GET requests are never replayed. */
export async function fetchWithFailover(input, init = {}, options = {}) {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch
  const timeoutMs = options.timeoutMs ?? UPSTREAM_TIMEOUT_MS
  const method = (init.method ?? (typeof input === 'object' ? input.method : undefined) ?? 'GET').toUpperCase()

  if (method !== 'GET') return fetchImpl(input, init)

  const mainApiUrl = options.mainApiUrl ?? MAIN_API_URL
  const backupApiUrl = options.backupApiUrl ?? BACKUP_API_URL
  const backupUrl = backupUrlFor(input, mainApiUrl, backupApiUrl)
  const primary = await fetchOnce(input, init, fetchImpl, timeoutMs)
  if (init.signal?.aborted) throw init.signal.reason ?? new DOMException('Aborted', 'AbortError')
  if (primary.response && !FALLBACK_STATUSES.has(primary.response.status)) return primary.response

  const shouldFallback = primary.timedOut || primary.error || (primary.response && FALLBACK_STATUSES.has(primary.response.status))
  if (!shouldFallback || !backupUrl) {
    if (primary.error) throw primary.error
    return primary.response
  }

  const backup = await fetchOnce(backupUrl, init, fetchImpl, timeoutMs)
  if (init.signal?.aborted) throw init.signal.reason ?? new DOMException('Aborted', 'AbortError')
  if (backup.error) throw backup.error
  return backup.response
}
