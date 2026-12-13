import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const sourcePath = fileURLToPath(new URL('../app/(pl)/oferty/[id]/OfferDetailClient.tsx', import.meta.url))
const source = readFileSync(sourcePath, 'utf8')

test('offer gallery prioritizes only its initial photo and lazy-loads the rest', () => {
  assert.match(source, /active === 0 \? \{ priority: true \} : \{ loading: 'lazy' as const \}/)
  assert.match(source, /width=\{76\} height=\{56\} sizes="76px"\s+loading="lazy"/)

  const gallery = source.slice(source.indexOf('function Gallery('), source.indexOf('// — Formularz kontaktowy'))
  assert.equal((gallery.match(/priority:\s*true/g) ?? []).length, 1)
})

test('full-size lightbox images are rendered only after opening the lightbox', () => {
  assert.match(source, /\{lightbox && <Lightbox photos=\{photos\} start=\{active\}/)
  assert.match(source, /photos\[cur\]\.url/)
})
