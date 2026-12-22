// Uruchom: node --test src/lib/offerPhoto.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { offerPhotoSrcSet, offerThumbSrc, OFFER_PHOTO_SIZES, OFFER_PHOTO_WIDTH } from './offerPhoto.ts'

const BASE = 'https://sqpepaiqwxginqnglspl.supabase.co/storage/v1/object/public/offer-photos/'
const PHOTO = `${BASE}backfill/a-opt.webp`

test('srcset: wariant 828 px przez optymalizator i pełny plik', () => {
  assert.deepEqual(offerPhotoSrcSet(PHOTO).split(', '), [
    `/_next/image?url=${encodeURIComponent(PHOTO)}&w=828&q=60 828w`,
    `${PHOTO} 1600w`,
  ])
})

test('srcset: obcy host, ścieżka lokalna, pusty adres i adres ze spacją lub przecinkiem bez wariantu', () => {
  for (const url of ['https://example.com/a.webp', '/hero.jpg', '', null, undefined, `${BASE}a b.webp`, `${BASE}a,b.webp`]) {
    assert.equal(offerPhotoSrcSet(url), undefined)
  }
})

test('miniatura: wariant 256 px, obcy adres bez zmian', () => {
  assert.equal(offerThumbSrc(PHOTO), `/_next/image?url=${encodeURIComponent(PHOTO)}&w=256&q=60`)
  assert.equal(offerThumbSrc('https://example.com/a.webp'), 'https://example.com/a.webp')
})

test('telefon z ekranem 3x mieści się w wariancie 828 px, tablet i komputer mają prawdziwą szerokość', () => {
  const px = Number(OFFER_PHOTO_SIZES.match(/^\(max-width: 640px\) (\d+)px/)[1])
  assert.match(OFFER_PHOTO_SIZES, /\(max-width: 1023px\) 100vw, 860px$/)
  assert.ok(px * 3 <= OFFER_PHOTO_WIDTH)
})

test('galeria: zdjęcie główne z wysokim priorytetem, powrót do pełnego pliku osobno dla każdego zdjęcia, miniatury leniwie', () => {
  const src = readFileSync(new URL('../app/(pl)/oferty/[id]/OfferDetailClient.tsx', import.meta.url), 'utf8')
  assert.match(src, /srcSet=\{failedUrls\.has\(photos\[active\]\.url\) \? undefined : offerPhotoSrcSet\(photos\[active\]\.url\)\}/)
  assert.match(src, /onError=\{\(\) => markFailed\(photos\[active\]\.url\)\}/)
  assert.match(src, /src=\{failed \? url : offerThumbSrc\(url\)\}/)
  assert.match(src, /fetchPriority="high"/)
  assert.match(src, /sizes="76px" loading="lazy" fetchPriority="low"/)
})
