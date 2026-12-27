import test from 'node:test'
import assert from 'node:assert/strict'
import { pickOfferContactPhone } from './phone.ts'

test('numer opiekuna oferty ma pierwszenstwo przed numerem biura', () => {
  assert.deepEqual(pickOfferContactPhone('600100200', '+48 731 554 341'), { href: 'tel:+48600100200', display: '600 100 200' })
})

test('brak numeru opiekuna (null, pusty, same spacje) = numer biura', () => {
  for (const agent of [null, undefined, '', '   ']) {
    assert.deepEqual(pickOfferContactPhone(agent, '+48 731 554 341'), { href: 'tel:+48731554341', display: '+48 731 554 341' })
  }
})

test('niepelny numer opiekuna nie wygrywa z numerem biura', () => {
  assert.equal(pickOfferContactPhone('12 34', '731554341')?.href, 'tel:+48731554341')
})

test('brak obu numerow = null (pasek bez przycisku Zadzwon)', () => {
  assert.equal(pickOfferContactPhone(null, null), null)
  assert.equal(pickOfferContactPhone('', undefined), null)
})
