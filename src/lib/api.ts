import { postLead, trackLeadSuccess } from '@/lib/leadSubmit'
import { markFormLeadSent } from '@/lib/leadRepeat'
import { withAttribution, type Attribution } from '@/lib/attribution'
import type { WycenaMetaTracking } from '@/lib/wycenaMetaPixel'

import { sortTeam } from '@/lib/teamOrder'
const API = process.env.NEXT_PUBLIC_API_URL ?? 'https://api.investrent.com.pl'

// Zapytania z tej strony do CRM idą z serwera Next.js (SSR), nie z przeglądarki -
// nigdy nie niosą nagłówka Origin, więc dotychczasowy mechanizm rozpoznawania
// tenanta (Origin + publiczny klucz) zawsze je odrzucał jako "nieznane źródło"
// (znalezisko 15.07.2026 - Zespół pokazywał inicjały zamiast zdjęć, bo /api/public/team
// zwracał 400 i strona cicho przełączała się na dane zapasowe). Ten nagłówek to
// prawdziwie tajny klucz serwer-serwer, nigdy nieujawniany przeglądarce.
const INTERNAL_HEADERS: Record<string, string> = process.env.INTERNAL_SERVICE_API_KEY
  ? { 'x-internal-service-key': process.env.INTERNAL_SERVICE_API_KEY, 'x-tenant-slug': 'investrent' }
  : {}

// ═══════════════════════════════════════════════════════════════════
// ODPORNOŚĆ NA BŁĘDY BACKENDU (08.10.2026, SEO: 30 z 63 adresów z sitemap.xml
// dawało na przemian 200 i 404). PRZYCZYNA (potwierdzona w logach Railway):
// backend odpowiadał na zapytania serwera Next.js kodem 429 (limit 100/min z
// jednego IP, a cały ruch SSR idzie z jednego adresu Vercela), a ta warstwa
// traktowała KAŻDY błąd jak „brak zasobu" -> notFound() -> prawdziwe HTTP 404
// widziane przez Google (i potencjalnie zapisane w cache ISR).
//
// ZASADA: 404 oznacza WYŁĄCZNIE jednoznaczne „nie istnieje" od backendu
// (HTTP 404/410). Każdy inny problem (429, 5xx, timeout, błąd sieci) to
// „serwer danych chwilowo niedostępny" i NIE może skończyć się 404:
//  - najpierw krótkie ponowienia (cold start Railway, chwilowe 5xx),
//  - potem UpstreamUnavailableError -> Next.js nie zapisuje 404; przy
//    odświeżaniu ISR dalej serwuje ostatnią poprawną wersję strony, a przy
//    pierwszym renderze zwraca 5xx (Google ponowi próbę, zamiast uznać
//    stronę za usuniętą).
// UWAGA: ponowienia NIE pomogą przy wyczerpanym limicie 429 (okno 60 s) -
// to wymaga zwolnienia zaufanych wywołań serwer-serwer z limitu po stronie
// backendu (osobny PR w investrent-crm).
// ═══════════════════════════════════════════════════════════════════
export class UpstreamUnavailableError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UpstreamUnavailableError'
  }
}

const RETRY_STATUSES = new Set([429, 502, 503, 504])
const MAX_ATTEMPTS = 3
const ATTEMPT_TIMEOUT_MS = 8000
const MAX_RETRY_WAIT_MS = 2000 // renderowanie SSR nie może czekać na reset całego okna limitu

function retryWaitMs(attempt: number, retryAfter: string | null): number {
  const fromHeader = retryAfter ? Number(retryAfter) * 1000 : NaN
  const base = Number.isFinite(fromHeader) ? fromHeader : 300 * 2 ** (attempt - 1) // 300 ms, 600 ms
  const jitter = Math.floor(Math.random() * 150)
  return Math.min(base + jitter, MAX_RETRY_WAIT_MS)
}

function sleep(ms: number) {
  return new Promise<void>(resolve => setTimeout(resolve, ms))
}

// Zwraca Response (także 4xx, w tym 404/410 - decyzja po stronie wywołującego).
// Dla 429/502/503/504 i błędów sieci ponawia; po wyczerpaniu prób rzuca
// UpstreamUnavailableError (nigdy nie „udaje" braku zasobu).
async function fetchWithRetry(url: string, init: RequestInit = {}): Promise<Response> {
  let lastReason = 'brak odpowiedzi'
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    let retryAfter: string | null = null
    try {
      const res = await fetch(url, { ...init, signal: init.signal ?? AbortSignal.timeout(ATTEMPT_TIMEOUT_MS) })
      if (!RETRY_STATUSES.has(res.status)) return res
      lastReason = `HTTP ${res.status}`
      retryAfter = res.headers.get('retry-after')
    } catch (err) {
      lastReason = err instanceof Error ? err.name : 'błąd sieci'
    }
    if (attempt < MAX_ATTEMPTS) await sleep(retryWaitMs(attempt, retryAfter))
  }
  console.error(`[api] backend niedostępny po ${MAX_ATTEMPTS} próbach (${lastReason}): ${url.replace(API, '')}`)
  throw new UpstreamUnavailableError(`${lastReason}: ${url.replace(API, '')}`)
}

async function apiFetch<T>(path: string, options?: RequestInit, signal?: AbortSignal): Promise<T | null> {
  try {
    const res = await fetchWithRetry(`${API}${path}`, { ...options, signal, headers: { ...INTERNAL_HEADERS, ...(options?.headers || {}) } })
    if (!res.ok) return null
    return res.json() as Promise<T>
  } catch {
    return null
  }
}

// ── Oferty ──
export async function getPublicOffers(params: {
  page?: number
  limit?: number
  tab?: 'new' | 'promo' | 'exclusive'
  property_type?: string
  transaction_type?: string
  agent_id?: string
} = {}, signal?: AbortSignal) {
  const q = new URLSearchParams()
  if (params.page)             q.set('page',             String(params.page))
  if (params.limit)            q.set('limit',            String(params.limit))
  if (params.tab)              q.set('tab',              params.tab)
  if (params.property_type)   q.set('property_type',   params.property_type)
  if (params.transaction_type) q.set('transaction_type', params.transaction_type)
  if (params.agent_id)         q.set('agent_id',         params.agent_id)

  return apiFetch<import('@/types').PaginatedOffers>(
    `/api/public/offers?${q}`,
    { next: { revalidate: 60 } },    // ISR 1 min
    signal
  )
}

// NAPRAWA (19.08, Google Search Console: 40 stron z bledem 404). Backend
// (GET /api/public/offers/:id) teraz rozroznia dwie sytuacje: oferta o
// nieistniejacym ID (404) vs oferta ktora ISTNIEJE ale zmienila status -
// sprzedana/wycofana (410 Gone + minimalny kontekst: typ, transakcja,
// miasto). Generyczny apiFetch() traktuje kazdy nie-OK status identycznie
// jako null, wiec ta funkcja robi wlasny fetch, zeby strona mogla pokazac
// "ta nieruchomosc zostala juz sprzedana, zobacz podobne" zamiast golego
// 404 - lepszy UX i mocniejszy sygnal SEO (410 zamiast 404 - Google usuwa
// z indeksu szybciej, nie czeka az "moze wroci").
export type PublicOfferResult =
  | { status: 'ok'; data: import('@/types').Offer }
  | { status: 'gone'; context: { property_type: string | null; transaction_type: string | null; address_city: string | null } }
  | { status: 'not_found' }

export async function getPublicOfferResult(id: string, previewToken?: string): Promise<PublicOfferResult> {
  const url = previewToken
    ? `${API}/api/public/offers/${id}?preview=${encodeURIComponent(previewToken)}`
    : `${API}/api/public/offers/${id}`
  // Tryb podgladu (13.09.2026) NIE korzysta z ISR/revalidate cache Next.js -
  // to link roboczy do jeszcze niezatwierdzonej oferty, tresc moze sie
  // zmienic miedzy kolejnymi odswiezeniami podczas przegladu, backend i tak
  // juz zwraca dla niego 'Cache-Control: no-store' (patrz routes/public.ts).
  const res = previewToken
    ? await fetchWithRetry(url, { headers: INTERNAL_HEADERS, cache: 'no-store' })
    : await fetchWithRetry(url, { headers: INTERNAL_HEADERS, next: { revalidate: 60 } })
  if (res.status === 410) {
    const body = await res.json().catch(() => null)
    return { status: 'gone', context: body?.offer_context || { property_type: null, transaction_type: null, address_city: null } }
  }
  // TYLKO jednoznaczne 404 oznacza "oferta nie istnieje". Inne bledy (429/5xx/
  // timeout) to chwilowa niedostepnosc backendu - rzucamy blad zamiast zwracac
  // 'not_found', zeby strona nie dala Google falszywego 404 (patrz naglowek).
  if (res.status === 404) return { status: 'not_found' }
  if (!res.ok) throw new UpstreamUnavailableError(`oferta ${id}: HTTP ${res.status}`)
  return { status: 'ok', data: await res.json() }
}

export async function getPublicOffer(id: string) {
  return apiFetch<import('@/types').Offer>(
    `/api/public/offers/${id}`,
    { next: { revalidate: 60 } }
  )
}

// ── Zespół ──
export async function getTeam() {
  return apiFetch<{ data: import('@/types').TeamMember[] }>(
    '/api/public/team',
    { next: { revalidate: 60 } }    // ISR 1 min
  )
}

// Licznik "N ofert" przy agencie (Team.tsx) liczony z TEGO SAMEGO zrodla co lista
// po kliknieciu (/oferty?agent_id=...): GET /api/public/offers?agent_id=...
// (pagination.total), a nie z osobnego pola offer_count z /api/public/team.
// Dwa rozne endpointy + dwa osobne cache (ISR strony + data cache fetchy) mogly
// sie zbudowac w roznych momentach i pokazac rozne liczby (09.10.2026: licznik 5
// vs lista 4). Teraz licznik i lista ida tym samym endpointem z tym samym filtrem
// agent_id (inny tylko limit), wiec liczba z jednego momentu zawsze sie zgadza.
// Gdy fetch listy sie nie uda - zostaje offer_count z /team (nigdy nie psujemy
// renderowania). Koszt: 1 lekki fetch (limit=1) na czlonka zespolu, rownolegle,
// przy kazdej regeneracji ISR (data cache 60 s).
export async function getTeamWithOfferCounts() {
  const team = await getTeam()
  if (!team?.data?.length) return team
  const data = await Promise.all(team.data.map(async (m) => {
    const list = await getPublicOffers({ agent_id: m.id, limit: 1 })
    const total = list?.pagination?.total
    return typeof total === 'number' ? { ...m, offer_count: total } : m
  }))
  return { ...team, data: sortTeam(data) }
}

// NOWE (31.08, audyt SEO - sugestia "brak snippetu z opiniami dla
// zapytania 'investrent opinie'"). Widget opinii (Reviews.tsx) jest
// komponentem klienckim ("use client") - dane realne doladowuja sie
// dopiero PO stronie przegladarki (fetch w useEffect), wiec Google przy
// indeksowaniu moglo widziec albo dane zapasowe (FALLBACK w
// Reviews.tsx), albo w ogole zadnych danych strukturalnych (schema.org),
// bo takich znacznikow NIGDZIE w kodzie nie bylo - stad brak gwiazdek w
// wynikach wyszukiwania mimo prawdziwej, wysokiej oceny 4.9/66 opinii.
// Ta funkcja pozwala pobrac TE SAME, prawdziwe dane PO STRONIE SERWERA
// (Server Component), zeby wstrzyknac znaczniki JSON-LD AggregateRating
// + Review widoczne dla robota Google od razu, w pierwszym, statycznym
// HTML-u strony - niezaleznie od tego czy/kiedy wykona sie JS w
// przegladarce.
export async function getGoogleReviews() {
  return apiFetch<{ ok: boolean; rating: number; total: number; reviews: { author: string; rating: number; text: string; time: string }[] }>(
    '/api/public/google-reviews',
    { next: { revalidate: 3600 } }  // ISR 1h - te same dane co juz cachowane po stronie CRM (REVIEWS_TTL)
  )
}

// ── Dane biura ──
export async function getOffice() {
  return apiFetch<import('@/types').Office>(
    '/api/public/office',
    { next: { revalidate: 3600 } }  // ISR 1 h
  )
}

// NOWE (16.08, Daniel: "chce miec mozliwosc APLIKACJI sugestii SEO z
// poziomu CRM"). Pobiera nadpisania tresci (w tym meta title/description)
// dla danej strony z website_content_blocks - uzywane w generateMetadata()
// stron ktore maja edytowalne SEO. Zwraca mape pusta ({}) jesli nikt
// jeszcze nic nie nadpisal (bezpieczny fallback do domyslnej tresci w
// kodzie strony samej). Revalidate 1h - zgodnosc z getOffice powyzej,
// zmiana meta tagow nie musi byc natychmiastowa co do sekundy.
export async function getPageContent(page: string) {
  return apiFetch<{ blocks: Record<string, string> }>(
    `/api/public/content/${page}`,
    { next: { revalidate: 3600 } }
  )
}

// ── Statystyki ──
export async function getStats() {
  return apiFetch<import('@/types').PublicStats>(
    '/api/public/stats',
    { next: { revalidate: 3600 } }
  )
}

// ── Formularz kontaktowy ──
export async function submitLead(payload: {
  full_name?: string
  phone?: string
  email?: string
  notes?: string
  source?: string
  client_type?: string
  offer_ref?: string // numer oferty (formularze na karcie oferty: zapytanie, kalkulator raty, czat); backend ignoruje zly format
  preferred_city?: string
  hp_field?: string // honeypot (backend: niepusty = bot)
  turnstile_token?: string
  valuation_token?: string // kalkulator (układ z prośbą o telefon)
  contact_window?: string
  attribution?: Attribution
  heard_from?: string // opcjonalne "Skąd o nas wiesz?" (lista zamknięta, patrz lib/heardFrom.ts); poza attribution, bez zgody marketingowej
  /** Meta data only when the existing Marketing category is accepted; consumed server-side only under META_CAPI_ENABLED. */
  meta_tracking?: WycenaMetaTracking
}) {
  // Nigdy nie rzuca (timeout 15 s, siec, odpowiedz nie-JSON) - zwraca { ok, reason? }.
  // Wywolujacy sprawdzaja tylko r?.ok, wiec dla nich nic sie nie zmienia poza tym,
  // ze formularz juz nie wisi na "Wysylanie...".
  // UTM z sessionStorage (tylko gdy istnieja i niepuste; bez nich cialo zadania bez zmian).
  const result = await postLead(`${API}/api/public/leads`, withAttribution(payload))
  // repeat: ten sam numer z kalkulatora wyslany ponownie (lib/leadRepeat.ts) - nie liczymy drugi raz. Inne formularze bez zmian.
  const repeat = result.ok && markFormLeadSent(payload.source, payload.phone)
  if (result.ok && !repeat) trackLeadSuccess(payload.source)
  return { ...result, repeat }
}

// ── Blog (14.08, patrz backend/src/routes/blog.ts w investrent-crm) ──
export async function getPublicBlogPosts() {
  return apiFetch<import('@/types').BlogPostSummary[]>(
    '/api/public/blog',
    { next: { revalidate: 300 } } // ISR 5 min - artykuly zmieniaja sie rzadko
  )
}

export async function getPublicBlogPost(slug: string) {
  // null = jednoznaczne 404 (wpis nie istnieje). Chwilowa niedostepnosc
  // backendu (429/5xx/timeout) rzuca UpstreamUnavailableError - NIE zwraca
  // null, bo wywolujacy zamieniłby to na notFound() (falszywe 404 dla Google).
  const res = await fetchWithRetry(`${API}/api/public/blog/${slug}`, { headers: INTERNAL_HEADERS, next: { revalidate: 300 } })
  if (res.status === 404) return null
  if (!res.ok) throw new UpstreamUnavailableError(`blog ${slug}: HTTP ${res.status}`)
  return (await res.json()) as import('@/types').BlogPost
}
