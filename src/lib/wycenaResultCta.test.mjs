import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { showStickyBar, showResultCtaButton, stickyLeadRootMargin } from './wycenaResultCta.ts'
import { WYCENA_RESULT_V4F_TEXTS as R } from '../app/(pl)/wycena/wycenaResultV4fTexts.ts'

const base = { ctaOn: false, v2Active: false, available: true, cardKind: 'v4f', phase: 'after', hasOutcome: true, armed: true, leadInView: false, ctaInView: false, leadDone: false }
const sticky = (o = {}) => showStickyBar({ ...base, ...o })

test('flaga OFF: pasek dla v4f nadal wylaczony, dla pozostalych wynikow bez zmian', () => {
  assert.equal(sticky({ ctaOn: false, cardKind: 'v4f' }), false)
  assert.equal(sticky({ ctaOn: false, cardKind: 'card' }), true)
  assert.equal(sticky({ ctaOn: false, cardKind: 'nodata' }), true)
  assert.equal(sticky({ ctaOn: false, cardKind: 'card', v2Active: true }), false) // v2 bez paska jak dotad
})

test('flaga ON: pasek aktywny dla v4f (takze przy aktywnym v2); inne wyniki bez zmian', () => {
  assert.equal(sticky({ ctaOn: true, cardKind: 'v4f' }), true)
  assert.equal(sticky({ ctaOn: true, cardKind: 'v4f', v2Active: true }), true)
  assert.equal(sticky({ ctaOn: true, cardKind: 'card', v2Active: true }), false)
  assert.equal(sticky({ ctaOn: true, cardKind: 'card' }), true)
})

test('pasek chowa sie, gdy formularz lub przycisk w widoku, po wyslaniu, przed uzbrojeniem i poza wynikiem', () => {
  for (const o of [{ leadInView: true }, { ctaInView: true }, { leadDone: true }, { armed: false }, { phase: 'form' }, { phase: 'loading' }, { hasOutcome: false }, { available: false }]) {
    assert.equal(sticky({ ctaOn: true, ...o }), false, JSON.stringify(o))
  }
})

test('przycisk pod przedzialem: tylko z handlerem (flaga ON) i bez ctaFirst', () => {
  assert.equal(showResultCtaButton(false, false), false) // flaga OFF = rodzic nie podaje handlera
  assert.equal(showResultCtaButton(true, false), true)
  assert.equal(showResultCtaButton(true, true), false) // formularz juz bezposrednio pod kaflami
})

test('margines obserwatora: ON dla v4f = pasek nie zaslania formularza; OFF = dotychczasowe -35%', () => {
  assert.equal(stickyLeadRootMargin(false), '0px 0px -35% 0px')
  assert.equal(stickyLeadRootMargin(true), '0px')
})

test('wdrozenie: flaga domyslnie OFF, przycisk pod kaflami i przed konkluzja, fokus na polu telefonu, pomiar istniejacym mechanizmem', async () => {
  const flags = await readFile(new URL('./wycenaFlags.ts', import.meta.url), 'utf8')
  assert.match(flags, /WYCENA_RESULT_CTA_ON: boolean = process\.env\.NEXT_PUBLIC_WYCENA_RESULT_CTA === 'on'/)
  assert.equal(R.cta.contact, 'Poproś o kontakt')
  const res = await readFile(new URL('../app/(pl)/wycena/ResultV4f.tsx', import.meta.url), 'utf8')
  const iTiles = res.indexOf('className="wy-r4-tiles"')
  const iBtn = res.indexOf('{showResultCtaButton(')
  const iConcl = res.indexOf('<p className="wy-r4-concl">')
  assert.ok(iTiles > 0 && iBtn > iTiles && iBtn < iConcl, 'przycisk miedzy kaflami a wnioskiem')
  assert.match(res, /id="wy-result-cta" onClick=\{p\.onContact\}>\{R\.cta\.contact\}/)
  const client = await readFile(new URL('../app/(pl)/wycena/WycenaClient.tsx', import.meta.url), 'utf8')
  assert.match(client, /onContact: WYCENA_RESULT_CTA_ON \? \(\) => goToLead\('result_top'\) : undefined/)
  assert.match(client, /document\.getElementById\('wy-phone'\)\?\.focus\(\{ preventScroll: true \}\)/)
  assert.match(client, /trackValuation\('wycena_cta_click', \{ placement/) // pomiar: istniejace zdarzenie GA4, bez nowych danych
  assert.match(client, /trackContactEvent\('phone_click', 'wycena_sticky'\)/) // link tel: w pasku liczy tez TelClickTracker (contact_click)
  assert.match(client, /stickyLeadRootMargin\(WYCENA_RESULT_CTA_ON && cardKind === 'v4f'\)/)
  const mc = await readFile(new URL('../app/(pl)/wycena/MarketCard.tsx', import.meta.url), 'utf8')
  assert.match(mc, /onContact=\{v4f\.onContact\}/)
})
