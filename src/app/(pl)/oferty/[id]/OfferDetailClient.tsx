"use client"
import { useState, useEffect, useRef } from 'react'
import Image from 'next/image'
import { MapPin, LayoutGrid, Ruler, Layers, Phone, ChevronLeft, ChevronRight, Award, Shield, Clock, ArrowLeft, X, Expand } from 'lucide-react'
import { submitLead } from '@/lib/api'
import { LEAD_ERROR_MESSAGE } from '@/lib/leadSubmit'
import { buildOfferInquiryPayload } from '@/lib/leadSubmit'
import { formatPhoneDisplay } from '@/lib/phone'
import MortgageMiniCalculator from '@/components/MortgageMiniCalculator'
import Link from 'next/link'
import PrivacyNote from '@/components/PrivacyNote'
import MapEmbed, { ConsentGate } from '@/components/ConsentEmbed'
import { OFFER_INQUIRY_ANCHOR } from '@/components/OfferStickyBar'
import { offerConditionLabel } from '@/lib/offerLabels'
import { areaLabel, offerCardTitle, cityLabel } from '@/lib/offerTitle'
import { floorOfTotalLabel, placeLabel, pricePerM2Label } from '@/lib/offerFormat'
import { formatPricePl } from '@/lib/formatNumbers'
import { priceDigits } from '@/lib/rolki'
import type { Rolka } from '@/content/rolki'
import RolkaPlayer from '@/components/RolkaPlayer'
import { RolkaNapis, ZnakPlay } from '@/components/RolkaOkladka'
import { OFFER_INQUIRY_FIELDS, validateOfferInquiry, clearFieldError, firstInvalidField, type OfferInquiryErrors, type OfferInquiryField } from '@/lib/offerInquiry'
import { offerPhotoSrcSet, offerThumbSrc, OFFER_PHOTO_SIZES } from '@/lib/offerPhoto'

interface OfferDetail {
  id: string
  ref_number: string
  title: string | null
  property_type: string
  transaction_type: string
  market_type: string
  price: number | null
  price_per_m2: number | null
  area: number | null
  rooms_count: number | null
  floor: number | null
  floors_total: number | null
  bathrooms_count: number | null
  build_year: number | null
  condition: string | null
  description: string | null
  address_city: string
  address_district: string | null
  address_street: string | null
  address_lat: number | null
  address_lng: number | null
  exclusivity: boolean
  no_rent_fee?: boolean
  admin_fee?: number | null
  // Charakterystyka energetyczna: renderowana tylko gdy pole jest wypelnione (pola doda publiczne API w backendzie; do tego czasu brak wiersza).
  energy_class?: string | null
  energy_ep?: number | string | null
  energy_ek?: number | string | null
  energy_eu?: number | string | null
  status: string
  created_at: string
  video_url?: string | null
  virtual_tour_url?: string | null
  offer_photos: Array<{ id: string; url: string; thumb_url?: string; is_main: boolean; sort_order: number }>
  agent: { full_name: string; avatar_url: string | null; phone: string | null } | null
}

// ── Wideo prezentacyjne (np. przelot dronem) ───────────────────
// NOWE (12.09.2026, Daniel: pierwsza oferta inwestycyjna z materiałem z
// drona - RESET Gąski - ale zapowiedział, że takich prezentacji będzie
// więcej, ma to być stały element, nie jednorazowy hack). Pole `video_url`
// istniało już od dawna w CRM (agent mógł je wypełnić, karta oferty
// pokazywała gołym linkiem "Film →" - patrz OfferDetailPage.tsx w
// investrent-crm), po prostu nigdy nie trafiało do publicznego API strony.
// Dowolny URL wklejony przez agenta - rozpoznajemy YouTube/Vimeo i
// osadzamy jako iframe, w przeciwnym razie traktujemy jak bezpośredni
// link do pliku wideo (np. z Supabase Storage) i renderujemy naptywnym
// <video>.
//
// NAPRAWA (13.09.2026, Daniel wprost): sam parametr rel=0 na YouTube NIE
// wystarcza - od 2018 YouTube i tak pokazuje siatke sugestii (WLASNY kanal
// + czesciowo obce) na END SCREENIE po zakonczeniu filmu, rel=0 ogranicza
// tylko "related videos" w niekt6rych miejscach, nie usuwa end-screena.
// Skonfigurowanie w YouTube Studio "end screens" na elementy tylko z
// naszego kanalu OGRANICZA natywny end-screen, ale go nie usuwa - nadal
// jest to interfejs YouTube z jego wlasnym stylem/branded controls, nie
// nasza tresc. Jedyny NIEZAWODNY sposob (udokumentowany, powszechnie
// stosowany wzorzec): YouTube IFrame Player API - nasluchujemy zdarzenia
// onStateChange(ENDED) i w tym momencie przykrywamy iframe WLASNA
// nakladka (Twoje CTA, przycisk odtworz ponownie) - koniec-ekranu YouTube
// nadal technicznie istnieje pod spodem, ale jest calkowicie zasloniety,
// wiec uzytkownik nigdy go nie widzi. To jedyna z 3 rozwazanych opcji
// ktora daje 100% pewnosc (Studio end-screens i rel=0 to tylko czesciowe
// ograniczenia natywnego zachowania YouTube, nie jego wylaczenie).
function VideoEmbed({ url }: { url: string }) {
  const youtubeMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]+)/)
  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/)
  const youtubeId = youtubeMatch?.[1] ?? null
  const embedSrc = !youtubeId && vimeoMatch ? `https://player.vimeo.com/video/${vimeoMatch[1]}` : null

  const containerRef = useRef<HTMLDivElement>(null)
  const playerRef = useRef<any>(null)
  const [ended, setEnded] = useState(false)
  // Click-to-load (25.09.2026): zadne zasoby YouTube/Vimeo nie laduja sie przed
  // kliknieciem "Zaladuj wideo"; stan tylko w pamieci komponentu (bez cookie/localStorage).
  const [ytLoaded, setYtLoaded] = useState(false)

  useEffect(() => {
    if (!youtubeId || !ytLoaded) return
    let cancelled = false

    function createPlayer() {
      if (cancelled || !containerRef.current) return
      playerRef.current = new (window as any).YT.Player(containerRef.current, {
        videoId: youtubeId,
        // youtube-nocookie: tryb rozszerzonej prywatnosci (bez cookies przed odtworzeniem)
        host: 'https://www.youtube-nocookie.com',
        playerVars: {
          // rel:0 i modestbranding to higiena minimalna (patrz komentarz
          // wyzej - NIE wystarcza samo w sobie), realna ochrona to
          // onStateChange ponizej.
          rel: 0, modestbranding: 1, iv_load_policy: 3, playsinline: 1, enablejsapi: 1, autoplay: 1,
        },
        events: {
          onStateChange: (e: any) => {
            if (e.data === (window as any).YT.PlayerState.ENDED) setEnded(true)
          },
        },
      })
    }

    if ((window as any).YT?.Player) {
      createPlayer()
    } else {
      if (!document.getElementById('youtube-iframe-api')) {
        const tag = document.createElement('script')
        tag.id = 'youtube-iframe-api'
        tag.src = 'https://www.youtube.com/iframe_api'
        document.body.appendChild(tag)
      }
      // Kilka VideoEmbed na jednej stronie nie wystepuje dzis (jedno wideo
      // na oferte), ale gdyby - lancuchujemy poprzedni callback zamiast go
      // nadpisywac.
      const prev = (window as any).onYouTubeIframeAPIReady
      ;(window as any).onYouTubeIframeAPIReady = () => { prev?.(); createPlayer() }
    }

    return () => { cancelled = true }
  }, [youtubeId, ytLoaded])

  return (
    <div style={{ background: 'white', border: '1px solid #e5e7eb', borderRadius: 14, padding: '20px', marginTop: 14 }}>
      <h2 style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 800, fontSize: 17, color: '#0d2a5c', marginBottom: 14 }}>
        🎥 Prezentacja wideo
      </h2>
      <div style={{ position: 'relative', width: '100%', aspectRatio: '16/9', borderRadius: 10, overflow: 'hidden', background: '#000' }}>
        {youtubeId ? (
          <>
            {!ytLoaded && <ConsentGate provider="youtube" onLoad={() => setYtLoaded(true)}><></></ConsentGate>}
            {ytLoaded && <div ref={containerRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />}
            {ended && (
              <div style={{
                position: 'absolute', inset: 0, background: '#0d2a5c', display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center', gap: 16, color: 'white', textAlign: 'center', padding: 24,
              }}>
                <p style={{ fontWeight: 700, fontSize: 16, margin: 0 }}>Podobał Ci się ten film?</p>
                <button
                  onClick={() => { setEnded(false); playerRef.current?.seekTo(0); playerRef.current?.playVideo() }}
                  style={{ padding: '10px 24px', background: 'white', color: '#0d2a5c', border: 'none', borderRadius: 8, fontWeight: 700, cursor: 'pointer', fontSize: 14 }}
                >
                  ▶ Odtwórz ponownie
                </button>
              </div>
            )}
          </>
        ) : embedSrc ? (
          <ConsentGate provider="vimeo">
            <iframe src={`${embedSrc}?dnt=1`} title="Prezentacja wideo oferty" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none' }} />
          </ConsentGate>
        ) : (
          // eslint-disable-next-line jsx-a11y/media-has-caption
          <video controls preload="metadata" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain' as const }}>
            <source src={url} />
          </video>
        )}
      </div>
    </div>
  )
}

// ── Lightbox ──────────────────────────────────────────────────
function Lightbox({ photos, start, onClose, label }: { photos: OfferDetail['offer_photos'], start: number, onClose: () => void, label: string }) {
  const [cur, setCur] = useState(start)

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setCur(c => Math.min(photos.length - 1, c + 1))
      if (e.key === 'ArrowLeft')  setCur(c => Math.max(0, c - 1))
    }
    document.addEventListener('keydown', handler)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', handler); document.body.style.overflow = '' }
  }, [onClose, photos.length])

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,.95)', display: 'flex', flexDirection: 'column' as const }}>
      {/* Pasek górny */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 20px', flexShrink: 0 }}>
        <span style={{ color: 'rgba(255,255,255,.7)', fontSize: 13 }}>{cur + 1} / {photos.length}</span>
        <button onClick={onClose} aria-label="Zamknij podgląd" style={{ background: 'rgba(255,255,255,.15)', border: 'none', borderRadius: '50%', width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'white' }}>
          <X size={20} />
        </button>
      </div>
      {/* Główne zdjęcie */}
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden', padding: '0 60px' }}>
        <Image src={photos[cur].url} alt={`${label} — zdjęcie ${cur + 1} z ${photos.length}`} unoptimized
          fill sizes="100vw" style={{ objectFit: 'contain' }} />
        {photos.length > 1 && (
          <>
            <button onClick={() => setCur(c => Math.max(0, c - 1))} disabled={cur === 0} aria-label="Poprzednie zdjęcie"
              style={{ position: 'absolute', left: 10, background: 'rgba(255,255,255,.15)', border: 'none', borderRadius: '50%', width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: cur === 0 ? 'default' : 'pointer', color: 'white', opacity: cur === 0 ? .3 : 1 }}>
              <ChevronLeft size={22} />
            </button>
            <button onClick={() => setCur(c => Math.min(photos.length - 1, c + 1))} disabled={cur === photos.length - 1} aria-label="Następne zdjęcie"
              style={{ position: 'absolute', right: 10, background: 'rgba(255,255,255,.15)', border: 'none', borderRadius: '50%', width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: cur === photos.length - 1 ? 'default' : 'pointer', color: 'white', opacity: cur === photos.length - 1 ? .3 : 1 }}>
              <ChevronRight size={22} />
            </button>
          </>
        )}
      </div>
      {/* Miniatury */}
      <div className="offer-thumbs" style={{ display: 'flex', gap: 6, padding: '12px 16px', overflowX: 'auto' as const, flexShrink: 0 }}>
        {photos.map((p, i) => (
          <Image key={i} src={p.thumb_url || p.url} alt={`${label} — miniatura ${i + 1}`} onClick={() => setCur(i)} unoptimized
            width={64} height={46} sizes="64px"
            style={{ width: 64, height: 46, objectFit: 'cover', borderRadius: 6, flexShrink: 0, cursor: 'pointer', opacity: i === cur ? 1 : .5, border: i === cur ? '2px solid white' : '2px solid transparent', transition: 'all .15s' }} />
        ))}
      </div>
    </div>
  )
}

// ── Galeria ───────────────────────────────────────────────────
// Miniatura z własnym powrotem do pierwotnego pliku: jeden zepsuty wariant nie zmienia pozostałych zdjęć.
function GalleryThumb({ url, alt, selected, onSelect }: { url: string, alt: string, selected: boolean, onSelect: () => void }) {
  const [failed, setFailed] = useState(false)
  const ref = useRef<HTMLImageElement>(null)
  // Błąd sprzed hydracji nie wywoła onError, więc sprawdzamy raz po zamontowaniu.
  useEffect(() => {
    const el = ref.current
    if (el && el.currentSrc && el.complete && el.naturalWidth === 0) setFailed(true)
  }, [])
  return (
    <Image ref={ref} src={failed ? url : offerThumbSrc(url)} alt={alt} onClick={onSelect} onError={() => setFailed(true)} unoptimized
      width={76} height={56} sizes="76px" loading="lazy" fetchPriority="low"
      style={{ width: 76, height: 56, objectFit: 'cover', borderRadius: 7, flexShrink: 0, cursor: 'pointer', border: selected ? '2.5px solid #1a4fa0' : '2.5px solid transparent', opacity: selected ? 1 : .6, transition: 'all .15s' }} />
  )
}

// Rolka (opcjonalna) jest pierwszym elementem galerii: okładka od razu, film dopiero po kliknięciu. `active` liczy razem z rolką,
// a podgląd na cały ekran (Lightbox) pokazuje same zdjęcia, stąd przesunięcie `extra`.
function Gallery({ photos, label, rolka, price, rent }: { photos: OfferDetail['offer_photos'], label: string, rolka?: Rolka, price: number | null, rent: boolean }) {
  const [active, setActive] = useState(0)
  const [lightbox, setLightbox] = useState(false)
  const [touchStart, setTouchStart] = useState(0)
  const [failedUrls, setFailedUrls] = useState<ReadonlySet<string>>(new Set()) // zdjęcia, których mniejszy wariant się nie wczytał
  const [playing, setPlaying] = useState(false)
  const extra = rolka ? 1 : 0
  const count = photos.length + extra
  const onRolka = !!rolka && active === 0
  const photo = photos[active - extra]
  const mainRef = useRef<HTMLImageElement>(null)
  const markFailed = (url: string) => setFailedUrls(s => (s.has(url) ? s : new Set(s).add(url)))

  // Błąd mniejszego wariantu sprzed hydracji nie wywoła onError, więc sprawdzamy raz po zamontowaniu.
  useEffect(() => {
    const el = mainRef.current
    const first = rolka ? rolka.okladkaPozioma : photos[0]?.url
    if (el && el.complete && el.naturalWidth === 0 && first) markFailed(first)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!count) return (
    <div style={{ width: '100%', aspectRatio: '4/3', background: '#f0f4ff', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 14, fontSize: 56 }}>🏠</div>
  )

  return (
    <>
      {playing && rolka && <RolkaPlayer film={rolka.film} okladka={rolka.okladka} tytul={`Film: ${label}`} onClose={() => setPlaying(false)} />}
      {lightbox && <Lightbox photos={photos} start={active - extra} onClose={() => setLightbox(false)} label={label} />}
      <div style={{ width: '100%', maxWidth: '100%' }}>
        {/* Główne zdjęcie */}
        <div style={{ position: 'relative', aspectRatio: '4/3', borderRadius: 14, overflow: 'hidden', marginBottom: 8, background: '#111', cursor: 'pointer' }}
          onTouchStart={e => setTouchStart(e.touches[0].clientX)}
          onTouchEnd={e => { const d = touchStart - e.changedTouches[0].clientX; if (Math.abs(d) > 50) d > 0 ? setActive(a => Math.min(count-1, a+1)) : setActive(a => Math.max(0, a-1)) }}>
          {/* Zwykły <img> zamiast next/image: srcset ma mieć dokładnie dwa warianty (patrz lib/offerPhoto.ts).
              Znak wodny jest w prawym dolnym rogu zdjęcia, więc kadrujemy od prawej (objectPosition: right center), a licznik stoi po lewej.
              fetchPriority="high" bez loading="lazy": React w Next 14.2.35 sam dodaje preload z tym samym srcset i sizes
              (pushImg w react-dom-server), więc osobny preload byłby powtórzeniem. */}
          {onRolka ? (
            <button type="button" className="rk-okladka rk-galeria" onClick={() => setPlaying(true)} aria-label={`Odtwórz film: ${label}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img ref={mainRef} src={rolka.okladkaPozioma} srcSet={failedUrls.has(rolka.okladkaPozioma) ? undefined : offerPhotoSrcSet(rolka.okladkaPozioma)} sizes={OFFER_PHOTO_SIZES}
                alt="" onError={() => markFailed(rolka.okladkaPozioma)} fetchPriority="high" decoding="async" />
              <RolkaNapis cena={priceDigits(price)} sprzedana={rolka.status === 'sprzedana'} wynajem={rent} />
              <ZnakPlay size={32} />
            </button>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img ref={mainRef} src={photo.url} srcSet={failedUrls.has(photo.url) ? undefined : offerPhotoSrcSet(photo.url)} sizes={OFFER_PHOTO_SIZES}
              alt={`${label} — zdjęcie ${active - extra + 1} z ${photos.length}`} onClick={() => setLightbox(true)} onError={() => markFailed(photo.url)}
              fetchPriority="high" decoding="async"
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'right center', cursor: 'pointer' }} />
          )}
          {/* Overlay przycisk fullscreen */}
          {/* Makieta V2 zostawia „Powiększ" także na okładce rolki; tam przycisk odtwarza film, więc czytnik ekranu dostaje nazwę z filmem (bez nowego tekstu na stronie). */}
          <button onClick={() => (onRolka ? setPlaying(true) : setLightbox(true))} aria-label={onRolka ? `Odtwórz film: ${label}` : undefined}
            style={{ position: 'absolute', top: 12, right: 12, background: 'rgba(0,0,0,.5)', border: 'none', borderRadius: 8, padding: '6px 10px', display: 'flex', alignItems: 'center', gap: 5, color: 'white', cursor: 'pointer', fontSize: 11, fontWeight: 600 }}>
            <Expand size={14} /> Powiększ
          </button>
          {count > 1 && (
            <>
              <button onClick={e => { e.stopPropagation(); setActive(a => Math.max(0, a-1)) }} disabled={active === 0} aria-label="Poprzednie zdjęcie"
                style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', background: 'rgba(0,0,0,.5)', border: 'none', borderRadius: '50%', width: 38, height: 38, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: active === 0 ? 'default' : 'pointer', color: 'white', opacity: active === 0 ? .3 : 1 }}>
                <ChevronLeft size={18} />
              </button>
              <button onClick={e => { e.stopPropagation(); setActive(a => Math.min(count-1, a+1)) }} disabled={active === count-1} aria-label="Następne zdjęcie"
                style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'rgba(0,0,0,.5)', border: 'none', borderRadius: '50%', width: 38, height: 38, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: active === count-1 ? 'default' : 'pointer', color: 'white', opacity: active === count-1 ? .3 : 1 }}>
                <ChevronRight size={18} />
              </button>
              {/* Na okładce rolki po lewej jest cena, więc licznik stoi po prawej; na zdjęciach po prawej jest znak wodny, więc po lewej. */}
              <span style={{ position: 'absolute', bottom: 10, ...(onRolka ? { right: 10 } : { left: 10 }), background: 'rgba(0,0,0,.6)', color: 'white', fontSize: 11, padding: '3px 9px', borderRadius: 5, fontWeight: 600 }}>
                {active + 1} / {count}
              </span>
            </>
          )}
        </div>
        {/* Miniatury */}
        {count > 1 && (
          <div className="offer-thumbs" style={{ display: 'flex', gap: 6, overflowX: 'auto' as const, paddingBottom: 6, WebkitOverflowScrolling: 'touch' as any }}>
            {rolka && (
              <button type="button" className="rk-mini" onClick={() => setActive(0)} aria-label="Film" aria-current={onRolka ? 'true' : undefined}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={offerThumbSrc(rolka.okladkaPozioma)} alt="" width={76} height={56} loading="lazy" fetchPriority="low" />
                <ZnakPlay size={11} />
              </button>
            )}
            {photos.map((p, i) => (
              <GalleryThumb key={p.id ?? i} url={p.thumb_url || p.url} alt={`${label} — miniatura ${i + 1}`} selected={i + extra === active} onSelect={() => setActive(i + extra)} />
            ))}
          </div>
        )}
      </div>
    </>
  )
}

// ── Formularz kontaktowy ──────────────────────────────────────
function ContactForm({ refNumber }: { refNumber: string }) {
  const [form, setForm] = useState({ name: '', phone: '', email: '', notes: '' })
  const [status, setStatus] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle')
  const [errors, setErrors] = useState<OfferInquiryErrors>({})
  const phoneRef = useRef<HTMLInputElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm(f => ({ ...f, [k]: e.target.value }))
    // Zmiana pola gasi jego błąd; ponowne sprawdzenie dopiero przy wysyłaniu.
    const field = OFFER_INQUIRY_FIELDS.find(f => f === k)
    if (field) setErrors(er => clearFieldError(er, field))
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (status === 'loading') return
    const found = validateOfferInquiry(form)
    setErrors(found)
    const first = firstInvalidField(found)
    if (first) { (first === 'phone' ? phoneRef : emailRef).current?.focus(); return }
    setStatus('loading')
    const res = await submitLead(buildOfferInquiryPayload(refNumber, form))
    setStatus(res?.ok ? 'ok' : 'error')
  }

  if (status === 'ok') return (
    <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 14, padding: '28px', textAlign: 'center' as const }}>
      <div style={{ fontSize: 36, marginBottom: 10 }}>✓</div>
      <div style={{ fontWeight: 700, color: '#065f46', fontSize: 17 }}>Zapytanie wysłane!</div>
      <div style={{ color: '#047857', fontSize: 13, marginTop: 5 }}>Skontaktujemy się jak najszybciej, nie później niż w ciągu 24 godzin</div>
    </div>
  )
  // 16 px: przy mniejszej czcionce iPhone przybliża stronę po dotknięciu pola. Bez outline: 'none', żeby działał globalny wskaźnik fokusu.
  const field = { width: '100%', border: '1px solid #e5e7eb', borderRadius: 10, padding: '11px 14px', fontSize: 16, fontFamily: 'inherit' }
  const invalid = (k: OfferInquiryField) => errors[k]
    ? { 'aria-invalid': true, 'aria-describedby': `oferta-${k}-blad`, style: { ...field, border: '1px solid #dc2626' } }
    : { 'aria-describedby': 'oferta-kontakt-info', style: field }
  const errorText = (k: OfferInquiryField) => errors[k] &&
    <p id={`oferta-${k}-blad`} role="alert" style={{ color: '#dc2626', fontSize: 13, margin: '4px 0 0' }}>{errors[k]}</p>
  return (
    <div style={{ background: 'white', border: '1px solid #e5e7eb', borderRadius: 14, padding: '24px' }}>
      <h3 style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 800, fontSize: 18, color: '#0d2a5c', marginBottom: 6 }}>Zapytaj o ofertę</h3>
      <p id="oferta-kontakt-info" style={{ fontSize: 13, color: '#4b5563', margin: '0 0 14px' }}>Podaj telefon lub e-mail.</p>
      <form onSubmit={submit} noValidate style={{ display: 'flex', flexDirection: 'column' as const, gap: 10 }}>
        <input type="text" name="name" autoComplete="name" aria-label="Imię i nazwisko" placeholder="Imię i nazwisko" value={form.name} onChange={set('name')} style={field} />
        <div>
          <input ref={phoneRef} type="tel" name="phone" autoComplete="tel" aria-label="Telefon" placeholder="Telefon" value={form.phone} onChange={set('phone')} {...invalid('phone')} />
          {errorText('phone')}
        </div>
        <div>
          <input ref={emailRef} type="email" name="email" autoComplete="email" aria-label="E-mail" placeholder="E-mail" value={form.email} onChange={set('email')} {...invalid('email')} />
          {errorText('email')}
        </div>
        <textarea name="notes" aria-label="Dodatkowe pytania (opcjonalnie)" placeholder="Dodatkowe pytania (opcjonalnie)" value={form.notes} onChange={set('notes')} rows={3}
          style={{ ...field, resize: 'none' as const }} />
        <button type="submit" disabled={status === 'loading'}
          style={{ background: 'linear-gradient(135deg,#1a4fa0,#0d2a5c)', color: 'white', border: 'none', borderRadius: 10, padding: '13px', fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
          {status === 'loading' ? 'Wysyłanie…' : '📩 Wyślij zapytanie — odpiszemy najpóźniej w ciągu 24 godzin'}
        </button>
        {status === 'error' && <p role="alert" style={{ color: '#dc2626', fontSize: 12, textAlign: 'center' as const }}>{LEAD_ERROR_MESSAGE}</p>}
        <PrivacyNote color="#6b7280" />
      </form>
    </div>
  )
}

// ── Główny komponent ──────────────────────────────────────────
export default function OfferDetailClient({ offer, rolka }: { offer: OfferDetail; rolka?: Rolka }) {
  // ZMIANA (CLS ofert, plan SEO v4 krok 11): uklad desktop/mobile byl wybierany stanem isDesktop ustawianym
  // dopiero po hydracji (start false), wiec na desktopie pierwszy render mial jedna kolumne, a po ~1,5 s
  // przeskakiwal do dwoch (galeria 833 -> 739 px, naglowek 22 -> 28, cena 26 -> 32): CLS ok. 0,28.
  // Teraz progi 1024 px siedza w CSS (klasy offer-* w globals.css), bez JS i bez przeskoku.

  // NAPRAWA (audyt SEO 31.07.2026, punkt 2): zdjecia mialy puste alt="" -
  // zero szansy na ruch z wyszukiwania obrazow Google, i zero kontekstowego
  // sygnalu o czym jest strona. Budujemy opisowa etykiete raz, na podstawie
  // prawdziwych danych oferty (nie wymyslonej tresci).
  // 30.12.2026 (SEO): etykieta zdjęć = typ, pokoje, metraż i miejscowość z danych oferty (np. „Mieszkanie 3 pokoje, 62 m², Kołobrzeg”),
  // zamiast reklamowego tytułu z portalu, który bywa bez miejscowości i typu. Gdy brak danych, wraca poprzedni tytuł.
  const altCore = offerCardTitle(offer)
  const altCity = cityLabel(offer.address_city)
  const photoLabel = altCore && altCity
    ? `${altCore}, ${altCity}`
    : (offer.title
      ?? `${offer.property_type === 'mieszkanie' ? 'Mieszkanie' : offer.property_type === 'dom' ? 'Dom' : 'Nieruchomość'} ${offer.transaction_type === 'wynajem' ? 'na wynajem' : 'na sprzedaż'}, ${offer.address_city}`)

  // NAPRAWA TRESCI (Weronika, feedback 01.08, ze zrzutem ekranu): dzialka
  // (IVST-GS-54) pokazywala "Lazienki: 1" i "Stan: do_zamieszkania" - pola
  // ktore dla samego gruntu nie maja zadnego sensu. Przyczyna: warunki
  // ponizej sprawdzaly WYLACZNIE czy wartosc istnieje w bazie, bez
  // sprawdzania czy dany typ nieruchomosci w ogole POWINIEN miec to pole
  // (np. jesli w bazie zostala domyslna/pozostawiona wartosc z szablonu).
  const isLand = offer.property_type === 'dzialka'
  const energyFilled = (v: unknown) => v !== null && v !== undefined && String(v).trim() !== ''
  // Stan: API zwraca surowy klucz slownika CRM (np. 'do_zamieszkania') - pokazujemy etykiete.
  const conditionLabel = offerConditionLabel(offer.condition)
  const details = [
    offer.area        && { label: 'Powierzchnia',   val: areaLabel(offer.area) },
    !isLand && offer.rooms_count && { label: 'Liczba pokoi',   val: `${offer.rooms_count}` },
    !isLand && offer.floor !== null && offer.floor !== undefined && { label: 'Piętro', val: floorOfTotalLabel(offer.floor, offer.floors_total) },
    !isLand && offer.bathrooms_count && { label: 'Łazienki',   val: `${offer.bathrooms_count}` },
    !isLand && offer.build_year  && { label: 'Rok budowy',     val: `${offer.build_year}` },
    !isLand && conditionLabel    && { label: 'Stan',           val: conditionLabel },
    offer.market_type && { label: 'Rynek',          val: offer.market_type === 'pierwotny' ? 'Pierwotny' : 'Wtórny' },
    // NAPRAWA (05.08, Daniel: "czynsz ma się wyeksportować wszędzie gdzie
    // trzeba, ma być widoczne w ofertach na stronie") - admin_fee bylo w
    // bazie i w CRM od dawna, ale nigdy nie trafialo tutaj. no_rent_fee
    // bylo zadeklarowane w interfejsie OfferDetail ale nigdzie faktycznie
    // nie uzyte (martwe pole) - teraz oba pokazane, wzajemnie sie wykluczajace.
    offer.no_rent_fee && { label: 'Czynsz', val: 'Bezczynszowe' },
    !offer.no_rent_fee && offer.admin_fee && { label: 'Czynsz administracyjny', val: formatPricePl(offer.admin_fee) || `${offer.admin_fee.toLocaleString('pl-PL')} zł` },
    // Dane z swiadectwa charakterystyki energetycznej: tylko gdy wypelnione (ustawa o charakterystyce energetycznej budynkow); bez wartosci domyslnych.
    energyFilled(offer.energy_class) && { label: 'Klasa energetyczna', val: String(offer.energy_class).trim() },
    energyFilled(offer.energy_ep) && { label: 'Wskaźnik EP', val: `${String(offer.energy_ep).trim()} kWh/(m²·rok)` },
    energyFilled(offer.energy_ek) && { label: 'Wskaźnik EK', val: `${String(offer.energy_ek).trim()} kWh/(m²·rok)` },
    energyFilled(offer.energy_eu) && { label: 'Wskaźnik EU', val: `${String(offer.energy_eu).trim()} kWh/(m²·rok)` },
    { label: 'Nr oferty', val: offer.ref_number },
  ].filter(Boolean) as Array<{ label: string; val: string }>

  const priceLabel = offer.price
    ? (formatPricePl(offer.price) || offer.price.toLocaleString('pl-PL') + ' zł') + (offer.transaction_type === 'wynajem' ? '/mies.' : '')
    : 'Cena na zapytanie'

  const mapQuery = encodeURIComponent(
    [offer.address_street, offer.address_city].filter(Boolean).join(', ') || offer.address_city
  )

  return (
    <div data-offer-ref={offer.ref_number} style={{ background: '#f8fafc', minHeight: '70vh', padding: '24px 0 64px' }}>
      <div className="container" style={{ maxWidth: '100%', overflowX: 'hidden' }}>
        <Link href="/oferty" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#1a4fa0', fontSize: 13, fontWeight: 600, textDecoration: 'none', marginBottom: 8, padding: '12px 0' }}>
          <ArrowLeft size={15} /> Wróć do ofert
        </Link>

        <div className="offer-layout">

          {/* ── Lewa kolumna ── */}
          <div style={{ minWidth: 0, maxWidth: '100%' }}>
            {offer.exclusivity && (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#1a4fa0', color: 'white', fontSize: 11, fontWeight: 700, padding: '4px 12px', borderRadius: 6, marginBottom: 12, letterSpacing: '.5px' }}>
                <Award size={13} /> NA WYŁĄCZNOŚCI
              </div>
            )}
            <h1 className="offer-title" style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 800, color: '#0d2a5c', marginBottom: 8, lineHeight: 1.2 }}>
              {offer.title ?? `${offer.property_type} · ${offer.address_city}`}
            </h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#6b7280', fontSize: 14, marginBottom: 10 }}>
              <MapPin size={14} />
              {placeLabel(offer.address_city, offer.address_district, offer.address_street)}
            </div>
            <div className="offer-price" style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 900, color: '#1a4fa0', marginBottom: 20 }}>
              {priceLabel}
              {offer.price_per_m2 && <span style={{ fontSize: 14, fontWeight: 400, color: '#6b7280', marginLeft: 10 }}>{pricePerM2Label(offer.price_per_m2)}</span>}
            </div>

            <Gallery photos={offer.offer_photos ?? []} label={photoLabel} rolka={rolka} price={offer.price} rent={offer.transaction_type === 'wynajem'} />

            {offer.video_url && <VideoEmbed url={offer.video_url} />}

            {/* Szczegóły */}
            <div style={{ background: 'white', border: '1px solid #e5e7eb', borderRadius: 14, padding: '20px', marginTop: 20 }}>
              <h2 style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 800, fontSize: 17, color: '#0d2a5c', marginBottom: 14 }}>Szczegóły nieruchomości</h2>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0 }}>
                {details.map((d, i) => (
                  <div key={i} style={{ padding: '10px 12px', background: i % 2 === 0 ? '#f8fafc' : 'white', borderRadius: i === 0 ? '8px 8px 0 0' : i === details.length - 1 ? '0 0 8px 8px' : 0, display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ fontSize: 12, color: '#6b7280' }}>{d.label}</span>
                    <span style={{ fontSize: 12, fontWeight: 600, color: '#111827', textAlign: 'right' as const }}>{d.val}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Opis */}
            {offer.description && !offer.description.startsWith('Oferta zaimportowana') && (
              <div style={{ background: 'white', border: '1px solid #e5e7eb', borderRadius: 14, padding: '20px', marginTop: 14 }}>
                <h2 style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 800, fontSize: 17, color: '#0d2a5c', marginBottom: 12 }}>Opis</h2>
                <div style={{ fontSize: 14, color: '#374151', lineHeight: 1.8, whiteSpace: 'pre-wrap' as const }}>{offer.description}</div>
              </div>
            )}

            {/* Mapa */}
            <div style={{ background: 'white', border: '1px solid #e5e7eb', borderRadius: 14, marginTop: 14, overflow: 'hidden' }}>
              <div style={{ padding: '16px 20px', borderBottom: '1px solid #f3f4f6' }}>
                <h2 style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 800, fontSize: 17, color: '#0d2a5c', margin: 0 }}>Lokalizacja</h2>
              </div>
              {/* Click-to-load (25.09.2026): mapa Google laduje sie dopiero po kliknieciu (ConsentEmbed). */}
              <MapEmbed query={mapQuery} zoom={15} height={280} title="Lokalizacja oferty" />
            </div>
          </div>

          {/* ── Prawa kolumna (sidebar) ── */}
          <div className="offer-aside">
            {offer.agent && (
              <div style={{ background: 'white', border: '1px solid #e5e7eb', borderRadius: 14, padding: '18px', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 14 }}>
                <div style={{ width: 50, height: 50, borderRadius: '50%', background: 'linear-gradient(135deg,#1a4fa0,#0d2a5c)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color: 'white', fontWeight: 800, fontSize: 18, overflow: 'hidden' }}>
                  {offer.agent.avatar_url
                    ? <Image src={offer.agent.avatar_url} alt={offer.agent.full_name} width={50} height={50} sizes="50px" style={{ width: 50, height: 50, objectFit: 'cover' }} />
                    : offer.agent.full_name[0]}
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#111827' }}>{offer.agent.full_name}</div>
                  <div style={{ fontSize: 12, color: '#6b7280' }}>Agent nieruchomości</div>
                  <a href={`tel:${(offer.agent.phone || '+48731554341').replace(/\s/g,'')}`}
                    style={{ fontSize: 13, color: '#1a4fa0', fontWeight: 600, textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4, marginTop: 4 }}>
                    <Phone size={13} /> {formatPhoneDisplay(offer.agent.phone) || '+48 731 554 341'}
                  </a>
                </div>
              </div>
            )}

            {/* Cel przycisku "Zapytaj o ofertę" z paska na telefonie (OfferStickyBar). */}
            <div id={OFFER_INQUIRY_ANCHOR} className="offer-inquiry">
              <ContactForm refNumber={offer.ref_number} />
            </div>

            {/* NOWA FUNKCJA (Daniel 30.07.2026): mini kalkulator raty, tylko
                dla ofert sprzedaży (kredyt hipoteczny nie dotyczy najmu) i
                tylko gdy oferta ma cenę. */}
            {offer.transaction_type === 'sprzedaz' && offer.price && (
              <MortgageMiniCalculator price={offer.price} refNumber={offer.ref_number} offerId={offer.id} />
            )}

            <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column' as const, gap: 8 }}>
              {[
                { icon: Shield, text: 'Bezpieczna transakcja', sub: 'Weryfikujemy stan prawny' },
                { icon: Clock,  text: 'Odpowiadamy jak najszybciej', sub: 'Najpóźniej w ciągu 24 godzin' },
                { icon: Award,  text: 'Doświadczeni eksperci',  sub: 'Kołobrzeg i okolice' },
              ].map(b => {
                const Icon = b.icon
                return (
                  <div key={b.text} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', background: '#f8fafc', borderRadius: 10 }}>
                    <Icon size={18} color="#1a4fa0" />
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#111827' }}>{b.text}</div>
                      <div style={{ fontSize: 11, color: '#6b7280' }}>{b.sub}</div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
