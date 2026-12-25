// Układ z prośbą o telefon (flaga NEXT_PUBLIC_WYCENA_PHONE_GATE): oba stany flagi.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { gateSales, gateShowsOffers } from './wycenaPhoneGate.ts'
import { buildLeadRequest, CONSENT_VERSION, EMPTY_FORM } from './valuation.ts'
import { interpretMarketCard } from './marketCard.ts'
import { PHONE_GATE_TEXTS as G, PHONE_GATE_SCREENS, PHONE_GATE_NOTICE_VERSION, formalError } from '../app/(pl)/wycena/phoneGateTexts.ts'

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
  assert.equal(gateSales(card({ ...tx(15), p25: null }), 45, 'Kołobrzeg'), 'unknown', 'pełna liczba transakcji bez dolnego percentyla to nie mała próba')
  assert.equal(gateSales(card({ ...tx(15), p75: null }), 45, 'Kołobrzeg'), 'unknown', 'pełna liczba transakcji bez górnego percentyla to nie mała próba')
  assert.equal(gateSales(card(tx(100)), 45, 'Ustronie Morskie'), 'unknown', 'poza Kołobrzegiem nie piszemy, że transakcji jest za mało')
  assert.equal(gateSales({ kind: 'nodata' }, 45, 'Kołobrzeg'), 'unknown')
  assert.equal(gateSales({ kind: 'nodata', transactionsGate: 'jest' }, 45, 'Kołobrzeg'), 'ok')
  assert.equal(gateSales({ kind: 'nodata', transactionsGate: 'za_malo' }, 45, 'Kołobrzeg'), 'few')
  assert.equal(gateSales({ kind: 'nodata', transactionsGate: 'nieznane' }, 45, 'Kołobrzeg'), 'unknown', 'serwer nie wie: nie twierdzimy, że danych jest za mało')
  assert.equal(gateSales({ kind: 'nodata', transactionsGate: 'jest' }, 45, 'Ustronie Morskie'), 'unknown')
  const v4 = (status) => ({ ...card(null), v4: { offers: null, transactions: { status } } })
  assert.equal(gateSales(v4('za_malo'), 45, 'Kołobrzeg'), 'few')
  assert.equal(gateSales(v4('brak'), 45, 'Kołobrzeg'), 'unknown')
  assert.equal(gateSales({ ...v4('brak'), transactionsGate: 'jest' }, 45, 'Kołobrzeg'), 'ok', 'przy ukrytych transakcjach decyduje pole bramki')
  assert.equal(gateSales({ kind: 'none' }, 45, 'Kołobrzeg'), 'unknown', 'błąd pobrania: nie twierdzimy, że danych jest za mało')
  assert.equal(gateSales(card(null), 45, 'Kołobrzeg'), 'unknown')
  assert.equal(gateShowsOffers({ kind: 'none' }, 45), false)
  assert.equal(gateShowsOffers(card(tx(20)), 45), false, 'same transakcje to nie są widoczne ceny')
})

test('regresje bramki: tylko wariant B w AB, zachowanie karty, pusty stan i podstawa', () => {
  const client = read('../app/(pl)/wycena/WycenaClient.tsx')
  assert.match(client, /GATE_FLAG_ON && \(!\(WYCENA_SCREEN1_V4_ELIGIBLE && WYCENA_SCREEN1_V4_MODE === 'ab'\) \|\| s1Arm === 'b'\)/)
  const hook = read('./useMarketCard.ts')
  assert.match(hook, /preserveCardOnFailure && sameToken && \(next\.kind === 'none' \|\| next\.kind === 'nodata'\) && currentView\?\.kind === 'card' \? currentView : next/)
  assert.match(hook, /setFailed\(false\)\s+setBusy\(true\)/, 'nowe zapytanie czyści poprzedni błąd')
  const cardSource = read('../app/(pl)/wycena/MarketCard.tsx')
  assert.match(cardSource, /failed && <div role="status"/)
  assert.match(cardSource, /v4f\.gate \? M\.noOffers : M\.noData/, 'przy bramce komunikat o nieudanym filtrze nie wspomina o transakcjach')
  assert.doesNotMatch(cardSource, /lastGoodFilters/, 'nieudany filtr nie nadpisuje i nie przywraca niezweryfikowanego stanu')
  assert.match(cardSource, /setLocal\(\{ rooms: filters\?\.rooms \?\? null, floor: filters\?\.floor_group \?\? null, district: filters\?\.district \?\? null \}\)/, 'nieudany filtr można cofnąć do wartości wejściowych')
  const result = read('../app/(pl)/wycena/ResultV4f.tsx')
  assert.match(result, /gate && !offers && <Tile/)
  assert.match(result, /<div className="wy-r4-narrow">/)
  assert.match(result, /gate \? G\.offers\.glossary : R\.basis\.body\(p\.bandLabel, p\.city\)/, 'bramka używa istniejącego tekstu, bo brak zatwierdzonej wersji podstawy')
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
  const base = { name: '', phone: '731 554 341', values: { ...EMPTY_FORM, city: 'Kołobrzeg' }, outcome: null, utm: '', turnstileToken: 'tok', honeypot: '', contactWindow: '9-12' }
  const outcome = { kind: 'no_numbers', message: null, disclaimer: null, valuationToken: 'vt1' }
  const off = buildLeadRequest({ ...base, outcome, consentVersion: CONSENT_VERSION })
  assert.ok(off.notes.startsWith('[Zgoda-kalkulator] '))
  assert.ok(!('valuation_token' in off) && !('contact_window' in off), 'bez bramki ciało zgłoszenia bez nowych pól')
  const button = G.lead.variants.ok.submit
  const on = buildLeadRequest({ ...base, outcome, consentVersion: 'wycena-2026-11-10-v2', clickRequest: { version: PHONE_GATE_NOTICE_VERSION, variant: 'ok', button } })
  assert.equal(on.valuation_token, 'vt1')
  assert.equal(on.contact_window, '9-12')
  assert.ok(on.notes.includes(`wariant=ok; przycisk="${button}"`))
  const long = buildLeadRequest({ ...base, contactWindow: '12-15', utm: 'x'.repeat(200), values: { ...EMPTY_FORM, property_type: 'mieszkanie', city: 'Kołobrzeg', district: 'Osiedle Europejskie', area_m2: '52,5', rooms: '4+', floor: '4+', condition: 'deweloperski' }, clickRequest: { version: PHONE_GATE_NOTICE_VERSION, variant: 'unknown', button } })
  assert.match(long.notes, /\nDane: [^\n]*stan: Stan deweloperski\./, 'linia z danymi mieszkania musi przetrwać limit długości notatki')
  assert.ok(long.notes.includes('kalkulator wyceny'))
  assert.ok(!on.notes.includes('[Zgoda'), 'klient niczego nie zaznaczył: nie wysyłamy dowodu zgody')
  assert.ok(on.notes.includes(`tekst=${PHONE_GATE_NOTICE_VERSION}`) && on.notes.includes('Preferowany przedział rozmowy: 9-12'))
  assert.ok(on.notes.includes('Źródło: kalkulator wyceny'), 'CRM rozpoznaje po tym leada z kalkulatora')
})

test('odpowiedź serwera z ukrytymi transakcjami: pole transactions_gate trafia do widoku', () => {
  const hidden = { ok: true, transactions: { available: false }, offers: { available: false } }
  assert.deepEqual(interpretMarketCard(200, { ...hidden, transactions_gate: { hidden: true, status: 'jest' } }), { kind: 'nodata', transactionsGate: 'jest' })
  assert.deepEqual(interpretMarketCard(200, hidden), { kind: 'nodata' }, 'bez pola widok jak dotąd')
  const offers = { available: true, level: 'miasto', count: 20, median_price_per_m2: 11000, range: { p25: 10000, p75: 12000 } }
  const view = interpretMarketCard(200, { ...hidden, offers, transactions_gate: { hidden: true, status: 'za_malo' } })
  assert.equal(view.kind, 'card')
  assert.equal(view.transactionsGate, 'za_malo')
  const unknown = interpretMarketCard(200, { ...hidden, offers, transactions_gate: { hidden: true, status: 'nieznane' } })
  assert.equal(unknown.transactionsGate, 'nieznane')
})

// Treść wersji jest zamrożona: nie poprawiaj tych napisów w miejscu. Nowy tekst = nowy klucz w PHONE_GATE_SCREENS i nowy numer wersji.
test('wersja wycena-2026-12-13-v1: pełna treść ekranu przypisana na stałe', () => {
  assert.equal(PHONE_GATE_NOTICE_VERSION, 'wycena-2026-12-13-v1')
  const s = PHONE_GATE_SCREENS['wycena-2026-12-13-v1']
  assert.deepEqual([s.headline(true), s.headline(false), s.headlineNoOffers, s.offers.title, s.offers.base('20'), s.offers.glossary], [
    'Za ile wystawia się dziś w Kołobrzegu mieszkania takie jak Państwa?',
    'Za ile wystawia się dziś mieszkania takie jak Państwa?',
    'Wycena Państwa mieszkania: telefon od doradcy',
    'Ceny z ogłoszeń podobnych mieszkań',
    'Połowa ofert mieści się w tym przedziale. Na podstawie 20 ogłoszeń z portali.',
    '„Typowa” to mediana, „połowa cen” to środkowe 50% cen (od 25% do 75%). Nie wyliczamy z tego jednej ceny Państwa mieszkania.',
  ])
  assert.deepEqual(s.lead, {
    title: 'Tyle chcą sprzedający. A ile płacą kupujący?',
    titleNoOffers: 'Ceny sprzedaży i wycena: rozmowa z doradcą',
    variants: {
      ok: {
        body: 'Przedział cen, za które faktycznie sprzedano w Kołobrzegu mieszkania o podobnym metrażu, poda Państwu doradca InvestRent przez telefon. Na stronie go nie pokazujemy. Rozmowa jest bezpłatna i do niczego nie zobowiązuje. Jesteśmy biurem z Kołobrzegu, za nami ponad 150 transakcji.',
        submit: 'Proszę o telefon z cenami sprzedaży',
        doneBody: 'Doradca InvestRent zadzwoni do Państwa z cenami sprzedaży.',
      },
      few: {
        body: 'Dla tego metrażu w rejestrze jest za mało transakcji, żeby podać wiarygodny przedział. Doradca InvestRent powie Państwu przez telefon, co wiemy o cenach sprzedaży w okolicy. Rozmowa jest bezpłatna i do niczego nie zobowiązuje.',
        submit: 'Proszę o telefon od doradcy',
        doneBody: 'Doradca InvestRent zadzwoni do Państwa.',
      },
      unknown: {
        body: 'Doradca InvestRent powie Państwu przez telefon, co wiemy o cenach sprzedaży w okolicy. Rozmowa jest bezpłatna i do niczego nie zobowiązuje.',
        submit: 'Proszę o telefon od doradcy',
        doneBody: 'Doradca InvestRent zadzwoni do Państwa.',
      },
    },
    phoneLabel: 'Numer telefonu, na który zadzwoni doradca',
    windowLabel: 'Kiedy zadzwonić? (opcjonalnie)',
    underBeforeLink: 'Klikając, proszą Państwo o telefon od doradcy w sprawie cen i wyceny tego mieszkania. To nie jest zgoda na oferty marketingowe, numer wykorzystamy wyłącznie do tego kontaktu. Jak przetwarzamy numer: ',
    linkLabel: 'polityka prywatności',
    underAfterLink: '. Wynik to orientacyjny przedział, nie operat szacunkowy.',
    doneTitle: 'Dziękujemy.',
  })
})

test('„Więcej” i błędy przy bramce: forma „Państwo”, formularz pod cenami bez imienia, pozostałe formularze opisane osobno', () => {
  const more = G.how.more.join(' ')
  assert.doesNotMatch(more, /Twoj|Twoi|Ciebie/)
  assert.match(more, /formularzu pod cenami z ogłoszeń.*W tym formularzu nie pytamy o imię\./)
  assert.match(more, /W pozostałych formularzach kalkulatora.*imię.*dowód zgody na telefon/)
  const errors = Object.values(G.errors).map(v => (typeof v === 'function' ? v('godzinę') : v)).join(' ')
  assert.equal(G.narrow.clearAll, 'Usuń filtry')
  assert.equal(G.narrow.clearSecondary, 'Usuń filtr stanu i dzielnicy')
  assert.doesNotMatch(errors + G.again + G.narrow.clearSecondary + G.narrow.clearAll, /Twoj|Spróbuj|Zostaw |zadzwoń:|Wyczyść|Wyceń/)
  const client = read('../app/(pl)/wycena/WycenaClient.tsx')
  assert.match(client, /\(GATE_ON \? PG\.how\.more : T\.how\.body\.slice\(1\)\)\.map/)
  assert.match(client, /offersShown \? PG\.lead\.title : PG\.lead\.titleNoOffers/)
  assert.match(client, /gateSalesState && !gateOffers \? PG\.headlineNoOffers : PG\.headline\(isKolobrzeg\(submittedValues\.city\)\)/)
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
