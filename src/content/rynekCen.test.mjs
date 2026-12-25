// Uruchom: node --test src/content/rynekCen.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import * as R from './rynekCen.ts'
import { readFileSync } from 'node:fs'
const SPRZEDAZ_SRC = readFileSync(new URL('./sprzedaz/index.ts', import.meta.url), 'utf8')

const ALL = () => [
  R.REPORT.h1, R.REPORT.lead, R.REPORT.intro, R.REPORT.buyer, R.REPORT.seller, R.REPORT.description, ...R.REPORT.howToRead,
  ...R.BLOCK_KUPUJACY.paragraphs, ...R.BLOCK_SPRZEDAJACY.paragraphs,
  ...[...R.FAQ_KUPUJACY, ...R.FAQ_SPRZEDAJACY].flatMap(f => [f.q, f.a]),
]

test('wzrost liczby transakcji to ok. 17%', () => {
  assert.equal(R.growthPct(), 17)
  assert.equal(R.LAST12.registered, 636)
  assert.equal(R.PREV12.registered, 543)
})
test('od 2017 mediana wtórna wzrosła ponad dwukrotnie', () => {
  assert.ok(R.W2026 / R.W2017 > 2)
})
test('mediana wtórna 2024-2026 mieści się w 2% (utrzymuje się na podobnym poziomie)', () => {
  for (const v of [R.W2024, R.W2025]) assert.ok(Math.abs(v - R.W2026) / R.W2026 < 0.02, String(v))
})
test('formatowanie liczb: spacja twarda co trzy cyfry, także dla 4 cyfr', () => {
  assert.equal(R.nf(4838), '4\u00a0838')
  assert.equal(R.nf(10828), '10\u00a0828')
})
test('tabela roczna: 10 lat 2017-2026, bez dziur', () => {
  assert.deepEqual(R.YEARLY.map(r => r.year), [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026])
})
test('zakazy: bez prognoz, obietnic, ceny ofertowej, starych liczb i nazw miejscowości spoza miasta', () => {
  for (const t of ALL()) {
    assert.ok(!/gwarantuj|najlepsz|okazj|prognozujemy|zapłacisz mniej|oferty z portali|13,9|10\s?498|2010 transakcji/i.test(t), t)
    assert.ok(!/Sianożęt|Dźwirzyn|Ustroni/i.test(t), t)
    assert.ok(!/—/.test(t), t)
  }
})
test('źródło zawiera atrybucję wymaganą regulaminem Cenogram', () => {
  assert.ok(R.SOURCE_LINE1.includes('Rejestr Cen Nieruchomości (RCN)'))
  assert.ok(R.SOURCE_LINE1.includes('Cenogram.pl'))
  assert.ok(R.SOURCE_LINE2.includes('Invest Rent'))
})
test('strona mieszkań: FAQ cen w liście FAQ (JSON-LD FAQPage), blok cen włączony, zdanie o braku średniej zniknęło', () => {
  assert.ok(SPRZEDAZ_SRC.includes('...FAQ_KUPUJACY'))
  assert.ok(SPRZEDAZ_SRC.includes("priceBlock: 'kupujacy'"))
  assert.ok(!SPRZEDAZ_SRC.includes('nie podajemy jednej „średniej” i') && !SPRZEDAZ_SRC.includes('dlatego nie podajemy jednej „średniej”. Aktualne ceny ofertowe zobaczysz przy każdym ogłoszeniu, a rzetelne'))
})
