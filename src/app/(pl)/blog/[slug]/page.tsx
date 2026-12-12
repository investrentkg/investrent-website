// NOWE (14.08.2026, patrz kontekst w src/app/blog/page.tsx i backend/src/
// routes/blog.ts w investrent-crm). Ten sam wzorzec metadanych/schema.org
// co /oferty/[id]/page.tsx - Article zamiast RealEstateAgent, bo to inny
// typ tresci.
export const revalidate = 300

// ISR (08.10.2026): trasa z parametrem [slug] BEZ generateStaticParams jest w Next.js 14 renderowana
// dynamicznie przy KAŻDYM żądaniu (Cache-Control: private, no-store, X-Vercel-Cache: MISS) mimo
// `revalidate`. Pusta lista = żadna strona nie jest budowana z góry (bez zapytań do API w czasie
// buildu), ale trasa przechodzi w tryb ISR: pierwszy wpis renderuje się na żądanie, a potem jest
// serwowany z cache i odświeżany co `revalidate` s (stale-while-revalidate).
export async function generateStaticParams() {
  return []
}

import { serializeJsonLd } from '@/lib/jsonLd'
import Nav from '@/components/Nav'
import Footer from '@/components/Footer'
import SocialSidebar from '@/components/SocialSidebar'
import Breadcrumb from '@/components/Breadcrumb'
import CurrentOffersLinks from '@/components/CurrentOffersLinks'
import { getPublicBlogPost, getOffice } from '@/lib/api'
import { notFound, permanentRedirect } from 'next/navigation'
import type { Metadata } from 'next'
import ReactMarkdown from 'react-markdown'
import Image from 'next/image'
import { buildBreadcrumbJsonLd } from '@/lib/seoSchemas'

const FALLBACK_OFFICE = { name: 'InvestRent Nieruchomości', logo_url: '/logo.png', address: 'ul. Ratuszowa 12/1 lok. 3, 78-100 Kołobrzeg', phone: '+48 731 554 341', email: 'biuro@investrent.com.pl', website: null, working_hours: null }
const BASE_URL = 'https://www.investrent.com.pl'
const LEGACY_PRICE_SLUG = 'ceny-nieruchomosci-w-kolobrzegu-ile-realnie-kosztuje-mieszkanie-nad-morzem-i-od-'
const CANONICAL_PRICE_SLUG = 'ceny-nieruchomosci-w-kolobrzegu-ile-realnie-kosztuje-mieszkanie-nad-morzem-i-od-czego-to-zalezy'

function contentSlug(slug: string): string {
  return slug === CANONICAL_PRICE_SLUG ? LEGACY_PRICE_SLUG : slug
}

function canonicalSlug(slug: string): string {
  return slug === LEGACY_PRICE_SLUG ? CANONICAL_PRICE_SLUG : slug
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' })
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const post = await getPublicBlogPost(contentSlug(params.slug))
  // NAPRAWA (audyt SEO 09.09.2026): jak w /blog i /oferty/[id] - marka
  // doklejana tu ORAZ przez szablon layout.tsx dublowala sie w <title>.
  // Marka teraz tylko raz (szablon); OG/Twitter nie sa objete szablonem,
  // wiec tam zostaje jawnie doklejona.
  if (!post) return { title: 'Wpis nie znaleziony' }
  const title = post.meta_title || post.title
  const socialTitle = post.meta_title || `${post.title} | InvestRent Blog`
  const description = post.meta_description || post.excerpt || undefined
  return {
    title,
    description,
    openGraph: post.cover_image_url ? { title: socialTitle, description, images: [{ url: post.cover_image_url, width: 1200, height: 630, alt: post.title }] } : undefined,
    twitter: post.cover_image_url ? { card: 'summary_large_image', title: socialTitle, description, images: [post.cover_image_url] } : undefined,
    alternates: { canonical: `${BASE_URL}/blog/${canonicalSlug(params.slug)}` },
  }
}

export default async function BlogPostPage({ params }: { params: { slug: string } }) {
  if (params.slug === LEGACY_PRICE_SLUG) permanentRedirect(`/blog/${CANONICAL_PRICE_SLUG}`)
  const [post, officeData] = await Promise.all([getPublicBlogPost(contentSlug(params.slug)), getOffice()])
  if (!post) notFound()
  const office = officeData ?? FALLBACK_OFFICE

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.excerpt || post.meta_description || undefined,
    image: post.cover_image_url || undefined,
    datePublished: post.published_at,
    // @id = ten sam byt co biuro na /, /o-nas i /kontakt (src/lib/officeSchema.ts).
    author: post.users?.full_name ? { '@type': 'Person', name: post.users.full_name } : { '@type': 'Organization', '@id': `${BASE_URL}/#biuro`, name: 'InvestRent Nieruchomości' },
    publisher: { '@type': 'Organization', '@id': `${BASE_URL}/#biuro`, url: BASE_URL, name: 'InvestRent Nieruchomości', logo: { '@type': 'ImageObject', url: `${BASE_URL}/logo.png` } },
    mainEntityOfPage: { '@type': 'WebPage', '@id': `${BASE_URL}/blog/${canonicalSlug(params.slug)}` },
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildBreadcrumbJsonLd([
        { name: 'Strona główna', path: '/' }, { name: 'Blog', path: '/blog' }, { name: post.title, path: `/blog/${encodeURIComponent(canonicalSlug(params.slug))}` },
      ])) }} />
      <Nav office={office} />
      <main>
        <div style={{ background: 'linear-gradient(135deg, #0d2a5c, #1a4fa0)', padding: '40px 0 32px' }}>
          <div className="container">
            <Breadcrumb light={true} crumbs={[{ label: 'Strona główna', href: '/' }, { label: 'Blog', href: '/blog' }, { label: post.title }]} />
          </div>
        </div>

        <article className="container" style={{ maxWidth: 760, padding: '40px 0 56px' }}>
          <h1 style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 800, fontSize: 32, color: '#111827', letterSpacing: '-1px', marginBottom: 12, lineHeight: 1.2 }}>
            {post.title}
          </h1>
          <div style={{ fontSize: 13, color: '#9ca3af', marginBottom: 28 }}>
            {formatDate(post.published_at)}{post.users?.full_name ? ` · ${post.users.full_name}` : ''}
          </div>

          {post.cover_image_url && (
            <div style={{ marginBottom: 32 }}>
              <div style={{ borderRadius: 14, overflow: 'hidden' }}>
                {/* Prywatnosc (25.09.2026): okladki z Unsplash przez next/image (bez laczenia przegladarki z Unsplash). */}
                {post.cover_image_url.startsWith('https://images.unsplash.com/')
                  ? <Image src={post.cover_image_url} alt={post.title} width={1200} height={630} sizes="(max-width: 800px) 100vw, 780px" style={{ width: '100%', height: 'auto', display: 'block' }} />
                  // eslint-disable-next-line @next/next/no-img-element
                  : <img src={post.cover_image_url} alt={post.title} style={{ width: '100%', display: 'block' }} />}
              </div>
              {/* NOWE (16.08) - wymog licencyjny Unsplash API Guidelines:
                  kazde uzyte zdjecie musi byc widocznie podpisane autorem
                  z linkiem do jego profilu i do Unsplash. Dyskretne, ale
                  obecne - male, szare, pod obrazkiem. */}
              {post.cover_image_credit?.photographer_name && (
                <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 6, textAlign: 'right' }}>
                  Zdjęcie: {post.cover_image_credit.photographer_url ? (
                    <a href={post.cover_image_credit.photographer_url} target="_blank" rel="noopener noreferrer" style={{ color: '#9ca3af' }}>{post.cover_image_credit.photographer_name}</a>
                  ) : post.cover_image_credit.photographer_name} / <a href={post.cover_image_credit.photo_url || 'https://unsplash.com'} target="_blank" rel="noopener noreferrer" style={{ color: '#9ca3af' }}>Unsplash</a>
                </div>
              )}
            </div>
          )}

          <div style={{ fontSize: 16, color: '#374151', lineHeight: 1.75 }} className="blog-content">
            <ReactMarkdown components={{ h1: ({ children }) => <h2>{children}</h2> }}>{post.content}</ReactMarkdown>
          </div>
        </article>
        <CurrentOffersLinks />
      </main>
      <Footer office={office} />
      <SocialSidebar office={office} />
    </>
  )
}
