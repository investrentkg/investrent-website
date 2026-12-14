// Licznik lejka kalkulatora /wycena (CRM #1066: POST /api/public/valuation/funnel-step). Fire-and-forget, bez cookies, bez danych osobowych.
// Wylaczony domyslnie (NEXT_PUBLIC_WYCENA_FUNNEL=on wlaczamy po migracji i fladze CRM). Kroki: entry, start, valuation, consent_screen, submit, reject (z kodem), form_visible, turnstile_blocked.
import { FUNNEL_ON, WYCENA_FUNNEL_DEVICE_ON } from './wycenaFlags.ts'

export type FunnelStep = 'entry' | 'start' | 'valuation' | 'consent_screen' | 'submit' | 'reject' | 'landing_view' | 'contact_click' | 'form_visible' | 'turnstile_blocked'

/** Strony, na ktorych klikniecie tel/WhatsApp liczymy jako contact_click: kalkulator /wycena i landing reklam /sprzedaj-z-investrent. */
export function isContactClickPath(pathname: string | null | undefined): boolean {
  const p = String(pathname || '')
  return p === '/wycena' || p.startsWith('/wycena/') || p === '/sprzedaj-z-investrent' || p.startsWith('/sprzedaj-z-investrent/')
}

/** Urzadzenie z szerokosci okna (bez user-agenta i fingerprintu): <768 mobile, <1024 tablet, reszta desktop. Nieznana szerokosc = null (pole pomijamy). */
export function deviceFromWidth(w: unknown): 'mobile' | 'tablet' | 'desktop' | null {
  if (typeof w !== 'number' || !Number.isFinite(w) || w <= 0) return null
  return w < 768 ? 'mobile' : w < 1024 ? 'tablet' : 'desktop'
}

const API = process.env.NEXT_PUBLIC_API_URL ?? 'https://api.investrent.com.pl'
export const FUNNEL_URL = `${API}/api/public/valuation/funnel-step`

/** Wartosc UTM do licznika: po zlowercase tylko [a-z0-9_-], 1-40 znakow. Inaczej POMIJAMY pole (nie obcinamy, nie naprawiamy): dowolny tekst z URL moglby zawierac dane osobowe. */
export const FUNNEL_UTM_VALUE = /^[a-z0-9_-]{1,40}$/
export function safeUtmValue(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const v = raw.toLowerCase()
  return FUNNEL_UTM_VALUE.test(v) ? v : null
}

/** UTM z adresu strony (bez zapisu w storage; serwer normalizuje i liczy tylko agregat dzienny): biala lista dwoch kluczy, wartosci przechodza safeUtmValue albo sa pomijane. */
export function utmFromSearch(search: string): { utm_source?: string; utm_campaign?: string } {
  try {
    const p = new URLSearchParams(search)
    const out: { utm_source?: string; utm_campaign?: string } = {}
    const s = safeUtmValue(p.get('utm_source')); if (s) out.utm_source = s
    const c = safeUtmValue(p.get('utm_campaign')); if (c) out.utm_campaign = c
    return out
  } catch { return {} }
}
type Deps = { enabled?: boolean; search?: string; fetchImpl?: typeof fetch; deviceEnabled?: boolean; width?: number }

/**
 * Wysyla krok (nigdy nie rzuca, nie blokuje UX). `variant` krotki kod (np. phone_block), `reason` tylko dla reject.
 * JEDYNY transport: fetch keepalive z credentials:'omit' (bez ciasteczek). sendBeacon usuniety: wysyla z credentials=include i wymagalby Access-Control-Allow-Credentials po stronie CRM (recenzja Codexa 15.10.2026).
 */
export function sendFunnelStep(step: FunnelStep, extra: { variant?: string; reason?: string } = {}, deps: Deps = {}): boolean {
  const enabled = deps.enabled ?? FUNNEL_ON
  if (!enabled) return false
  try {
    const search = deps.search ?? (typeof window !== 'undefined' ? window.location.search : '')
    const device = (deps.deviceEnabled ?? WYCENA_FUNNEL_DEVICE_ON) ? deviceFromWidth(deps.width ?? (typeof window !== 'undefined' ? window.innerWidth : undefined)) : null
    const body = JSON.stringify({ step, ...utmFromSearch(search), ...(extra.variant ? { variant: extra.variant } : {}), ...(extra.reason ? { reason: extra.reason } : {}), ...(device ? { device } : {}) })
    const f = deps.fetchImpl ?? (typeof fetch === 'function' ? fetch : null)
    if (f) {
      void Promise.resolve(f(FUNNEL_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true, credentials: 'omit' })).catch(() => {})
      return true
    }
  } catch { /* licznik nigdy nie psuje formularza */ }
  return false
}
/**
 * Wysylka numeru z kalkulatora (14.12.2026): bez zgody na statystyki GA nie widzi klikniec ani porazek, wiec liczymy je anonimowo.
 * Idzie istniejacym krokiem contact_click z powodem send_*: tylko stale kody (serwer ma te sama liste), bez numeru i tresci formularza.
 */
export type LeadSendReason = 'send_click' | 'send_queued'
  | 'send_blocked.name' | 'send_blocked.phone' | 'send_blocked.consent' | 'send_blocked.ts_failed'
  | 'send_failed.ts_failed' | 'send_failed.timeout' | 'send_failed.network' | 'send_failed.http_429' | 'send_failed.http_4xx'
  | 'send_failed.http_5xx' | 'send_failed.http' | 'send_failed.invalid_response' | 'send_failed.rejected' | 'send_failed.other'
  | 'send_widget.timeout' | 'send_widget.error' // weryfikacja przy polu numeru nie dziala (bez klikniecia tez)

export function trackLeadSend(reason: LeadSendReason, variant: string | undefined, send: typeof sendFunnelStep = sendFunnelStep): boolean {
  return send('contact_click', { ...(variant ? { variant } : {}), reason })
}

/** Klikniecie "wyslij": zawsze send_click, a gdy nic nie poszlo do serwera - dlaczego. `block` to wynik leadBlockReason. */
export function trackLeadSendClick(block: string | null, variant: string | undefined, nameMissing = false, send: typeof sendFunnelStep = sendFunnelStep): void {
  trackLeadSend('send_click', variant, send)
  const why: LeadSendReason | null = nameMissing ? 'send_blocked.name'
    : block === 'phone_invalid' ? 'send_blocked.phone'
    : block === 'consent_missing' ? 'send_blocked.consent'
    : block === 'turnstile_failed' ? 'send_blocked.ts_failed'
    : block === 'turnstile_pending' ? 'send_queued' : null
  if (why) trackLeadSend(why, variant, send)
}

/** Kod porazki wysylki (LeadFailReason + status HTTP) do licznika. */
export function leadSendFailCode(reason: string | undefined, status?: number): LeadSendReason {
  if (reason === 'http') return status === undefined ? 'send_failed.http' : status === 429 ? 'send_failed.http_429' : status >= 500 ? 'send_failed.http_5xx' : 'send_failed.http_4xx'
  if (reason === 'timeout' || reason === 'network' || reason === 'invalid_response' || reason === 'rejected') return `send_failed.${reason}`
  return 'send_failed.other'
}
/**
 * Kroki PRZED wynikiem (CRM #4328; serwer przyjmuje je tylko przy FUNNEL_PRE_RESULT_STEPS_ENABLED): kazdy najwyzej raz na zamontowanie kalkulatora.
 * form_visible = przycisk wyceny formularza pojawil sie na ekranie. turnstile_blocked = weryfikacja antyspamowa padla ('blocked') albo
 * nie dala tokenu w limicie po kliknieciu ('timeout').
 */
export function createPreResultSteps(send: typeof sendFunnelStep = sendFunnelStep) {
  let seen = false
  let blocked = false
  return {
    formVisible(extra: { variant?: string } = {}): boolean {
      if (seen) return false
      seen = true
      return send('form_visible', extra)
    },
    turnstileBlocked(reason: 'blocked' | 'timeout', extra: { variant?: string } = {}): boolean {
      if (blocked) return false
      blocked = true
      return send('turnstile_blocked', { ...extra, reason })
    },
  }
}
