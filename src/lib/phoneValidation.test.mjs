import test from 'node:test'
import assert from 'node:assert/strict'
import { isValidContactPhone } from './phoneValidation.mjs'

test('accepts Polish and international phone numbers', () => {
  for (const phone of ['731 554 341', '+48 731 554 341', '+49 30 12345678', '+1 (415) 555-2671', '020 7946 0958']) {
    assert.equal(isValidContactPhone(phone), true, phone)
  }
})

test('rejects arbitrary text and malformed phone numbers', () => {
  for (const phone of ['asdfghjkl', 'call me 1234567', '+48abc731554341', '++48123456789', '+12', '1234567890123456', '+1 (415 555-2671']) {
    assert.equal(isValidContactPhone(phone), false, phone)
  }
})
