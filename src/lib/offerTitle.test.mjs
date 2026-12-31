// Uruchom: node --test src/lib/offerTitle.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { offerPhotoAlt, areaLabel, cityLabel, offerPageTitle, roomsLabel, OFFER_TITLE_MAX } from './offerTitle.ts'

const flat = { title: 'Przykład', property_type: 'mieszkanie', transaction_type: 'sprzedaz', address_city: 'Kołobrzeg', rooms_count: 2, area: 43.69 }

test('zatwierdzony wzór: sprzedaż, wynajem, dom, działka, lokal, inna miejscowość', () => {
  assert.equal(offerPageTitle(flat), 'Mieszkanie na sprzedaż, Kołobrzeg, 2 pokoje, 43,69 m²')
  assert.equal(offerPageTitle({ ...flat, transaction_type: 'wynajem', rooms_count: 3, area: 78.66 }), 'Mieszkanie na wynajem, Kołobrzeg, 3 pokoje, 78,66 m²')
  assert.equal(offerPageTitle({ ...flat, property_type: 'dom', address_city: 'Grzybowo', rooms_count: 6, area: 370 }), 'Dom na sprzedaż, Grzybowo, 6 pokoi, 370 m² | InvestRent')
  assert.equal(offerPageTitle({ ...flat, property_type: 'dzialka', address_city: 'Dobrówko', rooms_count: 1, area: 5000 }), 'Działka na sprzedaż, Dobrówko, 5 000 m² | InvestRent')
  assert.equal(offerPageTitle({ ...flat, property_type: 'lokal', address_city: 'Trzebiatów', rooms_count: 1, area: 46 }), 'Lokal użytkowy na sprzedaż, Trzebiatów, 46 m² | InvestRent')
  assert.equal(offerPageTitle({ ...flat, address_city: 'Tymień', rooms_count: 3, area: 61 }), 'Mieszkanie na sprzedaż, Tymień, 3 pokoje, 61 m² | InvestRent')
})

test('pensjonat zostaje pensjonatem, a dom lub lokal obok pensjonatu nie', () => {
  assert.equal(offerPageTitle({ ...flat, title: 'KUP PENSJONAT NAD MORZEM', property_type: 'dom', address_city: 'Gostyń', rooms_count: 6, area: 370 }), 'Pensjonat na sprzedaż, Gostyń, 6 pokoi, 370 m² | InvestRent')
  for (const title of ['Pensjonat w Mielnie', 'Ładny i zadbany pensjonat butikowy', 'Dochodowy Pensjonat 55 Miejsc', 'Ładny zadbany pensjonat, na dużej działce'])
    for (const property_type of ['dom', 'lokal']) assert.match(offerPageTitle({ ...flat, title, property_type }), /^Pensjonat na sprzedaż/, title)
  for (const title of ['Dom obok pensjonatu', 'Dom, dawniej pensjonat', 'Blisko pensjonatu', 'Domek i pensjonat', null])
    assert.match(offerPageTitle({ ...flat, title, property_type: 'dom' }), /^Dom na sprzedaż/, String(title))
  assert.match(offerPageTitle({ ...flat, title: 'Lokal przy pensjonacie', property_type: 'lokal' }), /^Lokal użytkowy/)
  assert.match(offerPageTitle({ ...flat, title: 'Pensjonat', property_type: 'mieszkanie' }), /^Mieszkanie/)
})

test('odmiana pokoi', () => {
  const cases = { 1: '1 pokój', 2: '2 pokoje', 4: '4 pokoje', 5: '5 pokoi', 11: '11 pokoi', 12: '12 pokoi', 14: '14 pokoi', 19: '19 pokoi', 21: '21 pokoi', 22: '22 pokoje', 25: '25 pokoi', 112: '112 pokoi' }
  for (const [n, text] of Object.entries(cases)) assert.equal(roomsLabel(Number(n)), text)
})

test('metraż: przecinek, odstęp co trzy cyfry, bez zera i braków', () => {
  assert.equal(areaLabel(35.8), '35,8 m²')
  assert.equal(areaLabel('29800.00'), '29 800 m²')
  assert.equal(areaLabel('43,69'), '43,69 m²')
  assert.equal(areaLabel('1 234,56'), '1 234,56 m²')
  for (const v of [0, 0.004, null, undefined, '', 'abc', -5]) assert.equal(areaLabel(v), '')
})

test('miejscowość: białe znaki, nowe linie i końcowa interpunkcja', () => {
  for (const v of ['Kołobrzeg', ' Kołobrzeg ', 'Kołobrzeg,', 'Kołobrzeg , ', '\tKołobrzeg\n']) assert.equal(cityLabel(v), 'Kołobrzeg')
  assert.equal(cityLabel('Ustronie \n  Morskie.'), 'Ustronie Morskie')
  assert.equal(cityLabel('Bielsko-Biała'), 'Bielsko-Biała')
  for (const v of [null, undefined, '', ' , ']) assert.equal(cityLabel(v), '')
  assert.equal(offerPageTitle({ ...flat, address_city: 'Kołobrzeg, ' }), offerPageTitle(flat))
})

test('brak liczby pokoi: 0, null, undefined, ułamek i liczba ujemna', () => {
  for (const rooms_count of [0, null, undefined, 2.5, -1]) assert.equal(offerPageTitle({ ...flat, rooms_count }), 'Mieszkanie na sprzedaż, Kołobrzeg, 43,69 m² | InvestRent')
})

test('limit 60 znaków także bez pokoi: najpierw znika metraż, potem koniec nazwy miejscowości', () => {
  const lokal = { ...flat, property_type: 'lokal', area: 1234.56 }
  assert.equal(offerPageTitle({ ...lokal, address_city: 'Aleksandrów Kujawski' }), 'Lokal użytkowy na sprzedaż, Aleksandrów Kujawski')
  for (const property_type of ['lokal', 'dzialka', 'magazyn', 'garaz', 'mieszkanie', 'dom', 'inny'])
    for (const address_city of ['Aleksandrów Kujawski', 'Kalwaria Zebrzydowska Górna przy Lesie Państwowym', 'Bardzodlugajednowyrazowanazwamiejscowosci'])
      for (const area of [1234.56, null]) {
        const t = offerPageTitle({ ...flat, property_type, address_city, area })
        assert.ok(t.length <= OFFER_TITLE_MAX && /na sprzedaż/.test(t) && !/[\s,-]$/.test(t), `${t.length}: ${t}`)
      }
})

test('długość do 60 znaków, a braki w danych nie zostawiają pustych przecinków', () => {
  const long = offerPageTitle({ ...flat, address_city: 'Nadmorska Miejscowość', rooms_count: 12, area: 1234.56 })
  assert.ok(long.length <= OFFER_TITLE_MAX, `${long.length}: ${long}`)
  assert.equal(offerPageTitle({ property_type: 'dom', transaction_type: 'sprzedaz' }), 'Dom na sprzedaż | InvestRent')
  assert.equal(offerPageTitle({}), 'Nieruchomość | InvestRent')
})

// Sprawdzenie źródła zamiast wywołania buildOfferMetadata: test (node --test) nie importuje .tsx ani aliasów '@/'.
test('strona oferty: ten sam tytuł w title, og i twitter, H1 bez zmian', () => {
  const page = readFileSync(new URL('../app/(pl)/oferty/[id]/offerPageImpl.tsx', import.meta.url), 'utf8')
  assert.match(page, /const pageTitle = offerPageTitle\(offer\)/)
  assert.match(page, /title: \{ absolute: pageTitle \}/)
  assert.equal(page.match(/title: pageTitle, description/g)?.length, 2)
  // Oferta bez zdjęcia: og i twitter też dostają tytuł oferty (domyślne zdjęcie biura), a nie tytuł strony głównej.
  assert.match(page, /: buildPageMeta\(\{ title: \{ absolute: pageTitle \}, description, path: `\/oferty\//)
  const client = readFileSync(new URL('../app/(pl)/oferty/[id]/OfferDetailClient.tsx', import.meta.url), 'utf8')
  assert.match(client, /<h1 className="offer-title"[\s\S]{0,200}\{offer\.title \?\?/)
})

test('offerPhotoAlt: tylko typ, pokoje, metraż i miejscowość; brak danych nie daje null ani ulicy z tytułu', () => {
  const full = { title: 'Apartament Rezydencja Morska, ul. Kwiatowa 10', property_type: 'mieszkanie', rooms_count: 3, area: 62, address_city: 'Kołobrzeg' }
  assert.equal(offerPhotoAlt(full), 'Mieszkanie 3 pokoje, 62 m², Kołobrzeg')
  // brak miejscowości: bez przecinka na końcu, bez „null"
  assert.equal(offerPhotoAlt({ ...full, address_city: null }), 'Mieszkanie 3 pokoje, 62 m²')
  assert.equal(offerPhotoAlt({ ...full, address_city: '  , ' }), 'Mieszkanie 3 pokoje, 62 m²')
  // brak wszystkich danych: sam bezpieczny typ ogólny
  assert.equal(offerPhotoAlt({ title: 'Przy ul. Długiej 5', property_type: null, address_city: null }), 'Nieruchomość')
  for (const o of [full, { ...full, address_city: undefined }, { title: 'x' }]) {
    const s = offerPhotoAlt(o)
    assert.ok(!/null|undefined|Kwiatowa|Rezydencja|Długiej/i.test(s), s)
  }
})

test('strona oferty: opis zdjęć z offerPhotoAlt, bez awaryjnego tytułu ogłoszenia i interpolacji miejscowości', () => {
  const client = readFileSync(new URL('../app/(pl)/oferty/[id]/OfferDetailClient.tsx', import.meta.url), 'utf8')
  assert.match(client, /const photoLabel = offerPhotoAlt\(offer\)/)
  assert.doesNotMatch(client, /photoLabel = [\s\S]{0,200}offer\.title/)
})
