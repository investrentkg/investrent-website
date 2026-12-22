import test from 'node:test'
import assert from 'node:assert/strict'
import { OFFER_CONDITION_LABELS, humanizeDictValue, offerConditionLabel } from './offerLabels.ts'

// Wartosci zebrane z zywych stron ofert (22.12.2026): wszystkie maja miec etykiete z mapy.
const LIVE_VALUES = ['do_zamieszkania', 'wysoki_standard', 'do_wykonczenia', 'po_remoncie', 'do_remontu']

test('live condition values map to Polish labels', () => {
  assert.equal(offerConditionLabel('do_zamieszkania'), 'Do zamieszkania')
  assert.equal(offerConditionLabel('wysoki_standard'), 'Wysoki standard')
  assert.equal(offerConditionLabel('do_wykonczenia'), 'Do wykończenia')
  assert.equal(offerConditionLabel('po_remoncie'), 'Po remoncie')
  assert.equal(offerConditionLabel('do_remontu'), 'Do remontu')
})

test('German labels exist for every Polish key', () => {
  for (const key of Object.keys(OFFER_CONDITION_LABELS.pl)) {
    assert.ok(OFFER_CONDITION_LABELS.de[key], `missing de label for ${key}`)
  }
  assert.equal(offerConditionLabel('do_zamieszkania', 'de'), 'Bezugsfertig')
  assert.equal(offerConditionLabel('do_remontu', 'de'), 'Renovierungsbedürftig')
})

test('no label contains an underscore', () => {
  for (const locale of ['pl', 'de']) {
    for (const v of LIVE_VALUES) assert.doesNotMatch(offerConditionLabel(v, locale), /_/)
    for (const label of Object.values(OFFER_CONDITION_LABELS[locale])) assert.doesNotMatch(label, /_/)
  }
})

test('normalizes case, whitespace and dashes', () => {
  assert.equal(offerConditionLabel('  DO_ZAMIESZKANIA '), 'Do zamieszkania')
  assert.equal(offerConditionLabel('do-remontu'), 'Do remontu')
  assert.equal(offerConditionLabel('stan_deweloperski'), 'Stan deweloperski')
})

test('unknown values are humanized, never shown raw', () => {
  assert.equal(offerConditionLabel('stan_surowy_otwarty'), 'Stan surowy otwarty')
  assert.equal(offerConditionLabel('do__odswiezenia_'), 'Do odswiezenia')
  assert.equal(offerConditionLabel('stan_surowy', 'de'), 'Stan surowy')
  assert.equal(humanizeDictValue('abc'), 'Abc')
  assert.equal(offerConditionLabel('DO_COS'), 'Do cos')
  assert.equal(offerConditionLabel('constructor'), 'Constructor')
  assert.equal(offerConditionLabel('__proto__'), 'Proto')
})

test('empty values return empty string', () => {
  assert.equal(offerConditionLabel(null), '')
  assert.equal(offerConditionLabel(undefined), '')
  assert.equal(offerConditionLabel('   '), '')
  assert.equal(offerConditionLabel('___'), '')
})
