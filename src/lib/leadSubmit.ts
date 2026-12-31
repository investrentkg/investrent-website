// Odporne wysylanie leada do CRM (POST /api/public/leads).
//
// Wczesniej submitLead robil `await res.json()` bez try/catch - przy bledzie
// sieci, CORS albo 502/504 z HTML-em (Railway/proxy) wyjatek nie byl
// obslugiwany i formularz wisial na "Wysylanie...". Ta funkcja NIGDY nie rzuca:
// zawsze zwraca { ok: true } albo { ok: false, reason }.
// Sukces tylko gdy HTTP 2xx ORAZ odpowiedz jest JSON-em z ok === true.

import { withDetailsGrantCapture } from './wycenaDetails.ts'

export const LEAD_TIMEOUT_MS = 15000
export const LEAD_BACKUP_TIMEOUT_MS = 7000
// Numer biura - ta sama wartosc zapasowa co w Contact.tsx.
export const LEAD_FALLBACK_PHONE = '+48 731 554 341'
export const LEAD_ERROR_MESSAGE = `Nie udało się wysłać — spróbuj ponownie lub zadzwoń: ${LEAD_FALLBACK_PHONE}`

export type LeadFailReason = 'timeout' | 'network' | 'http' | 'invalid_response' | 'rejected'
// Przy porazce `error` zawsze niesie tekst do pokazania (komunikat serwera ze
// znanego bledu walidacji albo ogolny LEAD_ERROR_MESSAGE) - MortgageMiniCalculator
// czyta res.error, wiec porazka bez tego pola bylaby tam wzieta za sukces.
// metaCapi: surowe pole meta_capi z odpowiedzi CRM (jest tylko gdy backend je zwrocil); interpretuje je shouldFireBrowserLead (wycenaMetaPixel.ts).
export type LeadFailure = { ok: false; reason: LeadFailReason; status?: number; error: string }
export type LeadResult = { ok: true; error?: undefined; metaCapi?: unknown } | LeadFailure
type InternalLeadResult = Extract<LeadResult, { ok: true }> | (LeadFailure & { rawBody?: string })

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string
  execute: (id?: string) => void
  remove: (id?: string) => void
}

export function newSubmissionId(): string {
  const c = globalThis.crypto
  if (typeof c?.randomUUID === 'function') return c.randomUUID()
  const bytes = new Uint8Array(16)
  if (typeof c?.getRandomValues === 'function') c.getRandomValues(bytes)
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256)
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, v => v.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

function needsBackup(result: InternalLeadResult): boolean {
  if (result.ok === true) return false
  return result.reason === 'network' || result.reason === 'timeout'
    || result.status === 502 || result.status === 503 || result.status === 504
    || (result.status === 403 && result.rawBody?.trim().toLowerCase() === 'forbidden')
}

export async function freshTurnstileToken(timeoutMs: number): Promise<string | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null
  const api = (window as Window & { turnstile?: TurnstileApi }).turnstile
  const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
  if (!api || !sitekey) return null
  const host = document.createElement('div')
  host.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2147483647;background:#fff'
  document.body.appendChild(host)
  let widgetId: string | null = null
  return new Promise(resolve => {
    let done = false
    let timer: ReturnType<typeof setTimeout> | null = null
    const finish = (token: string | null) => {
      if (done) return
      done = true
      if (timer) clearTimeout(timer)
      try { if (widgetId) api.remove(widgetId) } catch { /* cleanup */ }
      host.remove()
      resolve(token)
    }
    timer = setTimeout(() => finish(null), timeoutMs)
    try {
      widgetId = api.render(host, {
        sitekey,
        appearance: 'interaction-only',
        execution: 'execute',
        callback: (token: string) => finish(typeof token === 'string' && token ? token : null),
        'error-callback': () => finish(null),
        'timeout-callback': () => finish(null),
        'expired-callback': () => finish(null),
      })
      api.execute(widgetId)
    } catch { finish(null) }
  })
}

function fail(reason: LeadFailReason, status?: number, body?: { error?: unknown } | null, rawBody?: string): InternalLeadResult {
  const serverMsg = body && typeof body.error === 'string' && body.error.trim() ? body.error : null
  return { ok: false, reason, status, error: serverMsg ?? LEAD_ERROR_MESSAGE, ...(rawBody ? { rawBody } : {}) }
}

function publicResult(result: InternalLeadResult): LeadResult {
  if (result.ok) return result
  return { ok: false, reason: result.reason, status: result.status, error: result.error }
}

export async function postLead(
  url: string,
  payload: unknown,
  opts: { timeoutMs?: number; backupTimeoutMs?: number; fetchImpl?: FetchLike; backupUrl?: string } = {}
): Promise<LeadResult> {
  const doFetch: FetchLike = withDetailsGrantCapture(opts.fetchImpl ?? ((u, i) => fetch(u, i)))
  const attempt = async (target: string, body: unknown, timeoutMs: number): Promise<InternalLeadResult> => {
    const controller = new AbortController()
    let timedOut = false
    const timer = setTimeout(() => { timedOut = true; controller.abort() }, timeoutMs)
    try {
      const res = await doFetch(target, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      })
      let data: { ok?: unknown; error?: unknown; meta_capi?: unknown } | null = null
      const responseCopy = !res.ok && typeof res.clone === 'function' ? res.clone() : null
      try { data = await res.json() }
      catch {
        const text = responseCopy && typeof responseCopy.text === 'function' ? await responseCopy.text().catch(() => '') : ''
        if (!res.ok) return fail('http', res.status, null, text)
        return fail('invalid_response', res.status)
      }
      if (!res.ok) {
        // CRM odrzuca nieznane zrodlo JSON-em { error: 'Forbidden' } (awaria 30.12): sygnal do proby na zapasie, nigdy tekst dla klienta
        const forbidden = res.status === 403 && typeof data?.error === 'string' && data.error.trim().toLowerCase() === 'forbidden'
        return fail('http', res.status, forbidden ? null : data, forbidden ? 'forbidden' : undefined)
      }
      if (data && data.ok === true) return { ok: true, ...(data.meta_capi !== undefined ? { metaCapi: data.meta_capi } : {}) }
      return fail('rejected', res.status, data)
    } catch {
      return fail(timedOut ? 'timeout' : 'network')
    } finally { clearTimeout(timer) }
  }

  const first = await attempt(url, payload, opts.timeoutMs ?? LEAD_TIMEOUT_MS)
  if (!opts.backupUrl || !needsBackup(first)) return publicResult(first)
  const firstBody = payload && typeof payload === 'object' ? payload as Record<string, unknown> : null
  let backupBody: unknown = payload
  if (typeof firstBody?.turnstile_token === 'string' && firstBody.turnstile_token) {
    const token = await freshTurnstileToken(opts.backupTimeoutMs ?? LEAD_BACKUP_TIMEOUT_MS)
    if (!token) return publicResult(first)
    backupBody = { ...firstBody, turnstile_token: token }
  }
  return publicResult(await attempt(opts.backupUrl, backupBody, opts.backupTimeoutMs ?? LEAD_BACKUP_TIMEOUT_MS))
}

// Zdarzenie GA4 po UDANYM wyslaniu leada. Wysylamy WYLACZNIE zrodlo formularza -
// zadnych danych osobowych (telefon, imie, e-mail, tresc wiadomosci).
// Gdy GA nie jest zaladowane (brak NEXT_PUBLIC_GA_MEASUREMENT_ID, adblock) - no-op.
// event_id (12.11.2026, pomiar Google Ads): losowy identyfikator zdarzenia, niepowiazany z osoba (dedupe przy imporcie konwersji i zestawieniu z CRM).
export function newEventId(): string {
  try {
    const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto
    if (c && typeof c.randomUUID === 'function') return c.randomUUID()
  } catch { /* fallback nizej */ }
  return `e${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
}

// Zrodla leadow SPRZEDAZOWYCH (wlasciciel prosi o telefon w sprawie sprzedazy/wyceny): osobne zdarzenie generate_lead_sprzedaz = cel PODSTAWOWY
// kampanii Google Ads sprzedazowej; generate_lead zostaje bez zmian (dodatkowe, wszystkie formularze). Bez kalkulatora (wycena_lp) i formularzy kupujacych.
export const SPRZEDAZ_LEAD_SOURCES: readonly string[] = ['ads_sprzedaj', 'hero_sell', 'wycena_modal']

export function trackLeadSuccess(source: string | undefined, eventId: string = newEventId()): void {
  try {
    const w = typeof window !== 'undefined' ? (window as unknown as { gtag?: (...a: unknown[]) => void }) : undefined
    if (w && typeof w.gtag === 'function') {
      w.gtag('event', 'generate_lead', { lead_source: source || 'unknown', event_id: eventId })
      if (source && SPRZEDAZ_LEAD_SOURCES.includes(source)) {
        w.gtag('event', 'generate_lead_sprzedaz', { lead_source: source, event_id: eventId })
      }
    }
  } catch {
    // analityka nigdy nie moze zepsuc formularza
  }
}

// Payload formularza "Zapytaj o oferte" z karty oferty. offer_ref = numer oferty (pole
// niewidoczne dla klienta); notatka "Zapytanie o oferte <nr>" zostaje (kompatybilnosc ze
// starym backendem). Poza karta oferty formularze NIE wysylaja offer_ref (na karcie takze kalkulator raty i czat).
// Telefon i e-mail przyciete: same spacje to puste pole, inaczej serwer odrzuca numer mimo poprawnego e-maila.
export function buildOfferInquiryPayload(
  refNumber: string,
  form: { name: string; phone: string; email: string; notes: string }
) {
  return {
    full_name: form.name,
    phone: form.phone.trim(),
    email: form.email.trim(),
    notes: `Zapytanie o ofertę ${refNumber}${form.notes ? ': ' + form.notes : ''}`,
    source: 'offer_detail',
    client_type: 'buyer',
    offer_ref: refNumber,
  }
}
