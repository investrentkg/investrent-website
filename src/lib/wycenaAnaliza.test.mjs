import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { WYCENA_V2_TEXTS as V2 } from '../app/(pl)/wycena/wycenaV2Texts.ts'
import { ANALIZA_TEXTS, ANALIZA_NOTE_LINE, MARKETING_TEXT_APPROVED, analizaMarketingActive, analizaSlot, buildAnalizaRequest } from './wycenaAnaliza.ts'
import { EMPTY_FORM, trackValuation } from './valuation.ts'
import { UTM_SLOWNIK, wycenaLink } from './utmSlownik.ts'
import { shouldFireBrowserLead } from './wycenaMetaPixel.ts'
import { safeUtmValue } from './funnel.ts'
import { normalizeAttributionValue } from './attribution.ts'

const input = { name: 'ZZ Test', phone: '500600700', values: { ...EMPTY_FORM, property_type: 'mieszkanie', city: 'Kołobrzeg', area_m2: '45' }, outcome: null, utm: 'utm_source=meta utm_campaign=x' }

test('prosba o analize: source wycena_lp, znacznik zgody pierwszy, linia prosby druga, limit 500', () => {
  const r = buildAnalizaRequest({ ...input, utm: 'utm_source=' + 'x'.repeat(600) })
  const lines = r.notes.split('\n')
  assert.equal(r.source, 'wycena_lp')
  assert.equal(r.full_name, 'ZZ Test')
  assert.match(lines[0], /^\[Zgoda-kalkulator\] kanał=telefon-wycena; /)
  assert.ok(lines[0].endsWith('wersja=wycena-2026-11-10-v2'))
  assert.equal(V2.consentVersion, 'wycena-2026-11-10-v2')
  assert.equal(lines[1], ANALIZA_NOTE_LINE)
  assert.ok(r.notes.length <= 500)
  assert.equal(r.calculator_intent, 'analysis_with_viewing')
})

test('imie opcjonalne; zgoda marketingowa tylko po zaznaczeniu', () => {
  assert.equal(buildAnalizaRequest({ ...input, name: '' }).full_name, 'Właściciel')
  assert.doesNotMatch(buildAnalizaRequest(input).notes, /marketing-telefon/)
  assert.match(buildAnalizaRequest({ ...input, marketing: true }).notes.split('\n')[0], /kanał=telefon-wycena,marketing-telefon;/)
})

test('zgoda marketingowa nieaktywna, dopoki tekst jest szkicem (nawet przy fladze ON)', () => {
  assert.equal(MARKETING_TEXT_APPROVED, false)
  assert.equal(analizaMarketingActive(true), false)
  assert.equal(analizaMarketingActive(false, true), false)
})

test('GA4: parametr urzadzenia z szerokosci okna', () => {
  const calls = []
  globalThis.window = { innerWidth: 390, gtag: (...a) => calls.push(a) }
  try { trackValuation('wycena_lead_panel_viewed', { placement: 'analiza' }) } finally { delete globalThis.window }
  assert.deepEqual(calls[0], ['event', 'wycena_lead_panel_viewed', { placement: 'analiza', urzadzenie: 'mobile' }])
})

test('slownik UTM przechodzi przez licznik lejka i atrybucje', () => {
  for (const set of Object.values(UTM_SLOWNIK)) {
    for (const v of Object.values(set)) { assert.equal(safeUtmValue(v), v); assert.equal(normalizeAttributionValue(v), v) }
  }
  assert.match(wycenaLink('partner', 'kancelaria_a'), /utm_source=partner&utm_medium=referral&utm_campaign=wycena_partner&utm_content=kancelaria_a$/)
})

test('Meta Pixel laduje tylko WycenaMetaPixel, za zgoda Reklamowe', () => {
  const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p] })
  const hits = walk('src').filter(p => /\.(ts|tsx)$/.test(p) && /fbevents\.js|facebook\.com\/tr\?/.test(readFileSync(p, 'utf8'))).map(p => p.replace(/\\/g, '/'))
  assert.deepEqual(hits, ['src/components/WycenaMetaPixel.tsx'])
  assert.match(readFileSync('src/components/WycenaMetaPixel.tsx', 'utf8'), /pixelConsentAction\(\{ enabled: WYCENA_META_TRACKING_ON, pixelId: PIXEL_ID, marketingConsent: hasAdsConsent\(\) \}\)/)
})

test('formularz tylko przy przedziale na ekranie; w trakcie ladowania karty nic, bez danych dotychczasowy panel', () => {
  assert.equal(analizaSlot(false, true, 'v4f'), 'old')
  assert.equal(analizaSlot(true, true, null), 'wait')
  assert.equal(analizaSlot(true, true, 'v4f'), 'form')
  assert.equal(analizaSlot(true, true, 'card'), 'form')
  assert.equal(analizaSlot(true, true, 'nodata'), 'old')
  assert.equal(analizaSlot(true, true, 'none'), 'old')
  assert.equal(analizaSlot(true, false, null), 'form')
})

test('formularz analizy: zgoda na telefon wymagana, niezaznaczona, z zatwierdzonymi tekstami', () => {
  const s = readFileSync('src/app/(pl)/wycena/AnalizaForm.tsx', 'utf8')
  assert.match(s, /useState\(false\) \/\/ zgoda na telefon/)
  assert.doesNotMatch(s, /consent: true/)
  assert.match(s, /if \(!consent\) \{/)
  assert.match(s, /id="wy-consent" className="wy-check" type="checkbox" checked=\{consent\} required/)
})

test('formularz analizy: tekst zgody i link do /rodo jak na produkcji v2', () => {
  const s = readFileSync('src/app/(pl)/wycena/AnalizaForm.tsx', 'utf8')
  const link = '{V2.consentShort} <a className="wy-v2-consent-a" href="/rodo" target="_blank" rel="noopener noreferrer">{V2.consentLinkLabel}</a>'
  assert.ok(s.includes(link))
  assert.ok(readFileSync('src/app/(pl)/wycena/WycenaClient.tsx', 'utf8').includes(link))
  assert.doesNotMatch(s, /consentCall|consentShort\}<\/p>|T\.lead\.consent/)
})

test('formularz analizy: pod spodem tylko zdanie o operacie, bez klauzuli i zdania o kliknieciu', () => {
  const s = readFileSync('src/app/(pl)/wycena/AnalizaForm.tsx', 'utf8')
  assert.doesNotMatch(s, /consentInfo|A\.notice|wy-an-notice|wy-details/)
  assert.match(s, /\{A\.notAppraisal\}/)
  assert.equal('notice' in ANALIZA_TEXTS, false)
  assert.doesNotMatch(JSON.stringify(ANALIZA_TEXTS), /Klikając/)
})

test('formularz analizy: ogledziny tylko jako opcja (wlasciciel 04.12)', () => {
  const { intro, ...rest } = ANALIZA_TEXTS
  assert.doesNotMatch(JSON.stringify(rest), /ogl[eę]dzin/i)
  assert.match(intro, /oględziny są opcjonalne/)
})

test('GA4 i lejek licza tylko to, co CRM uznal za nowe (meta_capi), a bez pola jak dotad', () => {
  assert.equal(shouldFireBrowserLead('e1', undefined), true)
  assert.equal(shouldFireBrowserLead(undefined, undefined), true)
  assert.equal(shouldFireBrowserLead('e1', { event_id: 'e1', dispatched: true }), true)
  assert.equal(shouldFireBrowserLead('e1', { event_id: 'e1', dispatched: false }), false)
  const form = readFileSync('src/app/(pl)/wycena/AnalizaForm.tsx', 'utf8')
  assert.match(form, /if \(counted\.current\) trackValuation\('wycena_lead'/)
  assert.match(form, /onDone\?\.\(counted\.current\)/)
  assert.match(readFileSync('src/app/(pl)/wycena/WycenaClient.tsx', 'utf8'), /if \(counted\) sendFunnelStep\('submit', funnelVariant\)/)
})
