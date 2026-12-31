// Podstrona miejscowości huba „Nadmorskie miejscowości pod Kołobrzegiem".
// STATUS 'draft' (domyślny): robots noindex,follow i brak w sitemap - strona jest dostępna z huba, ale nie jest indeksowana.
// Awans do indeksu = zmiana status: 'approved' w src/content/miejscowosci/index.ts, gdy miejscowość ma >= 500 słów
// unikalnych faktów (rejestr cen z próbą, osiedla, plaże) i >= 1 aktywną ofertę lub cenę z rejestru (decyzja Daniela 15.10.2026).
export const revalidate = 300
export const dynamicParams = false

import { notFound } from 'next/navigation'
import Nav from '@/components/Nav'
import Footer from '@/components/Footer'
import SocialSidebar from '@/components/SocialSidebar'
import Breadcrumb from '@/components/Breadcrumb'
import { getOffice } from '@/lib/api'
import { loadAllOffers } from '@/lib/allOffers'
import { HUB, LOCALITIES, getLocality, isLocalityVisible } from '@/content/miejscowosci'
import { MIN_SAMPLE_FOR_PRICE, foldCity, summarizeCity, formatOffersCount, formatPriceCell, formatRcnCell } from '@/lib/localityOffers'
import { serializeJsonLd } from '@/lib/jsonLd'
import type { Metadata } from 'next'
import { buildBreadcrumbJsonLd } from '@/lib/seoSchemas'
import { buildPageMeta } from '@/lib/buildPageMeta'
import { OfferCard } from '@/components/OffersSection'
import Image from 'next/image'

const BASE_URL = 'https://www.investrent.com.pl'

export function generateStaticParams() {
  // 'hidden' (szkice) tylko poza produkcją - na produkcji dynamicParams=false daje 404.
  return LOCALITIES.filter(isLocalityVisible).map(l => ({ slug: l.slug }))
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const l = getLocality(params.slug)
  if (!l) return { title: 'Nie znaleziono' }
  const approved = l.status === 'approved'
  const base = `Nieruchomości ${l.name}: dojazd, plaża, oferta`
  // Dopisek marki tylko, gdy caly tytul miesci sie w 65 znakach.
  const title = `${base} | InvestRent`.length <= 65 ? `${base} | InvestRent` : base
  const description = `${l.name}: ${l.distanceKm} (${l.driveMin}) od centrum Kołobrzegu, plaża, komunikacja i aktualne oferty nieruchomości.`
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: `${BASE_URL}${HUB.path}/${l.slug}` },
    robots: approved ? { index: true, follow: true } : { index: false, follow: true },
    ...buildPageMeta({ title, description, path: `${HUB.path}/${l.slug}` }),
  }
}

export default async function LocalityPage({ params }: { params: { slug: string } }) {
  const l = getLocality(params.slug)
  if (!l) notFound()
  const office = await getOffice()
  const { offers, complete } = await loadAllOffers()
  const s = summarizeCity(offers, l.cityNames)
  // Wiersze o ofertach i cenach (oraz przypis o cenach) pokazujemy razem, dopiero od MIN_SAMPLE_FOR_PRICE ofert; przy mniejszej liczbie znikają oba.
  const enoughOffers = complete && s.count >= MIN_SAMPLE_FOR_PRICE
  const showOffersCount = enoughOffers
  const showPrices = enoughOffers && !!s.price
  const showRcn = l.rcn?.medianPerM2 != null
  const local = new Set(l.cityNames.map(foldCity))
  const near = new Set((l.nearby ?? []).map(foldCity))
  const localOffers = offers.filter(o => local.has(foldCity(o.address_city)))
  const nearOffers = offers.filter(o => near.has(foldCity(o.address_city)) && !local.has(foldCity(o.address_city)))
  const shownOffers = [...localOffers, ...nearOffers].slice(0, 6)
  const p: React.CSSProperties = { fontSize: 15, color: '#374151', lineHeight: 1.8, marginBottom: 12 }
  const h2: React.CSSProperties = { fontFamily: 'var(--font-montserrat)', fontWeight: 800, fontSize: 22, color: '#0d2a5c', margin: '28px 0 10px' }
  const o = office ?? { name: '', logo_url: '/logo.png', address: '', phone: '', email: '', website: null, working_hours: null }
  // Telefon zawsze w zapisie „731 554 341”, także gdy dane biura mają go bez spacji (np. +48731554341).
  const telDigits = (o.phone || '731554341').replace(/\D/g, '').replace(/^48(?=\d{9}$)/, '')
  const telLabel = telDigits.length === 9 ? `${telDigits.slice(0, 3)} ${telDigits.slice(3, 6)} ${telDigits.slice(6)}` : (o.phone || '731 554 341')
  const telHref = (o.phone || '+48731554341').replace(/[^\d+]/g, '')

  return (
    <>
      <Nav office={o as any} />
      <main>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildBreadcrumbJsonLd([
          { name: 'Strona główna', path: '/' },
          { name: 'Nadmorskie miejscowości', path: HUB.path },
          { name: l.name, path: `${HUB.path}/${l.slug}` },
        ])) }} />
        <div style={{ background: 'linear-gradient(135deg, #0d2a5c, #1a4fa0)', padding: '48px 0 40px' }}>
          <div className="container">
            <Breadcrumb light={true} crumbs={[{ label: 'Strona główna', href: '/' }, { label: 'Nadmorskie miejscowości', href: HUB.path }, { label: l.name }]} />
            <h1 style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 800, fontSize: 34, color: 'white', lineHeight: 1.15, margin: '0 0 8px' }}>Nieruchomości: {l.name}</h1>
          </div>
        </div>
        {l.heroImage && (
          <div className="container" style={{ maxWidth: 800, marginTop: 24 }}>
            <div style={{ position: 'relative', aspectRatio: '16 / 7', borderRadius: 14, overflow: 'hidden' }}>
              <Image src={l.heroImage.src} alt={l.heroImage.alt} fill priority sizes="(max-width: 800px) 100vw, 800px" style={{ objectFit: 'cover' }} />
            </div>
          </div>
        )}
        <div style={{ padding: '32px 0 56px', background: 'white' }}>
          <div className="container" style={{ maxWidth: 800 }}>
            <p style={p}>{l.summary}</p>
            <h2 style={h2}>W skrócie</h2>
            <ul style={{ paddingLeft: 22, color: '#374151', lineHeight: 1.9, fontSize: 15, listStyle: 'disc' }}>
              <li><strong style={{ color: '#0d2a5c' }}>Dojazd do centrum Kołobrzegu.</strong> Samochodem {l.distanceKm}, {l.driveMin}.</li>
              <li><strong style={{ color: '#0d2a5c' }}>Gmina.</strong> {l.gmina}{l.residents ? ` · mieszkańcy (spis 2021): ${l.residents}` : ''}</li>
              <li><strong style={{ color: '#0d2a5c' }}>Komunikacja.</strong> {l.bus}{l.school ? ` · szkoła podstawowa: ${l.school}` : ''}</li>
              {showOffersCount && <li><strong style={{ color: '#0d2a5c' }}>Aktualne oferty w naszym katalogu.</strong> {formatOffersCount(s.count)}</li>}
              {showPrices && <li><strong style={{ color: '#0d2a5c' }}>Ceny ofertowe z naszej bazy.</strong> {formatPriceCell(s)}</li>}
              {showRcn && <li><strong style={{ color: '#0d2a5c' }}>Ceny transakcyjne (RCN, dane do 01.2026).</strong> {formatRcnCell(l.rcn)}</li>}
            </ul>
            {showPrices && <p style={{ ...p, fontSize: 13, color: '#6b7280' }}>Ceny to ceny ofertowe z naszej bazy, nie transakcyjne ani poziom rynku; zakres pokazujemy tylko przy co najmniej 3 ofertach.</p>}
            {l.sections?.map((sec, i) => (
              <div key={sec.heading}>
                <h2 style={h2}>{sec.heading}</h2>
                {sec.paragraphs.map(t => <p key={t} style={p}>{t}</p>)}
                {sec.bullets && sec.bullets.length > 0 && (
                  <ul style={{ paddingLeft: 22, margin: '0 0 12px', display: 'flex', flexDirection: 'column', gap: 8, listStyle: 'disc' }}>
                    {sec.bullets.map(b => {
                      const m = /^\*\*(.+?)\*\*\s*(.*)$/.exec(b)
                      return <li key={b} style={{ fontSize: 15, color: '#374151', lineHeight: 1.7 }}>{m ? <><strong style={{ color: '#0d2a5c' }}>{m[1]}</strong> {m[2]}</> : b}</li>
                    })}
                  </ul>
                )}
                {i === 0 && l.contentImage && (
                  <div style={{ position: 'relative', aspectRatio: '16 / 9', borderRadius: 14, overflow: 'hidden', margin: '16px 0' }}>
                    <Image src={l.contentImage.src} alt={l.contentImage.alt} fill sizes="(max-width: 800px) 100vw, 800px" style={{ objectFit: 'cover' }} />
                  </div>
                )}
              </div>
            ))}
            {shownOffers.length > 0 && (
              <div>
                <h2 style={h2}>Nasze oferty w miejscowości {l.name} i okolicy</h2>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 16 }}>
                  {shownOffers.map(o => <OfferCard key={o.id} offer={o} tab="new" />)}
                </div>
              </div>
            )}
            {l.faq && l.faq.length > 0 && (
              <div>
                <h2 style={h2}>Najczęstsze pytania</h2>
                {l.faq.map(f => (<div key={f.q}><h3 style={{ fontSize: 16, color: '#0d2a5c', margin: '14px 0 6px' }}>{f.q}</h3><p style={p}>{f.a}</p></div>))}
                <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: l.faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }) }} />
              </div>
            )}
            {l.closing && (
              <div style={{ background: '#f1f5fb', border: '1px solid #dbe5f5', borderRadius: 14, padding: '20px 24px', margin: '24px 0', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16, justifyContent: 'space-between' }}>
                <p style={{ fontSize: 15, color: '#0d2a5c', lineHeight: 1.7, fontWeight: 600, margin: 0, flex: '1 1 260px' }}>{l.closing}</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
                  <a href={`tel:${telHref}`} style={{ color: '#0d2a5c', fontWeight: 800, fontSize: 18, textDecoration: 'none' }}>{telLabel}</a>
                  <a href="/kontakt" className="btn-gold text-[15px] font-extrabold" style={{ minHeight: 48 }}>Napisz do nas</a>
                </div>
              </div>
            )}
            {!l.closing && <p style={p}>Aktualnych propozycji zapytaj w biurze — oferta zmienia się na bieżąco.</p>}
            <p>
              <a href={HUB.path} style={{ color: '#1a4fa0', fontWeight: 700, textDecoration: 'none' }}>← Porównanie wszystkich miejscowości</a>
              {' · '}
              <a href="/kontakt" style={{ color: '#1a4fa0', fontWeight: 700, textDecoration: 'none' }}>Kontakt z biurem →</a>
            </p>
          </div>
        </div>
      </main>
      <Footer office={o as any} />
      <SocialSidebar office={o as any} />
    </>
  )
}
