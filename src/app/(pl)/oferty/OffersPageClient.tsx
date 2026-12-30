"use client"
import { useState, useCallback, useEffect, useRef } from 'react'
import Image from 'next/image'
import { Search, MapPin, LayoutGrid, Ruler, Layers, ChevronLeft, ChevronRight, SlidersHorizontal, X } from 'lucide-react'
import type { Offer } from '@/types'
import Link from 'next/link'
import { areaLabel, offerCardTitle } from '@/lib/offerTitle'
import { floorLabel, placeLabel, pricePerM2Label } from '@/lib/offerFormat'
import { formatPricePl } from '@/lib/formatNumbers'
import { EMPTY_OFFERS_FILTERS, hasClientFilters, cityMatches, type OffersFilters } from '@/lib/offersFilterFromUrl'
import { fetchWithFailover } from '@/lib/upstreamFetch.js'

const API = process.env.NEXT_PUBLIC_API_URL ?? 'https://api.investrent.com.pl'

const CITIES = ['Kołobrzeg', 'Mielno', 'Dźwirzyno', 'Rewal', 'Trzebiatów', 'Kołobrzeg - Podczele', 'Kołobrzeg - Centrum']
const PROP_TYPES = [
  { value: '', label: 'Typ nieruchomości' },
  { value: 'mieszkanie', label: 'Mieszkanie' },
  { value: 'dom', label: 'Dom' },
  { value: 'dzialka', label: 'Działka' },
  { value: 'lokal', label: 'Lokal użytkowy' },
  { value: 'magazyn', label: 'Hala / magazyn' },
  { value: 'biuro', label: 'Biuro' },
  { value: 'inwestycja', label: 'Inwestycja' },
]
const TRANS_TYPES = [
  { value: '', label: 'Wszystkie' },
  { value: 'sprzedaz', label: 'Na sprzedaż' },
  { value: 'wynajem', label: 'Do wynajęcia' },
]
const MARKET_TYPES = [
  { value: '', label: 'Rynek (wszystkie)' },
  { value: 'pierwotny', label: 'Rynek pierwotny' },
  { value: 'wtorny', label: 'Rynek wtórny' },
]
const ROOMS_OPTS = [
  { value: '', label: 'Liczba pokoi' },
  { value: '1', label: '1 pokój' },
  { value: '2', label: '2 pokoje' },
  { value: '3', label: '3 pokoje' },
  { value: '4', label: '4 pokoje' },
  { value: '5', label: '5+ pokoi' },
]

type Filters = OffersFilters
const EMPTY_FILTERS: Filters = EMPTY_OFFERS_FILTERS

function priceLabel(p: number | null, t: string, clean = false) {
  if (!p) return 'Cena na zapytanie'
  const base = clean ? formatPricePl(p) : p.toLocaleString('pl-PL') + ' zł'
  if (!base) return 'Cena na zapytanie' // bez doklejania '/mies.' do napisu zastepczego
  return base + (t === 'wynajem' ? '/mies.' : '')
}

function getBadge(o: Offer) {
  if (o.exclusivity) return { label: 'NA WYŁĄCZNOŚCI', bg: '#1a4fa0' }
  if (o.status === 'zarezerwowana') return { label: 'ZAREZERWOWANA', bg: '#f59e0b' }
  return null
}

// offersPage: karta z /oferty (tytuł z typem i pokojami, zdjęcie 4/3 przyklejone do prawej, żeby nie ucinać znaku wodnego).
// Pozostałe strony z tą listą mają dotychczasowy układ. numberFormat="pl-clean" (/kupno, /wynajem, landingi sprzedaży) zmienia tylko
// zapis liczb: spacja tysięcy, cena bez groszy, metraż z przecinkiem, parter, miasto raz, ciemniejsza cena za m².
// Bez propa (m.in. /kolobrzeg, zamrożona do 19.01.2027) zapis i kolor zostają dotychczasowe.
function OfferCard({ offer, first = false, offersPage = false, clean = false }: { offer: Offer; first?: boolean; offersPage?: boolean; clean?: boolean }) {
  const badge = getBadge(offer)
  return (
    <Link href={`/oferty/${offer.slug || offer.id}`} style={{ textDecoration: 'none', display: 'block' }}>
      <div style={{ background: 'white', borderRadius: 14, border: '1px solid #e5e7eb', overflow: 'hidden', cursor: 'pointer', transition: 'transform .2s, box-shadow .2s' }}
        onMouseEnter={e => { const el = e.currentTarget as HTMLElement; el.style.transform = 'translateY(-4px)'; el.style.boxShadow = '0 14px 32px rgba(0,0,0,.1)' }}
        onMouseLeave={e => { const el = e.currentTarget as HTMLElement; el.style.transform = ''; el.style.boxShadow = '' }}>
        <div style={{ ...(offersPage ? { aspectRatio: '4 / 3' } : { height: 200 }), overflow: 'hidden', position: 'relative', background: '#f0f4ff' }}>
          {offer.main_photo
            ? <Image src={offer.main_photo_thumb || offer.main_photo} alt={offer.title ?? 'Oferta'} fill unoptimized
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 400px"
                {...(first ? { priority: true } : { loading: 'lazy' as const })} style={{ objectFit: 'cover', ...(offersPage ? { objectPosition: 'right center' } : {}) }} />
            : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 48 }}>🏠</div>
          }
          {badge && <span className={offersPage ? 'of-badge' : undefined} style={{ position: 'absolute', top: 12, left: 12, background: badge.bg, color: 'white', fontSize: 10, fontWeight: 700, padding: '4px 10px', borderRadius: 6 }}>{badge.label}</span>}
          <span className={offersPage ? 'of-ref' : undefined} style={{ position: 'absolute', top: 12, right: 12, background: 'rgba(255,255,255,.9)', color: '#6b7280', fontSize: 10, fontWeight: 600, padding: '3px 8px', borderRadius: 5 }}>{offer.ref_number}</span>
        </div>
        <div style={{ padding: '16px 18px' }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#111827', marginBottom: 5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{offersPage ? offerCardTitle(offer) : <>{offer.address_city}{offer.area ? ` · ${clean ? areaLabel(offer.area) : `${offer.area} m²`}` : ''}</>}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#6b7280', fontSize: 12, marginBottom: 12 }}>
            <MapPin size={13} /> {offersPage || clean ? placeLabel(offer.address_city, offer.address_district) : <>{offer.address_city}{offer.address_district ? `, ${offer.address_district}` : ''}</>}
          </div>
          <div style={{ display: 'flex', gap: 14, marginBottom: 12, flexWrap: 'wrap' as const }}>
            {offer.rooms_count && <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#6b7280' }}><LayoutGrid size={13} />{offer.rooms_count} pok.</span>}
            {offer.area && <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#6b7280' }}><Ruler size={13} />{offersPage || clean ? areaLabel(offer.area) : `${offer.area} m²`}</span>}
            {offer.floor !== null && offer.floor !== undefined && <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#6b7280' }}><Layers size={13} />{offersPage || clean ? floorLabel(offer.floor) : `${offer.floor} p.`}</span>}
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <span style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 800, fontSize: 20, color: '#1a4fa0' }}>{priceLabel(offer.price, offer.transaction_type, offersPage || clean)}</span>
            {offer.price_per_m2 && <span className={offersPage ? 'of-ppm' : undefined} style={{ fontSize: 11, color: clean ? '#6b7280' : '#9ca3af', whiteSpace: 'nowrap' }}>{offersPage || clean ? pricePerM2Label(offer.price_per_m2) : `${offer.price_per_m2.toLocaleString('pl-PL')} zł/m²`}</span>}
          </div>
        </div>
      </div>
    </Link>
  )
}

const SEL = (props: React.SelectHTMLAttributes<HTMLSelectElement>) => (
  <select {...props} style={{ padding: '10px 14px', borderRadius: 9, border: '1.5px solid #e5e7eb', fontSize: 13, color: '#374151', background: 'white', cursor: 'pointer', outline: 'none', ...props.style }} />
)
const INP = (props: React.InputHTMLAttributes<HTMLInputElement>) => (
  <input {...props} style={{ padding: '10px 14px', borderRadius: 9, border: '1.5px solid #e5e7eb', fontSize: 13, color: '#374151', background: 'white', outline: 'none', width: '100%', ...props.style }} />
)

export default function OffersPageClient({ initialOffers, initialTotal, defaultType = '', defaultTransaction = '', agentId = '', initialFilters, priorityFirst = false, offersPage = false, numberFormat }: {
  initialOffers: Offer[]; initialTotal: number; defaultType?: string; defaultTransaction?: string; agentId?: string; initialFilters?: Filters; priorityFirst?: boolean; offersPage?: boolean; numberFormat?: 'pl-clean'
}) {
  // Filtry z adresu (np. ?city=Szczecin z wyszukiwarki na stronie głównej) są stanem początkowym.
  // Typ i transakcja jak dotąd z defaultType/defaultTransaction (te same, którymi serwer zawęził initialOffers).
  const initF: Filters = { ...EMPTY_FILTERS, ...initialFilters, property_type: defaultType, transaction_type: defaultTransaction }
  // initialOffers z serwera nie uwzględniają filtrów klienckich (miasto, pokoje, cena, powierzchnia) ani rynku -
  // wtedy nie pokazujemy ich wcale, tylko od razu wyszukujemy z pełnymi filtrami.
  const needsInitialSearch = hasClientFilters(initF) || !!initF.market_type
  const [filters, setFilters] = useState<Filters>(initF)
  const [offers, setOffers] = useState<Offer[]>(needsInitialSearch ? [] : initialOffers)
  const [total, setTotal] = useState(needsInitialSearch ? 0 : initialTotal)
  const [loading, setLoading] = useState(needsInitialSearch)
  // Miejscowość, dla której pokazano bieżący wynik (do komunikatu przy 0 wynikach).
  const [appliedCity, setAppliedCity] = useState(initF.rooms || initF.price_min || initF.price_max || initF.area_min || initF.area_max ? '' : initF.city)

  // Pobierz oferty przy załadowaniu strony (fallback gdy SSR nie zadziałał) —
  // MUSI zachować te same filtry co initialOffers, inaczej pusty wynik
  // (np. brak ofert wynajmu) zamienia się w niefiltrowaną listę wszystkiego.
  useEffect(() => {
    if (needsInitialSearch) {
      doSearch(initF, 1)
      return
    }
    if (offers.length === 0) {
      setLoading(true)
      const q = new URLSearchParams({ limit: '9', page: '1' })
      if (defaultTransaction) q.set('transaction_type', defaultTransaction)
      if (defaultType)        q.set('property_type', defaultType)
      if (agentId)            q.set('agent_id', agentId)
      fetchWithFailover(`${API}/api/public/offers?${q}`)
        .then(r => r.json())
        .then(d => {
          if (d.data && d.data.length > 0) {
            setOffers(d.data)
            setTotal(d.pagination?.total ?? d.data.length)
          }
        })
        .catch(() => {})
        .finally(() => setLoading(false))
    }
  }, [])
  const [page, setPage] = useState(1)
  const [showAdvanced, setShowAdvanced] = useState(false)
  // Panel filtrów na telefonie, tylko /oferty: w pasku zostaje lokalizacja i „Filtry", reszta jest w panelu (klasy .of-* w globals.css).
  const [panelOpen, setPanelOpen] = useState(false)
  // Panel jest tylko na telefonie: po poszerzeniu okna (obrót, desktop) zamykamy go, żeby nie został bez przycisku „Filtry".
  useEffect(() => {
    if (!offersPage || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(min-width: 769px)')
    const onChange = () => { if (mq.matches) setPanelOpen(false) }
    onChange()
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [offersPage])
  const LIMIT = 9

  const f = (k: keyof Filters) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setFilters(prev => ({ ...prev, [k]: e.target.value }))

  const activeFilterCount = Object.entries(filters).filter(([, v]) => v !== '').length
  const panelFilterCount = activeFilterCount - (filters.city ? 1 : 0)
  const countText = loading ? 'Szukanie…' : `${total} ${total === 1 ? 'oferta' : total < 5 ? 'oferty' : 'ofert'}`

  // Filtry, których API nie obsługuje (miasto, pokoje, cena, powierzchnia) są
  // stosowane po stronie klienta. Wtedy NIE można paginować po stronie serwera —
  // serwer zwraca niefiltrowaną stronę, a total/pages liczy z niefiltrowanej
  // liczby ofert (strony puste / błędna liczba stron). Pobieramy więc komplet
  // ofert (zawężony filtrami serwerowymi), filtrujemy lokalnie i stronicujemy lokalnie.
  const reqId = useRef(0)

  const applyClientFilters = (list: Offer[], fil: Filters) => {
    let results = list
    if (fil.city)      results = results.filter(o => cityMatches(o.address_city, fil.city))
    if (fil.rooms)     results = results.filter(o => { const r = parseInt(fil.rooms); return r === 5 ? (o.rooms_count ?? 0) >= 5 : o.rooms_count === r })
    if (fil.price_min) results = results.filter(o => (o.price ?? 0) >= parseInt(fil.price_min))
    if (fil.price_max) results = results.filter(o => (o.price ?? Infinity) <= parseInt(fil.price_max))
    if (fil.area_min)  results = results.filter(o => (o.area ?? 0) >= parseInt(fil.area_min))
    if (fil.area_max)  results = results.filter(o => (o.area ?? Infinity) <= parseInt(fil.area_max))
    return results
  }

  const doSearch = useCallback(async (fil: Filters, p: number) => {
    const myReq = ++reqId.current
    setLoading(true)
    // Komunikat "brak ofert w miejscowości" tylko, gdy miasto jest jedynym filtrem klienckim (inaczej 0 wyników może wynikać z pokoi/ceny).
    setAppliedCity(fil.rooms || fil.price_min || fil.price_max || fil.area_min || fil.area_max ? '' : fil.city.trim())
    try {
      const base = new URLSearchParams()
      if (fil.transaction_type) base.set('transaction_type', fil.transaction_type)
      if (fil.property_type)   base.set('property_type',   fil.property_type)
      if (fil.market_type)     base.set('market_type',     fil.market_type)
      if (agentId)             base.set('agent_id',        agentId)

      if (!hasClientFilters(fil)) {
        // Tylko filtry serwerowe — paginacja po stronie serwera
        const q = new URLSearchParams(base); q.set('limit', String(LIMIT)); q.set('page', String(p))
        const data = await (await fetchWithFailover(`${API}/api/public/offers?${q}`)).json()
        if (myReq !== reqId.current) return
        setOffers((data.data ?? []) as Offer[])
        setTotal(data.pagination?.total ?? 0)
        return
      }

      // Filtry klienckie — pobierz wszystkie strony (max 24/stronę), filtruj i stronicuj lokalnie
      let all: Offer[] = []
      let pages = 1
      for (let sp = 1; sp <= pages && sp <= 20; sp++) {
        const q = new URLSearchParams(base); q.set('limit', '24'); q.set('page', String(sp))
        const data = await (await fetchWithFailover(`${API}/api/public/offers?${q}`)).json()
        all = all.concat((data.data ?? []) as Offer[])
        pages = data.pagination?.pages ?? 1
      }
      if (myReq !== reqId.current) return
      const filtered = applyClientFilters(all, fil)
      const maxPage = Math.max(1, Math.ceil(filtered.length / LIMIT))
      const safePage = Math.min(p, maxPage)
      if (safePage !== p) setPage(safePage)
      setOffers(filtered.slice((safePage - 1) * LIMIT, safePage * LIMIT))
      setTotal(filtered.length)
    } catch {
      if (myReq !== reqId.current) return
      setOffers([])
      setTotal(0)
    } finally { if (myReq === reqId.current) setLoading(false) }
  }, [agentId])

  function goToPage(np: number) { setPage(np); doSearch(filters, np); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  function search() { setPanelOpen(false); setPage(1); doSearch(filters, 1) }

  function reset() {
    const empty = EMPTY_FILTERS
    setFilters(empty)
    setPage(1)
    doSearch(empty, 1)
  }

  const totalPages = Math.ceil(total / LIMIT)

  return (
    <div style={{ background: '#f8fafc', minHeight: '60vh' }}>
      {/* ── Pasek filtrów ── */}
      <div className={offersPage ? 'of-bar' : undefined} data-open={offersPage ? panelOpen : undefined} style={{ background: 'white', borderBottom: '1px solid #e5e7eb', padding: '18px 0', position: 'sticky', top: 76, zIndex: 50, boxShadow: '0 2px 12px rgba(0,0,0,.05)' }}>
        <div className="container">
          {/* Wiersz główny */}
          <div className="of-row" style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' as const, marginBottom: showAdvanced ? 14 : 0 }}>
            <SEL className="of-extra" aria-label="Rynek" value={filters.market_type} onChange={f('market_type')}>
              <option value="">Rynek (wszystkie)</option>
              <option value="pierwotny">Rynek pierwotny</option>
              <option value="wtorny">Rynek wtórny</option>
            </SEL>
            <SEL className="of-extra" aria-label="Rodzaj transakcji" value={filters.transaction_type} onChange={f('transaction_type')}>
              {TRANS_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </SEL>
            <SEL className="of-extra" aria-label="Typ nieruchomości" value={filters.property_type} onChange={f('property_type')} style={{ minWidth: 160 }}>
              {PROP_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </SEL>
            <div className="of-city" style={{ position: 'relative' as const, flex: '1 1 180px' }}>
              <MapPin size={14} style={{ position: 'absolute' as const, left: 12, top: '50%', transform: 'translateY(-50%)', color: '#9ca3af', pointerEvents: 'none' as const }} />
              <INP aria-label="Lokalizacja" placeholder="Lokalizacja (np. Kołobrzeg)" value={filters.city} onChange={f('city')} style={{ paddingLeft: 34, width: '100%' }}
                {...(offersPage ? { enterKeyHint: 'search' as const, onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') { e.currentTarget.blur(); search() } } } : {})} />
              {offersPage && <button type="button" className="of-go" onClick={search} aria-label="Szukaj"><Search size={18} aria-hidden="true" /></button>}
            </div>
            {offersPage && (
              <button type="button" className="of-toggle" onClick={() => setPanelOpen(o => !o)} aria-expanded={panelOpen}>
                <SlidersHorizontal size={16} aria-hidden="true" /> Filtry{panelFilterCount > 0 ? ` (${panelFilterCount})` : ''}
              </button>
            )}
            <button className="of-more" onClick={() => setShowAdvanced(a => !a)}
              style={{ padding: '10px 16px', borderRadius: 9, border: '1.5px solid', borderColor: showAdvanced ? '#1a4fa0' : '#e5e7eb', background: showAdvanced ? '#eff6ff' : 'white', color: showAdvanced ? '#1a4fa0' : '#6b7280', fontSize: 13, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' as const }}>
              <SlidersHorizontal size={14} />
              Więcej filtrów
              {activeFilterCount > 2 && <span style={{ background: '#1a4fa0', color: 'white', borderRadius: '50%', width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 800 }}>{activeFilterCount - 2}</span>}
            </button>
            <button className="of-more" onClick={search}
              style={{ background: '#1a4fa0', color: 'white', border: 'none', borderRadius: 9, padding: '10px 24px', fontSize: 13, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 7, whiteSpace: 'nowrap' as const }}>
              <Search size={14} /> Szukaj
            </button>
            {activeFilterCount > 0 && (
              <button className="of-more" onClick={reset} style={{ background: 'none', border: 'none', color: '#6b7280', fontSize: 12, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}>
                <X size={13} /> Wyczyść
              </button>
            )}
            <span className="of-more" style={{ marginLeft: 'auto', color: '#6b7280', fontSize: 13, whiteSpace: 'nowrap' as const }}>
              {countText}
            </span>
          </div>

          {/* Zaawansowane filtry */}
          {(showAdvanced || panelOpen) && (
            <div className="of-extra of-adv" style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 10, paddingTop: 14, borderTop: '1px solid #f0f0f0' }}>
              <div>
                <label style={{ fontSize: 11, fontWeight: 700, color: '#6b7280', letterSpacing: '.5px', textTransform: 'uppercase' as const, display: 'block', marginBottom: 5 }}>Pokoje</label>
                <SEL aria-label="Liczba pokoi" value={filters.rooms} onChange={f('rooms')} style={{ width: '100%' }}>
                  {ROOMS_OPTS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </SEL>
              </div>
              <div>
                <label style={{ fontSize: 11, fontWeight: 700, color: '#6b7280', letterSpacing: '.5px', textTransform: 'uppercase' as const, display: 'block', marginBottom: 5 }}>Cena od (zł)</label>
                <INP type="number" placeholder="np. 200000" value={filters.price_min} onChange={f('price_min')} />
              </div>
              <div>
                <label style={{ fontSize: 11, fontWeight: 700, color: '#6b7280', letterSpacing: '.5px', textTransform: 'uppercase' as const, display: 'block', marginBottom: 5 }}>Cena do (zł)</label>
                <INP type="number" placeholder="np. 800000" value={filters.price_max} onChange={f('price_max')} />
              </div>
              <div>
                <label style={{ fontSize: 11, fontWeight: 700, color: '#6b7280', letterSpacing: '.5px', textTransform: 'uppercase' as const, display: 'block', marginBottom: 5 }}>Pow. od (m²)</label>
                <INP type="number" placeholder="np. 30" value={filters.area_min} onChange={f('area_min')} />
              </div>
              <div>
                <label style={{ fontSize: 11, fontWeight: 700, color: '#6b7280', letterSpacing: '.5px', textTransform: 'uppercase' as const, display: 'block', marginBottom: 5 }}>Pow. do (m²)</label>
                <INP type="number" placeholder="np. 150" value={filters.area_max} onChange={f('area_max')} />
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                <button onClick={search}
                  style={{ width: '100%', background: '#0d2a5c', color: 'white', border: 'none', borderRadius: 9, padding: '10px 14px', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
                  Zastosuj
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Siatka ofert ── */}
      <div className={offersPage ? 'container of-list' : 'container'} style={{ paddingTop: 32, paddingBottom: 56 }}>
        {offersPage && (
          <div className="of-count">
            <span role="status">{countText}</span>
            {activeFilterCount > 0 && <button type="button" onClick={reset}><X size={14} aria-hidden="true" /> Wyczyść</button>}
          </div>
        )}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '80px 0', color: '#9ca3af', fontSize: 16 }}>Szukanie ofert…</div>
        ) : offers.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '80px 0' }}>
            {defaultTransaction === 'wynajem' && activeFilterCount === 0 ? (
              <>
                <div style={{ fontSize: 56, marginBottom: 16 }}>🔑</div>
                <div style={{ fontSize: 18, fontWeight: 700, color: '#111827', marginBottom: 8 }}>Baza online to tylko część naszej oferty</div>
                <p style={{ color: '#6b7280', fontSize: 14, marginBottom: 24, maxWidth: 420, margin: '0 auto 24px' }}>
                  Skontaktuj się z nami — wiele mieszkań na wynajem nigdy nie trafia na stronę.
                </p>
                <a href="/kontakt" style={{ display: 'inline-flex', alignItems: 'center', background: '#059669', color: 'white', fontWeight: 700, padding: '11px 24px', borderRadius: 10, textDecoration: 'none', fontSize: 14 }}>Skontaktuj się</a>
              </>
            ) : (
              <>
                <div style={{ fontSize: 56, marginBottom: 16 }}>🔍</div>
                <div style={{ fontSize: 18, fontWeight: 700, color: '#111827', marginBottom: 8 }}>{appliedCity ? `Brak ofert w miejscowości ${appliedCity}` : 'Brak ofert spełniających kryteria'}</div>
                <p style={{ color: '#6b7280', fontSize: 14, marginBottom: 24 }}>Zmień filtry lub skontaktuj się z nami — pomożemy znaleźć coś dla Ciebie</p>
                <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' as const }}>
                  {appliedCity
                    ? <a href={agentId ? `/oferty?agent_id=${encodeURIComponent(agentId)}` : '/oferty'} style={{ display: 'inline-flex', alignItems: 'center', background: 'white', color: '#1a4fa0', border: '1.5px solid #1a4fa0', borderRadius: 10, padding: '11px 24px', fontSize: 14, fontWeight: 700, textDecoration: 'none' }}>Zobacz wszystkie oferty</a>
                    : <button onClick={reset} style={{ background: 'white', color: '#1a4fa0', border: '1.5px solid #1a4fa0', borderRadius: 10, padding: '11px 24px', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>Wyczyść filtry</button>}
                  <a href="/kontakt" style={{ display: 'inline-flex', alignItems: 'center', background: '#1a4fa0', color: 'white', fontWeight: 700, padding: '11px 24px', borderRadius: 10, textDecoration: 'none', fontSize: 14 }}>Skontaktuj się</a>
                </div>
              </>
            )}
          </div>
        ) : (
          <>
            {/* auto-fill (nie auto-fit): przy 1-2 wynikach puste kolumny zostaja, karta ma normalna szerokosc zamiast rozciagac sie na caly wiersz. */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 22, marginBottom: 36 }}>
              {offers.map((o, i) => <OfferCard key={o.id} offer={o} first={priorityFirst && i === 0} offersPage={offersPage} clean={numberFormat === 'pl-clean'} />)}
            </div>
            {totalPages > 1 && (
              <div className={offersPage ? 'of-pg' : undefined} style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8 }}>
                <button onClick={() => goToPage(Math.max(1, page - 1))} disabled={page === 1} aria-label="Poprzednia strona"
                  style={{ width: 38, height: 38, borderRadius: '50%', border: '1.5px solid #e5e7eb', background: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: page === 1 ? .4 : 1 }}>
                  <ChevronLeft size={16} />
                </button>
                {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => i + 1).map(p => (
                  <button key={p} onClick={() => goToPage(p)}
                    style={{ width: 38, height: 38, borderRadius: '50%', border: '1.5px solid', borderColor: p === page ? '#1a4fa0' : '#e5e7eb', background: p === page ? '#1a4fa0' : 'white', color: p === page ? 'white' : '#374151', fontWeight: p === page ? 700 : 400, cursor: 'pointer', fontSize: 14 }}>
                    {p}
                  </button>
                ))}
                <button onClick={() => goToPage(Math.min(totalPages, page + 1))} disabled={page === totalPages} aria-label="Następna strona"
                  style={{ width: 38, height: 38, borderRadius: '50%', border: '1.5px solid #e5e7eb', background: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: page === totalPages ? .4 : 1 }}>
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
