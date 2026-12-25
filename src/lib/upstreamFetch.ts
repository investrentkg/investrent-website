// Odczyty (GET) z backendu danych: jedno ponowienie przy chwilowej awarii i ostatnia poprawna wersja, gdy i ono zawiedzie.
// Czysty modul (bez importow z aplikacji), zeby dalo sie go testowac w node --test z podstawionym fetch.
//
// ZASADY (decyzja 25.12.2026, po zrywanych polaczeniach do api.investrent.com.pl):
//  - tylko odczyty GET; kazda inna metoda (formularze, POST) idzie JEDEN raz, bez ponowienia;
//  - jedno ponowienie po ok. 300 ms, tylko przy bledzie polaczenia/limitu czasu albo HTTP 502/503/504 (429 nie ponawiamy: okno limitu trwa 60 s);
//  - lacznie nie dluzej niz TOTAL_BUDGET_MS (kazda proba ma wlasny limit ATTEMPT_TIMEOUT_MS);
//  - 404/410 i inne odpowiedzi 4xx to jednoznaczna odpowiedz backendu: zwracamy ja od razu, bez ponowienia;
//  - po wyczerpaniu prob rzucamy UpstreamUnavailableError (nigdy nie udajemy braku zasobu), a odczyt JSON moze wtedy
//    pokazac ostatnia zapamietana wersje (readJsonWithLastGood) zamiast pustej listy.

export class UpstreamUnavailableError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UpstreamUnavailableError'
  }
}

export const RETRY_STATUSES: ReadonlySet<number> = new Set([502, 503, 504])
export const MAX_ATTEMPTS = 2 // pierwsza proba + jedno ponowienie
export const RETRY_DELAY_MS = 300
export const ATTEMPT_TIMEOUT_MS = 8000
export const TOTAL_BUDGET_MS = 12000

export interface UpstreamDeps {
  fetchImpl?: (url: string, init?: RequestInit) => Promise<Response>
  sleep?: (ms: number) => Promise<void>
  now?: () => number
  logError?: (message: string) => void
}

const defaultSleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms))

function isGet(init: RequestInit): boolean {
  return String(init.method ?? 'GET').toUpperCase() === 'GET'
}

/**
 * Zwraca Response (takze 4xx, w tym 404/410: decyzja po stronie wywolujacego).
 * GET: przy bledzie polaczenia/timeout albo 502/503/504 jedno ponowienie po ~300 ms w ramach TOTAL_BUDGET_MS.
 * Inna metoda: jedna proba. Po wyczerpaniu prob (albo 5xx innego niz 502-504 bez ponowienia) rzuca UpstreamUnavailableError
 * tylko dla bledow ponawialnych; pozostale odpowiedzi (w tym 429 i 500) zwraca wywolujacemu bez zmian.
 */
export async function fetchWithRetry(url: string, init: RequestInit = {}, deps: UpstreamDeps = {}, label = url): Promise<Response> {
  const doFetch = deps.fetchImpl ?? ((u: string, i?: RequestInit) => fetch(u, i))
  const sleep = deps.sleep ?? defaultSleep
  const now = deps.now ?? Date.now
  const logError = deps.logError ?? ((m: string) => console.error(m))
  const maxAttempts = isGet(init) ? MAX_ATTEMPTS : 1
  const started = now()
  let lastReason = 'brak odpowiedzi'
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const remaining = TOTAL_BUDGET_MS - (now() - started)
    if (attempt > 1 && remaining <= RETRY_DELAY_MS) break
    try {
      const res = await doFetch(url, { ...init, signal: init.signal ?? AbortSignal.timeout(Math.min(ATTEMPT_TIMEOUT_MS, Math.max(remaining, 1))) })
      if (!RETRY_STATUSES.has(res.status)) return res
      lastReason = `HTTP ${res.status}`
    } catch (err) {
      lastReason = err instanceof Error ? err.name : 'błąd sieci'
    }
    if (attempt < maxAttempts) await sleep(RETRY_DELAY_MS)
  }
  logError(`[api] backend niedostępny po ${maxAttempts > 1 ? 'ponowieniu' : 'próbie'} (${lastReason}): ${label}`)
  throw new UpstreamUnavailableError(`${lastReason}: ${label}`)
}

// Ostatnia poprawna odpowiedz JSON na dany adres (pamiec procesu; po wyczerpaniu prob pokazujemy ja zamiast pustej listy).
const LAST_GOOD_MAX = 60
const LAST_GOOD_TTL_MS = 6 * 60 * 60 * 1000 // 6 h: starsza wersja jest gorsza niz uczciwy brak danych
const lastGood = new Map<string, { at: number; body: unknown }>()

export function rememberLastGood(key: string, body: unknown, now: number = Date.now()): void {
  lastGood.delete(key)
  lastGood.set(key, { at: now, body })
  if (lastGood.size > LAST_GOOD_MAX) {
    const oldest = lastGood.keys().next().value
    if (oldest !== undefined) lastGood.delete(oldest)
  }
}

export function recallLastGood<T>(key: string, now: number = Date.now()): T | null {
  const hit = lastGood.get(key)
  if (!hit || now - hit.at > LAST_GOOD_TTL_MS) return null
  return hit.body as T
}

export function clearLastGood(): void {
  lastGood.clear()
}

/**
 * Odczyt JSON: odpowiedz 2xx -> zapamietaj i zwroc; odpowiedz inna niz 2xx -> null (jak dotad, bez pokazywania starych danych
 * przy jednoznacznym 404); backend niedostepny po ponowieniu -> ostatnia zapamietana wersja albo null.
 */
export async function readJsonWithLastGood<T>(url: string, init: RequestInit = {}, deps: UpstreamDeps = {}, label = url): Promise<T | null> {
  const cacheable = isGet(init)
  try {
    const res = await fetchWithRetry(url, init, deps, label)
    if (res.status === 429 || res.status >= 500) return cacheable ? recallLastGood<T>(url) : null // backend chwilowo niedostepny
    if (!res.ok) return null
    const body = (await res.json()) as T
    if (cacheable) rememberLastGood(url, body)
    return body
  } catch {
    return cacheable ? recallLastGood<T>(url) : null
  }
}
