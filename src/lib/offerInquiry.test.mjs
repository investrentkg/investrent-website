// Uruchom: node --test src/lib/offerInquiry.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { validateOfferInquiry, clearFieldError, firstInvalidField } from './offerInquiry.ts'

test('wystarczy sam telefon albo sam e-mail', () => {
  assert.deepEqual(validateOfferInquiry({ phone: '+48 600 000 000', email: '' }), {})
  assert.deepEqual(validateOfferInquiry({ phone: '', email: ' jan@example.com ' }), {})
})

test('same spacje w telefonie to puste pole, wystarczy e-mail', () => {
  assert.deepEqual(validateOfferInquiry({ phone: '   ', email: 'jan@example.com' }), {})
})

test('puste pola: jeden błąd przy telefonie, tam trafia fokus', () => {
  const errors = validateOfferInquiry({ phone: ' ', email: '' })
  assert.deepEqual(errors, { phone: 'Podaj telefon lub e-mail.' })
  assert.equal(firstInvalidField(errors), 'phone')
})

test('błędny numer i błędny e-mail mają osobne komunikaty', () => {
  assert.deepEqual(Object.keys(validateOfferInquiry({ phone: '123', email: 'abc' })), ['phone', 'email'])
  assert.equal(firstInvalidField(validateOfferInquiry({ phone: '600000000', email: 'abc' })), 'email')
  assert.equal(firstInvalidField(validateOfferInquiry({ phone: '600000000', email: '' })), null)
})

test('numer za krótki i za długi mają różne komunikaty, 15 cyfr przechodzi', () => {
  assert.equal(validateOfferInquiry({ phone: '12345678', email: '' }).phone, 'Sprawdź numer telefonu (co najmniej 9 cyfr).')
  assert.equal(validateOfferInquiry({ phone: '1234567890123456', email: '' }).phone, 'Sprawdź numer telefonu (9–15 cyfr).')
  assert.deepEqual(validateOfferInquiry({ phone: '123456789012345', email: '' }), {})
  assert.ok(validateOfferInquiry({ phone: 'abc', email: '' }).phone)
})

test('edycja pola gasi tylko jego błąd, a brak obu danych gaśnie przy edycji dowolnego pola', () => {
  const both = validateOfferInquiry({ phone: '123', email: 'abc' })
  assert.deepEqual(clearFieldError(both, 'phone'), { email: 'Sprawdź adres e-mail.' })
  assert.deepEqual(Object.keys(clearFieldError(both, 'email')), ['phone'])
  assert.deepEqual(Object.keys(both), ['phone', 'email'], 'wejście bez zmian')
  const missing = validateOfferInquiry({ phone: '', email: '' })
  assert.deepEqual(clearFieldError(missing, 'phone'), {})
  assert.deepEqual(clearFieldError(missing, 'email'), {})
})

test('formularz oferty: bez alert(), pola 16 px, aria przy błędach', () => {
  const src = readFileSync(new URL('../app/(pl)/oferty/[id]/OfferDetailClient.tsx', import.meta.url), 'utf8')
  const form = src.slice(src.indexOf('function ContactForm('), src.indexOf('export default function OfferDetailClient'))
  assert.doesNotMatch(form, /alert\(/)
  assert.doesNotMatch(form, /telefon \*/)
  assert.match(form, /fontSize: 16, fontFamily: 'inherit'/)
  assert.match(form, /'aria-invalid'/)
  assert.match(form, /'aria-describedby'/)
})
