// Uruchom: node --test src/lib/leadSubmit.test.mjs   (Node >= 22.6, natywne strip-types)
import test from 'node:test'
import assert from 'node:assert/strict'
import { postLead, trackLeadSuccess, buildOfferInquiryPayload } from './leadSubmit.ts'

const json = (body, status = 200) => async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

test('sukces: 200 + {ok:true}', async () => {
  assert.deepEqual(await postLead('http://x', { a: 1 }, { fetchImpl: json({ ok: true }) }), { ok: true })
})
test('200 bez ok:true -> rejected', async () => {
  const r = await postLead('http://x', {}, { fetchImpl: json({ error: 'x' }) })
  assert.equal(r.ok, false); assert.equal(r.reason, 'rejected')
})
test('400 JSON -> http', async () => {
  const r = await postLead('http://x', {}, { fetchImpl: json({ error: 'bad' }, 400) })
  assert.equal(r.ok, false); assert.equal(r.reason, 'http'); assert.equal(r.status, 400)
})
test('502 z HTML -> http, bez wyjatku', async () => {
  const r = await postLead('http://x', {}, { fetchImpl: async () => new Response('<html>Bad Gateway</html>', { status: 502 }) })
  assert.equal(r.ok, false); assert.equal(r.reason, 'http'); assert.equal(r.status, 502)
})
test('200 z HTML -> invalid_response', async () => {
  const r = await postLead('http://x', {}, { fetchImpl: async () => new Response('<html></html>', { status: 200 }) })
  assert.equal(r.ok, false); assert.equal(r.reason, 'invalid_response')
})
test('siec padla -> network', async () => {
  const r = await postLead('http://x', {}, { fetchImpl: async () => { throw new TypeError('Failed to fetch') } })
  assert.equal(r.ok, false); assert.equal(r.reason, 'network')
})
test('timeout -> timeout', async () => {
  const hang = (u, init) => new Promise((_, rej) => init.signal.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError'))))
  const r = await postLead('http://x', {}, { fetchImpl: hang, timeoutMs: 30 })
  assert.equal(r.ok, false); assert.equal(r.reason, 'timeout')
})
test('GA: no-op bez gtag; event tylko z lead_source (bez danych osobowych)', () => {
  globalThis.window = {}
  trackLeadSuccess('wycena_modal')
  const calls = []
  globalThis.window = { gtag: (...a) => calls.push(a) }
  trackLeadSuccess('wycena_modal')
  assert.equal(calls.length, 2) // generate_lead + generate_lead_sprzedaz (wycena_modal = lead sprzedazowy)
  assert.equal(calls[1][1], 'generate_lead_sprzedaz')
  assert.deepEqual(calls[1][2], calls[0][2]) // ten sam event_id i lead_source, zadnych danych osobowych
  assert.equal(calls[0][1], 'generate_lead')
  assert.deepEqual(Object.keys(calls[0][2]).sort(), ['event_id', 'lead_source'])
  assert.equal(calls[0][2].lead_source, 'wycena_modal')
  assert.match(calls[0][2].event_id, /^[A-Za-z0-9-]{8,}$/)
  delete globalThis.window
})

test('formularz oferty: payload zawiera offer_ref i zachowuje notatke', () => {
  const p = buildOfferInquiryPayload('IR/123', { name: 'Jan', phone: '600', email: '', notes: 'Dzien dobry' })
  assert.equal(p.offer_ref, 'IR/123')
  assert.equal(p.source, 'offer_detail')
  assert.equal(p.notes, 'Zapytanie o ofertę IR/123: Dzien dobry')
  assert.equal(buildOfferInquiryPayload('X1', { name: '', phone: '1', email: '', notes: '' }).notes, 'Zapytanie o ofertę X1')
})
test('formularz oferty: telefon i e-mail przyciete, same spacje to puste pole', () => {
  const p = buildOfferInquiryPayload('X1', { name: 'Jan', phone: '   ', email: ' jan@example.com ', notes: '' })
  assert.equal(p.phone, '')
  assert.equal(p.email, 'jan@example.com')
  assert.equal(buildOfferInquiryPayload('X1', { name: '', phone: ' +49 151 12345678 ', email: '  ', notes: '' }).phone, '+49 151 12345678')
})

test('offer_ref wysylaja tylko formularze karty oferty (inne, np. wycena_modal, nie)', async () => {
  const { readFileSync, readdirSync, statSync } = await import('node:fs')
  const { join } = await import('node:path')
  const walk = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p] })
  const users = walk('src').filter(f => /\.(tsx?|mjs)$/.test(f) && !f.endsWith('.test.mjs') && readFileSync(f, 'utf8').includes('offer_ref'))
  assert.deepEqual(users.map(f => f.replaceAll('\\', '/')).sort(), ['src/components/ChatWidget.tsx', 'src/components/MortgageMiniCalculator.tsx', 'src/lib/api.ts', 'src/lib/leadSubmit.ts'])
})

test('postLead: pole meta_capi z odpowiedzi jest przekazane jako metaCapi; bez pola wynik to dokladnie { ok: true }', async () => {
  const mk = (body) => ({ fetchImpl: async () => ({ ok: true, status: 200, json: async () => body }) })
  const sig = { event_id: 'wyc_1234567890abcdef', dispatched: true }
  assert.deepEqual(await postLead('https://api.test/leads', {}, mk({ ok: true, meta_capi: sig })), { ok: true, metaCapi: sig })
  assert.deepEqual(await postLead('https://api.test/leads', {}, mk({ ok: true, meta_capi: { event_id: 'wyc_1234567890abcdef', dispatched: false } })), { ok: true, metaCapi: { event_id: 'wyc_1234567890abcdef', dispatched: false } })
  assert.deepEqual(await postLead('https://api.test/leads', {}, mk({ ok: true, meta_capi: null })), { ok: true, metaCapi: null })
  assert.deepEqual(await postLead('https://api.test/leads', {}, mk({ ok: true })), { ok: true })
})

test('generate_lead_sprzedaz tylko dla zrodel sprzedazowych (ads_sprzedaj, hero_sell, wycena_modal); kalkulator i kupujacy bez niego', () => {
  for (const [src, n] of [['ads_sprzedaj', 2], ['hero_sell', 2], ['wycena_modal', 2], ['wycena_lp', 1], ['offer_detail', 1], ['contact', 1], [undefined, 1]]) {
    const calls = []
    globalThis.window = { gtag: (...a) => calls.push(a) }
    trackLeadSuccess(src)
    assert.equal(calls.length, n, String(src))
    assert.equal(calls[0][1], 'generate_lead')
    delete globalThis.window
  }
})