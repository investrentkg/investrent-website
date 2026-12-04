// Odporne wysylanie leada do CRM (POST /api/public/leads).
//
// Wczesniej submitLead robil `await res.json()` bez try/catch - przy bledzie
// sieci, CORS albo 502/504 z HTML-em (Railway/proxy) wyjatek nie byl
// obslugiwany i formularz wisial na "Wysylanie...". Ta funkcja NIGDY nie rzuca:
// zawsze zwraca { ok: true } albo { ok: false, reason }.
// Sukces tylko gdy HTTP 2xx ORAZ odpowiedz jest JSON-em z ok === true.

export const LEAD_TIMEOUT_MS = 15000
// Numer biura - ta sama wartosc zapasowa co w Contact.tsx.
export const LEAD_FALLBACK_PHONE = '+48 731 554 341'
export const LEAD_ERROR_MESSAGE = `Nie udało się wysłać — spróbuj ponownie lub zadzwoń: ${LEAD_FALLBACK_PHONE}`

export type LeadFailReason = 'timeout' | 'network' | 'http' | 'invalid_response' | 'rejected'
// Przy porazce `error` zawsze niesie tekst do pokazania (komunikat serwera ze
// znanego bledu walidacji albo ogolny LEAD_ERROR_MESSAGE) - MortgageMiniCalculator
// czyta res.error, wiec porazka bez tego pola bylaby tam wzieta za sukces.
// metaCapi: surowe pole meta_capi z odpowiedzi CRM (jest tylko gdy backend je zwrocil); interpretuje je shouldFireBrowserLead (wycenaMetaPixel.ts).
// appended: pole logiczne z CRM (tylko zrodla kalkulatora). true = dopisek w oknie 24 h, NIE nowy lead: bez wycena_lead, kroku submit, Pixela i generate_lead. Brak pola (starsze API) = liczymy jak dotad.
export type LeadResult = { ok: true; error?: undefined; metaCapi?: unknown; appended?: boolean } | { ok: false; reason: LeadFailReason; status?: number; error: string }

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

function fail(reason: LeadFailReason, status?: number, body?: { error?: unknown } | null): LeadResult {
  const serverMsg = body && typeof body.error === 'string' && body.error.trim() ? body.error : null
  return { ok: false, reason, status, error: serverMsg ?? LEAD_ERROR_MESSAGE }
}

export async function postLead(
  url: string,
  payload: unknown,
  opts: { timeoutMs?: number; fetchImpl?: FetchLike } = {}
): Promise<LeadResult> {
  const doFetch: FetchLike = opts.fetchImpl ?? ((u, i) => fetch(u, i))
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => { timedOut = true; controller.abort() }, opts.timeoutMs ?? LEAD_TIMEOUT_MS)
  try {
    const res = await doFetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
    let data: { ok?: unknown; error?: unknown; meta_capi?: unknown; appended?: unknown } | null = null
    try {
      data = await res.json()
    } catch {
      // 502/504 z HTML-em albo pusta odpowiedz
      return fail(res.ok ? 'invalid_response' : 'http', res.status)
    }
    if (!res.ok) return fail('http', res.status, data)
    if (data && data.ok === true) return { ok: true, ...(data.meta_capi !== undefined ? { metaCapi: data.meta_capi } : {}), ...(typeof data.appended === 'boolean' ? { appended: data.appended } : {}) }
    return fail('rejected', res.status, data)
  } catch {
    return fail(timedOut ? 'timeout' : 'network')
  } finally {
    clearTimeout(timer)
  }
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
// starym backendem). Pozostale formularze NIE wysylaja offer_ref.
export function buildOfferInquiryPayload(
  refNumber: string,
  form: { name: string; phone: string; email: string; notes: string }
) {
  return {
    full_name: form.name,
    phone: form.phone,
    email: form.email,
    notes: `Zapytanie o ofertę ${refNumber}${form.notes ? ': ' + form.notes : ''}`,
    source: 'offer_detail',
    client_type: 'buyer',
    offer_ref: refNumber,
  }
}
