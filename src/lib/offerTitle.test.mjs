import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanOfferTitle } from './offerTitle.ts'

test('removes trailing offer title separators and whitespace', () => {
  assert.equal(cleanOfferTitle('Mieszkanie z balkonem |'), 'Mieszkanie z balkonem')
  assert.equal(cleanOfferTitle('Mieszkanie z balkonem |   '), 'Mieszkanie z balkonem')
  assert.equal(cleanOfferTitle('Apartment: sea -'), 'Apartment: sea')
})

test('preserves internal separators and titles without a trailing separator', () => {
  assert.equal(cleanOfferTitle('Mieszkanie | balkon'), 'Mieszkanie | balkon')
  assert.equal(cleanOfferTitle('Apartment in Kolobrzeg'), 'Apartment in Kolobrzeg')
})
