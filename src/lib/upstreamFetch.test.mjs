import test from 'node:test'
import assert from 'node:assert/strict'
import { assertUpstreamAvailable, DEFAULT_BACKUP_API_URL, UPSTREAM_TIMEOUT_MS, fetchWithFailover, handleApiFetchError, isUnavailableStatus } from './upstreamFetch.js'

const MAIN = 'https://api.investrent.com.pl'
const BACKUP = 'https://backup.example.test'
const url = `${MAIN}/api/public/offers?page=2`
const response = status => new Response('', { status })

test('GET returns primary success without contacting backup', async () => {
  const calls = []
  const result = await fetchWithFailover(url, {}, { mainApiUrl: MAIN, backupApiUrl: BACKUP, fetchImpl: async input => { calls.push(String(input)); return response(200) } })
  assert.equal(result.status, 200)
  assert.deepEqual(calls, [url])
})

test('a successful response body is consumed once and returned readable', async () => {
  let reads = 0
  const result = await fetchWithFailover(url, {}, { mainApiUrl: MAIN, backupApiUrl: BACKUP, fetchImpl: async () => {
    const res = new Response('offers')
    res.arrayBuffer = async () => { reads++; return new TextEncoder().encode('offers').buffer }
    return res
  } })
  assert.equal(reads, 1)
  assert.equal(await result.text(), 'offers')
})

test('GET falls back once for network errors and preserves path and query', async () => {
  const calls = []
  const result = await fetchWithFailover(url, {}, { mainApiUrl: MAIN, backupApiUrl: BACKUP, fetchImpl: async input => {
    calls.push(String(input))
    if (calls.length === 1) throw new TypeError('network failed')
    return response(200)
  } })
  assert.equal(result.status, 200)
  assert.deepEqual(calls, [url, `${BACKUP}/api/public/offers?page=2`])
})

for (const status of [502, 503, 504]) {
  test(`GET falls back once for HTTP ${status}`, async () => {
    const calls = []
    await fetchWithFailover(url, {}, { mainApiUrl: MAIN, backupApiUrl: BACKUP, fetchImpl: async input => {
      calls.push(String(input))
      return calls.length === 1 ? response(status) : response(200)
    } })
    assert.equal(calls.length, 2)
    assert.equal(calls[1].startsWith(BACKUP), true)
  })
}

test('primary 502/503/504 bodies are cancelled before backup is requested', async () => {
  for (const status of [502, 503, 504]) {
    let cancelled = false
    const calls = []
    const result = await fetchWithFailover(url, {}, { mainApiUrl: MAIN, backupApiUrl: BACKUP, fetchImpl: async input => {
      calls.push(String(input))
      if (calls.length > 1) return response(200)
      const body = new ReadableStream({ cancel() { cancelled = true } }, { highWaterMark: 0 })
      return new Response(body, { status })
    } })
    assert.equal(result.status, 200)
    assert.equal(cancelled, true)
    assert.equal(calls.length, 2)
  }
})

test('GET timeout falls back once and backup failure is surfaced without a third request', async () => {
  const calls = []
  await assert.rejects(fetchWithFailover(url, {}, { mainApiUrl: MAIN, backupApiUrl: BACKUP, timeoutMs: 30, fetchImpl: async (input, init) => {
    calls.push(String(input))
    if (calls.length === 1) return new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(init.signal.reason), { once: true }))
    throw new TypeError('backup unavailable')
  } }), /backup unavailable/)
  assert.equal(calls.length, 2)
})

test('GET timeout also covers a response body that never finishes', async () => {
  const calls = []
  const result = await fetchWithFailover(url, {}, { mainApiUrl: MAIN, backupApiUrl: BACKUP, timeoutMs: 30, fetchImpl: async (input, init) => {
    calls.push(String(input))
    if (calls.length > 1) return response(200)
    const body = new ReadableStream({ start(controller) {
      init.signal.addEventListener('abort', () => controller.error(init.signal.reason), { once: true })
    } })
    return new Response(body)
  } })
  assert.equal(result.status, 200)
  assert.equal(calls.length, 2)
})

test('400, 401, 404 and 500 do not use backup', async () => {
  for (const status of [400, 401, 404, 500]) {
    let calls = 0
    const result = await fetchWithFailover(url, {}, { mainApiUrl: MAIN, backupApiUrl: BACKUP, fetchImpl: async () => { calls++; return response(status) } })
    assert.equal(result.status, status)
    assert.equal(calls, 1)
  }
})

test('429 gets two short primary retries then uses the backup', async () => {
  const calls = []
  const result = await fetchWithFailover(url, {}, { mainApiUrl: MAIN, backupApiUrl: BACKUP, fetchImpl: async input => {
    calls.push(String(input))
    return calls.length <= 3
      ? new Response('', { status: 429, headers: { 'Retry-After': '0' } })
      : response(200)
  } })
  assert.equal(result.status, 200)
  assert.deepEqual(calls, [url, url, url, `${BACKUP}/api/public/offers?page=2`])
})

test('backup with the same origin as main is not requested twice', async () => {
  let calls = 0
  const result = await fetchWithFailover(url, {}, { mainApiUrl: MAIN, backupApiUrl: `${MAIN}/different-path`, fetchImpl: async () => {
    calls++
    return response(503)
  } })
  assert.equal(result.status, 503)
  assert.equal(calls, 1)
})

test('a URL input is supported', async () => {
  const calls = []
  await fetchWithFailover(new URL(url), {}, { mainApiUrl: MAIN, backupApiUrl: BACKUP, fetchImpl: async input => {
    calls.push(String(input))
    return calls.length === 1 ? response(503) : response(200)
  } })
  assert.deepEqual(calls, [url, `${BACKUP}/api/public/offers?page=2`])
})

test('429 and failed 5xx statuses remain unavailable after both hosts fail', async () => {
  for (const status of [429, 502, 503, 504]) assert.equal(isUnavailableStatus(status), true)
  for (const status of [200, 400, 404, 500]) assert.equal(isUnavailableStatus(status), false)
  const failed = await fetchWithFailover(url, {}, { mainApiUrl: MAIN, backupApiUrl: BACKUP, fetchImpl: async () => response(503) })
  await assert.rejects(async () => assertUpstreamAvailable(failed), error => error.name === 'UpstreamUnavailableError')
  assert.equal(assertUpstreamAvailable(response(200)).status, 200)
})

test('POST is sent once even when the network fails', async () => {
  let calls = 0
  await assert.rejects(fetchWithFailover(`${MAIN}/api/public/leads`, { method: 'POST', body: '{}' }, {
    mainApiUrl: MAIN, backupApiUrl: BACKUP, fetchImpl: async () => { calls++; throw new TypeError('network failed') },
  }), /network failed/)
  assert.equal(calls, 1)
})

test('configured backup URL overrides the default', async () => {
  assert.equal(DEFAULT_BACKUP_API_URL, 'https://srv2313953.hstgr.cloud')
  assert.equal(UPSTREAM_TIMEOUT_MS, 5000)
  let backupUrl = ''
  await fetchWithFailover(url, {}, { mainApiUrl: MAIN, backupApiUrl: BACKUP, fetchImpl: async input => {
    if (String(input).startsWith(BACKUP)) backupUrl = String(input)
    return backupUrl ? response(200) : response(503)
  } })
  assert.equal(backupUrl, `${BACKUP}/api/public/offers?page=2`)
})

test('preview returns null and warns once for upstream failures', () => {
  const error = Object.assign(new Error('upstream unavailable'), { name: 'UpstreamUnavailableError' })
  const warnings = []
  assert.equal(handleApiFetchError(error, 'preview', message => warnings.push(message)), null)
  assert.equal(warnings.length, 1)
})

test('production rethrows upstream failures', () => {
  const error = Object.assign(new Error('upstream unavailable'), { name: 'UpstreamUnavailableError' })
  assert.throws(() => handleApiFetchError(error, 'production'), caught => caught === error)
})
