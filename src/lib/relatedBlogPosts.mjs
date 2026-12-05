export const RELATED_BLOG_POSTS_LIMIT = 3

export function pickRelatedBlogPosts(current, posts, limit = RELATED_BLOG_POSTS_LIMIT) {
  if (limit <= 0) return []
  const ordered = [...posts].filter(post => post?.slug && post.slug !== current?.slug)
    .sort((a, b) => {
      const byDate = String(a.published_at ?? '').localeCompare(String(b.published_at ?? ''))
      return byDate || String(a.slug).localeCompare(String(b.slug))
    })
  if (!ordered.length) return []
  const currentIndex = ordered.findIndex(post => post.slug === current?.slug)
  const ringIndex = currentIndex < 0 ? ordered.length - 1 : currentIndex
  return Array.from({ length: Math.min(limit, ordered.length) }, (_, offset) => ordered[(ringIndex + 1 + offset) % ordered.length])
}
