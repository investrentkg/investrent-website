// Uruchom: node --test src/lib/offerFormat.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { floorLabel, floorOfTotalLabel, placeLabel, pricePerM2Label } from './offerFormat.ts'
import { offerCardTitle } from './offerTitle.ts'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')

test('cena za m²: pełne złote, odstęp co trzy cyfry, brak danych = pusto', () => {
  assert.equal(pricePerM2Label(16534.13), '16\u00a0534 zł/m²')
  assert.equal(pricePerM2Label('10751.4'), '10\u00a0751 zł/m²')
  assert.equal(pricePerM2Label(999.6), '1\u00a0000 zł/m²')
  for (const v of [null, undefined, 0, '', 'abc', -5]) assert.equal(pricePerM2Label(v), '')
})

test('miejsce: dzielnica jak miasto tylko raz, także przy innej wielkości liter', () => {
  assert.equal(placeLabel('Kołobrzeg', 'Kołobrzeg'), 'Kołobrzeg')
  assert.equal(placeLabel('Kołobrzeg', ' kolobrzeg '), 'Kołobrzeg')
  assert.equal(placeLabel('Kołobrzeg', 'Podczele', 'Klonowa 17A'), 'Kołobrzeg, Podczele, Klonowa 17A')
  assert.equal(placeLabel('Kołobrzeg', 'Kołobrzeg', 'Klonowa 17A'), 'Kołobrzeg, Klonowa 17A')
  assert.equal(placeLabel('Mielno', null), 'Mielno')
  assert.equal(placeLabel('', ''), '')
})

test('piętro: 0 to parter', () => {
  assert.equal(floorLabel(0), 'parter')
  assert.equal(floorLabel(4), '4 p.')
  assert.equal(floorOfTotalLabel(0, 4), 'parter / 4')
  assert.equal(floorOfTotalLabel(2, 4), '2 / 4')
  assert.equal(floorOfTotalLabel(2, null), '2')
})

test('tytuł karty: typ, pokoje, metraż; miejscowość jest pod spodem', () => {
  const o = { title: 'x', property_type: 'mieszkanie', transaction_type: 'sprzedaz', address_city: 'Kołobrzeg', rooms_count: 2, area: 30.18 }
  assert.equal(offerCardTitle(o), 'Mieszkanie 2 pokoje, 30,18 m²')
  assert.equal(offerCardTitle({ ...o, property_type: 'dzialka', rooms_count: 1, area: 5000 }), 'Działka, 5 000 m²')
  assert.equal(offerCardTitle({ ...o, property_type: 'dom', title: 'Kup pensjonat', rooms_count: 6, area: 370 }), 'Pensjonat 6 pokoi, 370 m²')
  assert.equal(offerCardTitle({ ...o, area: null, rooms_count: null }), 'Mieszkanie')
})

test('kod kart w przeglądarce bez lookbehind: Safari starsze niż 16.4 przerywa na nim cały skrypt', () => {
  for (const f of ['./offerTitle.ts', './offerFormat.ts']) assert.doesNotMatch(read(f), /\(\?<[!=]/)
})

test('/kolobrzeg i inne strony z tą samą listą nie dostają nowego układu, tylko /oferty', () => {
  assert.match(read('../app/(pl)/oferty/page.tsx'), /<OffersPageClient[^>]*\soffersPage/)
  for (const f of ['kolobrzeg', 'kupno', 'wynajem']) assert.doesNotMatch(read(`../app/(pl)/${f}/page.tsx`), /offersPage/)
})

test('strona główna i lista poza /oferty zachowują dotychczasowy zapis liczb (zamrożone do 19.01.2027)', () => {
  const home = read('../components/OffersSection.tsx').split('function HomeOfferCard')[1]
  assert.doesNotMatch(home, /pricePerM2Label/)
  const list = read('../app/(pl)/oferty/OffersPageClient.tsx').split('function OfferCard')[1].split('const SEL')[0]
  for (const m of list.matchAll(/(?:areaLabel|pricePerM2Label)\(/g)) {
    assert.match(list.slice(Math.max(0, m.index - 80), m.index), /(?:offersPage|clean) \?/, 'zapis liczb tylko pod warunkiem offersPage lub clean (numberFormat)')
  }
})
