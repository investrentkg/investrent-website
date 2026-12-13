import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { showStickyBar, stickyState, showResultCtaButton, stickyLeadRootMargin, leadViewOnEnter, leadViewOnExit, isV4fCtaMode, STICKY_EXIT_ROOT_MARGIN } from './wycenaResultCta.ts'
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
  assert.match(client, /onContact: WYCENA_RESULT_CTA_ON \? \(\) => goToLead\('result_v4f'\) : undefined/)
  assert.match(client, /document\.getElementById\('wy-phone'\)\?\.focus\(\{ preventScroll: true \}\)/)
  assert.match(client, /trackValuation\('wycena_cta_click', \{ placement/) // pomiar: istniejace zdarzenie GA4, bez nowych danych
  assert.match(client, /trackContactEvent\('phone_click', 'wycena_sticky'\)/) // link tel: w pasku liczy tez TelClickTracker (contact_click)
  assert.match(client, /stickyLeadRootMargin\(hyst\)/)
  assert.match(client, /const hyst = isV4fCtaMode\(WYCENA_RESULT_CTA_ON, cardKind\)/)
  const mc = await readFile(new URL('../app/(pl)/wycena/MarketCard.tsx', import.meta.url), 'utf8')
  assert.match(mc, /onContact=\{v4f\.onContact\}/)
})

test('stickyState: v4f + ON zostaje w DOM jako hidden (nie odmontowany), po leadDone znika; OFF = absent jak dotad', () => {
  assert.equal(stickyState({ ...base, ctaOn: true }), 'shown')
  assert.equal(stickyState({ ...base, ctaOn: true, leadInView: true }), 'hidden')
  assert.equal(stickyState({ ...base, ctaOn: true, ctaInView: true }), 'hidden')
  assert.equal(stickyState({ ...base, ctaOn: true, leadDone: true }), 'absent')
  assert.equal(stickyState({ ...base, ctaOn: true, phase: 'form' }), 'absent')
  assert.equal(stickyState({ ...base, ctaOn: false }), 'absent')
  assert.equal(stickyState({ ...base, ctaOn: true, cardKind: 'card', leadInView: true }), 'absent') // nie-v4f: odmontowanie jak dotad
  assert.equal(isV4fCtaMode(true, 'v4f'), true); assert.equal(isV4fCtaMode(false, 'v4f'), false); assert.equal(isV4fCtaMode(true, 'card'), false)
})

test('histereza paska: wejscie != wyjscie; wraca po minieciu formularza i przewinieciu dalej', () => {
  // tryb zwykly (OFF): jak dotad, przewiniety formularz = pasek nie wraca
  assert.equal(leadViewOnEnter(false, false, -50, false), true)
  assert.equal(leadViewOnEnter(false, false, 300, false), false)
  // histereza: w widoku = true; ponizej ekranu = false; tuz za gora = bez zmian
  assert.equal(leadViewOnEnter(false, true, 100, true), true)
  assert.equal(leadViewOnEnter(true, false, 300, true), false)
  assert.equal(leadViewOnEnter(true, false, -20, true), true)
  assert.equal(leadViewOnEnter(false, false, -20, true), false)
  // wyjscie: dopiero gdy formularz za gora i poza marginesem => pasek wraca (leadInView=false)
  assert.equal(leadViewOnExit(true, false, -200), false)
  assert.equal(leadViewOnExit(true, true, -100), true)
  assert.equal(leadViewOnExit(true, false, 300), true) // formularz ponizej: nie ruszamy
  assert.match(STICKY_EXIT_ROOT_MARGIN, /^\d+px 0px 0px 0px$/)
})

test('pasek v4f: ukrycie przez visibility + inert, odstep z --consent-h i safe-area, podpisy >= 11 px, numer tekstowy tylko desktop, pomiar powrotu', async () => {
  const css = await readFile(new URL('../app/globals.css', import.meta.url), 'utf8')
  assert.match(css, /\.wy-sticky\.wy-sticky-off \{[^}]*visibility: hidden/)
  assert.match(css, /\.wy-sticky\.wy-sticky-off \{[^}]*visibility 0s linear \.2s/) // visibility przechodzi po animacji
  assert.match(css, /bottom: var\(--consent-h, 0px\)/)
  assert.match(css, /\.wy-sticky-spacer \{ height: calc\(76px \+ env\(safe-area-inset-bottom, 0px\)\)/)
  assert.match(css, /\.wy-sticky-lbl \{ font-size: 11px/)
  assert.match(css, /\.wy-r4-tel-wrap \{ display: none; \}/)
  assert.match(css, /@media \(min-width: 768px\) \{ \.wy-r4-tel-wrap \{ display: inline; \}/)
  const client = await readFile(new URL('../app/(pl)/wycena/WycenaClient.tsx', import.meta.url), 'utf8')
  assert.match(client, /\.inert = stickyMode === 'hidden'/)
  assert.match(client, /powrot: stickyLogged\.current \? 'tak' : 'nie', placement: 'result_v4f'/)
  assert.match(client, /new MutationObserver\(attach\)/) // przycisk (id wy-result-cta) podpinany do ioCta takze po pozniejszym montazu
  assert.match(client, /contactNote: V2\.freeNote/)
  const v2 = await readFile(new URL('../app/(pl)/wycena/wycenaV2Texts.ts', import.meta.url), 'utf8')
  assert.ok(v2.includes("freeNote: 'Bezpłatnie i bez zobowiązań.'"))
  assert.equal(R.cta.contact, 'Poproś o kontakt')
})

test('ctaFirst (formularz pod kaflami): przycisk sie nie renderuje, pasek wg regul', async () => {
  assert.equal(showResultCtaButton(true, true), false)
  assert.equal(sticky({ ctaOn: true }), true)
  const res = await readFile(new URL('../app/(pl)/wycena/ResultV4f.tsx', import.meta.url), 'utf8')
  assert.match(res, /showResultCtaButton\(!!p\.onContact, !!p\.ctaFirst\)/)
})