// Uruchom: node --test src/lib/offersFilterFromUrl.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  offersFilterFromUrl,
  hasClientFilters,
  cityMatches,
  EMPTY_OFFERS_FILTERS,
} from './offersFilterFromUrl.ts'

test('adres z wyszukiwarki strony glownej: typ, transakcja i miejscowosc', () => {
  const f = offersFilterFromUrl({ property_type: 'mieszkanie', transaction_type: 'sprzedaz', city: 'Szczecin' })
  assert.equal(f.property_type, 'mieszkanie')
  assert.equal(f.transaction_type, 'sprzedaz')
  assert.equal(f.city, 'Szczecin')
  assert.equal(hasClientFilters(f), true)
})

test('dziala tez z URLSearchParams (np. useSearchParams)', () => {
  const f = offersFilterFromUrl(new URLSearchParams('property_type=dom&city=Mielno'))
  assert.equal(f.property_type, 'dom')
  assert.equal(f.city, 'Mielno')
})

test('brak parametrow = puste filtry, bez filtrow klienckich', () => {
  assert.deepEqual(offersFilterFromUrl({}), EMPTY_OFFERS_FILTERS)
  assert.deepEqual(offersFilterFromUrl(undefined), EMPTY_OFFERS_FILTERS)
  assert.equal(hasClientFilters(offersFilterFromUrl({ property_type: 'dom' })), false)
})

test('tablica wartosci: bierze pierwsza', () => {
  assert.equal(offersFilterFromUrl({ city: ['Rewal', 'Mielno'] }).city, 'Rewal')
})

test('nieprawidlowe wartosci sa pomijane', () => {
  const f = offersFilterFromUrl({ rooms: '7', price_min: 'abc', area_max: '-5', property_type: '<script>', city: '   ' })
  assert.equal(f.rooms, '')
  assert.equal(f.price_min, '')
  assert.equal(f.area_max, '')
  assert.equal(f.property_type, '')
  assert.equal(f.city, '')
})

test('pokoje i liczby poprawne sa zachowane', () => {
  const f = offersFilterFromUrl({ rooms: '3', price_max: '800000', area_min: '30' })
  assert.equal(f.rooms, '3')
  assert.equal(f.price_max, '800000')
  assert.equal(f.area_min, '30')
  assert.equal(hasClientFilters(f), true)
})

test('miejscowosc jest przycinana do 60 znakow', () => {
  assert.equal(offersFilterFromUrl({ city: 'x'.repeat(200) }).city.length, 60)
})

const OFFERS = [
  { id: 1, address_city: 'Kołobrzeg', property_type: 'mieszkanie' },
  { id: 2, address_city: 'Kołobrzeg - Podczele', property_type: 'mieszkanie' },
  { id: 3, address_city: 'Mielno', property_type: 'dom' },
  { id: 4, address_city: 'Kołobrzeg', property_type: 'dom' },
]
const pick = (city) => OFFERS.filter(o => cityMatches(o.address_city, city)).map(o => o.id)

test('Szczecin: 0 wynikow (nie podstawia ofert z innej miejscowosci)', () => {
  assert.deepEqual(pick('Szczecin'), [])
})

test('Mielno + dom: tylko oferta z Mielna', () => {
  const ids = OFFERS.filter(o => o.property_type === 'dom' && cityMatches(o.address_city, 'Mielno')).map(o => o.id)
  assert.deepEqual(ids, [3])
})

test('Kołobrzeg: bez zmian (takze dzielnice), bez wzgledu na polskie znaki i wielkosc liter', () => {
  assert.deepEqual(pick('Kołobrzeg'), [1, 2, 4])
  assert.deepEqual(pick('kolobrzeg'), [1, 2, 4])
  assert.deepEqual(pick(''), [1, 2, 3, 4])
})

test('oferta bez miejscowosci nie pasuje do filtra', () => {
  assert.equal(cityMatches(null, 'Mielno'), false)
})
