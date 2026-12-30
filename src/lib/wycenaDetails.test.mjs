import test from 'node:test'
import assert from 'node:assert/strict'
import { WYCENA_DETAILS_ON, detailsPayload, takeDetailsApiBaseUrl, takeDetailsGrant, visibleQuestions, withDetailsGrantCapture } from './wycenaDetails.ts'
import { postLead } from './leadSubmit.ts'
import { marketCardShowsPrices, resultShowsPrices } from './wycenaPricesShown.ts'

test('flaga domyslnie OFF', () => { assert.equal(WYCENA_DETAILS_ON, false) })

test('dom bez pietra, dzialka tylko rodzaj, pusto = nic', () => {
  assert.deepEqual(visibleQuestions('dom'), ['property_type', 'rooms', 'condition'])
  assert.deepEqual(detailsPayload({ property_type: 'dom', floor: '4+', rooms: '2' }), { property_type: 'dom', rooms: '2' })
  assert.deepEqual(detailsPayload({ property_type: 'dzialka', rooms: '2', condition: 'dobry' }), { property_type: 'dzialka' })
  assert.equal(detailsPayload({}), null)
  assert.equal(detailsPayload({ rooms: undefined }), null)
})

test('uprawnienie z odpowiedzi /leads; kolejna wysylka bez pola je kasuje', async () => {
  const url = 'https://x/api/public/leads'
  const reply = body => async () => new Response(JSON.stringify(body), { status: 200 })
  const post = body => postLead(url, {}, { fetchImpl: withDetailsGrantCapture(reply(body), true) })
  assert.deepEqual(await post({ ok: true, details_grant: 'g1' }), { ok: true })
  assert.equal(takeDetailsGrant(), 'g1')
  assert.equal(takeDetailsApiBaseUrl(), 'https://x')
  await post({ ok: true })
  assert.equal(takeDetailsGrant(), null)
  assert.equal(takeDetailsApiBaseUrl(), null)
})

test('uprawnienie i host po failoverze pochodza z serwera, ktory przyjal lead', async () => {
  const primary = 'https://primary.test/api/public/leads'
  const backup = 'https://backup.test/api/public/leads'
  const result = await postLead(primary, {}, {
    backupUrl: backup,
    fetchImpl: withDetailsGrantCapture(async input => String(input) === primary
      ? new Response('', { status: 503 })
      : new Response('{"ok":true,"details_grant":"backup-grant"}', { status: 200 }), true),
  })
  assert.deepEqual(result, { ok: true })
  assert.equal(takeDetailsGrant(), 'backup-grant')
  assert.equal(takeDetailsApiBaseUrl(), 'https://backup.test')
})

test('odpowiedz bez clone nie psuje zapisu', async () => {
  const f = withDetailsGrantCapture(async () => ({ ok: true }), true)
  assert.deepEqual(await f('https://x/api/public/leads'), { ok: true })
})

test('flaga OFF: ten sam fetch, odpowiedz formularza nie jest klonowana', async () => {
  const plain = async () => { throw new Error('x') }
  assert.equal(withDetailsGrantCapture(plain), plain)
  let clones = 0
  const res = { ok: true, status: 200, json: async () => ({ ok: true, details_grant: 'g2' }), clone() { clones++; return this } }
  assert.deepEqual(await postLead('https://x/api/public/leads', {}, { fetchImpl: async () => res }), { ok: true })
  assert.equal(clones, 0)
  assert.equal(takeDetailsGrant(), null)
})

const offers = count => ({ level: 'miasto', place: 'X', count, median: 10000, p25: 9000, p75: 11000, smallSample: false })
const card = (count, extra = {}) => ({ kind: 'card', asOfDate: null, band: null, offers: offers(count), transactions: null, ...extra })

test('ceny z karty rynku: tylko gdy kwota jest na ekranie', () => {
  assert.equal(marketCardShowsPrices(null, 50, false), false) // ladowanie
  assert.equal(marketCardShowsPrices({ kind: 'none' }, 50, false), false) // blad
  assert.equal(marketCardShowsPrices({ kind: 'nodata' }, 50, false), false)
  assert.equal(marketCardShowsPrices(card(5), 50, false), false) // karta bez kwot (mala proba)
  assert.equal(marketCardShowsPrices(card(20), null, false), false)
  assert.equal(marketCardShowsPrices(card(20), 50, false), true)
  const v4 = { offers: null, transactions: { status: 'brak' } }
  assert.equal(marketCardShowsPrices(card(20, { v4 }), 50, true), false) // v4f: puste kafle
  const tx = { status: 'ok', count: 40, median: 10000, p25: 9000, p75: 11000, asOf: '10.2026', trend: null }
  assert.equal(marketCardShowsPrices(card(20, { v4: { offers: null, transactions: tx } }), 50, true), true)
})

test('pricesShown: v2 z ladujaca sie lub nieudana karta = false', () => {
  const base = { outcomeKind: 'range', layoutV4: true, aiShown: false, cardShowsPrices: false }
  assert.equal(resultShowsPrices(base), false)
  assert.equal(resultShowsPrices({ ...base, cardShowsPrices: true }), true)
  assert.equal(resultShowsPrices({ ...base, aiShown: true }), true)
  assert.equal(resultShowsPrices({ ...base, layoutV4: false }), true)
  assert.equal(resultShowsPrices({ ...base, layoutV4: false, outcomeKind: 'no_numbers' }), false)
})
