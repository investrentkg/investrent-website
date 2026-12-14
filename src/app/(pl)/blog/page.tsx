// NOWE (14.08.2026, Daniel: "jezeli uznasz ze blog bedzie przydatny w
// pozycjonowaniu, mozemy zrobic taka podstrone" - patrz backend/src/
// routes/blog.ts w investrent-crm dla pelnego kontekstu). Ten sam wzorzec
// co /oferty/page.tsx - naglowek z gradientem, siatka kart.
export const dynamic = 'force-dynamic'

import Nav from '@/components/Nav'
import Footer from '@/components/Footer'
import { buildPageMeta } from '@/lib/buildPageMeta'
import SocialSidebar from '@/components/SocialSidebar'
import Breadcrumb from '@/components/Breadcrumb'
import { getPublicBlogPosts, getOffice } from '@/lib/api'
import Link from 'next/link'
import Image from 'next/image'
import type { Metadata } from 'next'
import { serializeJsonLd } from '@/lib/jsonLd'
import { buildBreadcrumbJsonLd, buildCollectionJsonLd } from '@/lib/seoSchemas'

const LEGACY_PRICE_SLUG = 'ceny-nieruchomosci-w-kolobrzegu-ile-realnie-kosztuje-mieszkanie-nad-morzem-i-od-'
const CANONICAL_PRICE_SLUG = 'ceny-nieruchomosci-w-kolobrzegu-ile-realnie-kosztuje-mieszkanie-nad-morzem-i-od-czego-to-zalezy'

function canonicalSlug(slug: string): string {
  return slug === LEGACY_PRICE_SLUG ? CANONICAL_PRICE_SLUG : slug
}

export const metadata: Metadata = {
  // NAPRAWA (audyt SEO 09.09.2026): marka byla zaszyta TU i JESZCZE RAZ
  // doklejana przez szablon layout.tsx (title.template) - zdublowana
  // marka w <title> ("Blog | InvestRent Nieruchomości Kołobrzeg |
  // InvestRent Nieruchomości"). Marka teraz tylko raz, z szablonu.
  title: 'Blog',
  description: 'Poradniki, analizy rynku i praktyczne wskazówki o kupnie, sprzedaży i wynajmie nieruchomości w Kołobrzegu i na Wybrzeżu Bałtyckim.',
  alternates: { canonical: 'https://www.investrent.com.pl/blog' },
  ...buildPageMeta({ title: 'Blog', description: 'Poradniki, analizy rynku i praktyczne wskazówki o kupnie, sprzedaży i wynajmie nieruchomości w Kołobrzegu i na Wybrzeżu Bałtyckim.', path: '/blog' }),
}

const FALLBACK_OFFICE = { name: 'InvestRent Nieruchomości', logo_url: '/logo.png', address: 'ul. Ratuszowa 12/1 lok. 3, 78-100 Kołobrzeg', phone: '+48 731 554 341', email: 'biuro@investrent.com.pl', website: null, working_hours: null }

// Okladki z Unsplash ida przez optymalizator next/image (serwer Vercel pobiera obraz),
// pozostale zrodla (nasz Supabase Storage) bez zmian - przeglad prawny runda 2 (25.09.2026).
const isUnsplash = (u: string) => u.startsWith('https://images.unsplash.com/')

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' })
}

export default async function BlogPage() {
  const [posts, officeData] = await Promise.all([getPublicBlogPosts(), getOffice()])
  const office = officeData ?? FALLBACK_OFFICE

  return (
    <>
      <Nav office={office} />
      <main>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildBreadcrumbJsonLd([
          { name: 'Strona główna', path: '/' }, { name: 'Blog', path: '/blog' },
        ])) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildCollectionJsonLd({
          name: 'Blog InvestRent', description: 'Poradniki i analizy rynku nieruchomości nad Bałtykiem.', path: '/blog',
          items: (posts ?? []).map(post => ({ name: post.title, path: `/blog/${encodeURIComponent(canonicalSlug(post.slug))}`, image: post.cover_image_url })),
        })) }} />
        <div style={{ background: 'linear-gradient(135deg, #0d2a5c, #1a4fa0)', padding: '40px 0 32px' }}>
          <div className="container">
            <Breadcrumb light={true} crumbs={[{ label: 'Strona główna', href: '/' }, { label: 'Blog' }]} />
            <h1 style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 800, fontSize: 36, color: 'white', letterSpacing: '-1px', marginBottom: 8 }}>Blog</h1>
            <p style={{ color: 'rgba(255,255,255,.7)', fontSize: 15 }}>Poradniki i analizy rynku nieruchomości nad Bałtykiem</p>
          </div>
        </div>

        <div className="container" style={{ padding: '40px 0 56px' }}>
          {!posts || posts.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '48px 0', color: '#6b7280' }}>
              <p style={{ fontSize: 15 }}>Pierwsze artykuły już wkrótce.</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 24 }}>
              {posts.map(post => (
                <Link key={post.id} href={`/blog/${canonicalSlug(post.slug)}`} style={{ textDecoration: 'none', display: 'block' }}>
                  <article style={{ background: 'white', borderRadius: 14, border: '1px solid #e5e7eb', overflow: 'hidden', height: '100%' }}>
                    <div style={{ height: 190, overflow: 'hidden', background: '#f0f4ff', position: 'relative' }}>
                      {post.cover_image_url
                        ? <Image src={post.cover_image_url} alt={post.title} fill unoptimized={!isUnsplash(post.cover_image_url)}
                            sizes="(max-width: 768px) 100vw, 400px" loading="lazy" style={{ objectFit: 'cover' }} />
                        : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40 }}>📝</div>}
                    </div>
                    <div style={{ padding: '18px 20px' }}>
                      <div style={{ fontSize: 12, color: '#9ca3af', marginBottom: 8 }}>{formatDate(post.published_at)}</div>
                      <h2 style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 700, fontSize: 18, color: '#111827', marginBottom: 8, lineHeight: 1.3 }}>{post.title}</h2>
                      {post.excerpt && <p style={{ fontSize: 13.5, color: '#6b7280', lineHeight: 1.5 }}>{post.excerpt}</p>}
                    </div>
                  </article>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>
      <Footer office={office} />
      <SocialSidebar office={office} />
    </>
  )
}
