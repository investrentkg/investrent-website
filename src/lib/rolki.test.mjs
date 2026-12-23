// Uruchom: node --test src/lib/rolki.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildRolkaJsonLd, isRolkaReady, priceDigits, rolkaForOffer, rolkiDoPaska } from './rolki.ts'
import { ROLKI } from '../content/rolki.ts'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const rolka = (n, extra = {}) => ({
  oferta: `TEST-${n}`, status: 'aktywna', zatwierdzona: true, opis: `Mieszkanie, ${n} m²`, miejscowosc: 'Kołobrzeg',
  okladka: `https://example.com/${n}.webp`, okladkaPozioma: `https://example.com/${n}-4x3.webp`, film: `https://example.com/${n}.mp4`, sekundy: 27, data: '2026-12-22', ...extra,
})
const offer = (n, price = 500000 + n) => ({ ref_number: `TEST-${n}`, price })

test('plik danych: każdy wpis jest zatwierdzony i kompletny, numery ofert się nie powtarzają', () => {
  for (const r of ROLKI) assert.ok(isRolkaReady(r), r.oferta)
  assert.equal(new Set(ROLKI.map(r => r.oferta)).size, ROLKI.length)
})

test('pasek: od 3 gotowych rolek, niezatwierdzone i niekompletne się nie liczą', () => {
  const offers = [1, 2, 3, 4, 5, 6, 7].map(n => offer(n))
  assert.deepEqual(rolkiDoPaska([], offers), [])
  assert.deepEqual(rolkiDoPaska([rolka(1), rolka(2)], offers), [])
  assert.deepEqual(rolkiDoPaska([rolka(1), rolka(2), rolka(3, { zatwierdzona: false })], offers), [])
  assert.deepEqual(rolkiDoPaska([rolka(1), rolka(2), rolka(3, { okladka: 'https://example.com/3.png' })], offers), [])
  assert.deepEqual(rolkiDoPaska([1, 2, 3].map(n => rolka(n)), offers).map(k => k.oferta), ['TEST-1', 'TEST-2', 'TEST-3'])
  assert.equal(rolkiDoPaska([1, 2, 3, 4, 5].map(n => rolka(n)), offers).length, 3)
  assert.equal(rolkiDoPaska([1, 2, 3, 4, 5, 6, 7].map(n => rolka(n)), offers).length, 6)
})

test('pasek: cena z oferty, wycofana znika, sprzedana zostaje bez ceny', () => {
  const cards = rolkiDoPaska([rolka(1), rolka(9), rolka(2, { status: 'sprzedana' }), rolka(3)], [offer(1, 699000), offer(3)])
  assert.deepEqual(cards.map(k => [k.oferta, k.cena, k.sprzedana]), [['TEST-1', '699\u00a0000', false], ['TEST-2', '', true], ['TEST-3', '500\u00a0003', false]])
})

test('galeria: rolka tylko dla swojej oferty i tylko zatwierdzona', () => {
  assert.equal(rolkaForOffer('TEST-1', [rolka(1)])?.oferta, 'TEST-1')
  assert.equal(rolkaForOffer('TEST-2', [rolka(1)]), undefined)
  assert.equal(rolkaForOffer('TEST-1', [rolka(1, { zatwierdzona: false })]), undefined)
  assert.equal(rolkaForOffer(null, [rolka(1)]), undefined)
})

test('kwota i dane strukturalne', () => {
  assert.equal(priceDigits(1345000), '1\u00a0345\u00a0000')
  for (const v of [0, null, undefined, 'abc']) assert.equal(priceDigits(v), '')
  const ld = buildRolkaJsonLd(rolka(1), { title: 'Oferta', city: 'Kołobrzeg' })
  assert.equal(ld['@type'], 'VideoObject')
  assert.equal(ld.duration, 'PT27S')
  assert.equal(ld.contentUrl, 'https://example.com/1.mp4')
  assert.ok(ld.thumbnailUrl.length && ld.uploadDate && ld.name && ld.description)
})

test('film pobiera się dopiero po kliknięciu, a pasek jest tylko na /sprzedaz', () => {
  assert.match(read('../components/RolkaPlayer.tsx'), /preload="none"/)
  assert.doesNotMatch(read('../components/RolkiPasek.tsx'), /<video/)
  assert.doesNotMatch(read('../app/(pl)/oferty/[id]/OfferDetailClient.tsx'), /import \{[^}]*\} from '@\/content\/rolki'/) // sam typ wolno, lista ma zostać na serwerze
  for (const f of ['page.tsx', 'kolobrzeg/page.tsx']) assert.doesNotMatch(read(`../app/(pl)/${f}`), /[Rr]olk/)
})

test('wynajem: pasek oznacza ofertę na wynajem, a okładka nie ma ujemnego odstępu między słowami (cena „699 000")', () => {
  const cards = rolkiDoPaska([rolka(1), rolka(2), rolka(3)], [{ ...offer(1), transaction_type: 'wynajem' }, { ...offer(2), transaction_type: 'sprzedaz' }, { ...offer(3), transaction_type: 'sprzedaz' }])
  assert.deepEqual(cards.map(k => k.wynajem), [true, false, false])
  assert.doesNotMatch(read('../app/globals.css').match(/\.rk-napis \{[^}]*\}/)[0], /word-spacing/)
  assert.match(read('../components/RolkaOkladka.tsx'), /rk-sp/)
})

test('pasek: strzałka linku to ikona SVG (lucide), nie znak z zapasowej czcionki', () => {
  const pasek = read('../components/RolkiPasek.tsx')
  assert.match(pasek, /<ArrowRight /)
  assert.doesNotMatch(pasek, /→/)
})

test('galeria: cena nie jest pokazywana na okładce oferty sprzedanej, a /sprzedaz nie pada przy błędzie pobrania ofert', () => {
  assert.match(read('../app/(pl)/oferty/[id]/OfferDetailClient.tsx'), /sprzedana=\{rolka\.status === 'sprzedana'\}/)
  assert.match(read('../app/(pl)/sprzedaz/page.tsx'), /try \{ rolki = rolkiDoPaska[^\n]*\} catch/)
})
