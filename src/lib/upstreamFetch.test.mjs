import test from 'node:test'
import assert from 'node:assert/strict'
import { assertUpstreamAvailable, DEFAULT_BACKUP_API_URL, UPSTREAM_TIMEOUT_MS, fetchWithFailover, handleApiFetchError, isUnavailableStatus, resolveLeadBackupUrl } from './upstreamFetch.js'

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

test('400, 404 and 410 do not use backup', async () => {
  for (const status of [400, 404, 410]) {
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

test('401, 403, 429 and 5xx remain unavailable after both hosts fail', async () => {
  for (const status of [401, 403, 429, 500, 502, 503, 504, 520, 521, 522, 599]) assert.equal(isUnavailableStatus(status), true)
  for (const status of [200, 400, 404, 410, 499]) assert.equal(isUnavailableStatus(status), false)
  for (const status of [401, 403, 429, 500, 502, 503, 504, 520, 521, 522]) {
    let calls = 0
    const failed = await fetchWithFailover(url, {}, { mainApiUrl: MAIN, backupApiUrl: BACKUP, fetchImpl: async () => {
      calls++
      return calls === 1 ? response(503) : response(status)
    } })
    assert.throws(() => assertUpstreamAvailable(failed), error => error.name === 'UpstreamUnavailableError')
    assert.equal(calls, 2)
  }
  for (const status of [404, 410]) assert.equal(assertUpstreamAvailable(response(status)).status, status)
  assert.equal(assertUpstreamAvailable(response(200)).status, 200)
})

test('offer detail hides related-offer failures while /oferty and 404 keep their page chrome', async () => {
  const { readFile } = await import('node:fs/promises')
  const related = await readFile('src/components/RelatedOffers.tsx', 'utf8')
  const offersPage = await readFile('src/app/(pl)/oferty/page.tsx', 'utf8')
  const notFound = await readFile('src/app/(pl)/not-found.tsx', 'utf8')
  const api = await readFile('src/lib/api.ts', 'utf8')
  assert.match(related, /try \{[\s\S]*?collectAllPages\([\s\S]*?catch \{\s*return null\s*\}/)
  assert.match(offersPage, /getPublicOffers\([\s\S]*?\.catch\(\(\) => null\)/)
  assert.match(offersPage, /getOffice\(\)\.catch\(\(\) => null\)/)
  assert.match(offersPage, /getPageContent\('oferty'\)\.catch\(\(\) => null\)/)
  assert.match(notFound, /getPublicOffers\(\{ limit: 3 \}\)\.catch\(\(\) => null\)/)
  assert.match(notFound, /getOffice\(\)\.catch\(\(\) => null\)/)
  assert.match(api, /getPublicOffers\(\{ agent_id: m\.id, limit: 1 \}\)\.catch\(\(\) => null\)/)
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

test('lead backup URL keeps the default address and is never the main host', () => {
  assert.equal(resolveLeadBackupUrl(MAIN, DEFAULT_BACKUP_API_URL), `${DEFAULT_BACKUP_API_URL}/api/public/leads`)
  assert.equal(resolveLeadBackupUrl(MAIN, BACKUP), `${BACKUP}/api/public/leads`)
  assert.equal(resolveLeadBackupUrl(MAIN, `${MAIN}/`), null)
  assert.equal(resolveLeadBackupUrl(BACKUP, BACKUP), null)
  assert.equal(resolveLeadBackupUrl(MAIN, 'http://backup.example.test'), null)
  assert.equal(resolveLeadBackupUrl(MAIN, 'not a url'), null)
  assert.equal(resolveLeadBackupUrl(MAIN, 'https://api.investrent.com.pl:8443'), null)
  assert.equal(resolveLeadBackupUrl(MAIN, 'https://api.investrent.com.pl.'), null)
})

test('GET and lead backups never point at the main host', async () => {
  const calls = []
  await fetchWithFailover(url, {}, { mainApiUrl: MAIN, backupApiUrl: MAIN, fetchImpl: async input => { calls.push(String(input)); return response(503) } })
  assert.deepEqual(calls, [url])
})
