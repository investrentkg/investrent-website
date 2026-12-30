// Uruchom: node --test src/lib/leadSubmit.test.mjs   (Node >= 22.6, natywne strip-types)
import test from 'node:test'
import assert from 'node:assert/strict'
import { LEAD_BACKUP_TIMEOUT_MS, LEAD_ERROR_MESSAGE, LEAD_TIMEOUT_MS, newSubmissionId, postLead, trackLeadSuccess, buildOfferInquiryPayload } from './leadSubmit.ts'

test('glowna proba ma 15 s, a zapas miesci sie w limicie ok. 30 s', () => {
  assert.equal(LEAD_TIMEOUT_MS, 15000)
  assert.equal(LEAD_BACKUP_TIMEOUT_MS, 7000)
})

const json = (body, status = 200) => async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

test('submission_id jest UUID', () => assert.match(newSubmissionId(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i))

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
  assert.deepEqual(r, { ok: false, reason: 'http', status: 502, error: LEAD_ERROR_MESSAGE })
})
test('HTML/text error body is hidden from the client; raw Forbidden is used only for backup selection', async () => {
  const html = '<html>Forbidden internal proxy detail</html>'
  let calls = 0
  const result = await postLead('https://primary.test/leads', {}, {
    backupUrl: 'https://backup.test/leads',
    fetchImpl: async () => ++calls === 1
      ? new Response('Forbidden', { status: 403 })
      : new Response(html, { status: 502 }),
  })
  assert.equal(calls, 2)
  assert.deepEqual(result, { ok: false, reason: 'http', status: 502, error: LEAD_ERROR_MESSAGE })
  assert.equal(JSON.stringify(result).includes('Forbidden'), false)
  assert.equal(JSON.stringify(result).includes('internal proxy detail'), false)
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
test('fallback po sieci ponawia ten sam payload i submission_id na serwerze zapasowym', async () => {
  const calls = []
  const body = { phone: '500600700', submission_id: 'c0d0a6b0-1f12-4aa3-8fbb-8dcb049ea140' }
  const result = await postLead('https://primary.test/api/public/leads', body, {
    backupUrl: 'https://srv2313953.hstgr.cloud/api/public/leads',
    fetchImpl: async (url, init) => {
      calls.push([url, JSON.parse(init.body)])
      if (calls.length === 1) throw new TypeError('network')
      return new Response('{"ok":true}', { status: 200 })
    },
  })
  assert.deepEqual(result, { ok: true })
  assert.equal(calls.length, 2)
  assert.equal(calls[1][0], 'https://srv2313953.hstgr.cloud/api/public/leads')
  assert.deepEqual(calls[0][1], calls[1][1])
})
test('fallback po limicie czasu czeka na timeout pierwszej proby przed drugim POST', async () => {
  const calls = []
  const result = await postLead('https://primary.test/api/public/leads', { submission_id: 'c0d0a6b0-1f12-4aa3-8fbb-8dcb049ea140' }, {
    timeoutMs: 8,
    backupUrl: 'https://srv2313953.hstgr.cloud/api/public/leads',
    fetchImpl: (url, init) => {
      calls.push(url)
      if (calls.length === 1) return new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))))
      return Promise.resolve(new Response('{"ok":true}', { status: 200 }))
    },
  })
  assert.deepEqual(result, { ok: true })
  assert.deepEqual(calls, ['https://primary.test/api/public/leads', 'https://srv2313953.hstgr.cloud/api/public/leads'])
})
test('fallback: tylko 502/503/504 i 403 Forbidden ponawia; walidacja i limit nie ponawia', async () => {
  for (const [status, text] of [[502, '<html>gateway</html>'], [503, 'unavailable'], [504, 'timeout'], [403, 'Forbidden']]) {
    let calls = 0
    const result = await postLead('https://primary.test/api/public/leads', {}, {
      backupUrl: 'https://srv2313953.hstgr.cloud/api/public/leads',
      fetchImpl: async () => ++calls === 1 ? new Response(text, { status }) : new Response('{"ok":true}', { status: 200 }),
    })
    assert.deepEqual(result, { ok: true })
    assert.equal(calls, 2, `status ${status}`)
  }
  for (const status of [400, 409, 422, 429]) {
    let calls = 0
    await postLead('https://primary.test/api/public/leads', {}, {
      backupUrl: 'https://srv2313953.hstgr.cloud/api/public/leads',
      fetchImpl: async () => { calls++; return new Response('{"error":"rejected"}', { status }) },
    })
    assert.equal(calls, 1, `status ${status}`)
  }
  let forbiddenCalls = 0
  await postLead('https://primary.test/api/public/leads', {}, {
    backupUrl: 'https://srv2313953.hstgr.cloud/api/public/leads',
    fetchImpl: async () => { forbiddenCalls++; return new Response('{"error":"access denied"}', { status: 403 }) },
  })
  assert.equal(forbiddenCalls, 1, '403 bez treści Forbidden')
})
test('fallback Turnstile: druga proba pobiera nowy token, nie uzywa ponownie jednorazowego', async () => {
  const priorWindow = globalThis.window
  const priorDocument = globalThis.document
  const priorKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
  const calls = []
  let opts
  globalThis.window = { turnstile: {
    render: (_host, value) => { opts = value; return 'widget-1' },
    execute: () => opts.callback('fresh-token'),
    remove: () => {},
  } }
  globalThis.document = { createElement: () => ({ style: {}, remove: () => {} }), body: { appendChild: () => {} } }
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = 'public-test-site-key'
  try {
    const body = { phone: '500600700', turnstile_token: 'used-token', submission_id: 'c0d0a6b0-1f12-4aa3-8fbb-8dcb049ea140' }
    const result = await postLead('https://primary.test/api/public/leads', body, {
      backupUrl: 'https://srv2313953.hstgr.cloud/api/public/leads',
      fetchImpl: async (url, init) => {
        calls.push([url, JSON.parse(init.body)])
        return calls.length === 1 ? new Response('Forbidden', { status: 403 }) : new Response('{"ok":true}', { status: 200 })
      },
    })
    assert.deepEqual(result, { ok: true })
    assert.equal(calls[0][1].turnstile_token, 'used-token')
    assert.equal(calls[1][1].turnstile_token, 'fresh-token')
    assert.equal(calls[0][1].submission_id, calls[1][1].submission_id)
  } finally {
    if (priorWindow === undefined) delete globalThis.window
    else globalThis.window = priorWindow
    if (priorDocument === undefined) delete globalThis.document
    else globalThis.document = priorDocument
    if (priorKey === undefined) delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
    else process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = priorKey
  }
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

test('403 JSON {error: Forbidden} z CRM (awaria 30.12) idzie na zapas i nigdy nie jest pokazane klientowi', async () => {
  const urls = []
  const ok = await postLead('https://primary.test/leads', { a: 1 }, {
    backupUrl: 'https://backup.test/leads',
    fetchImpl: async url => {
      urls.push(url)
      return urls.length === 1
        ? new Response('{"error":"Forbidden"}', { status: 403, headers: { 'Content-Type': 'application/json' } })
        : new Response('{"ok":true}', { status: 200, headers: { 'Content-Type': 'application/json' } })
    },
  })
  assert.deepEqual(urls, ['https://primary.test/leads', 'https://backup.test/leads'])
  assert.deepEqual(ok, { ok: true })
  const bad = await postLead('https://primary.test/leads', { a: 1 }, { backupUrl: 'https://backup.test/leads', fetchImpl: json({ error: 'Forbidden' }, 403) })
  assert.deepEqual(bad, { ok: false, reason: 'http', status: 403, error: LEAD_ERROR_MESSAGE })
})
