"use client"
import { useEffect, useRef, useState } from 'react'
import { CheckCircle, Phone } from 'lucide-react'
import { submitLead } from '@/lib/api'
import { getAttribution, utmForLead } from '@/lib/attribution'
import { leadSendFailCode, trackLeadSend, trackLeadSendClick } from '@/lib/funnel'
import {
  OFFICE_PHONE, TS_STUCK_MS, inAppBrowserClass, isValidPhone, leadBlockReason, readUtm, trackValuation,
  type EstimateOutcome, type FormValues,
} from '@/lib/valuation'
import { ANALIZA_MARKETING_TEXT, ANALIZA_TEXTS as A, analizaMarketingActive, buildAnalizaRequest } from '@/lib/wycenaAnaliza'
import { WYCENA_ANALIZA_MARKETING_FLAG, WYCENA_FUNNEL_EVENTS_V2, WYCENA_META_TRACKING_ON } from '@/lib/wycenaFlags'
import { hasAdsConsent, hasGoogleAdsConsent } from '@/lib/consentStore'
import { attributionWithGclid } from '@/lib/gclid'
import { buildWycenaMetaTracking } from '@/lib/wycenaMetaPixel'
import { trackWycenaMetaLead } from '@/components/WycenaMetaPixel'
import { useMetaConsentReceipt } from './useMetaConsentReceipt'
import Turnstile from './Turnstile'
import { T } from './texts'
import { WYCENA_V2_TEXTS as V2 } from './wycenaV2Texts'

// Jedno krotkie pole od razu pod przedzialem: imie (opcjonalne) + telefon + przycisk prosby o analize z ogledzinami.
// Flaga NEXT_PUBLIC_WYCENA_ANALIZA (domyslnie OFF). Zastepuje dotychczasowy panel kontaktu (te same id: wy-name, wy-phone).

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ''
const phoneHref = 'tel:+48731554341'
const iab = () => (typeof navigator === 'undefined' ? 'other' : inAppBrowserClass(navigator.userAgent))
const MARKETING = analizaMarketingActive(WYCENA_ANALIZA_MARKETING_FLAG)

const label: React.CSSProperties = { display: 'block', fontWeight: 600, fontSize: 14, color: '#0d2a5c', margin: '10px 0 6px' }
const hintStyle: React.CSSProperties = { fontSize: 13, color: '#475569', margin: '8px 0 0', lineHeight: 1.55 }
const errStyle: React.CSSProperties = { fontSize: 13, color: '#b91c1c', marginTop: 4, fontWeight: 600 }

export default function AnalizaForm({ outcome, values, onDone, funnelVariant }: { outcome: EstimateOutcome; values: FormValues; onDone?: (counted: boolean) => void; funnelVariant?: string }) {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [marketing, setMarketing] = useState(false) // NIEZAZNACZONA domyslnie
  const [consent, setConsent] = useState(false) // zgoda na telefon: NIEZAZNACZONA domyslnie, wymagana
  const [consentErr, setConsentErr] = useState(false)
  const [err, setErr] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'ok' | 'fail'>('idle')
  const [hp, setHp] = useState('')
  const [tsToken, setTsToken] = useState<string | null>(null)
  const [tsReset, setTsReset] = useState(0)
  const [tsFailed, setTsFailed] = useState(false)
  const [tsStuck, setTsStuck] = useState(false)
  const [queued, setQueued] = useState(false)
  const inFlight = useRef(false)
  const widgetFailLogged = useRef(false)
  // false = ponowne wyslanie tego samego numeru (lib/leadRepeat.ts): bez wycena_lead, kroku submit i Pixela.
  const counted = useRef(true)
  const formRef = useRef<HTMLFormElement>(null)
  const metaConsent = useMetaConsentReceipt()
  const mode = outcome.kind

  // GA4 "formularz widoczny": raz, gdy co najmniej 40% formularza jest na ekranie.
  useEffect(() => {
    const el = formRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { trackValuation('wycena_lead_panel_viewed', { mode, iab: iab(), placement: 'analiza' }); io.disconnect() }
    }, { threshold: 0.4 })
    io.observe(el)
    return () => io.disconnect()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || tsToken) { setTsStuck(false); return }
    const t = setTimeout(() => setTsStuck(true), TS_STUCK_MS)
    return () => clearTimeout(t)
  }, [tsToken, tsReset])
  useEffect(() => { if ((tsStuck || tsFailed) && !widgetFailLogged.current) { widgetFailLogged.current = true; trackLeadSend(tsFailed ? 'send_widget.error' : 'send_widget.timeout', funnelVariant) } }, [tsStuck, tsFailed]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (queued && (tsStuck || tsFailed)) { setQueued(false); trackLeadSend('send_failed.ts_failed', funnelVariant) } }, [queued, tsStuck, tsFailed]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (queued && tsToken) void attempt(true) }, [queued, tsToken]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (state === 'ok') onDone?.(counted.current) }, [state]) // eslint-disable-line react-hooks/exhaustive-deps

  async function attempt(fromQueue = false) {
    if (inFlight.current) return
    const valid = isValidPhone(phone)
    setErr(valid ? '' : A.errPhone)
    const block = leadBlockReason({ phoneValid: valid, consent, needsToken: !!TURNSTILE_SITE_KEY, hasToken: !!tsToken, tokenFailed: tsFailed || tsStuck })
    if (block) trackValuation('wycena_lead_submit_blocked', { reason: block, mode, iab: iab(), placement: 'analiza' })
    if (!fromQueue) trackLeadSendClick(block, funnelVariant)
    setConsentErr(!consent)
    if (!valid) { setQueued(false); document.getElementById('wy-phone')?.focus(); return }
    if (!consent) { setQueued(false); document.getElementById('wy-consent')?.focus(); return }
    if (TURNSTILE_SITE_KEY && !tsToken) {
      if (!(tsFailed || tsStuck)) setQueued(true) // wysylka ruszy sama po wydaniu tokenu
      return
    }
    setQueued(false)
    inFlight.current = true
    setState('sending')
    trackValuation('wycena_lead_submit', { mode, iab: iab(), placement: 'analiza' })
    try {
      const attribution = attributionWithGclid(getAttribution(), hasGoogleAdsConsent())
      const receipt = metaConsent.getReceipt()
      const metaTracking = buildWycenaMetaTracking({
        enabled: WYCENA_META_TRACKING_ON,
        marketingConsent: hasAdsConsent(),
        eventId: receipt?.eventId ?? null,
        consentReceipt: receipt?.receipt ?? null,
        readCookie: () => document.cookie,
        search: window.location.search,
        attribution: attribution as Record<string, unknown> | null,
        variant: WYCENA_FUNNEL_EVENTS_V2 ? funnelVariant : undefined,
      })
      const r = await submitLead({
        ...buildAnalizaRequest({ name, phone, values, outcome, utm: utmForLead(window.location.search, readUtm), attribution, turnstileToken: tsToken, honeypot: hp, marketing: MARKETING && marketing }),
        ...(metaTracking ? { meta_tracking: metaTracking } : {}),
      })
      if (r.ok) {
        counted.current = !r.repeat
        setState('ok')
        if (counted.current) {
          trackValuation('wycena_lead', { mode, placement: 'analiza' })
          trackWycenaMetaLead(metaTracking?.event_id, r.metaCapi, funnelVariant)
        }
      }
      else { setState('fail'); trackValuation('wycena_lead_submit_failed', { reason: r.reason, status: r.status ? String(r.status) : '', iab: iab(), placement: 'analiza' }); trackLeadSend(leadSendFailCode(r.reason, r.status), funnelVariant) }
    } catch {
      setState('fail')
      trackLeadSend('send_failed.other', funnelVariant)
    } finally {
      inFlight.current = false
      if (TURNSTILE_SITE_KEY) { setTsToken(null); setTsReset(n => n + 1) } // token jest jednorazowy
    }
  }

  if (state === 'ok') {
    return (
      <div role="status" className="wy-phoneblock" style={{ textAlign: 'center' }}>
        <CheckCircle size={32} color="#15803d" aria-hidden="true" style={{ margin: '0 auto 6px' }} />
        <div className="wy-pb-title">{A.doneTitle}</div>
        <p style={{ margin: 0, color: '#374151', fontSize: 15, lineHeight: 1.6 }}>{A.doneBody}</p>
      </div>
    )
  }

  const stuck = (tsStuck || tsFailed) && !tsToken
  return (
    <form ref={formRef} onSubmit={e => { e.preventDefault(); void attempt() }} noValidate className="wy-phoneblock" aria-labelledby="wy-an-title">
      <h3 id="wy-an-title" className="wy-pb-title">{A.title}</h3>
      <p style={{ margin: 0, color: '#374151', fontSize: 14.5, lineHeight: 1.55 }}>{A.intro}</p>
      <label htmlFor="wy-phone" style={label}>{A.phoneLabel} *</label>
      <input id="wy-phone" className="wy-field" type="tel" inputMode="tel" autoComplete="tel" required aria-required="true"
        value={phone} aria-invalid={!!err} aria-describedby={err ? 'wy-phone-err' : undefined}
        onChange={e => { setPhone(e.target.value); if (err) setErr('') }} />
      {err && <div id="wy-phone-err" role="alert" style={errStyle}>{err}</div>}
      <label htmlFor="wy-name" style={label}>{A.nameLabel}</label>
      <input id="wy-name" className="wy-field" type="text" autoComplete="given-name" value={name} onChange={e => setName(e.target.value)} />
      {/* Zgoda i informacja o danych jak na produkcji (wynik v2): V2.consentShort + link do /rodo (Prawnik 04.12) */}
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'nowrap', marginTop: 14 }}>
        <input id="wy-consent" className="wy-check" type="checkbox" checked={consent} required aria-required="true" aria-invalid={consentErr}
          aria-describedby={consentErr ? 'wy-consent-err' : undefined}
          onChange={e => { setConsent(e.target.checked); setConsentErr(false) }} style={{ width: 22, height: 22, marginTop: 2, flexShrink: 0, accentColor: '#0d2a5c' }} />
        <label htmlFor="wy-consent" className="wy-consent-label" style={{ flex: '1 1 0', minWidth: 0, fontSize: 14, color: '#374151', lineHeight: 1.6 }}>{V2.consentShort} <a className="wy-v2-consent-a" href="/rodo" target="_blank" rel="noopener noreferrer">{V2.consentLinkLabel}</a></label>
      </div>
      {consentErr && <div id="wy-consent-err" role="alert" style={{ ...errStyle, marginLeft: 34 }}>{T.lead.errConsent}</div>}
      {MARKETING && (
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', flexWrap: 'nowrap', marginTop: 12 }}>
          <input id="wy-an-marketing" type="checkbox" checked={marketing} onChange={e => setMarketing(e.target.checked)} style={{ marginTop: 3, width: 20, height: 20, flex: '0 0 auto' }} />
          <label htmlFor="wy-an-marketing" style={{ flex: '1 1 0', minWidth: 0, fontSize: 14, lineHeight: 1.6, color: '#374151' }}>{ANALIZA_MARKETING_TEXT}</label>
        </div>
      )}
      <div className="wy-hp" aria-hidden="true">
        <label>Nie wypełniaj tego pola
          <input type="text" name="hp_field" tabIndex={-1} autoComplete="off" value={hp} onChange={e => setHp(e.target.value)} />
        </label>
      </div>
      <button type="submit" className="wy-btn" style={{ marginTop: 14 }} disabled={state === 'sending' || queued}>
        <Phone size={18} aria-hidden="true" /> {state === 'sending' || queued ? A.sending : A.submit}
      </button>
      {metaConsent.widget}
      {TURNSTILE_SITE_KEY && (
        <div style={{ marginTop: 12 }}>
          <Turnstile siteKey={TURNSTILE_SITE_KEY} resetKey={tsReset} onToken={t => { setTsToken(t); if (t) { setTsFailed(false); setTsStuck(false) } }} onFail={() => setTsFailed(true)} />
          {queued && <p role="status" style={hintStyle}>{T.errors.turnstileQueued}</p>}
          {stuck && (
            <div role="alert" style={{ marginTop: 10, padding: '10px 12px', border: '1px solid #fcd34d', background: '#fffbeb', borderRadius: 12 }}>
              <p style={{ margin: '0 0 6px', fontSize: 14, color: '#92400e', fontWeight: 600 }}>{T.errors.turnstileStuck}</p>
              <a className="wy-textlink" href={phoneHref}>{T.lead.callCta}</a>
              <button type="button" className="wy-linkbtn" onClick={() => { setTsFailed(false); setTsStuck(false); setTsReset(n => n + 1) }}>{T.errors.turnstileRetry}</button>
            </div>
          )}
        </div>
      )}
      {state === 'fail' && (
        <p role="alert" style={{ ...errStyle, margin: '12px 0 0' }}>{T.errors.leadFail} <a href={phoneHref} style={{ color: '#0d2a5c', fontWeight: 700 }}>{OFFICE_PHONE}</a></p>
      )}
      <p style={hintStyle}>{A.notAppraisal}</p>
    </form>
  )
}
