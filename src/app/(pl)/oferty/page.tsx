export const dynamic = 'force-dynamic'

import Nav from '@/components/Nav'
import Footer from '@/components/Footer'
import { buildPageMeta } from '@/lib/buildPageMeta'
import SocialSidebar from '@/components/SocialSidebar'
import Breadcrumb from '@/components/Breadcrumb'
import OffersPageClient from './OffersPageClient'
import AllOffersLinks from '@/components/AllOffersLinks'
import PathChoice from '@/components/PathChoice'
import RelatedLinks from '@/components/RelatedLinks'
import { getPublicOffers, getOffice, getPageContent } from '@/lib/api'
import type { Metadata } from 'next'
import { serializeJsonLd } from '@/lib/jsonLd'
import { buildBreadcrumbJsonLd, buildCollectionJsonLd } from '@/lib/seoSchemas'
import { offersFilterFromUrl } from '@/lib/offersFilterFromUrl'
import { normalizeTransactionType, offersHeading, offersAllLinksHeading } from '@/lib/offersHeading'

// ZMIANA (16.08, Daniel: "chce miec mozliwosc APLIKACJI sugestii SEO z
// poziomu CRM - inni administratorzy tez musza to moc zrobic samodzielnie").
// Zamienione z statycznego eksportu na generateMetadata() - fallback do
// TYCH SAMYCH wartosci co dotychczas, zero zmiany zachowania dopoki nikt
// nic nie edytuje w CRM.
const DEFAULT_TITLE = 'Oferty nieruchomości Kołobrzeg'
const DEFAULT_DESCRIPTION = 'Przeglądaj aktualne oferty mieszkań, domów i działek na sprzedaż i wynajem w Kołobrzegu i okolicach nadmorskich.'
export async function generateMetadata({ searchParams }: { searchParams: { [k: string]: string } }): Promise<Metadata> {
  const content = await getPageContent('oferty').catch(() => null)
  // NOWE (24.09.2026, paczka SEO - "strony-smieci w indeksie"): widok ofert
  // pojedynczego agenta (?agent_id=...) to cienka, duplikujaca strona bez wartosci
  // wyszukiwawczej - noindex,follow (linki do ofert nadal sa sledzone).
  // Filtry typu/transakcji (?property_type=, ?transaction_type=) zostaja
  // indeksowalne: kieruja na nie 301 ze starych adresow kategorii, a canonical
  // (nizej) i tak wskazuje /oferty.
  // SEO (19.12): dopisek marki tylko, gdy caly tytul miesci sie w 65 znakach (bez niego: tytul z CRM lub domyslny).
  const baseTitle = content?.blocks?.meta_title || DEFAULT_TITLE
  const pageTitle = `${baseTitle} | InvestRent`.length <= 65 ? `${baseTitle} | InvestRent` : baseTitle
  const robots = searchParams?.agent_id ? { index: false, follow: true } : undefined
  return {
    ...(robots ? { robots } : {}),
    title: { absolute: pageTitle },
    description: content?.blocks?.meta_description || DEFAULT_DESCRIPTION,
    // NAPRAWA (audyt SEO 31.07.2026, punkt 3): brak kanonicznego URL na calej stronie.
    alternates: { canonical: 'https://www.investrent.com.pl/oferty' },
    // 07.12: bez tego og:url i og:title byly dziedziczone ze strony glownej.
    ...buildPageMeta({ title: content?.blocks?.meta_title || DEFAULT_TITLE, description: content?.blocks?.meta_description || DEFAULT_DESCRIPTION, path: '/oferty' }),
  }
}

const FALLBACK_OFFICE = { name: 'InvestRent Nieruchomości', logo_url: '/logo.png', address: 'ul. Ratuszowa 12/1 lok. 3, 78-100 Kołobrzeg', phone: '+48 731 554 341', email: 'biuro@investrent.com.pl', website: null, working_hours: null }

export default async function OffersPage({ searchParams }: { searchParams: { [k: string]: string } }) {
  // Znane warianty (sprzedaz/sprzedaż/wynajem) -> wartosc kanoniczna API; nieznane bez zmian (jak dotad).
  const rawTransaction = searchParams?.transaction_type ?? ''
  const transaction_type = normalizeTransactionType(rawTransaction) ?? rawTransaction
  const property_type = searchParams?.property_type ?? ''
  const agent_id = searchParams?.agent_id ?? ''
  // Pozostale filtry z adresu (np. ?city= z wyszukiwarki na stronie glownej) - lista stosuje je od pierwszego renderu.
  const urlFilters = offersFilterFromUrl(searchParams)
  const [data, officeData] = await Promise.all([
    getPublicOffers({ limit: 9, ...(property_type && { property_type }), ...(transaction_type && { transaction_type }), ...(agent_id && { agent_id }) } as any).catch(() => null),
    getOffice().catch(() => null),
  ])
  const office = officeData ?? FALLBACK_OFFICE
  const title = offersHeading(transaction_type)
  const offers = data?.data ?? []

  return (
    <>
      <Nav office={office} />
      <main>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildBreadcrumbJsonLd([
          { name: 'Strona główna', path: '/' }, { name: 'Oferty', path: '/oferty' },
        ])) }} />
        {!property_type && !transaction_type && !agent_id && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildCollectionJsonLd({
          name: title, description: data ? DEFAULT_DESCRIPTION : 'Aktualne publiczne oferty nieruchomości.', path: '/oferty',
          totalItems: data?.pagination?.total ?? offers.length,
          items: offers.map(offer => ({ name: offer.title || offer.ref_number, path: `/oferty/${encodeURIComponent(offer.slug || offer.id)}`, image: offer.main_photo })),
        })) }} />}
        <div style={{ background: 'linear-gradient(135deg, #0d2a5c, #1a4fa0)', padding: '40px 0 32px' }}>
          <div className="container">
            <Breadcrumb light={true} crumbs={[{ label: 'Strona główna', href: '/' }, { label: 'Oferty' }]} />
            <h1 style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 800, fontSize: 36, color: 'white', letterSpacing: '-1px', marginBottom: 8 }}>{title}</h1>
            <p style={{ color: 'rgba(255,255,255,.7)', fontSize: 15 }}>Kołobrzeg, Mielno, Dźwirzyno i okolice Bałtyku</p>
          </div>
        </div>
        <OffersPageClient initialOffers={offers} initialTotal={data?.pagination?.total ?? 0} defaultType={property_type} defaultTransaction={transaction_type} agentId={agent_id} initialFilters={urlFilters} priorityFirst offersPage />
        {!agent_id && <AllOffersLinks filter={{ ...(property_type && { property_type }), ...(transaction_type && { transaction_type }) }} heading={offersAllLinksHeading(transaction_type)} />}
        {!agent_id && <PathChoice id="sciezki-oferty" />}
        {!agent_id && <RelatedLinks page="oferty" />}
      </main>
      <Footer office={office} />

      <SocialSidebar office={office} />
    </>
  )
}
