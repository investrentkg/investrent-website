// Uruchomienie: node --test src/lib/gaIds.test.mjs (albo `npm test`).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gaMeasurementIds } from './gaIds.ts'

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8')

test('drugi identyfikator GA4: dodawany tylko gdy poprawny i różny od głównego', () => {
  assert.deepEqual(gaMeasurementIds('G-AAA1', 'G-BBB2'), ['G-AAA1', 'G-BBB2'])
  assert.deepEqual(gaMeasurementIds('G-AAA1', ' G-BBB2\n'), ['G-AAA1', 'G-BBB2'])
  for (const bad of [undefined, null, '', 'G-AAA1', 'AW-123', "G-X');alert(1);//"]) {
    assert.deepEqual(gaMeasurementIds('G-AAA1', bad), ['G-AAA1'], String(bad))
  }
})

test('GoogleAnalytics: config i ga-disable dla każdego ID, bez zgody nic się nie renderuje', () => {
  const src = read('../components/GoogleAnalytics.tsx')
  assert.match(src, /if \(!on\) return null/)
  assert.match(src, /gtag\/js\?id=\$\{gaId\}/) // skrypt ładowany z ID głównego
  assert.match(src, /gaMeasurementIds\(gaId, secondaryId\)\.map\(id => `gtag\('config', '\$\{id\}'\);`\)/)
  assert.match(src, /for \(const id of ids\) w\[`ga-disable-\$\{id\}`\] = false/)
  assert.match(src, /for \(const id of ids\) w\[`ga-disable-\$\{id\}`\] = true/)
})

test('oba layouty przekazują drugi identyfikator', () => {
  for (const p of ['../app/(pl)/layout.tsx', '../app/(de)/layout.tsx']) {
    assert.match(read(p), /secondaryId=\{process\.env\.NEXT_PUBLIC_GA_SECONDARY_ID\}/, p)
  }
})
