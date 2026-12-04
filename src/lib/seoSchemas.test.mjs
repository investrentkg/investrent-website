import test from 'node:test'
import assert from 'node:assert/strict'
import { buildBlogPostJsonLd, buildBreadcrumbJsonLd, buildCollectionJsonLd, buildServiceJsonLd } from './seoSchemas.ts'
import { OFFICE_ADDRESS } from './officeSchema.ts'

test('BreadcrumbList ma kolejne pozycje i pełne URL-e', () => {
  const schema = buildBreadcrumbJsonLd([{ name: 'Strona główna', path: '/' }, { name: 'Oferty', path: '/oferty' }])
  assert.equal(schema['@type'], 'BreadcrumbList')
  assert.equal(schema.itemListElement[1].position, 2)
  assert.equal(schema.itemListElement[1].item, 'https://www.investrent.com.pl/oferty')
})

test('CollectionPage wskazuje listę publicznych pozycji i zachowuje liczbę wyników', () => {
  const schema = buildCollectionJsonLd({ name: 'Oferty', description: 'Lista ofert', path: '/oferty', totalItems: 24, items: [{ name: 'Mieszkanie', path: '/oferty/test-1', image: 'https://example.test/photo.jpg' }] })
  assert.equal(schema['@graph'][0]['@type'], 'CollectionPage')
  assert.equal(schema['@graph'][0].mainEntity['@id'], 'https://www.investrent.com.pl/oferty#item-list')
  assert.equal(schema['@graph'][1]['@type'], 'ItemList')
  assert.equal(schema['@graph'][1].numberOfItems, 24)
  assert.equal(schema['@graph'][1].itemListElement[0].image, 'https://example.test/photo.jpg')
})

test('Service opisuje podanego usługodawcę i obszar', () => {
  const schema = buildServiceJsonLd({ name: 'Sprzedaż', description: 'Obsługa sprzedaży.', provider: 'Biuro testowe', areaServed: 'Miasto testowe', path: '/sprzedaz' })
  assert.equal(schema['@type'], 'Service')
  assert.equal(schema.provider.name, 'Biuro testowe')
  assert.deepEqual(schema.provider.address, OFFICE_ADDRESS)
  assert.equal('aggregateRating' in schema.provider, false)
  assert.equal(schema.areaServed.name, 'Miasto testowe')
  assert.equal(schema.url, 'https://www.investrent.com.pl/sprzedaz')
})

test('BlogPosting uzupełnia publisher i zakodowaną stronę WebPage', () => {
  const schema = buildBlogPostJsonLd({ slug: 'test/żółć', title: 'Tytuł', datePublished: '2026-12-01T10:00:00Z' })
  assert.equal(schema.publisher.url, 'https://www.investrent.com.pl')
  assert.deepEqual(schema.publisher.address, OFFICE_ADDRESS)
  assert.equal(schema.mainEntityOfPage['@type'], 'WebPage')
  assert.equal(schema.mainEntityOfPage.name, 'Tytuł')
  assert.equal(schema.mainEntityOfPage.url, 'https://www.investrent.com.pl/blog/test%2F%C5%BC%C3%B3%C5%82%C4%87')
  assert.equal(schema.mainEntityOfPage['@id'], schema.mainEntityOfPage.url)
  assert.equal('aggregateRating' in schema, false)
})
