// Adapter wysylki numeru z bloku telefonu pod wynikiem /wycena (JEDNA funkcja: latwo przelaczyc).
//  - callback (flaga NEXT_PUBLIC_WYCENA_CALLBACK=on i jest valuation_token z /estimate): POST /api/public/valuation/callback
//    { valuation_token, phone, consent: { checked, version }, utm? }. Serwer wiaze zgloszenie z wycena.
//  - w przeciwnym razie (tryb awaryjny): dotychczasowy POST /api/public/leads (submitLead) z wynikiem wyceny w notes.
// Zwraca { ok } bez rzucania; na porazce sieciowej callbacku probuje trybu awaryjnego (jeden zapis, nie dwa).
import { markLeadSent } from './leadRepeat.ts'
import type { EstimateOutcome, FormValues } from './valuation'
import type { WycenaMetaTracking } from './wycenaMetaPixel'
import { isEmptyAttribution, type Attribution } from './attribution.ts'

export type PhoneRequestInput = {
  phone: string
  valuationToken: string | null
  consentVersion: string
  values: FormValues
  outcome: EstimateOutcome | null
  utm: string                       // "utm_source=x utm_campaign=y" (readUtm)
  turnstileToken?: string | null
  honeypot?: string
  /** okno kontaktu (S2/S3): wysylane jako contact_window; CRM zapisze je dopiero po S3 (do tego czasu pole jest ignorowane) */
  contactWindow?: string | null
  /** Tracking metadata is created only after the existing Marketing category is accepted. */
  metaTracking?: WycenaMetaTracking
  /** to samo pole attribution co w formularzu leada (kanał wejścia, UTM, landing_page); wysyłane tylko gdy niepuste */
  attribution?: Attribution | null
}
// metaCapi: pole meta_capi z odpowiedzi CRM (jest tylko gdy backend je zwrocil), patrz shouldFireBrowserLead w wycenaMetaPixel.ts.
export type PhoneRequestResult = { ok: true; via: 'callback' | 'lead'; metaCapi?: unknown; repeat?: boolean } | { ok: false; reason: string }
export const PHONE_CALLBACK_TIMEOUT_MS = 15000 // krocej grozi drugim zgloszeniem: callback trwajacy 8-15 s zapisuje sie w CRM, a strona wyslalaby jeszcze leada
export const PHONE_REQUEST_TIMEOUT_MS = 40000
export const PHONE_REFRESH_TOKEN_TIMEOUT_MS = 7000
/** Konwersja liczy sie tylko dla zapisanego zgloszenia: nie dla powtorki tego samego numeru i nie dla wypelnionej pulapki (honeypot). */
export const shouldCountPhoneRequest = (result: PhoneRequestResult, honeypotFilled = false): boolean => result.ok && !result.repeat && !honeypotFilled
/** Podzial pozostalego czasu miedzy probe na glownym a zapas (zapas z nowym tokenem potrzebuje dwoch okien), zeby zapas zawsze dostal realna szanse. */
export function leadAttemptBudget(remainingMs: number, needsToken: boolean, mainMaxMs: number, backupMaxMs: number): { timeoutMs: number; backupTimeoutMs: number } {
  const reserveMs = needsToken ? 12000 : 6000
  const timeoutMs = Math.min(mainMaxMs, Math.max(4000, remainingMs - reserveMs), remainingMs)
  const left = Math.max(0, remainingMs - timeoutMs)
  return { timeoutMs, backupTimeoutMs: Math.min(backupMaxMs, needsToken ? Math.floor(left / 2) : left) }
}
export type PhoneRequestDeps = {
  callbackEnabled: boolean
  callbackUrl: string
  fetchImpl?: typeof fetch
  callbackTimeoutMs?: number
  totalTimeoutMs?: number
  /** nowy token Turnstile po nieudanym callbacku (token jest jednorazowy); null = nie udalo sie go wydac */
  freshToken?: (timeoutMs: number) => Promise<string | null>
  /** zapis awaryjny: dotychczasowy lead z wynikiem w notes (cialo budowane przez wolajacego) */
  submitLeadFallback: (turnstileToken?: string | null, remainingTimeoutMs?: number) => Promise<{ ok: boolean; reason?: string; metaCapi?: unknown; repeat?: boolean }>
}

export function utmObject(utm: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const part of utm.split(' ')) {
    const i = part.indexOf('=')
    if (i > 0) out[part.slice(0, i)] = part.slice(i + 1)
  }
  return out
}

export async function sendPhoneRequest(input: PhoneRequestInput, deps: PhoneRequestDeps): Promise<PhoneRequestResult> {
  const deadline = Date.now() + (deps.totalTimeoutMs ?? PHONE_REQUEST_TIMEOUT_MS)
  const remainingMs = () => Math.max(0, deadline - Date.now())
  let fallbackToken = input.turnstileToken
  if (deps.callbackEnabled && input.valuationToken) {
    const f = deps.fetchImpl ?? fetch
    try {
      const callbackTimeoutMs = Math.min(deps.callbackTimeoutMs ?? PHONE_CALLBACK_TIMEOUT_MS, remainingMs())
      if (callbackTimeoutMs <= 0) return { ok: false, reason: 'timeout' }
      const u = utmObject(input.utm)
      const res = await f(deps.callbackUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          valuation_token: input.valuationToken,
          phone: input.phone.trim(),
          consent: { checked: true, version: input.consentVersion },
          ...(Object.keys(u).length ? { utm: u } : {}),
          ...(input.contactWindow ? { contact_window: input.contactWindow } : {}),
          ...(input.turnstileToken ? { turnstile_token: input.turnstileToken } : {}),
          ...(input.metaTracking ? { meta_tracking: input.metaTracking } : {}),
          ...(input.attribution && !isEmptyAttribution(input.attribution) ? { attribution: input.attribution } : {}),
          hp_field: input.honeypot ?? '',
        }),
        signal: AbortSignal.timeout(callbackTimeoutMs),
      })
      if (res.ok) {
        let data: { ok?: unknown; lead_recorded?: unknown; meta_capi?: unknown } | null = null
        try { data = await res.json() } catch { /* pusta odpowiedz */ }
        if (!data || (data.ok === true && data.lead_recorded !== false)) return { ok: true, via: 'callback', ...(data && data.meta_capi !== undefined ? { metaCapi: data.meta_capi } : {}), ...(markLeadSent(input.phone) ? { repeat: true } : {}) }
      }
      // blad HTTP albo odpowiedz bez ok: tryb awaryjny ponizej
    } catch { /* siec: tryb awaryjny ponizej */ }
    // serwer mogl juz zuzyc token przed bledem: ten sam token odrzucilby tez zapis awaryjny i numer by przepadl
    if (fallbackToken && deps.freshToken) {
      const refreshTimeoutMs = Math.min(PHONE_REFRESH_TOKEN_TIMEOUT_MS, remainingMs())
      if (refreshTimeoutMs <= 0) return { ok: false, reason: 'timeout' }
      fallbackToken = await deps.freshToken(refreshTimeoutMs)
    }
  }
  const remaining = remainingMs()
  if (remaining <= 0) return { ok: false, reason: 'timeout' }
  const r = await deps.submitLeadFallback(fallbackToken, remaining)
  return r.ok ? { ok: true, via: 'lead', ...(r.metaCapi !== undefined ? { metaCapi: r.metaCapi } : {}), ...(r.repeat ? { repeat: true } : {}) } : { ok: false, reason: r.reason ?? 'unknown' }
}
