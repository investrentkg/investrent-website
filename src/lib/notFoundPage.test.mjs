import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8')

test('unknown URLs fall through to a catch-all route that only calls notFound()', async () => {
  const page = await read('../app/(pl)/[...nieznany]/page.tsx')
  assert.match(page, /import \{ notFound \} from 'next\/navigation'/)
  assert.match(page, /notFound\(\)/)
  assert.doesNotMatch(page, /robots:/)
  assert.doesNotMatch(page, /generateStaticParams|redirect\(/)
})

test('Polish 404 page renders site navigation, footer and exit links', async () => {
  const nf = await read('../app/(pl)/not-found.tsx')
  assert.match(nf, /<Nav office=\{office\} \/>/)
  assert.match(nf, /<Footer office=\{office\} \/>/)
  assert.match(nf, /Nie znaleziono strony/)
  for (const href of ["'/'", "'/oferty'", "'/blog'", "'/kontakt'"]) {
    assert.ok(nf.includes(`href: ${href}`), `brak linku ${href}`)
  }
})
