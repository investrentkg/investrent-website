// Uruchom: node --test src/lib/relatedOffers.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { categoryLink, collectAllPages, pickRelated } from './relatedOffers.ts'

test('kategoria: sprzedaż mieszkań/domów/działek na dedykowane strony, reszta na /oferty', () => {
  assert.equal(categoryLink({ property_type: 'mieszkanie', transaction_type: 'sprzedaz' }).href, '/mieszkania-na-sprzedaz-kolobrzeg')
  assert.equal(categoryLink({ property_type: 'dom', transaction_type: 'sprzedaz' }).href, '/domy-na-sprzedaz-kolobrzeg')
  assert.equal(categoryLink({ property_type: 'dzialka', transaction_type: 'sprzedaz' }).href, '/dzialki-na-sprzedaz-kolobrzeg')
  assert.equal(categoryLink({ property_type: 'mieszkanie', transaction_type: 'wynajem' }).href, '/oferty')
  assert.equal(categoryLink({ property_type: 'magazyn', transaction_type: 'sprzedaz' }).href, '/oferty')
  assert.equal(categoryLink({}).href, '/oferty')
})

test('podobne: bez bieżącej oferty, najpierw ta sama miejscowość, czwarte miejsce rotacyjne', () => {
  const cur = { id: 'a', slug: 'a-slug', address_city: 'Kołobrzeg' }
  const list = [
    { id: 'a', slug: 'a-slug', address_city: 'Kołobrzeg' },
    { id: 'b', slug: 'b', address_city: 'Trzebiatów' },
    { id: 'c', slug: 'c', address_city: 'kołobrzeg ' },
    { id: 'd', slug: 'd', address_city: 'Kołobrzeg' },
    { id: 'e', slug: 'e', address_city: 'Sianożęty' },
    { id: 'f', slug: 'f', address_city: 'Kołobrzeg' },
  ]
  assert.deepEqual(pickRelated(cur, list).map(o => o.id), ['c', 'd', 'f', 'b'])
  assert.deepEqual(pickRelated(cur, list, 5).map(o => o.id), ['c', 'd', 'f', 'b', 'e'])
})

test('podobne: w miejscowości od najbliższej ceny, bez ceny na końcu, potem inne miejscowości też po cenie', () => {
  const cur = { id: 'a', address_city: 'Kołobrzeg', price: 500000 }
  const list = [
    { id: 'daleko', address_city: 'Kołobrzeg', price: 900000 },
    { id: 'bez-ceny', address_city: 'Kołobrzeg', price: null },
    { id: 'blisko', address_city: 'Kołobrzeg', price: 480000 },
    { id: 'inne-daleko', address_city: 'Mielno', price: 700000 },
    { id: 'inne-blisko', address_city: 'Mielno', price: 500000 },
  ]
  assert.deepEqual(pickRelated(cur, list).map(o => o.id), ['blisko', 'daleko', 'bez-ceny', 'inne-blisko'])
  assert.deepEqual(pickRelated(cur, list, 5).map(o => o.id), ['blisko', 'daleko', 'bez-ceny', 'inne-blisko', 'inne-daleko'])
})

test('podobne: w każdej grupie od 5 ofert każda oferta ma link wchodzący, także przy odstającej cenie i miejscowości', () => {
  for (const n of [5, 6, 12, 45, 130]) {
    const group = Array.from({ length: n }, (_, i) => ({
      id: `${(i * 7919) % 1000}-${i}`, // kolejność id niezależna od ceny
      address_city: i % 9 === 0 ? `Inna ${i}` : 'Kołobrzeg',
      price: i === 0 ? 25000000 : i % 11 === 0 ? null : 300000 + i * 10000,
    }))
    const incoming = new Map(group.map(o => [o.id, 0]))
    for (const o of group) {
      const picked = pickRelated(o, group)
      assert.equal(picked.length, 4)
      assert.equal(new Set(picked.map(p => p.id)).size, 4)
      for (const p of picked) incoming.set(p.id, incoming.get(p.id) + 1)
      assert.deepEqual(picked, pickRelated(o, [...group]), 'wybór jest powtarzalny')
    }
    assert.ok([...incoming.values()].every(c => c >= 1), `n=${n}`)
  }
})

test('podobne: ta sama oferta na dwóch stronach listy pojawia się raz', () => {
  const group = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => ({ id, address_city: 'Kołobrzeg', price: 300000 + i * 1000 }))
  const shifted = [...group, ...group.map(o => ({ ...o }))]
  for (const o of group) {
    const ids = pickRelated(o, shifted).map(p => p.id)
    assert.equal(new Set(ids).size, 4)
    assert.ok(!ids.includes(o.id))
    assert.deepEqual(ids, pickRelated(o, group).map(p => p.id))
  }
})

test('lista: pobiera wszystkie strony, pomija nieudaną, brak pierwszej daje pustą listę', async () => {
  const asked = []
  const pages = { 1: ['a', 'b'], 2: null, 3: ['c'] }
  const got = await collectAllPages(async p => { asked.push(p); return pages[p] && { data: pages[p], pagination: { pages: 3 } } })
  assert.deepEqual(asked, [1, 2, 3])
  assert.deepEqual(got, ['a', 'b', 'c'])
  assert.deepEqual(await collectAllPages(async () => null), [])
})

test('podobne: bez miejscowości zachowuje kolejność z API; puste wejście daje pustą listę', () => {
  assert.deepEqual(pickRelated({ id: 'a' }, [{ id: 'a' }, { id: 'b' }, { id: 'c' }]).map(o => o.id), ['b', 'c'])
  assert.deepEqual(pickRelated({ id: 'a' }, []), [])
})