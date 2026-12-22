// Uruchom: node --test src/lib/offerTitle.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { areaLabel, offerPageTitle, roomsLabel, OFFER_TITLE_MAX } from './offerTitle.ts'

const flat = { title: 'Przykład', property_type: 'mieszkanie', transaction_type: 'sprzedaz', address_city: 'Kołobrzeg', rooms_count: 2, area: 43.69 }

test('zatwierdzony wzór: sprzedaż, wynajem, dom, działka, lokal, inna miejscowość', () => {
  assert.equal(offerPageTitle(flat), 'Mieszkanie na sprzedaż, Kołobrzeg, 2 pokoje, 43,69 m²')
  assert.equal(offerPageTitle({ ...flat, transaction_type: 'wynajem', rooms_count: 3, area: 78.66 }), 'Mieszkanie na wynajem, Kołobrzeg, 3 pokoje, 78,66 m²')
  assert.equal(offerPageTitle({ ...flat, property_type: 'dom', address_city: 'Grzybowo', rooms_count: 6, area: 370 }), 'Dom na sprzedaż, Grzybowo, 6 pokoi, 370 m² | InvestRent')
  assert.equal(offerPageTitle({ ...flat, property_type: 'dzialka', address_city: 'Dobrówko', rooms_count: 1, area: 5000 }), 'Działka na sprzedaż, Dobrówko, 5 000 m² | InvestRent')
  assert.equal(offerPageTitle({ ...flat, property_type: 'lokal', address_city: 'Trzebiatów', rooms_count: 1, area: 46 }), 'Lokal użytkowy na sprzedaż, Trzebiatów, 46 m² | InvestRent')
  assert.equal(offerPageTitle({ ...flat, address_city: 'Tymień', rooms_count: 3, area: 61 }), 'Mieszkanie na sprzedaż, Tymień, 3 pokoje, 61 m² | InvestRent')
})

test('pensjonat zostaje pensjonatem, także zapisany wielkimi literami; mieszkanie w pobliżu pensjonatu bez zmian', () => {
  assert.equal(offerPageTitle({ ...flat, title: 'KUP PENSJONAT NAD MORZEM', property_type: 'dom', address_city: 'Gostyń', rooms_count: 6, area: 370 }), 'Pensjonat na sprzedaż, Gostyń, 6 pokoi, 370 m² | InvestRent')
  assert.match(offerPageTitle({ ...flat, title: 'Mieszkanie obok pensjonatu' }), /^Mieszkanie/)
})

test('odmiana pokoi', () => {
  const cases = { 1: '1 pokój', 2: '2 pokoje', 4: '4 pokoje', 5: '5 pokoi', 11: '11 pokoi', 12: '12 pokoi', 14: '14 pokoi', 19: '19 pokoi', 21: '21 pokoi', 22: '22 pokoje', 25: '25 pokoi', 112: '112 pokoi' }
  for (const [n, text] of Object.entries(cases)) assert.equal(roomsLabel(Number(n)), text)
})

test('metraż: przecinek, odstęp co trzy cyfry, bez zera i braków', () => {
  assert.equal(areaLabel(35.8), '35,8 m²')
  assert.equal(areaLabel('29800.00'), '29 800 m²')
  for (const v of [0, null, undefined, '', 'abc', -5]) assert.equal(areaLabel(v), '')
})

test('długość do 60 znaków, a braki w danych nie zostawiają pustych przecinków', () => {
  const long = offerPageTitle({ ...flat, address_city: 'Nadmorska Miejscowość', rooms_count: 12, area: 1234.56 })
  assert.ok(long.length <= OFFER_TITLE_MAX, `${long.length}: ${long}`)
  assert.equal(offerPageTitle({ property_type: 'dom', transaction_type: 'sprzedaz' }), 'Dom na sprzedaż | InvestRent')
  assert.equal(offerPageTitle({}), 'Nieruchomość | InvestRent')
})

test('strona oferty: ten sam tytuł w title, og i twitter, H1 bez zmian', () => {
  const page = readFileSync(new URL('../app/(pl)/oferty/[id]/offerPageImpl.tsx', import.meta.url), 'utf8')
  assert.match(page, /const pageTitle = offerPageTitle\(offer\)/)
  assert.match(page, /title: \{ absolute: pageTitle \}/)
  assert.equal(page.match(/title: pageTitle, description/g)?.length, 2)
  const client = readFileSync(new URL('../app/(pl)/oferty/[id]/OfferDetailClient.tsx', import.meta.url), 'utf8')
  assert.match(client, /<h1 className="offer-title"[\s\S]{0,200}\{offer\.title \?\?/)
})
