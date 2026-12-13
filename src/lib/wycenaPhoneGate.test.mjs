// Układ z prośbą o telefon (flaga NEXT_PUBLIC_WYCENA_PHONE_GATE): oba stany flagi.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { gateSales, gateShowsOffers } from './wycenaPhoneGate.ts'
import { buildLeadRequest, CONSENT_VERSION } from './valuation.ts'
import { PHONE_GATE_TEXTS as G, PHONE_GATE_NOTICE_VERSION, formalError } from '../app/(pl)/wycena/phoneGateTexts.ts'

const read = p => fs.readFileSync(new URL(p, import.meta.url), 'utf8')
const card = tx => ({ kind: 'card', asOfDate: null, band: null, offers: null, transactions: tx })
const tx = (count) => ({ count, median: 11000, p25: 10000, p75: 12000, asOf: null, note: null })

test('flaga: domyślnie OFF i tylko razem z wynikiem v4f oraz ekranem 1 v4', () => {
  const flags = read('./wycenaFlags.ts')
  assert.match(flags, /process\.env\.NEXT_PUBLIC_WYCENA_PHONE_GATE === 'on'/)
  assert.match(flags, /WYCENA_PHONE_GATE_ACTIVE: boolean = WYCENA_PHONE_GATE_FLAG && WYCENA_RESULT_V4F_ELIGIBLE && WYCENA_SCREEN1_V4_ELIGIBLE/)
  assert.match(read('../../.env.example'), /^NEXT_PUBLIC_WYCENA_PHONE_GATE=\s*$/m)
})

test('wariant karty: obietnica przedziału tylko dla Kołobrzegu z co najmniej 15 transakcjami', () => {
  assert.equal(gateSales(null, 45, 'Kołobrzeg'), null, 'w trakcie ładowania karty telefonu nie ma')
  assert.equal(gateSales(card(tx(15)), 45, 'Kołobrzeg'), 'ok')
  assert.equal(gateSales(card(tx(14)), 45, 'Kołobrzeg'), 'few')
  assert.equal(gateSales(card(tx(100)), 45, 'Ustronie Morskie'), 'few')
  assert.equal(gateSales({ kind: 'nodata' }, 45, 'Kołobrzeg'), 'few')
  assert.equal(gateSales({ kind: 'none' }, 45, 'Kołobrzeg'), 'unknown', 'błąd pobrania: nie twierdzimy, że danych jest za mało')
  assert.equal(gateSales(card(null), 45, 'Kołobrzeg'), 'unknown')
  assert.equal(gateShowsOffers({ kind: 'none' }, 45), false)
  assert.equal(gateShowsOffers(card(tx(20)), 45), false, 'same transakcje to nie są widoczne ceny')
})

test('teksty: przy małej liczbie transakcji bez obietnicy cen sprzedaży; forma „Państwo”', () => {
  const { ok, few, unknown } = G.lead.variants
  assert.equal(ok.submit, 'Proszę o telefon z cenami sprzedaży')
  assert.match(ok.body, /o podobnym metrażu.*ponad 150 transakcji/)
  for (const v of [few, unknown]) assert.doesNotMatch(Object.values(v).join(' '), /Przedział cen|z cenami|150/)
  assert.match(few.body, /za mało transakcji/)
  assert.doesNotMatch(unknown.body, /za mało/)
  assert.match(G.lead.underBeforeLink, /To nie jest zgoda na oferty marketingowe, numer wykorzystamy wyłącznie do tego kontaktu\./)
  assert.equal(G.screen1.noPhone, 'Ceny z ogłoszeń zobaczą Państwo od razu.')
  assert.doesNotMatch(JSON.stringify(G.screen1), /[Bb]ez (podawania )?(numeru )?telefonu|[Tt]woj|[Ww]olisz|[Pp]odawać nie musisz/)
  assert.equal(G.headline(true), 'Za ile wystawia się dziś w Kołobrzegu mieszkania takie jak Państwa?')
  assert.doesNotMatch(G.headline(false), /Kołobrzeg/)
  assert.equal(formalError('Podaj powierzchnię od 8 do 2000 m².'), 'Proszę podać powierzchnię od 8 do 2000 m².')
  assert.equal(formalError('Wybierz dzielnicę lub osiedle. Jeśli nie ma na niej Twojej, wybierz „Inna dzielnica”.'), 'Proszę wybrać dzielnicę lub osiedle. Jeśli nie ma na niej Państwa dzielnicy, należy wybrać „Inna dzielnica”.')
})

test('zgłoszenie: bez znacznika zgody przy bramce, ze znacznikiem bez niej', () => {
  const base = { name: '', phone: '731 554 341', values: { property_type: '', city: 'Kołobrzeg' }, outcome: null, utm: '', turnstileToken: 'tok', honeypot: '', contactWindow: '9-12' }
  const off = buildLeadRequest({ ...base, values: { ...base.values }, consentVersion: CONSENT_VERSION })
  assert.ok(off.notes.startsWith('[Zgoda-kalkulator] '))
  const on = buildLeadRequest({ ...base, consentVersion: 'wycena-2026-11-10-v2', clickRequestVersion: PHONE_GATE_NOTICE_VERSION })
  assert.ok(!on.notes.includes('[Zgoda'), 'klient niczego nie zaznaczył: nie wysyłamy dowodu zgody')
  assert.ok(on.notes.includes(`tekst=${PHONE_GATE_NOTICE_VERSION}`) && on.notes.includes('Preferowany przedział rozmowy: 9-12'))
  assert.ok(on.notes.includes('Źródło: kalkulator wyceny'), 'CRM rozpoznaje po tym leada z kalkulatora')
})

test('widok przy bramce: nic z transakcji nie jest renderowane, pole zaznaczenia i blok kontaktu znikają', () => {
  const res = read('../app/(pl)/wycena/ResultV4f.tsx')
  for (const re of [/\{!gate && model\.answer &&/, /\{!gate && <Tile title=\{R\.tx\.title\}>/, /\{!gate && <p className="wy-r4-concl">/, /const trend = !gate &&/, /\{!gate && t\.status === 'ok' && <div><b>\{R\.details\.tx\}/, /gate \? G\.offers\.glossary : R\.details\.glossary/]) assert.match(res, re)
  const mc = read('../app/(pl)/wycena/MarketCard.tsx')
  const gateReturn = mc.indexOf('if (v4f?.gate) return')
  assert.ok(gateReturn > 0 && gateReturn < mc.indexOf('return <V2MarketCard') && gateReturn < mc.indexOf('return <V4MarketCard') && gateReturn < mc.indexOf('<TransactionsBox t='), 'zapasowe karty z transakcjami są za wyjściem bramki')
  const client = read('../app/(pl)/wycena/WycenaClient.tsx')
  assert.match(client, /\{!gate && <div style=\{\{ marginTop: 16, display: 'flex'/)
  assert.match(client, /if \(!gate && !consent\) next\.consent/)
  assert.match(client, /\{!gate && !\(\(tsStuck \|\| tsFailed\) && !tsToken\) &&/)
  assert.match(client, /showAi && !gate &&/)
  assert.match(client, /analizaSlot\(!GATE_ON && WYCENA_ANALIZA_ON/)
})
