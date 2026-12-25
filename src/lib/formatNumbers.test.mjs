// Uruchom: node --test src/lib/formatNumbers.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { formatAreaM2, formatFloor, formatFloorOfTotal, formatPlace, formatPricePerM2, formatPricePl, groupThousands } from './formatNumbers.ts'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')

test('metraż: przecinek dziesiętny i odstęp tysięcy', () => {
  assert.equal(formatAreaM2(30.18), '30,18 m²')
  assert.equal(formatAreaM2('30.18'), '30,18 m²')
  assert.equal(formatAreaM2(68100), '68 100 m²')
  assert.equal(formatAreaM2('68100.00'), '68 100 m²')
  assert.equal(formatAreaM2('43,69'), '43,69 m²')
  assert.equal(formatAreaM2(35.8), '35,8 m²')
})

test('cena za m²: pełne złote, odstęp tysięcy', () => {
  assert.equal(formatPricePerM2(16534.13), '16\u00a0534 zł/m²')
  assert.equal(formatPricePerM2(4075.76), '4\u00a0076 zł/m²')
  assert.equal(formatPricePerM2('10751.4'), '10\u00a0751 zł/m²')
})

test('cena: bez groszy, odstęp tysięcy także przy czterech cyfrach', () => {
  assert.equal(formatPricePl(450000), '450\u00a0000 zł')
  assert.equal(formatPricePl(450000.49), '450\u00a0000 zł')
  assert.equal(formatPricePl(2999.5), '3\u00a0000 zł')
  assert.equal(formatPricePl(5000), '5\u00a0000 zł')
  assert.equal(formatPricePl('1250000.00'), '1\u00a0250\u00a0000 zł')
})

test('odstęp tysięcy: wybrany znak', () => {
  assert.equal(groupThousands('68100', ' '), '68 100')
  assert.equal(groupThousands('999', ' '), '999')
  assert.equal(groupThousands('1234567', '\u00a0'), '1\u00a0234\u00a0567')
})

test('piętro 0 to parter', () => {
  assert.equal(formatFloor(0), 'parter')
  assert.equal(formatFloor(4), '4 p.')
  assert.equal(formatFloorOfTotal(0, 4), 'parter / 4')
  assert.equal(formatFloorOfTotal(2, 4), '2 / 4')
  assert.equal(formatFloorOfTotal(2, null), '2')
})

test('miejsce: miasto powtórzone w dzielnicy wypisane raz', () => {
  assert.equal(formatPlace('Kołobrzeg', 'Kołobrzeg'), 'Kołobrzeg')
  assert.equal(formatPlace('Kołobrzeg', ' kolobrzeg '), 'Kołobrzeg')
  assert.equal(formatPlace('Kołobrzeg', 'Podczele'), 'Kołobrzeg, Podczele')
  assert.equal(formatPlace('Kołobrzeg', 'Kołobrzeg', 'Klonowa 17A'), 'Kołobrzeg, Klonowa 17A')
})

test('null, undefined, NaN i napisy bez liczby nie wywalają', () => {
  for (const v of [null, undefined, NaN, '', 'abc', 0, -5, Infinity]) {
    assert.equal(formatAreaM2(v), '')
    assert.equal(formatPricePerM2(v), '')
    assert.equal(formatPricePl(v), '')
  }
  assert.equal(formatPlace(null, undefined, null), '')
  assert.equal(formatPlace(undefined), '')
  assert.equal(formatFloor(null), '')
  assert.equal(formatFloor(undefined), '')
  assert.equal(formatFloor(NaN), '')
  assert.equal(formatFloorOfTotal(undefined, 4), '')
})

test('karty poza /oferty: nowy zapis tylko za numberFormat="pl-clean"; /kolobrzeg i strona główna bez zmian (zamrożone do 19.01.2027)', () => {
  assert.doesNotMatch(read('../app/(pl)/kolobrzeg/page.tsx'), /numberFormat/)
  assert.doesNotMatch(read('../app/(pl)/page.tsx'), /numberFormat|formatNumbers/)
  for (const f of ['../app/(pl)/kupno/page.tsx', '../app/(pl)/wynajem/page.tsx', '../components/SaleListingPage.tsx']) {
    assert.match(read(f), /<OffersPageClient[^>]*numberFormat="pl-clean"/)
  }
  const home = read('../components/OffersSection.tsx').split('function HomeOfferCard')[1]
  assert.doesNotMatch(home, /formatPricePl|formatNumbers/)
})

test('kod w przeglądarce bez lookbehind (Safari starsze niż 16.4)', () => {
  assert.doesNotMatch(read('./formatNumbers.ts'), /\(\?<[!=]/)
})
