import Nav from '@/components/Nav'
import Footer from '@/components/Footer'
import SocialSidebar from '@/components/SocialSidebar'
import Contact from '@/components/Contact'
import Breadcrumb from '@/components/Breadcrumb'
import { JsonLd } from '@/components/JsonLd'
import { getOffice } from '@/lib/api'
import { getVerifiedRating } from '@/lib/schemaRating'
import type { Metadata } from 'next'
import { buildPageMeta } from '@/lib/buildPageMeta'
import { fetchWithFailover } from '@/lib/upstreamFetch.js'

// ZMIANA (04.10.2026): fetch opinii bez opcji = force-cache - strona mogla zamarznac do
// kolejnego deployu, a swiezosc oceny (getVerifiedRating) liczy sie tylko w momencie
// renderu. ISR co 5 minut (tak jak /, /o-nas), zeby stara ocena znikala z JSON-LD sama.
export const revalidate = 300

export const metadata: Metadata = {
  title: { absolute: 'Kontakt: biuro nieruchomości InvestRent Kołobrzeg' },
  description: 'Zadzwoń lub odwiedź biuro InvestRent: ul. Ratuszowa 12/1 lok. 3, Kołobrzeg. Pn–pt 8–16, sob 10–15. Tel. +48 731 554 341. Odpowiadamy w ciągu 24 godzin.',
  // NAPRAWA (audyt SEO 31.07.2026, punkt 3): brak kanonicznego URL na calej stronie.
  alternates: { canonical: 'https://www.investrent.com.pl/kontakt' },
  ...buildPageMeta({ title: 'Kontakt — biuro nieruchomości Kołobrzeg', description: 'Biuro nieruchomości InvestRent, ul. Ratuszowa 12/1, Kołobrzeg. Pn–pt 8–16, sob 10–15. Odpowiadamy w ciągu 24 godzin. Tel: +48 731 554 341', path: '/kontakt' }),
}

const FALLBACK_OFFICE = { name: 'InvestRent Nieruchomości', logo_url: '/logo.png', address: 'ul. Ratuszowa 12/1 lok. 3, 78-100 Kołobrzeg', phone: '+48 731 554 341', email: 'biuro@investrent.com.pl', website: null, working_hours: null }

export default async function KontaktPage() {
  // NAPRAWA (audyt SEO 09.09.2026, punkt P0): /kontakt - najwazniejsza
  // strona dla lokalnego SEO, ma pelny NAP w tresci - nie mialo ZADNYCH
  // danych strukturalnych (0 skryptow JSON-LD). Ten sam wzorzec co
  // /o-nas i strona glowna (patrz JsonLd.tsx), zeby Google mogl powiazac
  // te strone z wizytowka Google Business Profile.
  const [officeData, reviewsData] = await Promise.all([
    getOffice(),
    fetchWithFailover('https://api.investrent.com.pl/api/public/google-reviews')
      .then(r => r.json()).catch(() => null),
  ])
  const office = officeData ?? FALLBACK_OFFICE
  // ZMIANA (03.10.2026): bez sztywnych fallbackow 4.9/55 - patrz schemaRating.ts.
  const rating = getVerifiedRating(reviewsData)
  return (
    <>
      <JsonLd office={office} rating={rating} />
      <Nav office={office} />
      <main>
        <div style={{ background: 'linear-gradient(135deg, #0d2a5c, #1a4fa0)', padding: '40px 0 32px' }}>
          <div className="container">
            <Breadcrumb light={true} crumbs={[{ label: 'Strona główna', href: '/' }, { label: 'Kontakt' }]} />
            <h1 style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 800, fontSize: 38, color: 'white', letterSpacing: '-1px', marginBottom: 8 }}>
              Skontaktuj się z nami
            </h1>
            <p style={{ color: 'rgba(255,255,255,.7)', fontSize: 15 }}>Odpowiadamy jak najszybciej, nie później niż w ciągu 24 godzin</p>
            {rating && (
              <p style={{ color: 'rgba(255,255,255,.85)', fontSize: 14, marginTop: 8 }}>
                Ocena w Google: {String(rating.rating).replace('.', ',')} / 5 ({rating.total} opinii)
              </p>
            )}
          </div>
        </div>
        <div className="kontakt-page"><Contact office={office} /></div>
      </main>
      <Footer office={office} />

      <SocialSidebar office={office} />
    </>
  )
}
