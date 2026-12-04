// Adapter wysylki numeru z bloku telefonu pod wynikiem /wycena (JEDNA funkcja: latwo przelaczyc).
//  - callback (flaga NEXT_PUBLIC_WYCENA_CALLBACK=on i jest valuation_token z /estimate): POST /api/public/valuation/callback
//    { valuation_token, phone, consent: { checked, version }, utm? }. Serwer wiaze zgloszenie z wycena.
//  - w przeciwnym razie (tryb awaryjny): dotychczasowy POST /api/public/leads (submitLead) z wynikiem wyceny w notes.
// Zwraca { ok } bez rzucania; na porazce sieciowej callbacku probuje trybu awaryjnego (jeden zapis, nie dwa).
import type { EstimateOutcome, FormValues } from './valuation'
import type { WycenaMetaTracking } from './wycenaMetaPixel'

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
}
// metaCapi: pole meta_capi z odpowiedzi CRM (jest tylko gdy backend je zwrocil), patrz shouldFireBrowserLead w wycenaMetaPixel.ts.
export type PhoneRequestResult = { ok: true; via: 'callback' | 'lead'; metaCapi?: unknown; appended?: boolean } | { ok: false; reason: string }
export type PhoneRequestDeps = {
  callbackEnabled: boolean
  callbackUrl: string
  fetchImpl?: typeof fetch
  /** zapis awaryjny: dotychczasowy lead z wynikiem w notes (cialo budowane przez wolajacego) */
  submitLeadFallback: () => Promise<{ ok: boolean; reason?: string; metaCapi?: unknown; appended?: boolean }>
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
  if (deps.callbackEnabled && input.valuationToken) {
    const f = deps.fetchImpl ?? fetch
    try {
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
          hp_field: input.honeypot ?? '',
        }),
      })
      if (res.ok) {
        let data: { ok?: unknown; meta_capi?: unknown; appended?: unknown } | null = null
        try { data = await res.json() } catch { /* pusta odpowiedz */ }
        if (!data || data.ok === true) return { ok: true, via: 'callback', ...(data && data.meta_capi !== undefined ? { metaCapi: data.meta_capi } : {}), ...(typeof data?.appended === 'boolean' ? { appended: data.appended } : {}) }
      }
      // blad HTTP albo odpowiedz bez ok: tryb awaryjny ponizej
    } catch { /* siec: tryb awaryjny ponizej */ }
  }
  const r = await deps.submitLeadFallback()
  return r.ok ? { ok: true, via: 'lead', ...(r.metaCapi !== undefined ? { metaCapi: r.metaCapi } : {}), ...(r.appended !== undefined ? { appended: r.appended } : {}) } : { ok: false, reason: r.reason ?? 'unknown' }
}
