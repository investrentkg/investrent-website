// Uruchom: node --test src/lib/offersHeading.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { offersHeading, offersAllLinksHeading, normalizeTransactionType, DEFAULT_OFFERS_HEADING } from './offersHeading.ts'

test('sprzedaz bez i z polskim znakiem daje poprawny naglowek', () => {
  assert.equal(offersHeading('sprzedaz'), 'Nieruchomości na sprzedaż')
  assert.equal(offersHeading('sprzedaż'), 'Nieruchomości na sprzedaż')
  assert.equal(offersHeading('sprzeda%C5%BC'), 'Nieruchomości na sprzedaż')
  assert.equal(offersHeading(' Sprzedaz '), 'Nieruchomości na sprzedaż')
})

test('wynajem', () => {
  assert.equal(offersHeading('wynajem'), 'Nieruchomości na wynajem')
  assert.equal(offersAllLinksHeading('wynajem'), 'Wszystkie oferty wynajmu')
})

test('nieznana lub pusta wartosc: domyslny naglowek, bez surowej wartosci', () => {
  for (const v of ['', undefined, null, 'cokolwiek', '<script>', 'kupno']) {
    assert.equal(offersHeading(v), DEFAULT_OFFERS_HEADING)
    assert.equal(normalizeTransactionType(v), null)
  }
  assert.equal(offersHeading('%E0%A4%A'), DEFAULT_OFFERS_HEADING)
})

test('tablica z adresu: pierwsza wartosc', () => {
  assert.equal(offersHeading(['wynajem', 'sprzedaz']), 'Nieruchomości na wynajem')
  assert.equal(normalizeTransactionType(['sprzedaż']), 'sprzedaz')
})

test('naglowek linkow dla sprzedazy', () => {
  assert.equal(offersAllLinksHeading('sprzedaz'), 'Wszystkie oferty sprzedaży')
  assert.equal(offersAllLinksHeading(''), 'Wszystkie oferty')
})
