// Uruchom: node --test src/lib/upstreamFetch.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  fetchWithRetry, readJsonWithLastGood, clearLastGood, recallLastGood, rememberLastGood,
  UpstreamUnavailableError, MAX_ATTEMPTS, RETRY_DELAY_MS, TOTAL_BUDGET_MS,
} from './upstreamFetch.ts'

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const URL1 = 'https://api.example.test/api/public/offers?limit=9'

function harness(responses) {
  const calls = []
  const sleeps = []
  let t = 0
  const queue = [...responses]
  return {
    calls, sleeps,
    deps: {
      fetchImpl: async (u, i) => { calls.push({ u, method: i?.method ?? 'GET' }); const next = queue.shift(); if (next instanceof Error) throw next; return next },
      sleep: async ms => { sleeps.push(ms); t += ms },
      now: () => t,
      logError: () => {},
    },
    advance: ms => { t += ms },
  }
}

test('stale wartosci: jedno ponowienie po ok. 300 ms, limit laczny nizszy niz dotychczasowe ~26 s', () => {
  assert.equal(MAX_ATTEMPTS, 2)
  assert.equal(RETRY_DELAY_MS, 300)
  assert.ok(TOTAL_BUDGET_MS <= 15000)
})

test('GET: blad polaczenia, potem 200 -> jedno ponowienie po 300 ms i poprawna odpowiedz', async () => {
  const h = harness([new TypeError('fetch failed'), json({ ok: 1 })])
  const res = await fetchWithRetry(URL1, {}, h.deps)
  assert.equal(res.status, 200)
  assert.equal(h.calls.length, 2)
  assert.deepEqual(h.sleeps, [300])
})

test('GET: 502, 503 i 504 sa ponawiane (po jednym razie)', async () => {
  for (const st of [502, 503, 504]) {
    const h = harness([json({}, st), json({ ok: 1 })])
    const res = await fetchWithRetry(URL1, {}, h.deps)
    assert.equal(res.status, 200, String(st))
    assert.equal(h.calls.length, 2)
  }
})

test('GET: dwie porazki -> UpstreamUnavailableError po DWOCH probach (nigdy trzeciej)', async () => {
  const h = harness([new TypeError('fetch failed'), new TypeError('fetch failed'), json({ ok: 1 })])
  await assert.rejects(() => fetchWithRetry(URL1, {}, h.deps), UpstreamUnavailableError)
  assert.equal(h.calls.length, 2)
})

test('404, 410, 400, 429 i 500: bez ponowienia, odpowiedz wraca wywolujacemu (404 to nie "niedostepny")', async () => {
  for (const st of [404, 410, 400, 429, 500]) {
    const h = harness([json({}, st), json({ ok: 1 })])
    const res = await fetchWithRetry(URL1, {}, h.deps)
    assert.equal(res.status, st)
    assert.equal(h.calls.length, 1, String(st))
  }
})

test('formularze i inne metody niz GET: JEDNA proba, bez ponowienia (takze przy bledzie polaczenia i 503)', async () => {
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    const h1 = harness([new TypeError('fetch failed'), json({ ok: 1 })])
    await assert.rejects(() => fetchWithRetry(URL1, { method }, h1.deps), UpstreamUnavailableError)
    assert.equal(h1.calls.length, 1, method)
    const h2 = harness([json({}, 503), json({ ok: 1 })])
    await assert.rejects(() => fetchWithRetry(URL1, { method }, h2.deps), UpstreamUnavailableError)
    assert.equal(h2.calls.length, 1, method)
  }
})

test('limit laczny: gdy pierwsza proba zjadla budzet, ponowienia nie ma', async () => {
  const h = harness([new TypeError('fetch failed'), json({ ok: 1 })])
  const orig = h.deps.fetchImpl
  h.deps.fetchImpl = async (u, i) => { try { return await orig(u, i) } finally { h.advance(TOTAL_BUDGET_MS) } }
  await assert.rejects(() => fetchWithRetry(URL1, {}, h.deps), UpstreamUnavailableError)
  assert.equal(h.calls.length, 1)
})

test('ostatnia zapamietana wersja: po dwoch porazkach zwracamy poprzednia poprawna liste, nie null', async () => {
  clearLastGood()
  const ok = harness([json({ data: [1, 2, 3] })])
  assert.deepEqual(await readJsonWithLastGood(URL1, {}, ok.deps), { data: [1, 2, 3] })
  const down = harness([new TypeError('fetch failed'), new TypeError('fetch failed')])
  assert.deepEqual(await readJsonWithLastGood(URL1, {}, down.deps), { data: [1, 2, 3] })
  const down503 = harness([json({}, 503), json({}, 503)])
  assert.deepEqual(await readJsonWithLastGood(URL1, {}, down503.deps), { data: [1, 2, 3] })
  const limited = harness([json({}, 429)])
  assert.deepEqual(await readJsonWithLastGood(URL1, {}, limited.deps), { data: [1, 2, 3] })
})

test('bez wczesniejszej poprawnej wersji: awaria daje null (jak dotad), a jednoznaczny 404 nie pokazuje starych danych', async () => {
  clearLastGood()
  const down = harness([new TypeError('fetch failed'), new TypeError('fetch failed')])
  assert.equal(await readJsonWithLastGood(URL1, {}, down.deps), null)
  rememberLastGood(URL1, { data: ['stare'] })
  const notFound = harness([json({}, 404)])
  assert.equal(await readJsonWithLastGood(URL1, {}, notFound.deps), null)
})

test('odczyt z innego adresu nie dostaje cudzej zapamietanej wersji; zapis (POST) nigdy nie korzysta z pamieci', async () => {
  clearLastGood()
  rememberLastGood(URL1, { data: ['a'] })
  const other = harness([new TypeError('fetch failed'), new TypeError('fetch failed')])
  assert.equal(await readJsonWithLastGood('https://api.example.test/api/public/offers?limit=6', {}, other.deps), null)
  const post = harness([new TypeError('fetch failed')])
  assert.equal(await readJsonWithLastGood(URL1, { method: 'POST' }, post.deps), null)
  assert.equal(post.calls.length, 1)
})

test('zapamietana wersja starsza niz 6 h jest odrzucana', () => {
  clearLastGood()
  rememberLastGood('k', { x: 1 }, 1000)
  assert.deepEqual(recallLastGood('k', 1000 + 6 * 3600 * 1000), { x: 1 })
  assert.equal(recallLastGood('k', 1000 + 6 * 3600 * 1000 + 1), null)
})
