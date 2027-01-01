// Atrybucja reklamowa (UTM) - zapis w sessionStorage i dolaczanie do zadan wysylanych do CRM.
//
// Co zapisujemy: utm_source / utm_medium / utm_campaign / utm_content oraz TYLKO flage
// fbclid_present (pelnego fbclid nie zapisujemy ani nie wysylamy). Gdzie: sessionStorage
// (do zamkniecia karty). Wartosci sa deklarowane przez przegladarke - niezweryfikowane.
// Normalizacja identyczna z backendem CRM (PR-1): male litery, biala lista [a-z0-9_.-],
// max 64 znaki; dluzsze przycinane, wartosc z innymi znakami odrzucana.
//
// Kazdy dostep do storage jest w try/catch (tryb prywatny, przegladarka wbudowana FB/IG,
// zablokowane dane witryny) - brak storage nigdy nie moze zepsuc formularza.
// Wartosci UTM nie sa logowane (konsola/analityka).
//
// ZGODA (decyzja Dyrektora 09.10.2026, kategoria "Marketingowe" (klucz attribution, rozlaczny od Reklamowe/Pixel) z banera website#35): zapis do sessionStorage i odczyt/wysylka do CRM
// TYLKO gdy zgoda marketingowa (sprawdzana przez zarejestrowany "gate" - ten plik nie importuje Reacta/consentStore, zeby zostal testowalny w node).
// Bez zgody: nic nie zapisujemy i niczego nie dolaczamy; po wycofaniu zgody klucz kasuje applyChoice z #35.
//
// OPCJA (NIE wdrozona - czeka na odpowiedz Prawnika, P7 ePrivacy): zapas w localStorage
// z TTL 30 min na wypadek "otworz w przegladarce" z IAB Facebooka/Instagrama.
export const ATTRIBUTION_FALLBACK_LOCALSTORAGE_TTL_MS = 0 // 0 = wylaczone; opcja: 30 * 60 * 1000 po decyzji Prawnika

export const ATTRIBUTION_STORAGE_KEY = 'ir_attr'
export const ATTRIBUTION_MAX_LEN = 64
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'] as const
type UtmKey = (typeof UTM_KEYS)[number]
export const LEAD_CHANNELS = ['google', 'bing', 'asystent-ai', 'facebook', 'instagram', 'bezposrednio', 'inne'] as const
export type LeadChannel = (typeof LEAD_CHANNELS)[number]

export type Attribution = Partial<Record<UtmKey, string>> & { fbclid_present?: true; gclid_present?: true; landing_page?: string; gclid?: string; gbraid?: string; wbraid?: string; channel?: LeadChannel }

let pageLeadChannel: LeadChannel | null = null
const ASSISTANT_HOSTS = ['chatgpt.com', 'perplexity.ai', 'gemini.google.com', 'copilot.microsoft.com', 'claude.ai']
// Wlasna domena biura: wejscie z naszej strony (otwarcie linku w nowej karcie, pelne przeladowanie) nie jest zrodlem, wiec kanalu nie ustawia.
const OWN_HOSTS = ['investrent.com.pl']
const SOCIAL_HOSTS = ['facebook.com', 'instagram.com']

function hostMatches(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`)
}

function isGoogleHost(host: string): boolean {
  return /(^|\.)google\.(?:com(?:\.[a-z]{2})?|[a-z]{2}|co\.[a-z]{2})$/.test(host)
}

// Jawna tabela utm_source -> kategoria dla zrodel, ktore sami wystawiamy (utmSlownik.ts). Test przechodzi po calym slowniku:
// nowe zrodlo bez wpisu tutaj oblewa test, zamiast cicho wpasc w "inne".
export const UTM_SOURCE_CHANNEL: Record<string, LeadChannel> = {
  meta: 'facebook',
  google_gbp: 'google',
  strona: 'inne',
  ulotka: 'inne',
  partner: 'inne',
  email: 'inne',
}

// Poczta i logowanie Google to nie wyszukiwarka: kategoria "inne".
const GOOGLE_NON_SEARCH_HOSTS = ['mail.google.com', 'accounts.google.com']

function channelFromUtmSource(raw: string): LeadChannel | null {
  const source = raw.trim().toLowerCase().replace(/\s+/g, '-')
  if (OWN_HOSTS.some(domain => hostMatches(source, domain))) return null
  if (Object.prototype.hasOwnProperty.call(UTM_SOURCE_CHANNEL, source)) return UTM_SOURCE_CHANNEL[source]
  if (['google', 'google-ads', 'adwords'].includes(source)) return 'google'
  if (source === 'bing' || source === 'microsoft-ads') return 'bing'
  if (['chatgpt', 'chatgpt.com', 'openai', 'perplexity', 'perplexity.ai', 'gemini', 'gemini.google.com', 'copilot', 'copilot.microsoft.com', 'claude', 'claude.ai'].includes(source)) return 'asystent-ai'
  if (['facebook', 'meta', 'fb'].includes(source)) return 'facebook'
  if (['instagram', 'ig'].includes(source)) return 'instagram'
  if (['direct', 'bezposrednio'].includes(source)) return 'bezposrednio'
  if (ASSISTANT_HOSTS.some(domain => hostMatches(source, domain))) return 'asystent-ai'
  if (hostMatches(source, 'bing.com')) return 'bing'
  if (GOOGLE_NON_SEARCH_HOSTS.some(domain => hostMatches(source, domain))) return 'inne'
  if (isGoogleHost(source)) return 'google'
  if (SOCIAL_HOSTS.some(domain => hostMatches(source, domain))) return hostMatches(source, 'instagram.com') ? 'instagram' : 'facebook'
  return 'inne'
}

/** Czyste przypisanie kanału. Zachowuje tylko enum, nigdy URL ani tekst UTM. */
export function classifyLeadChannel(search: string, referrer: string): LeadChannel | null {
  try {
    const source = new URLSearchParams(search).get('utm_source')
    if (source?.trim()) return channelFromUtmSource(source)
  } catch { /* malformed search falls through to the referrer */ }
  if (!referrer) {
    // Pusty referrer (np. przegladarka w aplikacji Facebooka): identyfikator klikniecia z adresu wskazuje zrodlo, inaczej bezposrednio.
    try {
      const q = new URLSearchParams(search)
      if ((q.get('fbclid') ?? '').trim()) return 'facebook'
      if (['gclid', 'gbraid', 'wbraid'].some(k => (q.get(k) ?? '').trim())) return 'google'
    } catch { /* zly adres: bezposrednio */ }
    return 'bezposrednio'
  }
  try {
    // Aplikacja Google na Androidzie (wyszukiwanie) to Google; inne aplikacje android-app to "inne".
    if (/^android-app:\/\/com\.google\.android\.googlequicksearchbox(\/|$)/i.test(referrer.trim())) return 'google'
    const host = new URL(referrer).hostname.toLowerCase().replace(/\.$/, '')
    if (OWN_HOSTS.some(domain => hostMatches(host, domain))) return null
    if (ASSISTANT_HOSTS.some(domain => hostMatches(host, domain))) return 'asystent-ai'
    if (hostMatches(host, 'bing.com')) return 'bing'
    if (GOOGLE_NON_SEARCH_HOSTS.some(domain => hostMatches(host, domain))) return 'inne'
    if (isGoogleHost(host)) return 'google'
    if (SOCIAL_HOSTS.some(domain => hostMatches(host, domain))) return hostMatches(host, 'instagram.com') ? 'instagram' : 'facebook'
    return 'inne'
  } catch { return 'inne' }
}

/** Pierwszy kanał strony zostaje w pamięci bieżącego dokumentu. Do Web Storage trafia wyłącznie przez rememberLeadChannel (za zgodą Marketingowe). */
export function captureLeadChannel(search: string, referrer: string): LeadChannel | null {
  if (!pageLeadChannel) pageLeadChannel = classifyLeadChannel(search, referrer)
  return pageLeadChannel
}

/** Kanał z pamięci strony (bez storage). */
export function getMemoryLeadChannel(): LeadChannel | null { return pageLeadChannel }

/** Po wycofaniu zgody: kanał znika z pamięci strony (z przeglądarki kasuje go consentStore razem z kluczem ir_attr). */
export function clearLeadChannel(): void { pageLeadChannel = null }

function isLeadChannel(v: unknown): v is LeadChannel { return typeof v === 'string' && (LEAD_CHANNELS as readonly string[]).includes(v) }

function readRawStored(storage: StorageLike | null): Record<string, unknown> {
  try {
    const raw = storage?.getItem(ATTRIBUTION_STORAGE_KEY)
    if (!raw) return {}
    const o = JSON.parse(raw)
    return o && typeof o === 'object' && !Array.isArray(o) ? (o as Record<string, unknown>) : {}
  } catch { return {} }
}

/** Zapisany kanał (sama kategoria z zamkniętej listy, walidowana przy odczycie). */
export function readStoredLeadChannel(storage: StorageLike | null = getSessionStorage()): LeadChannel | null {
  if (!channelConsentOkHere()) return null
  const v = readRawStored(storage).channel
  return isLeadChannel(v) ? v : null
}

/**
 * Zapis kanału z pamięci strony do ir_attr (sessionStorage), WYŁĄCZNIE za zgodą Marketingowe (storage nie podany = sprawdza bramkę).
 * Zapisany kanał nie jest nadpisywany; wyjątek: "bezposrednio" ustępuje realnemu źródłu z późniejszego wejścia. Wejście z własnej domeny (null) nic nie zmienia.
 */
export function rememberLeadChannel(storage?: StorageLike | null): LeadChannel | null {
  if (!channelConsentOkHere()) return null
  if (storage === undefined) storage = getSessionStorage()
  const current = readStoredLeadChannel(storage)
  const mem = pageLeadChannel
  if (!mem) return current
  if (current && !(current === 'bezposrednio' && mem !== 'bezposrednio')) return current
  try {
    const o = readRawStored(storage ?? null)
    o.channel = mem
    writeAttrStore(storage, o)
  } catch { /* storage niedostepny: kanal zostaje w pamieci strony */ }
  return mem
}

/** Kanał do wysyłki: zapisany w sesji wygrywa z pamięcią strony; bez zgody zawsze null. */
export function getLeadChannel(storage?: StorageLike | null): LeadChannel | null {
  if (!channelConsentOkHere()) return null
  if (storage === undefined) storage = getSessionStorage()
  return readStoredLeadChannel(storage) ?? pageLeadChannel
}

// Strona wejscia w sesji (sciezka od "/", bez domeny, query, hasha). Kontrakt CRM: [a-z0-9/_.-], bez "//", max 80 znakow.
// Sciezka z innymi znakami (np. polskie litery po kodowaniu) jest pomijana, zeby CRM nie dostal wartosci do odrzucenia.
export const LANDING_PAGE_MAX_LEN = 80
export function normalizeLandingPage(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const v = raw.trim().toLowerCase().slice(0, LANDING_PAGE_MAX_LEN)
  if (!/^\/[a-z0-9/_.-]*$/.test(v) || v.includes('//')) return null
  return v
}

// Zwraca znormalizowana wartosc albo null (pusta / niedozwolone znaki).
export function normalizeAttributionValue(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const v = raw.trim().toLowerCase().slice(0, ATTRIBUTION_MAX_LEN)
  if (!v || !/^[a-z0-9_.-]+$/.test(v)) return null
  return v
}

// utm_content z reklam Meta to {{ad.name}}: nazwa reklamy ze spacjami ("Wycena kalkulator R3 lokalne biuro"), czasem z polskimi
// znakami lub podwojnie zakodowana. Zamiast odrzucac caly parametr (lead bez utm_content = brak atrybucji per reklama),
// NORMALIZUJEMY go (tylko utm_content): decodeURIComponent (try/catch), male litery, polskie znaki -> ASCII, ciagi bialych znakow
// i "+" -> pojedyncze "_", zwiniecie "_", obciecie brzegowych "_", a dopiero potem ta sama biala lista co dla pozostalych pol
// ([a-z0-9_.-], max 64). Znak spoza listy po normalizacji (np. "<x>") nadal odrzuca wartosc. Zgodne z walidacja CRM
// (backend/src/lib/leadAttribution.ts: ta sama biala lista i limit).
const PL_ASCII: Record<string, string> = { 'ą': 'a', 'ć': 'c', 'ę': 'e', 'ł': 'l', 'ń': 'n', 'ó': 'o', 'ś': 's', 'ź': 'z', 'ż': 'z' }
export function normalizeUtmContent(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  let s = raw.trim().slice(0, 256) // tanie ograniczenie wejscia przed dekodowaniem (wynik i tak <= ATTRIBUTION_MAX_LEN)
  if (!s) return null
  try { s = decodeURIComponent(s) } catch { /* niepoprawne kodowanie - zostaje wartosc surowa */ }
  s = s.toLowerCase().replace(/[ąćęłńóśźż]/g, c => PL_ASCII[c] ?? c)
  s = s.replace(/[\s+]+/g, '_').replace(/_{2,}/g, '_').replace(/^_+|_+$/g, '')
  return normalizeAttributionValue(s)
}

function normalizeUtmValue(key: UtmKey, raw: unknown): string | null {
  return key === 'utm_content' ? normalizeUtmContent(raw) : normalizeAttributionValue(raw)
}

export function isEmptyAttribution(a: Attribution | null | undefined): boolean {
  return !a || (!a.fbclid_present && !a.gclid_present && !a.gclid && !a.gbraid && !a.wbraid && !a.landing_page && UTM_KEYS.every(k => !a[k]))
}

// Parsuje location.search (+ opcjonalnie pathname jako landing_page). Zwraca null, gdy brak utm_* / fbclid / poprawnej sciezki.
export function parseAttribution(search: string, pathname?: string): Attribution | null {
  try {
    const p = new URLSearchParams(search)
    const out: Attribution = {}
    for (const k of UTM_KEYS) {
      const v = normalizeUtmValue(k, p.get(k))
      if (v) out[k] = v
    }
    if ((p.get('fbclid') ?? '').trim()) out.fbclid_present = true
    // gclid (Google Ads): jak fbclid - tylko flaga, nigdy wartosc (identyfikator klikniecia = dana osobowa).
    if (['gclid', 'gbraid', 'wbraid'].some(k => (p.get(k) ?? '').trim())) out.gclid_present = true
    const lp = normalizeLandingPage(pathname)
    if (lp) out.landing_page = lp
    return isEmptyAttribution(out) ? null : out
  } catch {
    return null
  }
}

function sameUtm(a: Attribution, b: Attribution): boolean {
  return UTM_KEYS.every(k => (a[k] ?? '') === (b[k] ?? ''))
}

// Regula: pierwsze dotkniecie w sesji wygrywa, chyba ze nowy URL niesie niepuste,
// ROZNE utm_* - wtedy nadpisuje. Sam fbclid (bez utm) nie nadpisuje, tylko ustawia flage.
export function mergeAttribution(stored: Attribution | null, incoming: Attribution | null): Attribution | null {
  if (isEmptyAttribution(incoming)) return isEmptyAttribution(stored) ? null : stored
  const inc = incoming as Attribution
  if (isEmptyAttribution(stored)) return inc
  const st = stored as Attribution
  const incHasUtm = UTM_KEYS.some(k => inc[k])
  if (incHasUtm && !sameUtm(st, inc)) return inc
  // Pierwsza strona wejscia w sesji zostaje; uzupelniamy ja tylko gdy jej brakowalo.
  const merged: Attribution = { ...st }
  if (inc.fbclid_present) merged.fbclid_present = true
  if (inc.gclid_present) merged.gclid_present = true
  if (!st.landing_page && inc.landing_page) merged.landing_page = inc.landing_page
  return merged.fbclid_present === st.fbclid_present && merged.gclid_present === st.gclid_present && merged.landing_page === st.landing_page ? st : merged
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>

// Bramka zgody marketingowej. Domyslnie (brak rejestracji) = ODMOWA dla prawdziwego sessionStorage.
// Dotyczy tylko sciezki domyslnej (storage nie podany); jawnie podany storage (testy) omija bramke.
let marketingConsentCheck: (() => boolean) | null = null
export function registerMarketingConsentCheck(fn: (() => boolean) | null): void { marketingConsentCheck = fn }
function consentOk(): boolean {
  try { return !!marketingConsentCheck && marketingConsentCheck() === true } catch { return false }
}

// Bramka KANALU wejscia: zgoda Marketingowe udzielona pod nowym tekstem (consent.ts: channelConsentOk / CHANNEL_CONSENT_FROM). Domyslnie (brak rejestracji) = odmowa.
let channelConsentCheck: (() => boolean) | null = null
export function registerChannelConsentCheck(fn: (() => boolean) | null): void { channelConsentCheck = fn }
function channelConsentOkHere(): boolean {
  try { return consentOk() && !!channelConsentCheck && channelConsentCheck() === true } catch { return false }
}

/**
 * JEDNA funkcja bramkujaca kanal: gdy zgoda na kanal jest zamknieta (channelConsentOk = false), zwraca kopie obiektu BEZ pola channel
 * (reszta, m.in. UTM, zostaje). Wolana w dwoch waskich gardlach: tuz przed kazdym zapisem do ir_attr (writeAttrStore) i tuz przed kazdym
 * zwroceniem danych do wysylki (withAttribution, wszystkie galezie). Bramka otwarta = obiekt bez zmian.
 */
export function gateChannel<T extends object>(o: T): T
export function gateChannel<T extends object>(o: T | null | undefined): T | null | undefined
export function gateChannel<T extends object>(o: T | null | undefined): T | null | undefined {
  if (!o || typeof o !== 'object' || !('channel' in o) || channelConsentOkHere()) return o
  const { channel: _dropped, ...rest } = o as T & { channel?: unknown }
  return rest as unknown as T
}

/** Jedyny zapis do ir_attr: kanal przechodzi przez bramke tuz przed zapisem. */
export function writeAttrStore(storage: StorageLike | null | undefined, obj: Record<string, unknown>): void {
  try { storage?.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(gateChannel(obj))) } catch { /* storage niedostepny - trudno */ }
}

/** Usuwa zapis atrybucji (ir_attr) z przegladarki. Wolane zawsze, gdy brak zgody Marketingowe (takze po wycofaniu w innej karcie). Nigdy nie rzuca. */
export function clearStoredAttribution(storage: (StorageLike & Partial<Pick<Storage, 'removeItem'>>) | null = getSessionStorage()): void {
  try { storage?.removeItem?.(ATTRIBUTION_STORAGE_KEY) } catch { /* storage niedostepny */ }
}

/** Jeden wspolny warunek: parametry utm_* z adresu trafiaja do leada (notatki) tylko za zgoda "Marketingowe", sprawdzana w chwili wysylki. */
export function utmForLead(search: string, read: (search: string) => string): string {
  return consentOk() ? read(search) : ''
}

function getSessionStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' && window.sessionStorage ? window.sessionStorage : null
  } catch {
    return null
  }
}

// Odczyt z storage z ponowna walidacja (storage mozna recznie zmienic).
export function readStoredAttribution(storage: StorageLike | null = getSessionStorage()): Attribution | null {
  try {
    const raw = storage?.getItem(ATTRIBUTION_STORAGE_KEY)
    if (!raw) return null
    const o = JSON.parse(raw) as Record<string, unknown>
    if (!o || typeof o !== 'object') return null
    const out: Attribution = {}
    for (const k of UTM_KEYS) {
      const v = normalizeUtmValue(k, o[k])
      if (v) out[k] = v
    }
    if (o.fbclid_present === true) out.fbclid_present = true
    if (o.gclid_present === true) out.gclid_present = true
    const lp = normalizeLandingPage(o.landing_page)
    if (lp) out.landing_page = lp
    return isEmptyAttribution(out) ? null : out
  } catch {
    return null
  }
}

// Wywolywane przy wejsciu na dowolna strone. Zwraca aktualna atrybucje (po scaleniu).
export function captureAttribution(search: string, storage?: StorageLike | null, pathname?: string): Attribution | null {
  if (storage === undefined) { if (!consentOk()) return null; storage = getSessionStorage() }
  const stored = readStoredAttribution(storage)
  const merged = mergeAttribution(stored, parseAttribution(search, pathname))
  if (merged && merged !== stored) {
    // Zapisany kanal (channel) nie jest czescia Attribution z readStoredAttribution: dokladamy go z powrotem, zeby zapis UTM go nie skasowal.
    const ch = readStoredLeadChannel(storage ?? null)
    writeAttrStore(storage, ch ? { ...merged, channel: ch } : { ...merged })
  }
  return merged
}

// Atrybucja do dolaczenia do zadania; null gdy brak (wtedy cialo zadania bez zmian).
export function getAttribution(storage?: StorageLike | null): Attribution | null {
  if (storage === undefined) { if (!consentOk()) return null; storage = getSessionStorage() }
  return readStoredAttribution(storage)
}

// Dokleja `attribution` do payloadu tylko gdy istnieje i jest niepuste; nie nadpisuje juz ustawionego.
export function withAttribution<T extends object>(payload: T, attribution: Attribution | null = getAttribution(), channelStorage?: StorageLike | null): T | (T & { attribution: Attribution }) {
  // Kanal wejscia idzie do CRM tylko za zgoda "Marketingowe" udzielona pod nowym tekstem (channelConsentOkHere), sprawdzana w chwili wysylki.
  // Kazda galaz konczy sie przez gateChannel: kanal z pamieci, ir_attr, payloadu i jawnego argumentu znika z wyjscia, gdy bramka jest zamknieta; UTM zostaje.
  const allowed = channelConsentOkHere()
  let channel: LeadChannel | null = allowed ? getLeadChannel(channelStorage) : null
  if (!channel && allowed && typeof window !== 'undefined' && typeof document !== 'undefined') {
    channel = captureLeadChannel(window.location.search, document.referrer)
    if (channel) rememberLeadChannel(channelStorage)
  }
  if ('attribution' in payload) {
    const existing = (payload as { attribution?: Attribution | null }).attribution
    const gated = gateChannel(existing)
    if (gated !== existing) return { ...payload, attribution: gated && Object.keys(gated).length ? gated : null } as T
    if (!channel || existing?.channel === channel) return payload
    return { ...payload, attribution: gateChannel({ ...(existing ?? {}), channel }) }
  }
  const attr = gateChannel(attribution)
  if (isEmptyAttribution(attr) && !channel) return payload
  return { ...payload, attribution: gateChannel({ ...(isEmptyAttribution(attr) ? {} : attr), ...(channel ? { channel } : {}) }) as Attribution }
}
