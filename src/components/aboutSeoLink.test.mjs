// Uruchom: node --test src/components/aboutSeoLink.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

test('sekcja O nas kieruje opis rynku do strony rynku, a nie frazę o biurze', () => {
  const about = fs.readFileSync(new URL('./About.tsx', import.meta.url), 'utf8')

  assert.match(about, /biuro nieruchomości z wieloletnim doświadczeniem/)
  assert.match(about, /href="\/kolobrzeg"[^>]*>rynek nieruchomości w Kołobrzegu<\/a>/)
  assert.doesNotMatch(about, /href="\/kolobrzeg"[^>]*>biuro nieruchomości<\/a>/)
})
