// Publiczny kalkulator wyceny (strona /wycena) - logika bez Reacta: walidacja,
// wywolanie POST /api/public/valuation/estimate, mapowanie odpowiedzi na
// bezpieczne stany UI, skladanie notatki do leada.
//
// Zasady: funkcje NIGDY nie rzucaja (blad sieci, timeout, odpowiedz nie-JSON,
// 429/503/400 -> zwykly wynik z polem kind), zadnych danych osobowych w GA4.
// Kontrakt backendu (budowany rownolegle) - patrz opis PR.

import { CALCULATOR_CONFIG, canonicalCity, canonicalDistrict, isHomeCity, isRestrictedDistrict } from './localities.ts'
import { isEmptyAttribution, type Attribution } from './attribution.ts'
import { deviceFromWidth } from './funnel.ts'

export const ESTIMATE_TIMEOUT_MS = 45000 // wycena uruchamia silnik AI - dluzej niz zwykly lead
// Numer biura - ta sama wartosc co LEAD_FALLBACK_PHONE (leadSubmit.ts).
export const OFFICE_PHONE = '+48\u00A0731\u00A0554\u00A0341'

export type PropertyType = 'mieszkanie' | 'dom' | 'dzialka'
export type Condition = 'do_remontu' | 'dobry' | 'po_remoncie' | 'deweloperski'

export const PROPERTY_TYPES: { value: PropertyType; label: string }[] = [
  { value: 'mieszkanie', label: 'Mieszkanie' },
  { value: 'dom', label: 'Dom' },
  { value: 'dzialka', label: 'Działka' },
]
export const CONDITIONS: { value: Condition; label: string }[] = [
  { value: 'do_remontu', label: 'Do remontu' },
  { value: 'dobry', label: 'Dobry' },
  { value: 'po_remoncie', label: 'Po remoncie' },
  { value: 'deweloperski', label: 'Stan deweloperski' },
]
export const DEFAULT_CITY = 'Kołobrzeg'

export type FormValues = {
  property_type: PropertyType | ''
  city: string
  district: string
  area_m2: string
  rooms: string
  floor: string
  condition: Condition | ''
}
export const EMPTY_FORM: FormValues = {
  property_type: '', city: DEFAULT_CITY, district: '', area_m2: '', rooms: '', floor: '', condition: '',
}

export type FormErrors = Partial<Record<keyof FormValues, string>>

export type EstimatePayload = {
  property_type: PropertyType
  city: string
  district?: string
  area_m2: number
  rooms?: number
  floor?: number
  condition?: 'do_remontu' | 'dobry' | 'po_remoncie' | 'stan_deweloperski' // slownik backendu (zod): deweloperski -> stan_deweloperski
  website: string // honeypot - w UI zawsze puste (pole ukryte), wypelnia je tylko bot
  turnstile_token?: string
  attribution?: Attribution // opcjonalne; tylko gdy sa parametry kampanii (PR-1 backendu)
}

function parseNum(s: string): number {
  return Number(s.trim().replace(',', '.'))
}

// Pola pokoje/pietro/stan dotycza tylko wybranych typow nieruchomosci.
export function fieldApplies(type: FormValues['property_type'], field: 'rooms' | 'floor' | 'condition'): boolean {
  if (type === 'dzialka') return false
  if (field === 'floor') return type === 'mieszkanie'
  return true
}

// Zakres liczb online = lustro regul backendu (canAttemptNumbers): mieszkanie w miescie domowym biura z PODANA dzielnica, bez dzielnic
// wylaczonych. Miasto domowe, slowniki i wylaczone dzielnice pochodza z KONFIGURACJI biura (lib/localities.ts, CalculatorConfig),
// nie sa na sztywno w kodzie (SaaS). Backend jest zrodlem prawdy; ta kopia sluzy tylko do trafnych komunikatow.
export const isKolobrzeg = (city: string): boolean => isHomeCity(city) // nazwa historyczna: "miasto domowe biura" (dzis Kolobrzeg)
export const districtIsBlocked = (district: string): boolean => isRestrictedDistrict(district)
// true = to zapytanie jest POZA zakresem liczb online - odmienny komunikat niz "za malo danych".
// v14 (zgodnie z intro na stronie): poza zakresem TYLKO gdy typ != mieszkanie albo miejscowosc = "Inna lokalizacja" / spoza slownika.
// Mieszkanie w miescie domowym (kazda dzielnica, takze Srodmiescie i "Inna dzielnica") i w miejscowosci ze slownika = W ZAKRESIE
// (gdy backend nie ma dosc danych, front pokazuje "za malo danych", nie "nie liczymy online"). Dzielnice wylaczone z konfiguracji biura (dzis brak) dotycza tylko miasta domowego.
export function isOutOfScope(v: Pick<FormValues, 'property_type' | 'city' | 'district'>): boolean {
  if (v.property_type !== 'mieszkanie') return true
  const city = canonicalCity(v.city)
  if (!city || city === CALCULATOR_CONFIG.otherCity) return true
  return isKolobrzeg(v.city) && !!v.district.trim() && districtIsBlocked(v.district)
}

// Minimalny czas od zaladowania strony do wyslania formularza (odsiew najprostszych botow). Tylko front; backend tego nie egzekwuje.
export const MIN_FILL_MS = 3000
export function submittedTooFast(loadedAt: number, now: number, minMs: number = MIN_FILL_MS): boolean {
  return now - loadedAt < minMs
}

// Miejscowosc i dzielnica: slowniki (lib/localities.ts), NIE wolny tekst (v11.2): trafiaja do promptu AI i do statystyki po 12 mies.
export const CITY_ERROR = 'Wybierz miejscowość z listy albo „Inna lokalizacja”.'
export const DISTRICT_ERROR = 'Wybierz dzielnicę z listy albo „Inna dzielnica”.'

export function validateForm(v: FormValues): FormErrors {
  const e: FormErrors = {}
  if (!v.property_type) e.property_type = 'Wybierz rodzaj nieruchomości.'
  const city = v.city.trim()
  if (city.length < 2) e.city = 'Podaj miejscowość.'
  else if (!canonicalCity(city)) e.city = CITY_ERROR
  else if (city.length > 80) e.city = 'Nazwa miejscowości jest za długa.'
  if (isKolobrzeg(city) && v.district.trim() && !canonicalDistrict(v.district)) e.district = DISTRICT_ERROR
  else if (v.property_type === 'mieszkanie' && isKolobrzeg(city) && !v.district.trim()) {
    e.district = 'Wybierz dzielnicę lub osiedle z listy. Jeśli nie ma na niej Twojej, wybierz „Inna dzielnica”.' // v14
  }

  const area = parseNum(v.area_m2)
  if (!v.area_m2.trim() || !Number.isFinite(area)) e.area_m2 = 'Podaj powierzchnię w metrach kwadratowych.'
  else if (area < 8 || area > (v.property_type === 'dzialka' ? 1000000 : 2000)) {
    e.area_m2 = v.property_type === 'dzialka' ? 'Podaj powierzchnię od 8 do 1\u00A0000\u00A0000\u00A0m².' : 'Podaj powierzchnię od 8 do 2000 m².'
  }

  if (fieldApplies(v.property_type, 'rooms') && v.rooms.trim()) {
    const r = parseNum(v.rooms)
    if (!Number.isInteger(r) || r < 1 || r > 20) e.rooms = 'Podaj liczbę pokoi od 1 do 20.'
  }
  if (fieldApplies(v.property_type, 'floor') && v.floor.trim()) {
    const f = parseNum(v.floor)
    if (!Number.isInteger(f) || f < -1 || f > 40) e.floor = 'Podaj piętro od -1 do 40 (parter to 0, suterena to -1).'
  }
  return e
}

export function buildPayload(v: FormValues, honeypot = '', turnstileToken?: string | null, attribution?: Attribution | null): EstimatePayload {
  const p: EstimatePayload = {
    property_type: v.property_type as PropertyType,
    city: canonicalCity(v.city) ?? v.city.trim(),
    area_m2: parseNum(v.area_m2),
    website: honeypot,
  }
  if (turnstileToken) p.turnstile_token = turnstileToken
  if (attribution && !isEmptyAttribution(attribution)) p.attribution = attribution
  const dist = isKolobrzeg(v.city) ? canonicalDistrict(v.district) : null
  if (dist && dist !== CALCULATOR_CONFIG.otherDistrict) p.district = dist
  if (fieldApplies(v.property_type, 'rooms') && v.rooms.trim()) p.rooms = parseNum(v.rooms)
  if (fieldApplies(v.property_type, 'floor') && v.floor.trim()) p.floor = parseNum(v.floor)
  if (fieldApplies(v.property_type, 'condition') && v.condition) p.condition = v.condition === 'deweloperski' ? 'stan_deweloperski' : v.condition
  return p
}

// ── Odpowiedz backendu ──
export type Range = { low: number; high: number }
export type EstimateOutcome =
  | { kind: 'range'; range: Range; pricePerM2: Range | null; comparables: { min: number; max: number } | null; quality: string | null; disclaimer: string | null; message: string | null
      // Dwa zakresy (backend: range_core = wezszy, range_wide = szerszy). Brak/niespojnosc -> null i widok pokazuje pojedynczy `range` jak dotad.
      rangeCore?: Range | null; rangeWide?: Range | null; pricePerM2Core?: Range | null; pricePerM2Wide?: Range | null
      // podpisany token wyceny z /estimate (bez PII, wazny ok. 2 h): wiaze zgloszenie telefonu z wycena (POST /api/public/valuation/callback); brak pola = tryb awaryjny
      valuationToken?: string }
  | { kind: 'no_numbers'; message: string | null; disclaimer: string | null; valuationToken?: string }
  | { kind: 'rate_limited'; retryAfterSeconds: number | null }
  | { kind: 'disabled' }
  | { kind: 'invalid'; message: string | null }
  | { kind: 'error'; reason: 'timeout' | 'network' | 'http' | 'invalid_response' | 'unavailable' }

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

function asRange(x: unknown): Range | null {
  if (!x || typeof x !== 'object') return null
  const { low, high } = x as { low?: unknown; high?: unknown }
  if (typeof low !== 'number' || typeof high !== 'number' || !Number.isFinite(low) || !Number.isFinite(high)) return null
  if (low <= 0 || high < low) return null
  return { low, high }
}
const str = (x: unknown): string | null => (typeof x === 'string' && x.trim() ? x : null)

// Zamienia surowa odpowiedz (status + body) na wynik dla UI. Wydzielone, zeby
// dalo sie testowac bez sieci. Liczby pokazujemy WYLACZNIE gdy mode==='range'
// i widelki sa poprawne - w kazdym innym przypadku degradujemy do 'no_numbers'.
export function interpretResponse(status: number, body: unknown): EstimateOutcome {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  if (status === 429 || b.error === 'rate_limited') {
    const s = typeof b.retry_after_seconds === 'number' && b.retry_after_seconds > 0 ? b.retry_after_seconds : null
    return { kind: 'rate_limited', retryAfterSeconds: s }
  }
  // 'disabled' (tryb "sam numer") TYLKO gdy backend jawnie mowi error='disabled'. Inne 503 (restart/deploy API) to chwilowa niedostepnosc:
  // nie wylaczamy kalkulatora na stale (13.11 poprawka przed startem reklam).
  if (b.error === 'disabled') return { kind: 'disabled' }
  if (status === 503) return { kind: 'error', reason: 'unavailable' }
  if (status === 400) return { kind: 'invalid', message: str(b.message) ?? str(b.error) }
  if (status < 200 || status >= 300) return { kind: 'error', reason: 'http' }
  if (b.ok !== true) return { kind: 'error', reason: 'invalid_response' }

  if (b.mode === 'range') {
    const range = asRange(b.range)
    if (range) {
      const c = b.comparables as { min?: unknown; max?: unknown } | undefined
      const comparables = c && typeof c.min === 'number' && typeof c.max === 'number' ? { min: c.min, max: c.max } : null
      // Dwa zakresy: tylko gdy oba poprawne i wezszy lezy w szerszym (inaczej ignorujemy oba - widok pokazuje `range`).
      let rangeCore = asRange(b.range_core), rangeWide = asRange(b.range_wide)
      if (!rangeCore || !rangeWide || rangeCore.low < rangeWide.low || rangeCore.high > rangeWide.high) { rangeCore = null; rangeWide = null }
      const pCore = rangeCore ? asRange(b.price_per_m2_core) : null
      const pWide = rangeCore ? asRange(b.price_per_m2_wide) : null
      return {
        kind: 'range', range, pricePerM2: asRange(b.price_per_m2), comparables,
        quality: str(b.quality), disclaimer: str(b.disclaimer), message: str(b.message),
        rangeCore, rangeWide, pricePerM2Core: pCore && pWide ? pCore : null, pricePerM2Wide: pCore && pWide ? pWide : null,
        ...(str(b.valuation_token) ? { valuationToken: str(b.valuation_token) as string } : {}),
      }
    }
    return { kind: 'no_numbers', message: null, disclaimer: str(b.disclaimer), ...(str(b.valuation_token) ? { valuationToken: str(b.valuation_token) as string } : {}) }
  }
  if (b.mode === 'no_numbers') return { kind: 'no_numbers', message: str(b.message), disclaimer: str(b.disclaimer), ...(str(b.valuation_token) ? { valuationToken: str(b.valuation_token) as string } : {}) }
  return { kind: 'error', reason: 'invalid_response' }
}

export const ESTIMATE_RETRY_DELAY_MS = 2000

/** Jedno ponowienie po ~2 s, gdy API chwilowo niedostepne (503 inne niz 'disabled': restart/deploy). Inne bledy bez ponowien. */
/** Wynik jednej proby + informacja, czy awaria kwalifikuje sie do proby na serwerze zapasowym (siec, czas, 502-504, 403 "Forbidden"; nigdy 200, 4xx z trescia ani 429). */
type EstimateAttempt = { outcome: EstimateOutcome; failover: boolean }

export const ESTIMATE_BACKUP_TIMEOUT_MS = 20000

export async function requestEstimate(
  url: string,
  payload: EstimatePayload,
  opts: {
    timeoutMs?: number; fetchImpl?: FetchLike; retryDelayMs?: number
    /** Adres zapasu (ten sam kontrakt co `url`). Bez niego zachowanie jak dotad. */
    backupUrl?: string
    /** Swiezy (jednorazowy) token Turnstile dla proby na zapasie; null = brak tokenu = nie probujemy zapasu. */
    freshToken?: () => Promise<string | null>
    backupTimeoutMs?: number
  } = {}
): Promise<EstimateOutcome> {
  const first = await requestEstimateAttempt(url, payload, opts)
  if (first.failover && opts.backupUrl && opts.freshToken) {
    let token: string | null = null
    try { token = await opts.freshToken() } catch { token = null }
    if (token) {
      // jedno ponowienie na zapasie; wynik zapasu jest ostateczny (bez dalszych prob)
      return (await requestEstimateAttempt(opts.backupUrl, { ...payload, turnstile_token: token }, { fetchImpl: opts.fetchImpl, timeoutMs: opts.backupTimeoutMs ?? ESTIMATE_BACKUP_TIMEOUT_MS })).outcome
    }
  }
  if (first.outcome.kind !== 'error' || first.outcome.reason !== 'unavailable') return first.outcome
  await new Promise(r => setTimeout(r, opts.retryDelayMs ?? ESTIMATE_RETRY_DELAY_MS))
  return (await requestEstimateAttempt(url, payload, opts)).outcome
}

async function requestEstimateAttempt(
  url: string,
  payload: EstimatePayload,
  opts: { timeoutMs?: number; fetchImpl?: FetchLike } = {}
): Promise<EstimateAttempt> {
  const doFetch: FetchLike = opts.fetchImpl ?? ((u, i) => fetch(u, i))
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => { timedOut = true; controller.abort() }, opts.timeoutMs ?? ESTIMATE_TIMEOUT_MS)
  try {
    const res = await doFetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
    const failover = res.status === 502 || res.status === 503 || res.status === 504
    let raw = ''
    try { raw = await res.text() } catch { /* pusta odpowiedz */ }
    let data: unknown = null
    let parsed = false
    try { data = JSON.parse(raw); parsed = true } catch { /* nie JSON */ }
    if (!parsed) {
      // 403 "Forbidden" (golowy tekst z warstwy przed serwerem, awaria 30.12) kwalifikuje sie do zapasu
      if (res.status === 403 && raw.trim().toLowerCase() === 'forbidden') return { outcome: { kind: 'error', reason: 'http' }, failover: true }
      // 502/504 z HTML-em albo pusta odpowiedz
      if (res.status === 503 || res.status === 429) return { outcome: interpretResponse(res.status, null), failover } // 503 bez JSON = 'unavailable' (nie 'disabled')
      return { outcome: { kind: 'error', reason: res.ok ? 'invalid_response' : 'http' }, failover }
    }
    const outcome = interpretResponse(res.status, data)
    // 503 z jawnym error='disabled' to decyzja serwera, nie awaria: bez zapasu
    return { outcome, failover: failover && outcome.kind !== 'disabled' }
  } catch {
    return { outcome: { kind: 'error', reason: timedOut ? 'timeout' : 'network' }, failover: true }
  } finally {
    clearTimeout(timer)
  }
}

// ── Formatowanie ──
export function formatPLN(n: number): string {
  return new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN', maximumFractionDigits: 0 }).format(n)
}
export function formatRange(r: Range): string {
  return `${formatPLN(r.low)} – ${formatPLN(r.high)}`
}

// ── Notatka do leada (pole notes w /api/public/leads) ──
// Wersja tekstow zgod i klauzuli (texts.ts: consentCall, consentShort, consentInfo, RETENTION_A_*, ORAZ zdania nad polem zgody lead.bodyRange i lead.bodyFallback, ktore wspoldefiniuja zakres zgody - P8 Prawnika 28.09; do tego snapshotu nalezy tez zdanie "Jeśli chcesz szacunku od agenta, zostaw numer telefonu i zaznacz zgodę..." na poczatku bodyRange, Krytyk 28.09). v13 = wersja OCZEKUJACA (v2-v12 zastapione przed publikacja po recenzjach Krytyka i rekomendacji prawnej 28.09):
// publikacja na produkcji wymaga zatwierdzenia tresci (Krytyk + przeglad AI; kancelaria nieangazowana wg decyzji Daniela 25.09); kazda zmiana tych tekstow = nowy numer wersji.
// Pelne brzmienie danej wersji jest wersjonowane w repo (git) - do leada zapisujemy TYLKO znacznik (limit backendu: 500 znakow).
export const CONSENT_VERSION = 'wycena-2026-09-28-v13'
export const NOTES_MAX = 490 // backend /api/public/leads zapisuje clean(notes) = pierwsze 500 znakow (odrzuca > 1000)

export function describeInput(v: FormValues): string {
  const type = PROPERTY_TYPES.find(t => t.value === v.property_type)?.label ?? v.property_type
  const cond = CONDITIONS.find(c => c.value === v.condition)?.label
  const parts = [
    `${type}, ${v.city.trim()}${v.district.trim() ? ` (${v.district.trim()})` : ''}`,
    `${v.area_m2.trim()} m²`,
  ]
  if (fieldApplies(v.property_type, 'rooms') && v.rooms.trim()) parts.push(`pokoje: ${v.rooms.trim()}`)
  if (fieldApplies(v.property_type, 'floor') && v.floor.trim()) parts.push(`piętro: ${v.floor.trim()}`)
  if (cond && fieldApplies(v.property_type, 'condition')) parts.push(`stan: ${cond}`)
  return parts.join(', ')
}

export function describeOutcome(o: EstimateOutcome | null): string {
  if (!o) return 'Wycena orientacyjna: nie wykonano.'
  if (o.kind === 'range') {
    const m2 = o.pricePerM2 ? `, ${formatRange(o.pricePerM2)}/m²` : ''
    return `Wycena orientacyjna (kalkulator na stronie): ${formatRange(o.range)}${m2}${o.quality ? `, jakość: ${o.quality}` : ''}.`
  }
  if (o.kind === 'no_numbers') return 'Wycena orientacyjna: kalkulator nie podał liczb (za mało danych) — potrzebna wycena indywidualna.'
  if (o.kind === 'disabled') return 'Wycena orientacyjna: kalkulator wyłączony — wycena indywidualna.'
  if (o.kind === 'rate_limited') return 'Wycena orientacyjna: limit zapytań — wycena indywidualna.'
  return 'Wycena orientacyjna: nie udało się obliczyć — wycena indywidualna.'
}

export function isValidPhone(p: string): boolean {
  const cleaned = p.replace(/[\s\-()]/g, '')
  return /^(\+?[1-9]\d{7,14}|\d{9})$/.test(cleaned)
}

export function readUtm(search: string): string {
  try {
    const p = new URLSearchParams(search)
    const keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']
    return keys.map(k => [k, (p.get(k) ?? '').slice(0, 80)]).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join(' ')
  } catch { return '' }
}

export type ConsentRecord = { at?: string; version?: string }

// Kiedy mozna ponowic po 429: backend zwraca retry_after_seconds z faktycznego okna (30 zapytan/h albo 3 wyceny/24 h na IP).
export function formatRetryAfter(seconds: number | null): string {
  // Zwraca fraze po "za okolo": "minutę" / "N min" / "N h" (zaokraglone w gore, maks. 24 h).
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) return '24 h'
  if (seconds < 60) return 'minutę'
  if (seconds < 3600) return `${Math.ceil(seconds / 60)} min`
  return `${Math.min(24, Math.ceil(seconds / 3600))} h`
}

// Znacznik dowodu zgody. Styl jak [Meta-zgoda] (pary klucz=wartosc oddzielone "; "), ale osobny prefiks "[Zgoda-kalkulator]":
// NIE pasuje do parsera zgod CRM (wzorzec "[Zgoda]" / "[Wypisanie]" w consentRules.ts) ani do blokady looksLikeConsentNote, wiec nie udaje wpisu podpisanego serwerem.
// UWAGA: endpoint publiczny nie podpisuje wpisow (podpis HMAC ma tylko serwer); wartosc dowodowa = wersja tekstu w repo + czas zapisu notatki po stronie CRM.
export function buildConsentMarker(c: ConsentRecord): string {
  // v11: jedyny kanal to telefon-wycena (zgoda na oddzwonienie w sprawie wyceny); marketingu w kalkulatorze nie ma (v12).
  return `[Zgoda-kalkulator] kanał=telefon-wycena; czas=${c.at ?? new Date().toISOString()}; wersja=${c.version ?? CONSENT_VERSION}`
}

// Notatka musi zmiescic sie w NOTES_MAX (backend obcina po 500 znakach). Kolejnosc = priorytet: znacznik zgody PIERWSZY, UTM ostatni
// (UTM jest obcinany; zgoda nigdy).
// clickRequest = formularz BEZ pola zaznaczenia (układ z prośbą o telefon): NIE wysyłamy znacznika zgody, tylko opis tego, co klient widział i kliknął.
export type ClickRequest = { version: string; variant: string; button: string }
export function buildLeadNotes(v: FormValues, o: EstimateOutcome | null, utm: string, c: ConsentRecord, contactWindow?: string | null, clickRequest?: ClickRequest): string {
  const lines = [
    clickRequest
      ? `Prośba o telefon (przycisk, bez pola zgody); tekst=${clickRequest.version}; wariant=${clickRequest.variant}; przycisk="${clickRequest.button}"; czas=${c.at ?? new Date().toISOString()}.`
      : buildConsentMarker(c),
    contactWindow ? `Preferowany przedział rozmowy: ${contactWindow} (niewiążący).` : '',
    `Źródło: kalkulator wyceny (z wynikiem: ${o?.kind === 'range' ? 'tak' : 'nie'}) — strona /wycena.`,
    v.property_type ? `Dane: ${describeInput(v)}.` : '',
    clickRequest && o?.kind === 'range' ? `Model AI (klient tego nie widział): ${formatRange(o.range)}.` : describeOutcome(o),
    utm ? `UTM: ${utm}` : '',
  ].filter(Boolean)
  let out = ''
  for (const l of lines) {
    const next = out ? `${out}\n${l}` : l
    if (next.length <= NOTES_MAX) { out = next; continue }
    const room = NOTES_MAX - out.length - 1
    if (room > 20) out += `\n${l.slice(0, room)}`
    break
  }
  return out
}

// v12: zrodlo leada z formularza numeru NA /wycena. Backend (retencja joba "calculator" przy CALCULATOR_SOURCES_NARROW=true) liczy
// wylacznie 'wycena_lp'. Okienko "Zamow rozmowe" (WycenaModal, Hero, Contact itd.) zostaje 'wycena_modal' - nie uzywac tej stalej poza /wycena.
export const CALCULATOR_LEAD_SOURCE = 'wycena_lp'
const ALLOWED_CONTACT_WINDOWS = new Set(['9-12', '12-15', '15-18'])

// v12: honeypot `hp_field` (backend #555: niepusty = bot) zawsze wysylany, w UI pusty; `turnstile_token` dolaczany, gdy widget go wydal (gdy nie wydal - komponent nie wysyla leada).
export function buildLeadRequest(input: { name: string; surname?: string; phone: string; values: FormValues; outcome: EstimateOutcome | null; utm: string; turnstileToken?: string | null; honeypot?: string; attribution?: Attribution | null; consentVersion?: string; contactWindow?: string | null; clickRequest?: ClickRequest }) {
  const fullName = [input.name.trim(), input.surname?.trim()].filter(Boolean).join(' ')
  const contactWindow = input.contactWindow && ALLOWED_CONTACT_WINDOWS.has(input.contactWindow) ? input.contactWindow : null
  const valuationToken = input.outcome && 'valuationToken' in input.outcome ? input.outcome.valuationToken : undefined
  return {
    full_name: fullName || 'Właściciel',
    phone: input.phone.trim(),
    source: CALCULATOR_LEAD_SOURCE,
    client_type: 'seller',
    preferred_city: input.values.city.trim(),
    notes: buildLeadNotes(input.values, input.outcome, input.utm, input.consentVersion ? { version: input.consentVersion } : {}, contactWindow, input.clickRequest),
    hp_field: input.honeypot ?? '',
    // układ z prośbą o telefon: dane dla doradcy także jako osobne pola (serwer, który ich nie zna, je pomija)
    ...(input.clickRequest && valuationToken ? { valuation_token: valuationToken } : {}),
    ...(input.clickRequest && contactWindow ? { contact_window: contactWindow } : {}),
    ...(input.turnstileToken ? { turnstile_token: input.turnstileToken } : {}),
    ...(input.attribution && !isEmptyAttribution(input.attribution) ? { attribution: input.attribution } : {}),
  }
}

// ── GA4: tylko zdarzenia i parametry nieosobowe ──
export type ValuationEvent =
  | 'wycena_view' | 'wycena_estimate_success' | 'wycena_estimate_no_numbers' | 'wycena_lead'
  // pomiar lejka (02.10.2026): dlaczego kalkulator daje 0 leadów - "nie chcą" czy "nie mogą"
  | 'wycena_estimate_error'
  | 'wycena_lead_panel_viewed' | 'wycena_lead_ts_ready' | 'wycena_lead_ts_failed'
  | 'wycena_lead_submit_blocked' | 'wycena_lead_submit' | 'wycena_lead_submit_failed'
  // D2 (09.10.2026): CTA do panelu kontaktu (placement: result | sticky), pojawienie się paska, wysyłka odłożona do czasu tokenu Turnstile
  | 'wycena_cta_click' | 'wycena_sticky_shown' | 'wycena_lead_submit_queued'
  // 12.11.2026: blad widgetu Turnstile (kazda proba) i przelaczenie na tryb "sam numer" (reason: turnstile | disabled) - odsetek po starcie reklam
  | 'wycena_turnstile_error' | 'wycena_sam_numer'
  // 11.12.2026 (flaga WYCENA_AUTOSUBMIT_ON_TOKEN): ekran 1 - klik przed tokenem (pending), wysylka po tokenie (resumed), limit czasu (timeout), blad widgetu bez wylaczania kalkulatora (fail)
  | 'wycena_s1_ts_pending' | 'wycena_s1_ts_resumed' | 'wycena_s1_ts_timeout' | 'wycena_s1_ts_fail'

// Co zrobic po bledzie widgetu Turnstile: kolejne ponowienie (reset+execute) albo tryb "sam numer". retries = ile ponowien juz wykonano.
export const TS_ERROR_MAX_RETRIES = 2
export function turnstileErrorAction(retries: number, max: number = TS_ERROR_MAX_RETRIES): 'retry' | 'fail' {
  return retries < max ? 'retry' : 'fail'
}

// Klasa przeglądarki: kampanie Meta otwierają stronę w przeglądarce wbudowanej FB/IG (inne zachowanie Turnstile/ciasteczek).
// Tylko trzy wartości - nigdy surowy User-Agent.
export function inAppBrowserClass(ua: string | null | undefined): 'fb' | 'ig' | 'other' {
  if (!ua) return 'other'
  if (/FB_IAB|FBAN|FBAV|FB4A|FBIOS/i.test(ua)) return 'fb'
  if (/Instagram/i.test(ua)) return 'ig'
  return 'other'
}

// Przedział czasu zamiast surowej liczby (mniej unikalnych wartości parametru w GA4).
export function bucketMs(ms: number): '<1s' | '1-3s' | '3-10s' | '10-30s' | '>30s' {
  if (!Number.isFinite(ms) || ms < 1000) return '<1s'
  if (ms < 3000) return '1-3s'
  if (ms < 10000) return '3-10s'
  if (ms < 30000) return '10-30s'
  return '>30s'
}

// Po tylu ms bez tokenu Turnstile panel leada pokazuje wyjście awaryjne (Zadzwoń / Spróbuj ponownie).
export const TS_STUCK_MS = 12000

// Komunikat serwera bywa kodem maszynowym ("validation_error", "captcha_failed") - użytkownikowi nie pokazujemy kodu.
export function isMachineCode(s: string | null | undefined): boolean {
  return !!s && /^[a-z][a-z0-9_]*$/.test(s)
}

// Powód, dla którego formularz leada NIE wysłał żądania (front blokuje przed siecią - serwer tego nie widzi).
export type LeadBlockReason = 'phone_invalid' | 'consent_missing' | 'turnstile_pending' | 'turnstile_failed'
export function leadBlockReason(i: { phoneValid: boolean; consent: boolean; needsToken: boolean; hasToken: boolean; tokenFailed: boolean }): LeadBlockReason | null {
  if (!i.phoneValid) return 'phone_invalid'
  if (!i.consent) return 'consent_missing'
  if (i.needsToken && !i.hasToken) return i.tokenFailed ? 'turnstile_failed' : 'turnstile_pending'
  return null
}

export function trackValuation(event: ValuationEvent, params: Record<string, string> = {}): void {
  try {
    const w = typeof window !== 'undefined' ? (window as unknown as { gtag?: (...a: unknown[]) => void; innerWidth?: number }) : undefined
    if (w && typeof w.gtag === 'function') {
      const device = deviceFromWidth(w.innerWidth) // klasa urzadzenia z szerokosci okna (bez user-agenta)
      w.gtag('event', event, device ? { ...params, urzadzenie: device } : params)
    }
  } catch {
    // analityka nigdy nie moze zepsuc formularza
  }
}
