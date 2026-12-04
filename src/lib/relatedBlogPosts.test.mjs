import test from 'node:test'
import assert from 'node:assert/strict'
import { pickRelatedBlogPosts } from './relatedBlogPosts.mjs'

const posts = [
  { slug: 'd', published_at: '2026-01-04' },
  { slug: 'b', published_at: '2026-01-02' },
  { slug: 'a', published_at: '2026-01-02' },
  { slug: 'c', published_at: '2026-01-03' },
]

test('wybiera trzy kolejne posty w uporządkowanym pierścieniu i pomija bieżący wpis', () => {
  assert.deepEqual(pickRelatedBlogPosts({ slug: 'a' }, posts).map(post => post.slug), ['b', 'c', 'd'])
  assert.deepEqual(pickRelatedBlogPosts({ slug: 'd' }, posts).map(post => post.slug), ['a', 'b', 'c'])
})

test('remisy dat rozstrzyga slug, a wynik jest niezależny od kolejności wejścia', () => {
  const expected = ['a', 'b', 'c']
  assert.deepEqual(pickRelatedBlogPosts({ slug: 'd' }, posts).map(post => post.slug), expected)
  assert.deepEqual(pickRelatedBlogPosts({ slug: 'd' }, [...posts].reverse()).map(post => post.slug), expected)
})

test('mniej niż trzy wpisy daje unikalne linki bez linku do siebie', () => {
  const small = [{ slug: 'one' }, { slug: 'two' }]
  assert.deepEqual(pickRelatedBlogPosts({ slug: 'one' }, small).map(post => post.slug), ['two'])
  assert.deepEqual(pickRelatedBlogPosts({ slug: 'missing' }, small).map(post => post.slug), ['one', 'two'])
  assert.deepEqual(pickRelatedBlogPosts({ slug: 'one' }, small, 0), [])
})
