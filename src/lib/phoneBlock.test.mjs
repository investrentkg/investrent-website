import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { leadAttemptBudget, sendPhoneRequest, shouldCountPhoneRequest, utmObject, PHONE_CALLBACK_TIMEOUT_MS, PHONE_REQUEST_TIMEOUT_MS, PHONE_REFRESH_TOKEN_TIMEOUT_MS } from './phoneBlockSubmit.ts'
import { sendFunnelStep, utmFromSearch, FUNNEL_URL } from './funnel.ts'
import { interpretResponse, buildLeadRequest, EMPTY_FORM } from './valuation.ts'

const base = { phone: '512 345 678', valuationToken: 'tok.abc', consentVersion: 'wycena-2026-10-15-v1', values: { ...EMPTY_FORM, city: 'Kołobrzeg', property_type: 'mieszkanie', area_m2: '50' }, outcome: null, utm: 'utm_source=meta utm_campaign=kol', turnstileToken: null, honeypot: '' }
const okRes = (body = { ok: true }, status = 200) => ({ ok: status < 300, status, json: async () => body })

test('flagi bloku telefonu, callbacku i licznika sa DOMYSLNIE wylaczone (merge nie zmienia produkcji)', async () => {
  const f = await import('./wycenaFlags.ts')
  assert.equal(f.PHONE_BLOCK_ON, false); assert.equal(f.CALLBACK_ON, false); assert.equal(f.FUNNEL_ON, false)
})

test('teksty bloku: prawne DOSLOWNIE wg zatwierdzenia Daniela 15.10 (bez zmian w slowach), wersja wycena-RRRR-MM-DD-vN, brak terminu oddzwonienia i SMS, brak checkboxa', async () => {
  const m = await import('../app/(pl)/wycena/phoneBlockTexts.ts')
  assert.match(m.PHONE_BLOCK_CONSENT_VERSION, m.PHONE_BLOCK_VERSION_FORMAT)
  assert.equal(m.PHONE_BLOCK_CONSENT_VERSION, 'wycena-2026-10-15-v1')
  const L = m.PHONE_BLOCK_LEGAL
  assert.equal(L.label, 'Twój numer telefonu')
  assert.equal(L.submit, 'Poproś o bezpłatny telefon od agenta')
  assert.equal(L.clickNotice, 'Klikając, prosisz o kontakt telefoniczny w sprawie dokładniejszej wyceny tej nieruchomości. To nie jest zgoda na przesyłanie ofert marketingowych.')
  assert.equal(L.clauseBeforeLink + L.clauseLinkLabel + L.clauseAfterLink,
    'Administratorem danych jest InvestRent sp. z o.o. (ul. Ratuszowa 12/1 lok. 3, 78-100 Kołobrzeg). Numeru telefonu użyjemy wyłącznie do jednorazowego kontaktu w sprawie dokładniejszej wyceny tej nieruchomości. Dane przechowujemy maksymalnie 12 miesięcy od ostatniego kontaktu, chyba że zostaniemy poproszeni o dalszą współpracę. Pełne informacje: Polityka prywatności.')
  assert.equal(L.clauseLinkHref, '/rodo')
  assert.equal(L.notAppraisal, 'To nie jest operat szacunkowy rzeczoznawcy majątkowego.')
  const all = Object.values(m.PHONE_BLOCK_TEXTS).join(' ')
  assert.ok(!/(dzi[sś]\b|jutro|godzin|minut|w ci[aą]gu|natychmiast|szybko|\d+\s*(min|h)\b)/i.test(all), 'bez obietnicy terminu oddzwonienia')
  assert.ok(!/gwarant|SMS/i.test(all))
  assert.ok(m.PHONE_BLOCK_TEXTS.title.includes('Bezpłatna'))
  assert.ok(!/DO AKCEPTACJI/.test(fs.readFileSync(new URL('../app/(pl)/wycena/phoneBlockTexts.ts', import.meta.url), 'utf8').split('\n').filter(l => !l.trim().startsWith('//')).join('\n')))
})
test('adapter: callback (flaga on + valuation_token) -> POST z tokenem, telefonem, zgoda {checked, version} i utm', async () => {
  const calls = []
  const r = await sendPhoneRequest(base, { callbackEnabled: true, callbackUrl: 'https://api.test/cb', fetchImpl: async (u, i) => { calls.push([u, JSON.parse(i.body)]); return okRes() }, submitLeadFallback: async () => { throw new Error('nie wolno') } })
  assert.deepEqual(r, { ok: true, via: 'callback' })
  assert.equal(calls.length, 1)
  const [url, body] = calls[0]
  assert.equal(url, 'https://api.test/cb')
  assert.deepEqual(body, { valuation_token: 'tok.abc', phone: '512 345 678', consent: { checked: true, version: 'wycena-2026-10-15-v1' }, utm: { utm_source: 'meta', utm_campaign: 'kol' }, hp_field: '' })
})
test('adapter: callback przekazuje wspólny event_id i metadane wyłącznie z Marketing consent', async () => {
  let captured
  const metaTracking = { event_id: 'wyc_1234567890abcdef', marketing_consent: true, fbp: 'fb.1.123.abc', utm: { utm_source: 'meta' } }
  await sendPhoneRequest({ ...base, metaTracking }, { callbackEnabled: true, callbackUrl: 'https://api.test/cb', fetchImpl: async (_u, i) => { captured = JSON.parse(i.body); return okRes() }, submitLeadFallback: async () => assert.fail('nie powinien być fallback') })
  assert.deepEqual(captured.meta_tracking, metaTracking)
  assert.ok(!JSON.stringify(captured.meta_tracking).includes(base.phone))
})
test('adapter: callback wysyła attribution (kanał wejścia) tylko gdy niepuste, w tym samym kształcie co lead', async () => {
  const attribution = { channel: 'google', utm_source: 'google', landing_page: '/wycena' }
  let captured
  const deps = { callbackEnabled: true, callbackUrl: 'https://api.test/cb', fetchImpl: async (_u, i) => { captured = JSON.parse(i.body); return okRes() }, submitLeadFallback: async () => assert.fail('nie powinien być fallback') }
  await sendPhoneRequest({ ...base, attribution }, deps)
  assert.deepEqual(captured.attribution, attribution)
  assert.deepEqual(captured.utm, { utm_source: 'meta', utm_campaign: 'kol' }, 'utm nadal idzie osobnym polem, attribution dochodzi obok')
  await sendPhoneRequest({ ...base, attribution: {} }, deps)
  assert.ok(!('attribution' in captured), 'pusty obiekt nie jest wysyłany')
  await sendPhoneRequest({ ...base, attribution: null }, deps)
  assert.ok(!('attribution' in captured))
  await sendPhoneRequest(base, deps)
  assert.ok(!('attribution' in captured))
})
test('adapter: flaga off albo brak tokenu = tryb awaryjny (jeden lead), callback nie jest wolany', async () => {
  let fetches = 0, leads = 0
  const deps = (cb) => ({ callbackEnabled: cb, callbackUrl: 'x', fetchImpl: async () => { fetches++; return okRes() }, submitLeadFallback: async () => { leads++; return { ok: true } } })
  assert.deepEqual(await sendPhoneRequest(base, deps(false)), { ok: true, via: 'lead' })
  assert.deepEqual(await sendPhoneRequest({ ...base, valuationToken: null }, deps(true)), { ok: true, via: 'lead' })
  assert.equal(fetches, 0); assert.equal(leads, 2)
})
test('adapter: blad sieci / HTTP 500 callbacku -> awaryjnie jeden lead; porazka leada -> ok:false z powodem', async () => {
  let leads = 0
  const mk = (fetchImpl, lead = async () => { leads++; return { ok: true } }) => ({ callbackEnabled: true, callbackUrl: 'x', fetchImpl, submitLeadFallback: lead })
  assert.deepEqual(await sendPhoneRequest(base, mk(async () => { throw new Error('net') })), { ok: true, via: 'lead' })
  assert.deepEqual(await sendPhoneRequest(base, mk(async () => okRes({}, 500))), { ok: true, via: 'lead' })
  assert.equal(leads, 2)
  assert.deepEqual(await sendPhoneRequest(base, mk(async () => okRes({}, 500), async () => ({ ok: false, reason: 'timeout' }))), { ok: false, reason: 'timeout' })
})
test('adapter: callback ok bez zapisanego leada -> zapis awaryjny zamiast fałszywego sukcesu', async () => {
  let leadCalls = 0
  const result = await sendPhoneRequest(base, {
    callbackEnabled: true,
    callbackUrl: 'x',
    fetchImpl: async () => okRes({ ok: true, lead_recorded: false }),
    submitLeadFallback: async () => { leadCalls++; return { ok: true } },
  })
  assert.deepEqual(result, { ok: true, via: 'lead' })
  assert.equal(leadCalls, 1)
})
test('adapter: po nieudanym callbacku zapis awaryjny dostaje NOWY token Turnstile (zuzyty odrzucilby serwer)', async () => {
  const input = { ...base, turnstileToken: 'stary' }
  const got = []
  let asked = 0
  const mk = (extra) => ({ callbackEnabled: true, callbackUrl: 'x', fetchImpl: async () => okRes({}, 500), freshToken: async () => { asked++; return 'nowy' }, submitLeadFallback: async (t) => { got.push(t); return { ok: true } }, ...extra })
  await sendPhoneRequest(input, mk())
  await sendPhoneRequest(input, mk({ fetchImpl: async () => { throw new Error('net') } }))
  await sendPhoneRequest(input, mk({ freshToken: async () => null }))
  assert.deepEqual(got, ['nowy', 'nowy', null])
  assert.equal(asked, 2)
})
test('adapter: bez proby callbacku token nie jest wymieniany; udany callback nie prosi o nowy', async () => {
  const input = { ...base, turnstileToken: 'stary' }
  const got = []
  const deps = (cb) => ({ callbackEnabled: cb, callbackUrl: 'x', fetchImpl: async () => okRes(), freshToken: async () => assert.fail('nie powinien prosic o token'), submitLeadFallback: async (t) => { got.push(t); return { ok: true } } })
  await sendPhoneRequest(input, deps(false))
  assert.deepEqual(await sendPhoneRequest(input, deps(true)), { ok: true, via: 'callback' })
  assert.deepEqual(got, ['stary'])
})
test('utmObject: rozbiera readUtm na pary', () => {
  assert.deepEqual(utmObject('utm_source=meta utm_campaign=kol'), { utm_source: 'meta', utm_campaign: 'kol' })
  assert.deepEqual(utmObject(''), {})
})

test('/estimate: valuation_token zapisywany przy range i no_numbers; brak pola = brak klucza (testy deepEqual nietkniete)', () => {
  const range = interpretResponse(200, { ok: true, mode: 'range', range: { low: 400000, high: 500000 }, valuation_token: 'abc.def' })
  assert.equal(range.valuationToken, 'abc.def')
  const noTok = interpretResponse(200, { ok: true, mode: 'range', range: { low: 400000, high: 500000 } })
  assert.ok(!('valuationToken' in noTok))
  assert.equal(interpretResponse(200, { ok: true, mode: 'no_numbers', valuation_token: 't' }).valuationToken, 't')
  assert.ok(!('valuationToken' in interpretResponse(200, { ok: true, mode: 'no_numbers' })))
})
test('lead awaryjny: klucze bez zmian; wersja zgody w znaczniku mozna nadpisac (domyslnie CONSENT_VERSION)', () => {
  const vals = { ...EMPTY_FORM, city: 'Kołobrzeg', property_type: 'mieszkanie', area_m2: '50' }
  const a = buildLeadRequest({ name: '', phone: '512345678', values: vals, outcome: null, utm: '', turnstileToken: 't', honeypot: '' })
  assert.deepEqual(Object.keys(a).sort(), ['client_type', 'full_name', 'hp_field', 'notes', 'phone', 'preferred_city', 'source', 'turnstile_token'])
  assert.ok(a.notes.includes('wersja=wycena-2026-09-28-v13'))
  const b = buildLeadRequest({ name: '', phone: '512345678', values: vals, outcome: null, utm: '', consentVersion: 'wycena-2026-10-15-v1' })
  assert.ok(b.notes.includes('wersja=wycena-2026-10-15-v1'))
})

test('licznik lejka: wylaczony = nic; wlaczony = fetch keepalive (credentials omit) z JSON {step, utm_source, utm_campaign, variant, reason} bez danych osobowych; bez sendBeacon; nie rzuca', async () => {
  let sent = 0
  assert.equal(sendFunnelStep('entry', {}, { enabled: false, fetchImpl: () => { sent++; return Promise.resolve({}) } }), false)
  assert.equal(sent, 0)
  let captured = null
  const fetchImpl = (u, i) => { captured = { u, i }; return Promise.resolve({}) }
  assert.equal(sendFunnelStep('entry', {}, { enabled: true, search: '?utm_source=meta&utm_campaign=kol&phone=512345678&fbclid=x', fetchImpl }), true)
  assert.equal(captured.u, FUNNEL_URL)
  assert.ok(FUNNEL_URL.endsWith('/api/public/valuation/funnel-step'))
  assert.equal(captured.i.keepalive, true); assert.equal(captured.i.credentials, 'omit'); assert.equal(captured.i.method, 'POST')
  assert.deepEqual(JSON.parse(captured.i.body), { step: 'entry', utm_source: 'meta', utm_campaign: 'kol' })
  assert.ok(!/512345678|fbclid/.test(captured.i.body), 'bez telefonu i fbclid')
  // landing_view (strona reklam /sprzedaj-z-investrent): tylko dwa UTM, gclid i reszta zapytania nigdy nie wychodza
  assert.equal(sendFunnelStep('landing_view', {}, { enabled: true, search: '?utm_source=google&utm_medium=cpc&utm_campaign=search_sprzedaz_wycena_kolobrzeg&gclid=ABC123', fetchImpl }), true)
  assert.deepEqual(JSON.parse(captured.i.body), { step: 'landing_view', utm_source: 'google', utm_campaign: 'search_sprzedaz_wycena_kolobrzeg' })
  assert.ok(!/gclid|ABC123/.test(captured.i.body), 'gclid nie trafia do licznika')
  sendFunnelStep('reject', { variant: 'phone_block', reason: 'rate_limited' }, { enabled: true, search: '', fetchImpl })
  assert.deepEqual(JSON.parse(captured.i.body), { step: 'reject', variant: 'phone_block', reason: 'rate_limited' })
  // brak fetch: NIE ma zapasu w postaci sendBeacon (credentials=include)
  const g = globalThis.fetch; globalThis.fetch = undefined
  let beaconCalls = 0
  const nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  Object.defineProperty(globalThis, 'navigator', { value: { sendBeacon: () => { beaconCalls++; return true } }, configurable: true })
  try {
    assert.equal(sendFunnelStep('submit', {}, { enabled: true, search: '' }), false)
    assert.equal(beaconCalls, 0, 'sendBeacon nie jest uzywany')
  } finally {
    globalThis.fetch = g
    if (nav) Object.defineProperty(globalThis, 'navigator', nav); else delete globalThis.navigator
  }
  assert.ok(!/sendBeacon\(/.test(fs.readFileSync(new URL('./funnel.ts', import.meta.url), 'utf8')), 'kod licznika nie wywoluje sendBeacon')
  // wyjatek transportu nie wychodzi na zewnatrz
  assert.equal(sendFunnelStep('entry', {}, { enabled: true, search: '', fetchImpl: () => { throw new Error('boom') } }), false)
  assert.doesNotThrow(() => sendFunnelStep('entry', {}, { enabled: true, search: '', fetchImpl: () => Promise.reject(new Error('x')) }))
  // UTM: wartosc spoza [a-z0-9_-] (po zlowercase) lub dluzsza niz 40 jest POMIJANA, nie obcinana
  assert.deepEqual(utmFromSearch('?utm_source=' + 'x'.repeat(100)), {})
  assert.deepEqual(utmFromSearch('?utm_source=Meta&utm_campaign=Kol-04_2026'), { utm_source: 'meta', utm_campaign: 'kol-04_2026' })
  for (const bad of ['jan.kowalski@example.com', '512 345 678', 'kampania jesien', 'wycena-kołobrzeg', 'a.b', 'a+b', 'a/b', '']) {
    assert.deepEqual(utmFromSearch('?' + new URLSearchParams({ utm_source: bad, utm_campaign: bad }).toString()), {}, bad)
  }
})
test('strona: blok telefonu tylko za flaga, pod przedzialem (leadSlot przed noty zakresu), osobna karta kontaktu pomijana tylko gdy blok aktywny; teksty zgod nietkniete', () => {
  const src = fs.readFileSync(new URL('../app/(pl)/wycena/WycenaClient.tsx', import.meta.url), 'utf8')
  assert.ok(src.includes("PHONE_BLOCK_ON && outcome?.kind === 'range'"))
  assert.ok(src.includes('{leadSlot ?? <ResultCta'))
  const range = src.slice(src.indexOf("if (outcome.kind === 'range')"), src.indexOf("if (outcome.kind === 'no_numbers')"))
  assert.ok(range.indexOf('{leadSlot ??') > range.indexOf('formatRange(outcome.rangeWide)') && range.indexOf('{leadSlot ??') < range.indexOf('{T.result.scopeNote}'), 'blok miedzy przedzialami a notami')
  const block = fs.readFileSync(new URL('../app/(pl)/wycena/PhoneBlock.tsx', import.meta.url), 'utf8')
  // bez checkboxa w trybie podstawowym (opinia Prawnika 15.10); checkbox istnieje WYLACZNIE w galezi karty rynku (flaga MARKET_CARD + gotowy tekst zgody)
  assert.ok((block.match(/type="checkbox"/g) ?? []).length <= 1 && (!block.includes('type="checkbox"') || block.indexOf('type="checkbox"') > block.indexOf('{mc && (')), 'checkbox tylko w galezi mc')
  assert.ok(block.includes('{L.clickNotice}') && block.includes('{L.clauseBeforeLink}') && block.includes('{L.notAppraisal}'))
  assert.ok(block.includes('CALLBACK_ON') && block.includes('sendPhoneRequest'))
  assert.ok(block.includes('leadAttemptBudget(remainingTimeoutMs, !!fallbackToken, LEAD_TIMEOUT_MS, LEAD_BACKUP_TIMEOUT_MS)'), 'podzial czasu miedzy glowny i zapas z jednej funkcji')
})

test('budzet czasu: glowny do 15 s, ale zapas zawsze ma realne okno', () => {
  assert.deepEqual(leadAttemptBudget(40000, true, 15000, 7000), { timeoutMs: 15000, backupTimeoutMs: 7000 })
  assert.deepEqual(leadAttemptBudget(18000, true, 15000, 7000), { timeoutMs: 6000, backupTimeoutMs: 6000 }) // po callbacku 15 s i tokenie 7 s
  assert.deepEqual(leadAttemptBudget(18000, false, 15000, 7000), { timeoutMs: 12000, backupTimeoutMs: 6000 })
  assert.deepEqual(leadAttemptBudget(3000, true, 15000, 7000), { timeoutMs: 3000, backupTimeoutMs: 0 })
})

test('adapter: meta_capi z odpowiedzi callbacku i z leada awaryjnego trafia do wyniku (metaCapi); bez pola wynik bez zmian', async () => {
  const sig = { event_id: 'wyc_1234567890abcdef', dispatched: true }
  const cb = (body) => ({ callbackEnabled: true, callbackUrl: 'x', fetchImpl: async () => okRes(body), submitLeadFallback: async () => assert.fail('bez fallbacku') })
  assert.deepEqual(await sendPhoneRequest(base, cb({ ok: true, meta_capi: sig })), { ok: true, via: 'callback', metaCapi: sig })
  assert.deepEqual(await sendPhoneRequest(base, cb({ ok: true, meta_capi: null })), { ok: true, via: 'callback', metaCapi: null })
  assert.deepEqual(await sendPhoneRequest(base, cb({ ok: true })), { ok: true, via: 'callback' })
  const fb = (metaCapi) => ({ callbackEnabled: false, callbackUrl: 'x', submitLeadFallback: async () => ({ ok: true, metaCapi }) })
  assert.deepEqual(await sendPhoneRequest(base, fb(sig)), { ok: true, via: 'lead', metaCapi: sig })
  assert.deepEqual(await sendPhoneRequest(base, fb(null)), { ok: true, via: 'lead', metaCapi: null })
  assert.deepEqual(await sendPhoneRequest(base, fb(undefined)), { ok: true, via: 'lead' })
})

test('callback bez odpowiedzi wygasa i przechodzi do awaryjnego leada', async () => {
  let fallbackCalls = 0
  const result = await sendPhoneRequest(base, {
    callbackEnabled: true,
    callbackUrl: 'https://api.test/callback',
    callbackTimeoutMs: 10,
    fetchImpl: (_url, init) => new Promise((resolve, reject) => {
      init.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'TimeoutError')), { once: true })
    }),
    submitLeadFallback: async () => { fallbackCalls += 1; return { ok: true } },
  })
  assert.deepEqual(result, { ok: true, via: 'lead' })
  assert.equal(fallbackCalls, 1)
})

test('callback i odświeżenie tokenu mieszczą się w 40 s, pozostawiając czas na główny i zapas', async () => {
  assert.equal(PHONE_CALLBACK_TIMEOUT_MS, 15000)
  assert.equal(PHONE_REFRESH_TOKEN_TIMEOUT_MS, 7000)
  assert.equal(PHONE_REQUEST_TIMEOUT_MS, 40000)
  let refreshTimeout = 0
  let fallbackBudget = 0
  const result = await sendPhoneRequest(base, {
    callbackEnabled: true,
    callbackUrl: 'https://api.test/callback',
    callbackTimeoutMs: 8,
    totalTimeoutMs: 20,
    fetchImpl: (_url, init) => new Promise((_, reject) => {
      init.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'TimeoutError')), { once: true })
    }),
    freshToken: async timeoutMs => { refreshTimeout = timeoutMs; return 'fresh-token' },
    submitLeadFallback: async (_token, remainingTimeoutMs) => { fallbackBudget = remainingTimeoutMs; return { ok: true } },
  })
  assert.deepEqual(result, { ok: true, via: 'lead' })
  assert.ok(refreshTimeout <= 12, `token refresh budget ${refreshTimeout}ms`)
  assert.ok(fallbackBudget <= 12 && fallbackBudget >= 10, `fallback budget ${fallbackBudget}ms`)
})

test('konwersja: nie liczymy powtorki ani wypelnionej pulapki (honeypot)', () => {
  assert.equal(shouldCountPhoneRequest({ ok: true, via: 'callback' }), true)
  assert.equal(shouldCountPhoneRequest({ ok: true, via: 'lead', repeat: true }), false)
  assert.equal(shouldCountPhoneRequest({ ok: true, via: 'lead' }, true), false)
  assert.equal(shouldCountPhoneRequest({ ok: false, reason: 'x' }), false)
})
