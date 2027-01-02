"use client"
import { useCallback, useEffect, useRef, useState } from 'react'
import { Calculator, CheckCircle, MessageCircle, Phone } from 'lucide-react'
import { submitLead } from '@/lib/api'
import { freshTurnstileToken } from '@/lib/leadSubmit'
import { getAttribution, utmForLead } from '@/lib/attribution'
import { trackContactEvent } from '@/lib/track'
import Breadcrumb from '@/components/Breadcrumb'
import WycenaModal from '@/components/WycenaModal'
import Turnstile from './Turnstile'
import { WYCENA_AUTOSUBMIT_ON_TOKEN } from '@/lib/wycenaFlags'
import { s1ClickAction, s1FailAction, s1WaitingStep } from '@/lib/wycenaS1Token'
import PhoneBlock from './PhoneBlock'
import DetailsQuestions from './DetailsQuestions'
import { resultShowsPrices } from '@/lib/wycenaPricesShown'
import MarketCard from './MarketCard'
import { showAiEstimate } from '@/lib/wycenaAiVisibility'
import { PHONE_BLOCK_TEXTS } from './phoneBlockTexts'
import { PHONE_BLOCK_ON, WYCENA_LAYOUT_V4_ACTIVE, WYCENA_META_TRACKING_ON, WYCENA_RESULT_V2_MODE, WYCENA_RESULT_V2_ELIGIBLE, WYCENA_SCREEN1_V4_ELIGIBLE, WYCENA_SCREEN1_V4_MODE, WYCENA_RESULT_V4F_ELIGIBLE, WYCENA_FUNNEL_EVENTS_V2, WYCENA_WA_TEXT_V2_ON } from '@/lib/wycenaFlags'
import { whatsappTextFor } from '@/lib/wycenaWhatsapp'
import { planFunnelEvent, metaVariantParams, type FunnelStage, type ResultKind } from '@/lib/wycenaFunnelEvents'
import { DEFAULT_FLOOR, DEFAULT_ROOMS, FLOOR_CHOICES, ROOMS_CHOICES, cardFilters, pickScreen1Arm, screen1CardCondition, screen1NoteChoices, screen1Variant, type Screen1CardCondition, type FloorChoice, type RoomsChoice, type Screen1Arm } from '@/lib/wycenaScreen1V4'
import type { MarketCardFilters } from '@/lib/marketCard'
import { WYCENA_SCREEN1_V4_TEXTS as S1 } from './wycenaScreen1V4Texts'
import WycenaMetaPixel, { trackWycenaMetaLead, trackWycenaMetaCustom } from '@/components/WycenaMetaPixel'
import { hasAdsConsent, hasGoogleAdsConsent, onConsentChange, useConsent } from '@/lib/consentStore'
import { analyticsAllowed } from '@/lib/consent'
import { whenGtagReady } from '@/lib/whenGtagReady'
import { attributionWithGclid } from '@/lib/gclid'
import { buildWycenaMetaTracking } from '@/lib/wycenaMetaPixel'
import { useMetaConsentReceipt } from './useMetaConsentReceipt'
import { createPreResultSteps, leadSendFailCode, sendFunnelStep, trackLeadSend, trackLeadSendClick } from '@/lib/funnel'
import AnalizaForm from './AnalizaForm'
import { WYCENA_ANALIZA_ON, WYCENA_PHONE_GATE_ACTIVE as GATE_FLAG_ON } from '@/lib/wycenaFlags'
import type { GateSales } from '@/lib/wycenaPhoneGate'
import { PHONE_GATE_NOTICE_VERSION, PHONE_GATE_TEXTS as PG, formalError } from './phoneGateTexts'
import { analizaSlot } from '@/lib/wycenaAnaliza'
import {
  CONDITIONS, EMPTY_FORM, OFFICE_PHONE, PROPERTY_TYPES,
  TS_STUCK_MS, bucketMs, buildLeadRequest, buildPayload, inAppBrowserClass, isKolobrzeg, isMachineCode, fieldApplies, formatPLN, formatRange, formatRetryAfter, isOutOfScope, isValidPhone,
  leadBlockReason, readUtm, requestEstimate, submittedTooFast, trackValuation, validateForm,
  type EstimateOutcome, type FormErrors, type FormValues,
} from '@/lib/valuation'
import { T } from './texts'
import { WYCENA_V4_TEXTS as V4 } from './wycenaV4Texts'
import { WYCENA_V2_TEXTS as V2 } from './wycenaV2Texts'
import { WYCENA_RESULT_V4F_TEXTS as R4 } from './wycenaResultV4fTexts'
import { CITY_LIST, KOLOBRZEG_DISTRICTS, OTHER_CITY, OTHER_DISTRICT } from '@/lib/localities'
import { DEFAULT_BACKUP_API_URL } from '@/lib/upstreamFetch.js'

const API = process.env.NEXT_PUBLIC_API_URL ?? 'https://api.investrent.com.pl'
const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ''
const ESTIMATE_URL = `${API}/api/public/valuation/estimate`
// Serwer zapasowy: wspolne ustawienie NEXT_PUBLIC_BACKUP_API_URL (domyslnie ten sam adres co w upstreamFetch). Jedno ponowienie tylko przy awarii glownego, patrz requestEstimate.
const BACKUP_API = process.env.NEXT_PUBLIC_BACKUP_API_URL ?? DEFAULT_BACKUP_API_URL
const BACKUP_ESTIMATE_URL = `${BACKUP_API}/api/public/valuation/estimate`
const ESTIMATE_BACKUP_TOKEN_WAIT_MS = 7000

const card: React.CSSProperties = { background: 'white', borderRadius: 20, padding: 'clamp(20px, 4vw, 32px)', boxShadow: '0 8px 32px rgba(13,42,92,.08)', border: '1px solid #e2e8f0' }
// v2: blok numeru bez zagnieżdżonej karty (jest już w karcie wyniku) - tylko linia oddzielająca, bez własnego tła/cienia/paddingu
const flatLead: React.CSSProperties = { borderTop: '1px solid #e2e8f0', paddingTop: 16, marginTop: 8 }
const label: React.CSSProperties = { display: 'block', fontWeight: 600, fontSize: 14, color: '#0d2a5c', marginBottom: 6 }
const hint: React.CSSProperties = { fontSize: 13, color: '#475569', marginTop: 4 }
const errStyle: React.CSSProperties = { fontSize: 13, color: '#b91c1c', marginTop: 4, fontWeight: 600 }
const h2: React.CSSProperties = { fontFamily: 'var(--font-montserrat)', fontWeight: 800, fontSize: 22, color: '#0d2a5c', margin: '0 0 8px', lineHeight: 1.25 }

const phoneHref = 'tel:+48731554341'
const whatsappHref = `https://wa.me/48731554341?text=${encodeURIComponent(whatsappTextFor(WYCENA_WA_TEXT_V2_ON, T.lead.whatsappText))}`
const iabClass = () => (typeof navigator === 'undefined' ? 'other' : inAppBrowserClass(navigator.userAgent))
// Przyklejony pasek jest tylko na telefonie (CSS: ukryty od 768 px) - pomiar i podniesienie launchera tylko tam.
const isPhoneWidth = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 767px)').matches

function Field({ id, text, hintText, error, children }: { id: string; text: string; hintText?: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} style={label}>{text}</label>
      {children}
      {hintText && <div id={`${id}-hint`} style={hint}>{hintText}</div>}
      {error && <div id={`${id}-err`} role="alert" style={errStyle}>{error}</div>}
    </div>
  )
}

function describedBy(id: string, hasHint: boolean, hasErr: boolean) {
  return [hasHint ? `${id}-hint` : '', hasErr ? `${id}-err` : ''].filter(Boolean).join(' ') || undefined
}

export default function WycenaClient({ initialEnabled = true }: { initialEnabled?: boolean }) {
  const [available, setAvailable] = useState(initialEnabled) // false = tryb sam numer (flaga albo 503)
  const [modalOpen, setModalOpen] = useState(false)
  const [tsToken, setTsToken] = useState<string | null>(null)
  const [tsReset, setTsReset] = useState(0)
  const [tsNotice, setTsNotice] = useState<'pending' | null>(null)
  // flaga WYCENA_AUTOSUBMIT_ON_TOKEN: klik przed tokenem = oczekiwanie i automatyczna wysylka po tokenie (limit TS_STUCK_MS, wyjscie awaryjne zamiast wylaczenia kalkulatora)
  const [s1Waiting, setS1Waiting] = useState(false)
  const [s1Stuck, setS1Stuck] = useState(false)
  const [s1Failed, setS1Failed] = useState(false)
  const [s1TsAttempt, setS1TsAttempt] = useState(0)
  const s1WaitStart = useRef(0)
  const s1FallbackRef = useRef<HTMLDivElement>(null)
  const [tooFast, setTooFast] = useState(false) // zbyt szybkie wyslanie (prog czasowy) - neutralny komunikat
  const loadedAt = useRef(Date.now())
  const [values, setValues] = useState<FormValues>(EMPTY_FORM)
  const [errors, setErrors] = useState<FormErrors>({})
  const [honeypot, setHoneypot] = useState('')
  const [phase, setPhase] = useState<'form' | 'loading' | 'after'>('form')
  const [outcome, setOutcome] = useState<EstimateOutcome | null>(null)
  const [submittedValues, setSubmittedValues] = useState<FormValues>(EMPTY_FORM)
  // to samo + pokoje i pietro z chipow ekranu 1 - tylko do notatki zgloszenia (silnik ich nie dostaje)
  const [leadValues, setLeadValues] = useState<FormValues>(EMPTY_FORM)
  const inFlight = useRef(false)
  const resultRef = useRef<HTMLDivElement>(null)
  // D2: CTA do panelu kontaktu + przyklejony pasek (telefon), gdy panel nie jest w polu widzenia
  const leadWrapRef = useRef<HTMLDivElement>(null)
  const [leadInView, setLeadInView] = useState(false)
  const [ctaInView, setCtaInView] = useState(false)
  const [armed, setArmed] = useState(false)
  const [leadDone, setLeadDone] = useState(false)
  const [cardKind, setCardKind] = useState<'card' | 'nodata' | 'none' | 'v4f' | null>(null)
  const [cardPrices, setCardPrices] = useState(false)
  // PHONE_GATE: wariant karty telefonu; raz poznanej odpowiedzi nie nadpisuje pozniejszy blad zawezania
  const [gateSalesState, setGateSalesState] = useState<GateSales | null>(null)
  const [gateOffers, setGateOffers] = useState(false) // czy na ekranie sa ceny z ogloszen (bez nich inne naglowki)
  const onGateSales = useCallback((s: GateSales, offersShown: boolean) => { setGateOffers(offersShown); setGateSalesState(prev => (s === 'unknown' && prev ? prev : s)) }, [])
  const stickyLogged = useRef(false)
  // wynik_v2: tryb 'ab' losuje wariant 50/50 przy wejsciu (bez cookies i storage); do czasu losowania (SSR/hydracja) obowiazuje uklad dotychczasowy.
  const [v2Arm, setV2Arm] = useState<'v2' | 'v1' | null>(WYCENA_RESULT_V2_ELIGIBLE && WYCENA_RESULT_V2_MODE === 'on' ? 'v2' : null)
  useEffect(() => { if (WYCENA_RESULT_V2_ELIGIBLE && WYCENA_RESULT_V2_MODE === 'ab') setV2Arm(Math.random() < 0.5 ? 'v2' : 'v1') }, [])
  const v2Active = WYCENA_RESULT_V2_ELIGIBLE && v2Arm === 'v2'
  // ekran 1 v4: tryb 'ab' losuje wariant A (2 pola) / B (4 pola) przy wejsciu, tylko w pamieci strony (bez cookies, storage i identyfikatora); 'on' = zawsze B.
  const [s1Arm, setS1Arm] = useState<Screen1Arm | null>(WYCENA_SCREEN1_V4_ELIGIBLE ? pickScreen1Arm(WYCENA_SCREEN1_V4_MODE === 'on' ? 'on' : 'off') : null)
  useEffect(() => { if (WYCENA_SCREEN1_V4_ELIGIBLE && WYCENA_SCREEN1_V4_MODE === 'ab') setS1Arm(pickScreen1Arm('ab')) }, [])
  // W trybie AB bramka telefonu należy wyłącznie do wariantu B (cztery pola); A zachowuje dotychczasowy formularz i treści.
  const GATE_ON = GATE_FLAG_ON && (!(WYCENA_SCREEN1_V4_ELIGIBLE && WYCENA_SCREEN1_V4_MODE === 'ab') || s1Arm === 'b')
  const s1Active = WYCENA_SCREEN1_V4_ELIGIBLE && s1Arm !== null
  const [roomsChoice, setRoomsChoice] = useState<RoomsChoice>(DEFAULT_ROOMS)
  const [floorChoice, setFloorChoice] = useState<FloorChoice>(DEFAULT_FLOOR)
  const [s1Filters, setS1Filters] = useState<MarketCardFilters | undefined>(undefined) // filtry zamrozone w chwili wyslania formularza
  const [s1Condition, setS1Condition] = useState<Screen1CardCondition | null>(null)
  const baseFunnelVariant: { variant?: string } = WYCENA_RESULT_V2_ELIGIBLE && v2Arm ? { variant: v2Arm === 'v2' ? 'wynik_v2' : 'wynik_v1' } : PHONE_BLOCK_ON ? { variant: 'phone_block' } : {}
  const s1Variant = s1Active && s1Arm ? screen1Variant(s1Arm) : ''
  // wariant licznika: [a-z0-9_.-], max 32 znaki po stronie CRM (np. ekran1_4pola.wynik_v2)
  const funnelVariant: { variant?: string } = s1Variant ? { variant: [s1Variant, baseFunnelVariant.variant].filter(Boolean).join('.') } : baseFunnelVariant
  const startLogged = useRef(false)
  // jeden wykonawca etapow lejka (mapa i plan w wycenaFunnelEvents.ts): licznik CRM zawsze jak dotad, Meta custom tylko przy fladze FUNNEL_EVENTS_V2 i zgodzie Reklamowych
  const emitStage = (stage: FunnelStage, resultKind?: ResultKind) => {
    const plan = planFunnelEvent(stage, { enabled: WYCENA_FUNNEL_EVENTS_V2, adsConsent: hasAdsConsent(), variant: funnelVariant.variant, resultKind })
    sendFunnelStep(plan.funnel.step, plan.funnel.variant ? { variant: plan.funnel.variant } : {})
    if (plan.meta && plan.meta.method === 'trackCustom') trackWycenaMetaCustom(plan.meta.name, plan.meta.params)
    // start przed zgoda Reklamowych (baner zwykle akceptowany PO wpisaniu metrazu): zapamietujemy i wysylamy raz, dopiero gdy zgoda przyjdzie w tej samej wizycie
    else if (stage === 'start' && WYCENA_FUNNEL_EVENTS_V2 && !hasAdsConsent()) pendingStartMeta.current = { ...metaVariantParams(funnelVariant.variant) } as Record<string, string>
  }
  const pendingStartMeta = useRef<Record<string, string> | null>(null)
  useEffect(() => onConsentChange((_a, _m, ads) => {
    if (!ads || !pendingStartMeta.current) return
    const params = pendingStartMeta.current
    pendingStartMeta.current = null
    // krotkie opoznienie: WycenaMetaPixel (ten sam sygnal zgody) musi najpierw zaladowac Pixela
    setTimeout(() => trackWycenaMetaCustom('WycenaStart', params), 300)
  }), [])
  const ga4Variant: Record<string, string> = WYCENA_FUNNEL_EVENTS_V2 ? metaVariantParams(funnelVariant.variant) : {}
  const showSticky = !v2Active && available && cardKind !== 'v4f' && phase === 'after' && !!outcome && armed && !leadInView && !ctaInView && !leadDone && !(GATE_ON && outcome?.kind === 'range')

  // wycena_view: GA4 powstaje dopiero po zgodzie na analitykę, więc czekamy na zgodę i na gtag; najwyżej raz na wizytę
  const analyticsOn = analyticsAllowed(useConsent())
  const viewSent = useRef(false)
  useEffect(() => {
    if (!analyticsOn || viewSent.current) return
    return whenGtagReady(() => { viewSent.current = true; trackValuation('wycena_view') })
  }, [analyticsOn])
  const entryLogged = useRef(false)
  useEffect(() => { // krok 'entry' po ustaleniu ramienia testu (w trybie 'ab' tuz po losowaniu), zeby wariant byl poprawny
    if (entryLogged.current) return
    if (WYCENA_RESULT_V2_ELIGIBLE && WYCENA_RESULT_V2_MODE === 'ab' && !v2Arm) return
    if (WYCENA_SCREEN1_V4_ELIGIBLE && WYCENA_SCREEN1_V4_MODE === 'ab' && !s1Arm) return
    entryLogged.current = true; sendFunnelStep('entry', funnelVariant)
  }, [v2Arm, s1Arm]) // eslint-disable-line react-hooks/exhaustive-deps
  // kroki przed wynikiem (form_visible, turnstile_blocked): raz na wizyte; form_visible dopiero po 'entry' (wariant juz ustalony)
  const [preResult] = useState(() => createPreResultSteps())
  const submitRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = submitRef.current
    if (!el || !entryLogged.current || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return
      preResult.formVisible(funnelVariant)
      io.disconnect()
    }, { threshold: 0.5 })
    io.observe(el)
    return () => io.disconnect()
  }, [v2Arm, s1Arm, phase, available]) // eslint-disable-line react-hooks/exhaustive-deps
  // licznik lejka (flaga NEXT_PUBLIC_WYCENA_FUNNEL, domyslnie wylaczony): consent_screen = pojawienie sie bloku/panelu telefonu po wyniku
  const consentLogged = useRef(false)
  useEffect(() => {
    if (phase !== 'after') { consentLogged.current = false; return }
    if (!consentLogged.current && (outcome?.kind === 'range' || outcome?.kind === 'no_numbers')) { consentLogged.current = true; sendFunnelStep('consent_screen', funnelVariant) }
  }, [phase, outcome]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (phase !== 'after') return
    // D2: wynik z przyciskiem kontaktu ma trafić na pierwszy ekran (baner nad formularzem zajmuje większość telefonu): focus dla czytników + przewinięcie na górę wyniku
    resultRef.current?.focus({ preventScroll: true })
    resultRef.current?.scrollIntoView({ behavior: 'instant', block: 'start' })
  }, [phase])
  useEffect(() => {
    if (phase !== 'after') { setLeadInView(false); setCtaInView(false); setArmed(false); return }
    // krótkie uzbrojenie: obserwatory potrzebują chwili na pierwszy odczyt, inaczej pasek mignąłby przy samym wyniku
    setArmed(false)
    const armTimer = window.setTimeout(() => setArmed(true), 700)
    const lead = leadWrapRef.current
    const cta = document.getElementById('wy-result-cta')
    if (typeof IntersectionObserver === 'undefined') return
    // pasek pokazujemy dopiero, gdy ani CTA przy wyniku, ani panel kontaktu nie są w polu widzenia (bez dubla przycisku na pierwszym ekranie)
    // panel liczymy jako "dotarty", gdy jego początek wejdzie w górne ~65% ekranu albo użytkownik przewinął go już w górę (pasek nie wraca pod panelem)
    const ioLead = new IntersectionObserver(entries => {
      const e = entries[entries.length - 1]
      setLeadInView(e.isIntersecting || e.boundingClientRect.bottom <= 0)
    }, { rootMargin: '0px 0px -35% 0px', threshold: 0 })
    const ioCta = new IntersectionObserver(entries => setCtaInView(entries.some(e => e.isIntersecting)), { threshold: 0.5 })
    if (lead) ioLead.observe(lead)
    if (cta) ioCta.observe(cta)
    return () => { window.clearTimeout(armTimer); ioLead.disconnect(); ioCta.disconnect() }
  }, [phase, outcome, cardKind]) // cardKind: formularz (leadWrapRef) montuje sie dopiero po zaladowaniu karty rynku
  useEffect(() => {
    if (!showSticky || !isPhoneWidth()) return
    // pomiar: pasek liczymy jako pokazany, dopiero gdy był widoczny co najmniej chwilę (nie przy mignięciu podczas przewijania)
    const logTimer = window.setTimeout(() => {
      if (!stickyLogged.current) { stickyLogged.current = true; trackValuation('wycena_sticky_shown', { mode: outcome?.kind ?? 'none', iab: iabClass() }) }
    }, 800)
    // launcher kontaktu (prawy dolny róg) nie może zasłaniać paska ani być przez niego zasłonięty
    const root = document.documentElement
    root.style.setProperty('--fab-bottom', '88px')
    return () => { window.clearTimeout(logTimer); root.style.removeProperty('--fab-bottom') }
  }, [showSticky, outcome])

  function goToLead(placement: 'result' | 'sticky') {
    trackValuation('wycena_cta_click', { placement, mode: outcome?.kind ?? 'none', iab: iabClass() })
    const el = leadWrapRef.current
    if (!el) return
    // bez animacji ("instant"): niezawodne w przeglądarkach wbudowanych FB/IG i zgodne z prefers-reduced-motion
    el.scrollIntoView({ behavior: 'instant', block: 'start' })
    document.getElementById('wy-phone')?.focus({ preventScroll: true })
  }

  function set<K extends keyof FormValues>(k: K, v: FormValues[K]) {
    if (!startLogged.current) { startLogged.current = true; emitStage('start') }
    setValues(prev => ({ ...prev, [k]: v }))
    if (errors[k]) setErrors(prev => ({ ...prev, [k]: undefined }))
  }

  async function onSubmit(e?: React.FormEvent) {
    e?.preventDefault()
    if (inFlight.current) return // blokada podwojnego wyslania
    if (WYCENA_AUTOSUBMIT_ON_TOKEN && s1Waiting && !tsToken) return // klik juz zapamietany, czekamy na token: kolejne klikniecia ignorowane
    // Minimalny czas od zaladowania strony (odsiew najprostszych botow). Tylko front, ta sama odpowiedz co przy zwyklym bledzie.
    if (submittedTooFast(loadedAt.current, Date.now())) { setTooFast(true); return }
    setTooFast(false)
    // ekran 1 v4: tylko mieszkania; pokoje i pietro (chipy) NIE ida do silnika wyceny (zawezaja tylko ceny ofertowe w karcie rynku; kafel transakcji liczony wg metrazu, bez pokoi); dzielnica opcjonalna (przenosi sie do "Zawez wynik").
    const sendValues: FormValues = s1Active ? { ...values, property_type: 'mieszkanie', district: values.district, rooms: '', floor: '' } : values
    const errs = validateForm(sendValues)
    if (s1Active) delete errs.district
    if (GATE_ON) for (const k of Object.keys(errs) as (keyof FormErrors)[]) { const m = errs[k]; if (m) errs[k] = formalError(m) }
    setErrors(errs)
    if (Object.keys(errs).length) {
      const first = (['property_type', 'city', 'district', 'area_m2', 'rooms', 'floor'] as const).find(k => errs[k])
      if (first) document.getElementById(`wy-${first}`)?.focus()
      return
    }
    const clickAction = s1ClickAction({ autosubmit: WYCENA_AUTOSUBMIT_ON_TOKEN, needsToken: !!TURNSTILE_SITE_KEY, hasToken: !!tsToken, waiting: s1Waiting, stuck: s1Stuck, failed: s1Failed })
    if (clickAction === 'legacy_pending') { setTsNotice('pending'); return }
    if (clickAction === 'ignore') return
    if (clickAction === 'wait') {
      s1WaitStart.current = Date.now()
      setS1Waiting(true)
      trackValuation('wycena_s1_ts_pending', { iab: iabClass() })
      return
    }
    if (clickAction === 'fallback') { s1FallbackRef.current?.scrollIntoView({ behavior: 'instant', block: 'center' }); return }
    setS1Waiting(false)
    setTsNotice(null)
    inFlight.current = true
    setPhase('loading')
    const res = await requestEstimate(ESTIMATE_URL, buildPayload(sendValues, honeypot, tsToken, getAttribution()), TURNSTILE_SITE_KEY ? { backupUrl: BACKUP_ESTIMATE_URL, freshToken: () => freshTurnstileToken(ESTIMATE_BACKUP_TOKEN_WAIT_MS) } : undefined)
    inFlight.current = false
    if (TURNSTILE_SITE_KEY) { setTsToken(null); setTsReset(n => n + 1) } // token jest jednorazowy
    if (res.kind === 'invalid') {
      // blad walidacji po stronie serwera - zostajemy w formularzu. Serwer zwraca kod maszynowy ("validation_error",
      // "captcha_failed") - nie pokazujemy go użytkownikowi, tylko zrozumiały komunikat.
      trackValuation('wycena_estimate_error', { kind: 'invalid', code: res.message && isMachineCode(res.message) ? res.message : 'other', iab: iabClass() })
      const friendly = res.message === 'captcha_failed' ? `${GATE_ON ? PG.errors.captchaFailed : T.errors.captchaFailed} ${OFFICE_PHONE}`
        : res.message && !isMachineCode(res.message) ? res.message
        : `${GATE_ON ? PG.errors.invalid : T.errors.invalid} ${OFFICE_PHONE}`
      sendFunnelStep('reject', { ...funnelVariant, reason: res.message === 'captcha_failed' ? 'captcha' : 'invalid' })
      setErrors({ area_m2: friendly })
      setPhase('form')
      return
    }
    if (res.kind === 'error' || res.kind === 'rate_limited') {
      trackValuation('wycena_estimate_error', { kind: res.kind, ...(res.kind === 'error' ? { reason: res.reason } : {}), iab: iabClass() })
      sendFunnelStep('reject', { ...funnelVariant, reason: res.kind === 'rate_limited' ? 'rate_limited' : res.kind === 'error' ? (res.reason === 'unavailable' ? 'http' : res.reason) : 'error' })
    }
    if (res.kind === 'disabled') { trackValuation('wycena_sam_numer', { reason: 'disabled', iab: iabClass() }); setAvailable(false); setOutcome(null); setPhase('form'); return }
    setSubmittedValues(sendValues)
    setLeadValues(s1Active && s1Arm === 'b' ? { ...sendValues, ...screen1NoteChoices(roomsChoice, floorChoice) } : sendValues)
    const s1District = s1Active ? buildPayload(sendValues).district : undefined
    setS1Filters(s1Active ? { ...(s1Arm === 'b' ? cardFilters(roomsChoice, floorChoice) : {}), ...(s1District ? { district: s1District } : {}) } : undefined)
    setS1Condition(s1Active ? screen1CardCondition(sendValues.condition) : null)
    setGateSalesState(null); setGateOffers(false)
    setOutcome(res)
    if (res.kind === 'range') trackValuation('wycena_estimate_success', { property_type: sendValues.property_type, ...ga4Variant })
    else if (res.kind === 'no_numbers') trackValuation('wycena_estimate_no_numbers', { property_type: sendValues.property_type, ...ga4Variant })
    if (res.kind === 'range' || res.kind === 'no_numbers') emitStage('result', res.kind)
    setPhase('after')
  }

  // flaga WYCENA_AUTOSUBMIT_ON_TOKEN: po wydaniu tokenu zapamietany klik wysyla sie sam (te same dane z formularza); blad lub limit czasu konczy oczekiwanie
  useEffect(() => {
    const step = s1WaitingStep({ waiting: s1Waiting, hasToken: !!tsToken, stuck: s1Stuck, failed: s1Failed })
    if (step === 'send') {
      trackValuation('wycena_s1_ts_resumed', { wait: bucketMs(Date.now() - s1WaitStart.current), iab: iabClass() })
      setS1Waiting(false)
      void onSubmit()
    } else if (step === 'stop') {
      setS1Waiting(false)
      s1FallbackRef.current?.scrollIntoView({ behavior: 'instant', block: 'center' })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s1Waiting, tsToken, s1Stuck, s1Failed])
  useEffect(() => {
    if (!s1Waiting) return
    const t = setTimeout(() => { setS1Stuck(true); preResult.turnstileBlocked('timeout', funnelVariant); trackValuation('wycena_s1_ts_timeout', { iab: iabClass() }) }, TS_STUCK_MS)
    return () => clearTimeout(t)
  }, [s1Waiting])
  function retryS1Turnstile() {
    setS1Failed(false); setS1Stuck(false); setS1Waiting(false)
    setTsToken(null)
    setS1TsAttempt(n => n + 1) // nowy widget (takze gdy skrypt Cloudflare sie nie zaladowal)
  }

  function reset() {
    setLeadDone(false)
    setCardKind(null)
    setOutcome(null)
    setPhase('form')
  }

  // wynik v4f (flaga NEXT_PUBLIC_WYCENA_RESULT_V4F): blok numeru przenosi sie DO karty wyniku (kolejnosc wg makiety: kafle, szczegoly, numer, trend i zawezanie, zastrzezenie)
  const v4fActive = cardKind === 'v4f'
  const aiShown = !GATE_ON && !v2Active && showAiEstimate(cardKind)
  const pricesShown = resultShowsPrices({ outcomeKind: outcome?.kind, layoutV4: WYCENA_LAYOUT_V4_ACTIVE, aiShown, cardShowsPrices: cardPrices })
  // flaga ANALIZA: jedno krotkie pole od razu pod przedzialem ZASTEPUJE dotychczasowy panel kontaktu (jeden formularz, jeden Turnstile).
  // Formularz montujemy dopiero, gdy przedzial jest na ekranie: przy ukladzie v4 pokazuje go karta rynku (cardKind null = jeszcze laduje: nic;
  // 'nodata'/'none' = brak przedzialu: zostaje dotychczasowy panel). Inaczej zamontowalby sie dwa razy (falszywe "formularz widoczny", utrata wpisanych danych).
  const analiza = analizaSlot(!GATE_ON && WYCENA_ANALIZA_ON && outcome?.kind === 'range', WYCENA_LAYOUT_V4_ACTIVE, cardKind)
  const leadNode = outcome?.kind === 'range' && (!GATE_ON || gateSalesState) && analiza !== 'wait' && (analiza === 'form' || WYCENA_LAYOUT_V4_ACTIVE) ? (
    <div ref={leadWrapRef} id="wy-lead" style={{ scrollMarginTop: 88 }}>
      {analiza === 'form'
        ? <AnalizaForm outcome={outcome} values={leadValues} funnelVariant={funnelVariant.variant} onDone={counted => { setLeadDone(true); if (counted) sendFunnelStep('submit', funnelVariant) }} />
        : <LeadPanel outcome={outcome} values={leadValues} v4Contact gate={GATE_ON ? gateSalesState ?? undefined : undefined} offersShown={gateOffers} v2={v2Active || WYCENA_RESULT_V4F_ELIGIBLE} v4NoData={cardKind === 'nodata'} pricesShown={pricesShown} funnelVariant={funnelVariant.variant} onDone={counted => { setLeadDone(true); if (counted) sendFunnelStep('submit', funnelVariant) }} />}
    </div>
  ) : null

  return (
    <>
    <WycenaMetaPixel />
    <div className="wy-hero" style={{ background: 'linear-gradient(135deg, #0d2a5c, #1a4fa0)', padding: '32px 0 36px' }}>
      <div className="container" style={{ maxWidth: 860 }}>
        <Breadcrumb light={true} crumbs={[{ label: 'Strona główna', href: '/' }, { label: 'Wycena nieruchomości' }]} />
        <h1 style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 800, fontSize: 'clamp(26px, 5vw, 38px)', color: 'white', letterSpacing: '-1px', lineHeight: 1.15, marginBottom: 14 }}>
          {available ? (GATE_ON && phase === 'after' && outcome?.kind === 'range' ? (gateSalesState && !gateOffers ? PG.headlineNoOffers : PG.headline(isKolobrzeg(submittedValues.city))) : v2Active && phase === 'after' && outcome?.kind === 'range' ? V2.resultH1 : cardKind === 'v4f' && phase === 'after' && outcome?.kind === 'range' ? R4.h1 : T.h1) : T.h1Off}
        </h1>
        <p className={available ? 'wy-intro-full' : undefined} style={{ color: 'rgba(255,255,255,.9)', fontSize: 16, lineHeight: 1.7, maxWidth: 620, margin: 0 }}>{available ? (GATE_ON ? PG.screen1.intro : T.intro) : T.introOff}</p>
        {available && <p className="wy-intro-short" style={{ color: 'rgba(255,255,255,.9)', fontSize: 15, lineHeight: 1.55, maxWidth: 620, margin: 0 }}>{GATE_ON ? PG.screen1.introShort : PHONE_BLOCK_TEXTS.mobileIntroShort}</p>}
        {available && <p className="wy-analiza-note" style={{ color: 'rgba(255,255,255,.9)', fontSize: 15, lineHeight: 1.6, maxWidth: 620, margin: '12px 0 0' }}>{T.analizaNote}</p>}
      </div>
    </div>
    <div className="wy-pad" style={{ background: '#f8fafc', padding: '32px 0 64px' }}>
      <div className="container" style={{ maxWidth: 860, display: 'flex', flexDirection: 'column', gap: 24 }}>

        {!available && <LeadPanel outcome={null} values={EMPTY_FORM} />}

        {available && phase !== 'after' && (
          <form onSubmit={onSubmit} noValidate style={card} className={s1Active ? 'wy-start wy-s1' : 'wy-start'} aria-labelledby="wy-form-title" aria-busy={phase === 'loading'}>
            {/* ekran 1 v4 (E1i): bez nagłówka i bez notki o gwiazdkach/dzielnicy - tych pól tu nie ma; tytuł zostaje dla czytników */}
            <h2 id="wy-form-title" className={s1Active ? 'wy-sr' : undefined} style={s1Active ? undefined : h2}>{T.formTitle}</h2>
            {!s1Active && <p style={{ ...hint, marginTop: 0, marginBottom: 20 }}>{T.requiredNote}</p>}

            {/* Honeypot: ukryte pole, czlowiek go nie widzi ani nie dotyka */}
            <div className="wy-hp" aria-hidden="true">
              <label>Nie wypełniaj tego pola
                <input type="text" name="website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={e => setHoneypot(e.target.value)} />
              </label>
            </div>

            {s1Active && s1Arm ? (<Screen1V4Fields arm={s1Arm} gate={GATE_ON} values={values} errors={errors} set={set} rooms={roomsChoice} setRooms={setRoomsChoice} floor={floorChoice} setFloor={setFloorChoice} />) : (<div className="wy-grid">
              <Field id="wy-property_type" text={`${T.fields.property_type} *`} error={errors.property_type}>
                <select id="wy-property_type" className="wy-field" required aria-required="true" value={values.property_type}
                  aria-invalid={!!errors.property_type} aria-describedby={describedBy('wy-property_type', false, !!errors.property_type)}
                  onChange={e => set('property_type', e.target.value as FormValues['property_type'])}>
                  <option value="">{T.fields.property_type_placeholder}</option>
                  {PROPERTY_TYPES.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </Field>

              <Field id="wy-area_m2" text={`${T.fields.area_m2} *`} error={errors.area_m2}>
                <input id="wy-area_m2" className="wy-field" type="text" inputMode="decimal" autoComplete="off" required aria-required="true"
                  value={values.area_m2} aria-invalid={!!errors.area_m2} aria-describedby={describedBy('wy-area_m2', false, !!errors.area_m2)}
                  onChange={e => set('area_m2', e.target.value)} />
              </Field>

              <Field id="wy-city" text={`${T.fields.city} *`} hintText={T.fields.city_hint} error={errors.city}>
                <input id="wy-city" className="wy-field" type="text" list="wy-city-list" autoComplete="off" required aria-required="true"
                  value={values.city} aria-invalid={!!errors.city} aria-describedby={describedBy('wy-city', true, !!errors.city)}
                  onChange={e => set('city', e.target.value)} onFocus={e => e.currentTarget.select()} placeholder="Wpisz miejscowość" />
                <datalist id="wy-city-list">{[...CITY_LIST, OTHER_CITY].map(c => <option key={c} value={c} />)}</datalist>
              </Field>

              {isKolobrzeg(values.city) && (
                <Field id="wy-district" text={T.fields.district} hintText={T.fields.district_hint} error={errors.district}>
                  <select id="wy-district" className="wy-field" value={values.district} aria-invalid={!!errors.district}
                    aria-describedby={describedBy('wy-district', true, !!errors.district)} onChange={e => set('district', e.target.value)}>
                    <option value="">{T.fields.district_placeholder}</option>
                    {[...KOLOBRZEG_DISTRICTS, OTHER_DISTRICT].map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </Field>
              )}

              {fieldApplies(values.property_type, 'rooms') && (
                <Field id="wy-rooms" text={T.fields.rooms} error={errors.rooms}>
                  <input id="wy-rooms" className="wy-field" type="text" inputMode="numeric" autoComplete="off"
                    value={values.rooms} aria-invalid={!!errors.rooms} aria-describedby={describedBy('wy-rooms', false, !!errors.rooms)}
                    onChange={e => set('rooms', e.target.value)} />
                </Field>
              )}

              {fieldApplies(values.property_type, 'floor') && (
                <Field id="wy-floor" text={T.fields.floor} hintText={T.fields.floor_hint} error={errors.floor}>
                  <input id="wy-floor" className="wy-field" type="text" inputMode="numeric" autoComplete="off"
                    value={values.floor} aria-invalid={!!errors.floor} aria-describedby={describedBy('wy-floor', true, !!errors.floor)}
                    onChange={e => set('floor', e.target.value)} />
                </Field>
              )}

              {fieldApplies(values.property_type, 'condition') && (
                <Field id="wy-condition" text={T.fields.condition}>
                  <select id="wy-condition" className="wy-field" value={values.condition}
                    onChange={e => set('condition', e.target.value as FormValues['condition'])}>
                    <option value="">{T.fields.condition_placeholder}</option>
                    {CONDITIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </Field>
              )}
            </div>)}

            {tooFast && <p role="alert" style={{ ...errStyle, marginTop: 16 }}>{GATE_ON ? PG.screen1.tryAgain : T.errors.tryAgain}</p>}
            {Object.keys(errors).some(k => errors[k as keyof FormErrors]) && (
              <p role="alert" style={{ ...errStyle, marginTop: 16 }}>{GATE_ON ? PG.screen1.errorSummary : T.formErrorSummary}</p>
            )}

            {available && TURNSTILE_SITE_KEY && (
              <div style={{ marginTop: 16 }}>
                <Turnstile key={s1TsAttempt} siteKey={TURNSTILE_SITE_KEY} resetKey={tsReset} onToken={t => { setTsToken(t); if (t) { setTsNotice(null); setS1Stuck(false); setS1Failed(false) } }} onError={attempt => trackValuation('wycena_turnstile_error', { attempt: String(attempt), iab: iabClass() })} onFail={() => { preResult.turnstileBlocked('blocked', funnelVariant); if (s1FailAction(WYCENA_AUTOSUBMIT_ON_TOKEN) === 'fallback') { trackValuation('wycena_s1_ts_fail', { iab: iabClass() }); setS1Failed(true); return } trackValuation('wycena_sam_numer', { reason: 'turnstile', iab: iabClass() }); setAvailable(false) }} />
                {WYCENA_AUTOSUBMIT_ON_TOKEN && (s1Stuck || s1Failed) && !tsToken && (
                  <div ref={s1FallbackRef} role="alert" style={{ marginTop: 12, padding: '12px 14px', border: '1px solid #fcd34d', background: '#fffbeb', borderRadius: 12 }}>
                    <p style={{ margin: '0 0 6px', fontSize: 14, color: '#92400e', fontWeight: 600 }}>{T.errors.turnstileStuck}</p>
                    <p style={{ margin: '0 0 10px', fontSize: 14, color: '#475569' }}>{GATE_ON ? PG.lead.altBody : T.lead.altBody}</p>
                    <ContactFallback placement="wycena_s1_fallback" formal={GATE_ON} />
                    <button type="button" className="wy-linkbtn" style={{ marginTop: 6 }} onClick={retryS1Turnstile}>{GATE_ON ? PG.lead.turnstileRetry : T.errors.turnstileRetry}</button>
                  </div>
                )}
                {tsNotice === 'pending' && <p role="alert" style={errStyle}>{GATE_ON ? PG.lead.turnstilePending : T.errors.turnstilePending}</p>}
              </div>
            )}

            <div ref={submitRef} className="wy-s1-submit" style={{ marginTop: 24 }}>
              <button type="submit" className="wy-btn" disabled={phase === 'loading' || s1Waiting} aria-busy={s1Waiting || undefined}>
                {!s1Active && <><Calculator size={18} aria-hidden="true" />{' '}</>}{phase === 'loading' ? T.submitting : s1Waiting ? T.submitChecking : s1Active ? S1.submit : T.submit}
              </button>
              <p role="status" aria-live="polite" style={s1Active && phase !== 'loading' ? { ...hint, marginTop: 8, color: '#1f2937', fontWeight: 700 } : { ...hint, textAlign: 'center' }}>
                {phase === 'loading' ? T.submitting : s1Active ? (GATE_ON ? PG.screen1.noPhone : S1.noPhone) : T.disclaimerTop}
              </p>
              <p style={{ ...hint, marginTop: 8 }}>{s1Active ? S1.fine : T.disclaimerMore}</p>
              {s1Active && <a href="#wy-how" className="wy-howlink">{S1.howLink}</a>}
              <p style={{ ...hint, textAlign: 'center', marginTop: 12 }}>
                {GATE_ON ? PG.screen1.callInstead : T.callInstead}{' '}
                <button type="button" className="wy-linkbtn" onClick={() => setModalOpen(true)}>{GATE_ON ? PG.screen1.callInsteadLink : T.callInsteadLink}</button>
              </p>
            </div>
          </form>
        )}

        {available && phase === 'after' && outcome && (
          <div ref={resultRef} tabIndex={-1} style={{ outline: 'none', display: 'flex', flexDirection: 'column', gap: 24, scrollMarginTop: 88 }}>
            {/* flaga NEXT_PUBLIC_WYCENA_PHONE_BLOCK: dla wyniku z liczbami blok telefonu jest BEZPOSREDNIO pod przedzialem (w karcie wyniku), bez osobnej karty kontaktu pod spodem */}
            <OutcomePanel gate={GATE_ON} v2={v2Active} v4f={v4fActive} showAi={!v2Active && showAiEstimate(cardKind)} outcome={outcome} scoped={!isOutOfScope(submittedValues)} wider={!isKolobrzeg(submittedValues.city)} onAgain={reset} onCta={() => goToLead('result')}
              marketCardSlot={WYCENA_LAYOUT_V4_ACTIVE && outcome.kind === 'range' ? <MarketCard token={outcome.valuationToken ?? null} onKind={setCardKind} onPrices={setCardPrices} v2={v2Active} filters={s1Filters} initialCondition={s1Condition} city={submittedValues.city.trim()} areaM2={Number(submittedValues.area_m2.trim().replace(',', '.')) || null}
                v4f={WYCENA_RESULT_V4F_ELIGIBLE ? { city: submittedValues.city.trim(), districts: isKolobrzeg(submittedValues.city) ? KOLOBRZEG_DISTRICTS : [], ctaSlot: leadNode, ctaFirst: WYCENA_ANALIZA_ON, onAgain: reset, gate: GATE_ON, onSales: onGateSales } : undefined} /> : undefined}
              leadSlot={(WYCENA_LAYOUT_V4_ACTIVE || WYCENA_ANALIZA_ON) && outcome?.kind === 'range' ? (v4fActive || GATE_ON ? <></> : leadNode ?? <></>) : PHONE_BLOCK_ON && outcome?.kind === 'range' ? (
                <div ref={leadWrapRef} id="wy-lead" style={{ scrollMarginTop: 88 }}>
                  <PhoneBlock outcome={outcome} values={leadValues} funnelVariant={funnelVariant.variant} onDone={counted => { setLeadDone(true); if (counted) sendFunnelStep('submit', funnelVariant) }} />
                </div>
              ) : undefined} />
            {!((WYCENA_LAYOUT_V4_ACTIVE || WYCENA_ANALIZA_ON) && outcome?.kind === 'range') && !(PHONE_BLOCK_ON && outcome?.kind === 'range') && (
              <div ref={leadWrapRef} id="wy-lead" style={{ scrollMarginTop: 88 }}>
                <LeadPanel outcome={outcome} values={leadValues} pricesShown={pricesShown} funnelVariant={funnelVariant.variant} onDone={counted => { setLeadDone(true); if (counted) sendFunnelStep('submit', funnelVariant) }} />
              </div>
            )}
          </div>
        )}

        {available && (
          <section style={{ padding: '0 4px' }} aria-labelledby="wy-how">
            <h2 id="wy-how" style={{ ...h2, fontSize: 18, scrollMarginTop: 88 }}>{T.how.title}</h2>
            <p style={{ color: '#374151', fontSize: 14.5, lineHeight: 1.75, margin: '0 0 10px' }}>{GATE_ON ? PG.screen1.how : T.how.body[0]}</p>
            <details className="wy-details">
              <summary>{T.how.moreSummary}</summary>
              {(GATE_ON ? PG.how.more : T.how.body.slice(1)).map(p => <p key={p} style={{ color: '#374151', fontSize: 14.5, lineHeight: 1.75, margin: '0 0 10px' }}>{p}</p>)}
            </details>
          </section>
        )}
        {showSticky && <div className="wy-sticky-spacer" aria-hidden="true" />}
      </div>
    </div>
    {showSticky && (
      <div className="wy-sticky" role="region" aria-label={T.cta.stickyRegion}>
        <button type="button" className="wy-btn" onClick={() => goToLead('sticky')}>
          {outcome?.kind === 'range' ? T.cta.primary : GATE_ON ? PG.ctaNoNumbers : T.cta.primaryNoNumbers}
        </button>
        <a className="wy-sticky-call" href={phoneHref} aria-label={T.lead.callCta} onClick={() => trackContactEvent('phone_click', 'wycena_sticky')}>
          <Phone size={22} aria-hidden="true" />
        </a>
      </div>
    )}
    <WycenaModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  )
}

function ChipGroup<V extends string>({ id, legend, optionalText, options, value, onChange }: { id: string; legend: string; optionalText: string; options: readonly { value: V; label: string }[]; value: V; onChange: (v: V) => void }) {
  return (
    <fieldset id={id} style={{ border: 'none', margin: 0, padding: 0, minWidth: 0 }}>
      <legend style={{ ...label, padding: 0 }}>{legend} <span style={{ fontWeight: 400, color: '#475569' }}>{optionalText}</span></legend>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {options.map(o => {
          const on = value === o.value
          return (
            <button key={o.value} type="button" className={o.value === 'unknown' ? 'wy-chip wy-chip-dflt' : 'wy-chip'} aria-pressed={on} onClick={() => onChange(o.value)}>
              {on ? <span aria-hidden="true">{'✓ '}</span> : null}{o.label}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

/** Ekran 1 v4 (makieta E1i): metraz i miejscowosc (wariant A) + pokoje i pietro jako chipy (wariant B). Pokoje i pietro zawezaja tylko ceny ofertowe. */
function Screen1V4Fields({ arm, gate, values, errors, set, rooms, setRooms, floor, setFloor }: {
  arm: Screen1Arm; gate: boolean; values: FormValues; errors: FormErrors
  set: <K extends keyof FormValues>(k: K, v: FormValues[K]) => void
  rooms: RoomsChoice; setRooms: (v: RoomsChoice) => void; floor: FloorChoice; setFloor: (v: FloorChoice) => void
}) {
  return (
    <div className="wy-s1-fields" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <Field id="wy-area_m2" text={S1.area.label} error={errors.area_m2 ? (values.area_m2.trim() ? errors.area_m2 : gate ? PG.screen1.areaError : S1.area.error) : undefined}>
        <div style={{ position: 'relative' }}>
          <input id="wy-area_m2" className="wy-field" type="text" inputMode="decimal" autoComplete="off" required aria-required="true" placeholder={S1.area.placeholder}
            style={{ paddingRight: 44 }} value={values.area_m2} aria-invalid={!!errors.area_m2} aria-describedby={describedBy('wy-area_m2', false, !!errors.area_m2)}
            onChange={e => set('area_m2', e.target.value)} />
          <span aria-hidden="true" style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', color: '#475569' }}>{S1.area.unit}</span>
        </div>
      </Field>
      <Field id="wy-city" text={S1.city.label} error={errors.city}>
        <input id="wy-city" className="wy-field" type="text" list="wy-city-list" autoComplete="off" required aria-required="true"
          value={values.city} aria-invalid={!!errors.city} aria-describedby={describedBy('wy-city', false, !!errors.city)}
          onChange={e => set('city', e.target.value)} onFocus={e => e.currentTarget.select()} placeholder={gate ? PG.screen1.cityPlaceholder : 'Wpisz miejscowość'} />
        <datalist id="wy-city-list">{[...CITY_LIST, OTHER_CITY].map(c => <option key={c} value={c} />)}</datalist>
      </Field>
      {isKolobrzeg(values.city) && (
        <Field id="wy-district" text={`${T.fields.district} (opcjonalnie)`} hintText={gate ? PG.screen1.districtHint : T.fields.district_hint} error={errors.district}>
          <select id="wy-district" className="wy-field" value={values.district} aria-describedby={describedBy('wy-district', true, !!errors.district)} onChange={e => set('district', e.target.value)}>
            <option value="">{gate ? PG.screen1.districtPlaceholder : T.fields.district_placeholder}</option>
            {[...KOLOBRZEG_DISTRICTS, OTHER_DISTRICT].map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </Field>
      )}
      <Field id="wy-condition" text={T.fields.condition}>
        <select id="wy-condition" className="wy-field" value={values.condition} onChange={e => set('condition', e.target.value as FormValues['condition'])}>
          <option value="">{T.fields.condition_placeholder}</option>
          {CONDITIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </Field>
      {arm === 'b' && (
        <>
          <ChipGroup id="wy-rooms" legend={S1.rooms.label} optionalText={S1.rooms.optional} options={ROOMS_CHOICES} value={rooms} onChange={setRooms} />
          <ChipGroup id="wy-floor" legend={S1.floor.label} optionalText={S1.floor.optional} options={FLOOR_CHOICES} value={floor} onChange={setFloor} />
          <p style={{ ...hint, margin: 0 }}>{S1.hint}</p>
        </>
      )}
    </div>
  )
}
function PhoneLink() {
  return <a href={phoneHref} style={{ color: '#0d2a5c', fontWeight: 700 }}>{OFFICE_PHONE}</a>
}

// v14: front ZAWSZE pokazuje teksty z texts.ts; pola backendu outcome.message i outcome.disclaimer sa ignorowane (API bez zmian). Jedno zastrzezenie przy wyniku: poza v2/v4f disclaimerTop + zdanie o czynnikach ceny; w v2 zamiast nich V2.disclaimer.
// D2: CTA widoczne od razu przy wyniku (prowadzi do panelu kontaktu niżej; zgoda i klauzula zostają w panelu) + wyjście bez formularza.
function ResultCta({ label, hintText = T.cta.hint, onClick }: { label: string; hintText?: string; onClick: () => void }) {
  return (
    <div className="wy-cta" id="wy-result-cta">
      <button type="button" className="wy-btn" onClick={onClick}>{label}</button>
      <p style={{ ...hint, margin: '8px 0 0', textAlign: 'center' }}>{hintText}</p>
      <div style={{ display: 'flex', gap: '0 14px', flexWrap: 'wrap', justifyContent: 'center', marginTop: 2 }}>
        <a className="wy-textlink" href={phoneHref} onClick={() => trackContactEvent('phone_click', 'wycena_cta')}>{T.lead.callCta}</a>
        <a className="wy-textlink" href={whatsappHref} target="_blank" rel="noopener noreferrer" onClick={() => trackContactEvent('whatsapp_click', 'wycena_cta')}>{T.lead.whatsappCta}</a>
      </div>
    </div>
  )
}

// Telefon i WhatsApp: kanał bez formularza i bez zgody po naszej stronie (rozmowę zaczyna klient). Używany też jako wyjście awaryjne.
function ContactFallback({ placement, formal = false }: { placement: string; formal?: boolean }) {
  return (
    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
      <a className="wy-btn wy-btn-outline" href={phoneHref} style={{ flex: '1 1 180px', width: 'auto', textDecoration: 'none' }} onClick={() => trackContactEvent('phone_click', placement)}>
        <Phone size={18} aria-hidden="true" /> {formal ? PG.callCta : T.lead.callCta}
      </a>
      <a className="wy-btn wy-btn-outline" href={whatsappHref} target="_blank" rel="noopener noreferrer" style={{ flex: '1 1 180px', width: 'auto', textDecoration: 'none' }} onClick={() => trackContactEvent('whatsapp_click', placement)}>
        <MessageCircle size={18} aria-hidden="true" /> {formal ? PG.whatsappCta : T.lead.whatsappCta}
      </a>
    </div>
  )
}

function OutcomePanel({ outcome, scoped, wider, onAgain, onCta, marketCardSlot, leadSlot, showAi = true, v2 = false, v4f = false, gate = false }: { gate?: boolean; v2?: boolean; v4f?: boolean; outcome: EstimateOutcome; scoped: boolean; wider: boolean; onAgain: () => void; onCta: () => void; marketCardSlot?: React.ReactNode; leadSlot?: React.ReactNode; showAi?: boolean }) {
  if (outcome.kind === 'range') {
    return (
      <section style={card} aria-labelledby="wy-res-title">
        <h2 id="wy-res-title" style={h2} className={v4f || gate ? 'wy-r4-sr' : undefined}>{T.result.title}</h2>
        {!WYCENA_LAYOUT_V4_ACTIVE && (outcome.rangeCore && outcome.rangeWide ? (
          <>
            <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 14, padding: '18px 20px', margin: '12px 0 8px' }}>
              <div style={{ fontSize: 14, color: '#475569' }}>{wider ? T.result.coreTitleWider : T.result.coreTitle}</div>
              <div style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 800, fontSize: 'clamp(22px, 5vw, 30px)', color: '#0d2a5c', lineHeight: 1.2 }}>
                {formatRange(outcome.rangeCore)}
              </div>
              {outcome.pricePerM2Core && (
                <div style={{ marginTop: 10, fontSize: 15, color: '#0d2a5c' }}>
                  <span style={{ color: '#475569' }}>{T.result.perM2Label}: </span>
                  <strong>{formatPLN(outcome.pricePerM2Core.low)} – {formatPLN(outcome.pricePerM2Core.high)}</strong>
                </div>
              )}
              <div style={{ marginTop: 8, fontSize: 13.5, color: '#475569', lineHeight: 1.5 }}>{wider ? T.result.coreNoteWider : T.result.coreNote}</div>
            </div>
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 14, padding: '14px 20px', margin: '0 0 12px' }}>
              <div style={{ fontSize: 14, color: '#475569' }}>{wider ? T.result.wideTitleWider : T.result.wideTitle}</div>
              <div style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 700, fontSize: 'clamp(18px, 4.2vw, 22px)', color: '#0d2a5c', lineHeight: 1.2 }}>
                {formatRange(outcome.rangeWide)}
              </div>
              {outcome.pricePerM2Wide && (
                <div style={{ marginTop: 8, fontSize: 14.5, color: '#0d2a5c' }}>
                  <span style={{ color: '#475569' }}>{T.result.perM2Label}: </span>
                  <strong>{formatPLN(outcome.pricePerM2Wide.low)} – {formatPLN(outcome.pricePerM2Wide.high)}</strong>
                </div>
              )}
              <div style={{ marginTop: 8, fontSize: 13.5, color: '#475569', lineHeight: 1.5 }}>{wider ? T.result.wideNoteWider : T.result.wideNote}</div>
            </div>
          </>
        ) : (
          <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 14, padding: '18px 20px', margin: '12px 0' }}>
            <div style={{ fontSize: 14, color: '#475569' }}>{T.result.priceLabel}</div>
            <div style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 800, fontSize: 'clamp(22px, 5vw, 30px)', color: '#0d2a5c', lineHeight: 1.2 }}>
              {formatRange(outcome.range)}
            </div>
            {outcome.pricePerM2 && (
              <div style={{ marginTop: 10, fontSize: 15, color: '#0d2a5c' }}>
                <span style={{ color: '#475569' }}>{T.result.perM2Label}: </span>
                <strong>{formatPLN(outcome.pricePerM2.low)} – {formatPLN(outcome.pricePerM2.high)}</strong>
              </div>
            )}
          </div>
        ))}
        {marketCardSlot}
        {WYCENA_LAYOUT_V4_ACTIVE && showAi && !gate && (
          <div className="wy-v4-ai" aria-label={V4.ai.title}>
            <p className="wy-v4-ai-title">{V4.ai.title}</p>
            <p className="wy-v4-ai-range">{formatRange(outcome.rangeCore ?? outcome.range)}</p>
            <p className="wy-v4-ai-note">{V4.ai.body}</p>
          </div>
        )}
        {leadSlot ?? <ResultCta label={T.cta.primary} onClick={onCta} />}
        {v2 && !v4f && !gate && <p className="wy-v2-disclaimer">{V2.disclaimer} <a href="#wy-v2-diff" onClick={() => { const d = document.getElementById('wy-v2-diff') as HTMLDetailsElement | null; if (d) d.open = true }}>{V2.disclaimerLink}</a></p>}
        {/* v2: V2.disclaimer (OK Prawnika 09.11, poz. 20) zastępuje stary pogrubiony akapit zakresu; w v2 ramka disclaimerTop (z disclaimerFallback) nie jest renderowana, zostaje tylko poza v2 i v4f */}
        {!v2 && !v4f && !gate && <>
        <p style={{ color: '#374151', fontSize: 14.5, lineHeight: 1.7, margin: '14px 0 8px' }}><strong>{T.result.scopeNote}</strong></p>
        {wider && <p style={{ color: '#374151', fontSize: 14.5, lineHeight: 1.7, margin: '0 0 8px' }}>{T.result.scopeNoteWider}</p>}
        {outcome.comparables && <p style={{ color: '#374151', fontSize: 14.5, lineHeight: 1.7, margin: '0 0 8px' }}>{T.result.comparables(outcome.comparables.min, outcome.comparables.max)}</p>}
        </>}
        {!v4f && <>
        {!v2 && !gate && <p style={{ color: '#7c2d12', background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 10, padding: '10px 14px', fontSize: 14, lineHeight: 1.6, margin: '12px 0 0' }}>
          <strong>{T.disclaimerTop}</strong> {T.result.disclaimerFallback}
        </p>}
        <button type="button" className="wy-linkbtn" style={{ marginTop: 8, marginLeft: -6 }} onClick={onAgain}>{gate ? PG.again : T.result.again}</button>
        </>}
      </section>
    )
  }
  if (outcome.kind === 'no_numbers') {
    return (
      <section style={card} aria-labelledby="wy-res-title">
        <h2 id="wy-res-title" style={h2}>{scoped ? T.result.noNumbersTitle : T.result.outOfScopeTitle}</h2>
        <p style={{ color: '#374151', fontSize: 15, lineHeight: 1.7, margin: 0 }}>{scoped ? T.result.noNumbersBody : T.result.outOfScopeBody}</p>
        <ResultCta label={gate ? PG.ctaNoNumbers : T.cta.primaryNoNumbers} hintText={T.cta.hintNoNumbers} onClick={onCta} />
        <button type="button" className="wy-linkbtn" style={{ marginTop: 8, marginLeft: -6 }} onClick={onAgain}>{gate ? PG.again : T.result.again}</button>
      </section>
    )
  }
  const E = gate ? PG.errors : T.errors
  const text =
    outcome.kind === 'disabled' ? E.disabled
    : outcome.kind === 'rate_limited' ? E.rateLimited(formatRetryAfter(outcome.retryAfterSeconds))
    : outcome.kind === 'error' && (outcome.reason === 'network' || outcome.reason === 'timeout') ? E.network
    : E.server
  return (
    <section style={card} role="alert">
      <p style={{ color: '#374151', fontSize: 15, lineHeight: 1.7, margin: 0 }}>{text} <PhoneLink /></p>
      {outcome.kind !== 'disabled' && <button type="button" className="wy-linkbtn" style={{ marginTop: 8, marginLeft: -6 }} onClick={onAgain}>{gate ? PG.again : T.result.again}</button>}
    </section>
  )
}

function LeadPanel({ outcome, values, onDone, v4Contact = false, v4NoData = false, v2 = false, pricesShown = false, funnelVariant, gate, offersShown = false }: { gate?: GateSales; offersShown?: boolean; pricesShown?: boolean; outcome: EstimateOutcome | null; values: FormValues; onDone?: (counted: boolean) => void; v4Contact?: boolean; v4NoData?: boolean; v2?: boolean; funnelVariant?: string }) {
  const [name, setName] = useState('')
  const [surname, setSurname] = useState('')
  const [phone, setPhone] = useState('')
  const [contactWindow, setContactWindow] = useState('')
  const counted = useRef(true) // false = ponowne wyslanie tego samego numeru: nie liczymy go drugi raz
  const [consent, setConsent] = useState(false) // zgoda 1 (wymagana) - NIEZAZNACZONA domyslnie
  const [errs, setErrs] = useState<{ name?: string; phone?: string; consent?: string }>({})
  const [state, setState] = useState<'idle' | 'sending' | 'ok' | 'fail'>('idle')
  const [hp, setHp] = useState('') // honeypot (hp_field): w UI zawsze puste
  const [tsToken, setTsToken] = useState<string | null>(null)
  const [tsReset, setTsReset] = useState(0)
  const [tsNotice, setTsNotice] = useState(false)
  const [tsFailed, setTsFailed] = useState(false)
  const [tsStuck, setTsStuck] = useState(false) // brak tokenu po TS_STUCK_MS - pokazujemy wyjście awaryjne
  const [tsAttempt, setTsAttempt] = useState(0)
  const [queued, setQueued] = useState(false) // D2: numer i zgoda są, brakuje tokenu Turnstile - wysyłka rusza sama po jego wydaniu
  const fallbackRef = useRef<HTMLDivElement>(null)
  const inFlight = useRef(false)
  const formRef = useRef<HTMLFormElement>(null)
  const metaConsent = useMetaConsentReceipt()
  const mountedAt = useRef(Date.now())
  const tsReadyLogged = useRef(false)
  const tsFailLogged = useRef(false)
  const withNumbers = outcome?.kind === 'range'
  const mode = outcome?.kind ?? 'none'
  // PHONE_GATE: formularz bez pola zaznaczenia; teksty zaleznie od tego, czy sa dane transakcyjne
  const G = gate ? PG.lead.variants[gate] : null

  // Pomiar lejka: czy użytkownik w ogóle zobaczył panel leada (panel jest pod wynikiem, na telefonie daleko).
  useEffect(() => {
    const el = formRef.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') { trackValuation('wycena_lead_panel_viewed', { mode, iab: iabClass() }); return }
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { trackValuation('wycena_lead_panel_viewed', { mode, iab: iabClass() }); io.disconnect() }
    }, { threshold: 0.4 })
    io.observe(el)
    return () => io.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Bez tokenu po TS_STUCK_MS widget Turnstile uznajemy za zawieszony (przeglądarka wbudowana FB/IG, blokada skryptów).
  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || tsToken) { setTsStuck(false); return }
    const t = setTimeout(() => {
      setTsStuck(true)
      if (!tsFailLogged.current) { tsFailLogged.current = true; trackValuation('wycena_lead_ts_failed', { reason: 'timeout', iab: iabClass() }); trackLeadSend('send_widget.timeout', funnelVariant) }
    }, TS_STUCK_MS)
    return () => clearTimeout(t)
  }, [tsToken, tsAttempt])

  function onTsToken(t: string | null) {
    setTsToken(t)
    if (!t) return
    setTsNotice(false); setTsFailed(false); setTsStuck(false)
    if (!tsReadyLogged.current) { tsReadyLogged.current = true; trackValuation('wycena_lead_ts_ready', { wait: bucketMs(Date.now() - mountedAt.current), iab: iabClass() }) }
  }
  function onTsFail() {
    setTsFailed(true)
    if (!tsFailLogged.current) { tsFailLogged.current = true; trackValuation('wycena_lead_ts_failed', { reason: 'error', iab: iabClass() }); trackLeadSend('send_widget.error', funnelVariant) }
  }
  function retryTurnstile() {
    setTsFailed(false); setTsStuck(false); setTsNotice(false)
    tsFailLogged.current = false
    setTsReset(n => n + 1); setTsAttempt(n => n + 1)
  }

  function send(e: React.FormEvent) {
    e.preventDefault()
    void attempt(false)
  }

  // Wysyłka odłożona (D2): zgłoszenie rusza samo, gdy widget wyda token. Anulowana, gdy widget uznano za zawieszony (wtedy panel pokazuje wyjście awaryjne).
  useEffect(() => {
    if (queued && (tsStuck || tsFailed)) { setQueued(false); setTsNotice(false); trackLeadSend('send_failed.ts_failed', funnelVariant); return }
    if (queued && tsToken) void attempt(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queued, tsToken, tsStuck, tsFailed])
  useEffect(() => { if (state === 'ok') onDone?.(counted.current) }, [state]) // eslint-disable-line react-hooks/exhaustive-deps

  async function attempt(fromQueue: boolean) {
    if (inFlight.current) return
    const next: typeof errs = {}
    if (v4Contact && !v2 && !name.trim()) next.name = 'Podaj imię.' // v2: sam numer (imię opcjonalne, nie ma pola)
    if (!isValidPhone(phone)) next.phone = gate ? PG.lead.errPhone : T.lead.errPhone
    if (!gate && !consent) next.consent = T.lead.errConsent
    setErrs(next)
    // Pomiar: front blokuje przed siecią, więc serwer tych odrzuceń nie widzi - liczymy je tutaj (bez numeru, bez treści).
    const block = leadBlockReason({ phoneValid: !next.phone, consent: !next.consent, needsToken: !!TURNSTILE_SITE_KEY, hasToken: !!tsToken, tokenFailed: tsFailed || tsStuck })
    if (block && !fromQueue) trackValuation('wycena_lead_submit_blocked', { reason: block, mode, iab: iabClass() })
    if (!fromQueue) trackLeadSendClick(block, funnelVariant, !!next.name)
    if (next.name) { setQueued(false); setTsNotice(false); document.getElementById('wy-name')?.focus(); return }
    if (next.phone) { setQueued(false); setTsNotice(false); document.getElementById('wy-phone')?.focus(); return }
    if (next.consent) { setQueued(false); setTsNotice(false); document.getElementById('wy-consent')?.focus(); return }
    // Token Turnstile wymagany, gdy widget jest wlaczony. Bez tokena NIE wysylamy po cichu i nie pokazujemy slepego bledu:
    //  - widget zawieszony/zepsuty (np. przegladarka wbudowana FB/IG): jasny komunikat + Zadzwon/WhatsApp (pokazujemy je i przewijamy do nich),
    //  - widget jeszcze sie laduje: komunikat i wysylka odlozona do czasu tokenu.
    if (TURNSTILE_SITE_KEY && !tsToken) {
      if (tsFailed || tsStuck) {
        setQueued(false); setTsNotice(false)
        fallbackRef.current?.scrollIntoView({ behavior: 'instant', block: 'center' })
        return
      }
      setTsNotice(true)
      if (!queued) { setQueued(true); trackValuation('wycena_lead_submit_queued', { mode, iab: iabClass() }) }
      return
    }
    setQueued(false)
    setTsNotice(false)
    inFlight.current = true
    setState('sending')
    trackValuation('wycena_lead_submit', { mode, iab: iabClass() })
    try {
      const attribution = attributionWithGclid(getAttribution(), hasGoogleAdsConsent())
      const metaReceipt = metaConsent.getReceipt()
      const metaTracking = buildWycenaMetaTracking({
        enabled: WYCENA_META_TRACKING_ON,
        marketingConsent: hasAdsConsent(),
        eventId: metaReceipt?.eventId ?? null,
        consentReceipt: metaReceipt?.receipt ?? null,
        readCookie: () => document.cookie,
        search: window.location.search,
        attribution: attribution as Record<string, unknown> | null,
        variant: WYCENA_FUNNEL_EVENTS_V2 ? funnelVariant : undefined,
      })
      const r = await submitLead({ ...buildLeadRequest({ name, surname: v4Contact ? surname : undefined, phone, values, outcome, utm: utmForLead(window.location.search, readUtm), attribution, turnstileToken: tsToken, honeypot: hp, contactWindow: v4Contact ? contactWindow || null : null, clickRequest: gate ? { version: PHONE_GATE_NOTICE_VERSION, variant: gate, button: PG.lead.variants[gate].submit } : undefined, ...(v2 ? { consentVersion: V2.consentVersion } : {}) }), ...(metaTracking ? { meta_tracking: metaTracking } : {}) })
      if (r?.ok) { counted.current = !r.repeat; setState('ok'); if (counted.current) { trackValuation('wycena_lead', { mode: outcome?.kind ?? 'none' }); trackWycenaMetaLead(metaTracking?.event_id, r.metaCapi, funnelVariant) } }
      else {
        setState('fail')
        trackValuation('wycena_lead_submit_failed', { reason: r && !r.ok ? r.reason : 'unknown', status: r && !r.ok && r.status ? String(r.status) : '', iab: iabClass() })
        trackLeadSend(leadSendFailCode(r && !r.ok ? r.reason : undefined, r && !r.ok ? r.status : undefined), funnelVariant)
      }
    } catch {
      setState('fail')
      trackValuation('wycena_lead_submit_failed', { reason: 'exception', status: '', iab: iabClass() })
      trackLeadSend('send_failed.other', funnelVariant)
    } finally {
      inFlight.current = false
      if (TURNSTILE_SITE_KEY) { setTsToken(null); setTsReset(n => n + 1) } // token jest jednorazowy
    }
  }

  if (state === 'ok') {
    return (
      <section style={{ ...card, textAlign: 'center' }} role="status">
        <CheckCircle size={40} color="#15803d" aria-hidden="true" style={{ margin: '0 auto 8px' }} />
        <h2 style={h2}>{gate ? PG.lead.doneTitle : T.lead.doneTitle}</h2>
        <p style={{ color: '#374151', fontSize: 15, lineHeight: 1.7, margin: 0 }}>{G ? G.doneBody : T.lead.doneBody}</p>
        {!gate && <DetailsQuestions phone={phone} pricesShown={pricesShown} />}
      </section>
    )
  }

  return (
    <form ref={formRef} onSubmit={send} noValidate style={gate ? { ...card, border: '2px solid #ea580c' } : v4Contact && v2 ? flatLead : card} aria-labelledby="wy-lead-title">
      <h2 id="wy-lead-title" style={h2}>{gate ? (offersShown ? PG.lead.title : PG.lead.titleNoOffers) : v4Contact ? (v4NoData ? V4.notice.noData.title : V4.notice.title) : withNumbers ? T.lead.titleRange : T.lead.titleFallback}</h2>
      <p style={{ color: '#374151', fontSize: 15, lineHeight: 1.7, margin: '0 0 16px' }}>{G ? G.body : v4Contact ? (v4NoData ? V4.notice.noData.body : (v2 ? V2.noticeBody : V4.notice.body)) : withNumbers ? T.lead.bodyRange : T.lead.bodyFallback}</p>
      <div className="wy-grid">
        {!(v4Contact && v2) && <Field id="wy-name" text={v4Contact ? `${V4.notice.firstName} *` : T.lead.name} error={errs.name}>
          <input id="wy-name" className="wy-field" type="text" autoComplete="given-name" required={v4Contact} aria-required={v4Contact} aria-invalid={!!errs.name} value={name} onChange={e => { setName(e.target.value); if (errs.name) setErrs(p => ({ ...p, name: undefined })) }} />
        </Field>}
        {v4Contact && !v2 && <Field id="wy-surname" text={V4.notice.lastName}>
          <input id="wy-surname" className="wy-field" type="text" autoComplete="family-name" value={surname} onChange={e => setSurname(e.target.value)} />
        </Field>}
        <Field id="wy-phone" text={gate ? PG.lead.phoneLabel : `${T.lead.phone} *`} hintText={v2 ? undefined : T.lead.phoneHint} error={errs.phone}>
          <input id="wy-phone" className="wy-field" type="tel" inputMode="tel" autoComplete="tel" required aria-required="true" placeholder={v2 ? V2.phonePlaceholder : undefined}
            value={phone} aria-invalid={!!errs.phone} aria-describedby={describedBy('wy-phone', true, !!errs.phone)}
            onChange={e => { setPhone(e.target.value); if (errs.phone) setErrs(p => ({ ...p, phone: undefined })) }} />
        </Field>
      </div>
      {v4Contact && v2 && <div className="wy-v2-window" role="group" aria-labelledby="wy-v2-window-label" style={{ marginTop: 12 }}>
        <div id="wy-v2-window-label" style={label}>{gate ? PG.lead.windowLabel : V2.windowLabel}</div>
        <div className="wy-v2-chips">
          {V4.notice.timeOptions.map(option => (
            <button key={option.value} type="button" className="wy-v2-chip" aria-pressed={contactWindow === option.value}
              onClick={() => setContactWindow(contactWindow === option.value ? '' : option.value)}>{option.label}</button>
          ))}
        </div>
      </div>}
      {v4Contact && !v2 && <div style={{ marginTop: 12 }}>
        <label htmlFor="wy-v4-contact-window" style={label}>{V4.notice.timeLabel}</label>
        <select id="wy-v4-contact-window" className="wy-field" value={contactWindow} onChange={e => setContactWindow(e.target.value)}>
          <option value="">Nie mam preferencji</option>
          {V4.notice.timeOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </div>}

      {!gate && <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', ...(v2 ? { flexWrap: 'nowrap' } : {}) }}>
            <input id="wy-consent" className="wy-check" type="checkbox" checked={consent} required aria-required="true"
              aria-invalid={!!errs.consent} aria-describedby={describedBy('wy-consent', false, !!errs.consent)}
              onChange={e => { setConsent(e.target.checked); if (errs.consent) setErrs(p => ({ ...p, consent: undefined })) }}
              style={{ width: 22, height: 22, marginTop: 2, flexShrink: 0, accentColor: '#0d2a5c' }} />
            <label htmlFor="wy-consent" className="wy-consent-label" style={{ fontSize: 14, color: '#374151', lineHeight: 1.6, ...(v2 ? { flex: '1 1 0', minWidth: 0 } : {}) }}>{v2 ? <>{V2.consentShort} <a className="wy-v2-consent-a" href="/rodo" target="_blank" rel="noopener noreferrer">{V2.consentLinkLabel}</a></> : <>{T.lead.consentCall} <strong>{T.lead.consentCallRequired}</strong></>}</label>
          </div>
          {errs.consent && <div id="wy-consent-err" role="alert" style={{ ...errStyle, marginLeft: 34 }}>{errs.consent}</div>}
        </div>
        {!v2 && <div id="wy-consent-hint" style={hint}>
          <p style={{ margin: '0 0 8px' }}>{T.lead.consentShort}</p>
          <details className="wy-details">
            <summary>{T.lead.consentInfoSummary}</summary>
          {T.lead.consentInfo.map(c => (
            <div key={c.h} style={{ margin: '0 0 8px', ...('highlight' in c && c.highlight ? { border: '1px solid #bfdbfe', background: '#eff6ff', borderRadius: 8, padding: '8px 10px' } : {}) }}>
              <p style={{ margin: 0 }}><strong>{c.h}</strong> {c.t}</p>
              {'items' in c && c.items && <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>{c.items.map(i => <li key={i} style={{ marginBottom: 3 }}>{i}</li>)}</ul>}
            </div>
          ))}
          </details>
          <p style={{ margin: '8px 0 0' }}>{T.lead.consentInfoMore}<a href="/rodo" target="_blank" rel="noopener noreferrer" style={{ color: '#1a4fa0', textDecoration: 'underline' }}>{T.lead.consentInfoLink}</a>{T.lead.consentInfoSuffix}</p>
        </div>}
      </div>}

      {/* Honeypot: ukryte pole, czlowiek go nie widzi ani nie dotyka */}
      <div className="wy-hp" aria-hidden="true">
        <label>Nie wypełniaj tego pola
          <input type="text" name="hp_field" tabIndex={-1} autoComplete="off" value={hp} onChange={e => setHp(e.target.value)} />
        </label>
      </div>

      {metaConsent.widget}
      {TURNSTILE_SITE_KEY && (
        <div style={{ marginTop: 16 }}>
          <Turnstile siteKey={TURNSTILE_SITE_KEY} resetKey={tsReset} onToken={onTsToken} onFail={onTsFail} />
          {tsNotice && <p role="status" style={{ ...errStyle, color: queued ? '#334155' : errStyle.color }}>{queued ? (gate ? PG.lead.turnstileQueued : T.errors.turnstileQueued) : gate ? PG.lead.turnstilePending : T.errors.turnstilePending}</p>}
          {(tsStuck || tsFailed) && !tsToken && (
            <div ref={fallbackRef} role="alert" style={{ marginTop: 12, padding: '12px 14px', border: '1px solid #fcd34d', background: '#fffbeb', borderRadius: 12 }}>
              <p style={{ margin: '0 0 6px', fontSize: 14, color: '#92400e', fontWeight: 600 }}>{T.errors.turnstileStuck}</p>
              <p style={{ margin: '0 0 10px', fontSize: 14, color: '#475569' }}>{gate ? PG.lead.altBody : T.lead.altBody}</p>
              <ContactFallback placement="wycena_lead_fallback" formal={!!gate} />
              <button type="button" className="wy-linkbtn" style={{ marginTop: 6 }} onClick={retryTurnstile}>{gate ? PG.lead.turnstileRetry : T.errors.turnstileRetry}</button>
            </div>
          )}
        </div>
      )}

      {state === 'fail' && (
        <div role="alert" style={{ marginTop: 16 }}>
          <p style={{ ...errStyle, margin: '0 0 10px' }}>{gate ? PG.lead.leadFail : T.errors.leadFail} <PhoneLink /></p>
          <ContactFallback placement="wycena_lead_fail" formal={!!gate} />
        </div>
      )}

      <div style={{ marginTop: 20 }}>
        <button type="submit" className="wy-btn" disabled={state === 'sending' || queued}>
          <Phone size={18} aria-hidden="true" /> {state === 'sending' || queued ? T.lead.submitting : G ? G.submit : v4Contact ? (v2 ? V2.submit : V4.notice.submit) : T.lead.submit}
        </button>
        {gate && <p style={{ ...hint, margin: '12px 0 0' }}>{PG.lead.underBeforeLink}<a href="/rodo" target="_blank" rel="noopener noreferrer" style={{ color: '#1a4fa0', textDecoration: 'underline' }}>{PG.lead.linkLabel}</a>{PG.lead.underAfterLink}</p>}
      </div>

      {/* Kanał bez formularza i bez zgody RODO po naszej stronie: rozmowę zaczyna klient (dotyk w przeglądarce FB/IG = jedno kliknięcie). */}
      {/* gdy weryfikacja antyspamowa nie działa, te same przyciski są już w żółtym komunikacie wyżej - bez dubla */}
      {!gate && !((tsStuck || tsFailed) && !tsToken) && (
        <div style={{ marginTop: 24, paddingTop: 18, borderTop: '1px solid #e2e8f0' }}>
          <p style={{ margin: '0 0 4px', fontWeight: 700, fontSize: 15, color: '#0d2a5c' }}>{T.lead.altTitle}</p>
          <p style={{ ...hint, margin: '0 0 12px' }}>{T.lead.altBody}</p>
          <ContactFallback placement="wycena_lead" />
        </div>
      )}
    </form>
  )
}
