import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_BACKUP_API_URL, UPSTREAM_TIMEOUT_MS, fetchWithFailover } from './upstreamFetch.js'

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

test('400, 401, 404, 429 and 500 do not use backup', async () => {
  for (const status of [400, 401, 404, 429, 500]) {
    let calls = 0
    const result = await fetchWithFailover(url, {}, { mainApiUrl: MAIN, backupApiUrl: BACKUP, fetchImpl: async () => { calls++; return response(status) } })
    assert.equal(result.status, status)
    assert.equal(calls, 1)
  }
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
  assert.equal(UPSTREAM_TIMEOUT_MS, 4000)
  let backupUrl = ''
  await fetchWithFailover(url, {}, { mainApiUrl: MAIN, backupApiUrl: BACKUP, fetchImpl: async input => {
    if (String(input).startsWith(BACKUP)) backupUrl = String(input)
    return backupUrl ? response(200) : response(503)
  } })
  assert.equal(backupUrl, `${BACKUP}/api/public/offers?page=2`)
})
