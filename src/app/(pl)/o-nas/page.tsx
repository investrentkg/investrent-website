// NAPRAWA (31.08, ta sama logika co juz istniejaca w page.tsx): ta
// strona byla w pelni statyczna, BEZ zadnego automatycznego odswiezania -
// jesli zapytanie serwera o opinie/statystyki w trakcie budowania akurat
// zawiedzie (przejsciowy problem sieciowy), strona zostaje "zamrozona"
// ze starymi/zapasowymi danymi AZ DO NASTEPNEGO WDROZENIA, bez
// mozliwosci samoczynnego naprawienia sie. ISR co 5 minut pozwala
// stronie sprobowac ponownie przy pierwszym realnym wejsciu po uplywie
// tego czasu, zamiast czekac na reczny redeploy.
export const revalidate = 300

import Nav from '@/components/Nav'
import Footer from '@/components/Footer'
import SocialSidebar from '@/components/SocialSidebar'
import Team from '@/components/Team'
import Reviews from '@/components/Reviews'
import { JsonLd } from '@/components/JsonLd'
import { serializeJsonLd } from '@/lib/jsonLd'
import Breadcrumb from '@/components/Breadcrumb'
import MapEmbed from '@/components/ConsentEmbed'
import { getTeamWithOfferCounts, getStats, getOffice, getPageContent } from '@/lib/api'
import { getVerifiedRating } from '@/lib/schemaRating'
import { fetchWithFailover } from '@/lib/upstreamFetch.js'
import { MapPin, Phone, Mail, Shield, Heart, TrendingUp, Users, CheckCircle } from 'lucide-react'
import type { Metadata } from 'next'
import { buildPageMeta } from '@/lib/buildPageMeta'

export const metadata: Metadata = {
  title: { absolute: 'Biuro nieruchomości InvestRent Kołobrzeg — poznaj zespół' },
  description: 'Poznaj zespół InvestRent: lokalne biuro nieruchomości w Kołobrzegu. Sprzedaż, kupno i wynajem nad morzem, 150+ transakcji, znamy rynek od środka.',
  // NAPRAWA (audyt SEO 31.07.2026, punkt 3): brak kanonicznego URL na calej stronie.
  alternates: { canonical: 'https://www.investrent.com.pl/o-nas' },
  ...buildPageMeta({ title: 'Biuro nieruchomości Kołobrzeg — zespół', description: 'Zespół biura nieruchomości InvestRent z Kołobrzegu: sprzedaż, kupno i wynajem nad morzem. Znamy lokalny rynek, 150+ transakcji.', path: '/o-nas' }),
}

const FALLBACK_OFFICE = { name: 'InvestRent Nieruchomości', logo_url: '/logo.png', address: 'ul. Ratuszowa 12/1 lok. 3, 78-100 Kołobrzeg', phone: '+48 731 554 341', email: 'biuro@investrent.com.pl', website: null, working_hours: null }

const VALUES = [
  { icon: Shield,     title: 'Przejrzysty proces', desc: 'Organizujemy i sprawdzamy komplet dokumentów nieruchomości. Na bieżąco mówimy Ci, na jakim jesteś etapie.' },
  { icon: Heart,      title: 'Zaangażowanie',  desc: 'Traktujemy każdego klienta indywidualnie. Nie znikamy po podpisaniu umowy.' },
  { icon: TrendingUp, title: 'Plan sprzedaży pod Twoją nieruchomość', desc: 'Czas sprzedaży zależy od nieruchomości, ceny i rynku. Pomagamy ustalić cenę i sposób pokazania oferty.' },
  { icon: Users,      title: 'Lokalność',      desc: 'Jesteśmy stąd. Znamy każdą ulicę, każdą lokalizację i każdą inwestycję.' },
]

export default async function ONasPage() {
  const [teamData, statsData, officeData, reviewsData, contentData] = await Promise.all([
    getTeamWithOfferCounts(), getStats(), getOffice(),
    fetchWithFailover('https://api.investrent.com.pl/api/public/google-reviews')
      .then(r => r.json()).catch(() => null),
    // NOWE (Daniel 03.08): edytowalna tresc z CRM - bezpieczny fallback do
    // dotychczasowego, zaszytego tekstu ponizej, jesli nikt nic nie
    // dostosowal. Patrz backend/src/routes/websiteContent.ts.
    getPageContent('o-nas'),
  ])
  const office = officeData ?? FALLBACK_OFFICE
  const trans = Math.max(statsData?.completed_transactions ?? 0, 150)
  const teamSize = statsData?.team_size ?? 6
  // NAPRAWA (31.08, ta sama poprawka co juz zastosowana w page.tsx
  // 17.07.2026): `reviewsData?.total ?? 55` zastepuje TYLKO null/undefined -
  // gdyby API zwrocilo poprawna odpowiedz z total:0 (Google chwilowo bez
  // danych), literalne 0 przechodziloby bez zmian. Ten sam bezpieczny
  // wzorzec ternary co juz dzialajacy gdzie indziej. Dodane tez
  // googleRating (wczesniej w ogole nie wyciagane na tej stronie), zeby
  // JsonLd ponizej mial prawdziwa, zywa ocene zamiast domyslnej.
  //
  // ZMIANA (03.10.2026): sztywne fallbacki 4.9/55 usuniete - gdy brak
  // wiarygodnych, swiezych danych (patrz schemaRating.ts), JSON-LD pomija
  // aggregateRating, a widoczne liczby sa ukrywane.
  const rating = getVerifiedRating(reviewsData)
  const cms: Record<string, string> = contentData?.blocks || {}

  return (
    <>
      <JsonLd office={office} rating={rating} />
      {/* SEO (23.10.2026): dane strukturalne Person dla zespołu (te same dane, które widać na stronie: imię i nazwisko, stanowisko, zdjęcie) */}
      {teamData?.data?.length ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd({ '@context': 'https://schema.org', '@graph': teamData.data.map((m: any) => ({ '@type': 'Person', name: m.full_name, ...(m.role_label ? { jobTitle: m.role_label } : {}), ...(m.avatar_url ? { image: m.avatar_url } : {}), worksFor: { '@type': 'RealEstateAgent', name: office.name, url: 'https://www.investrent.com.pl' } })) }) }} />
      ) : null}
      <Nav office={office} />
      <main>
        <div style={{ background: 'linear-gradient(135deg, #0d2a5c, #1a4fa0)', padding: '56px 0 48px' }}>
          <div className="container">
            <Breadcrumb light={true} crumbs={[{ label: 'Strona główna', href: '/' }, { label: 'O nas' }]} />
            <h1 style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 800, fontSize: 42, color: 'white', letterSpacing: '-1px', lineHeight: 1.1, marginBottom: 16 }}>
              {cms.intro_heading ? cms.intro_heading : <>Jesteśmy stąd.<br />Kołobrzeg to nasza specjalność.</>}
            </h1>
            <p style={{ color: 'rgba(255,255,255,.75)', fontSize: 16, maxWidth: 560, lineHeight: 1.8 }}>
              {cms.intro_paragraph || 'Invest Rent to biuro nieruchomości z Kołobrzegu z wieloletnim doświadczeniem na rynku nadmorskim. Łączymy lokalną wiedzę z profesjonalną obsługą.'}
            </p>
          </div>
        </div>

        <div style={{ background: 'white', padding: '40px 0', borderBottom: '1px solid #e5e7eb' }}>
          <div className="container">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12 }}>
              {[
                { val: `${trans}+`, label: 'Zrealizowanych transakcji' },
                ...(rating ? [{ val: `${rating.rating}/5`, label: 'Ocena klientów' }] : []),
                { val: `${teamSize}`, label: 'Ekspertów w zespole' },
                { val: 'Kołobrzeg', label: 'Siedziba biura' },
              ].map((st, i) => (
                <div key={i} style={{ textAlign: 'center', padding: '20px', minWidth: 0 }}>
                  <div style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 900, fontSize: 'clamp(20px, 6vw, 36px)', color: '#0d2a5c', marginBottom: 4, wordBreak: 'break-word' as const }}>{st.val}</div>
                  <div style={{ fontSize: 13, color: '#6b7280' }}>{st.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div style={{ padding: '56px 0', background: '#f8fafc' }}>
          <div className="container">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-16 items-center">
              <div>
                <h2 style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 800, fontSize: 32, color: '#0d2a5c', letterSpacing: '-.5px', marginBottom: 18, lineHeight: 1.2 }}>
                  Zbudowani na zaufaniu i lokalnej wiedzy
                </h2>
                <p style={{ fontSize: 14, color: '#6b7280', lineHeight: 1.8, marginBottom: 20 }}>
                  {cms.mission_text || 'Invest Rent Nieruchomości powstało z pasji do lokalnego rynku nadmorskiego i przekonania, że klienci zasługują na więcej niż standardową obsługę agencyjną. Specjalizujemy się w Kołobrzegu i całym Wybrzeżu Bałtyckim.'}
                </p>
                <div style={{ display: 'flex', flexDirection: 'column' as const, gap: 12 }}>
                  {['150+ transakcji w Kołobrzegu i okolicach','Ekspozycja na głównych portalach i nie tylko','Pomagamy Ci przy umowach: często przygotowujemy umowę przedwstępną, organizujemy dokumenty i sprawdzamy, czy jest ich komplet.',...(rating ? [`Ocena klientów: ${rating.rating}/5 na podstawie ${rating.total} opinii`] : [])].map(w => (
                    <div key={w} style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                      <CheckCircle size={16} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
                      <span style={{ fontSize: 14, color: '#374151' }}>{w}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {VALUES.map(v => {
                  const Icon = v.icon
                  return (
                    <div key={v.title} style={{ background: 'white', borderRadius: 14, padding: '22px', border: '1px solid #e5e7eb' }}>
                      <div style={{ width: 44, height: 44, background: 'rgba(26,79,160,.08)', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
                        <Icon size={20} color="#1a4fa0" />
                      </div>
                      <h3 style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 700, fontSize: 15, color: '#0d2a5c', marginBottom: 6 }}>{v.title}</h3>
                      <p style={{ fontSize: 12, color: '#6b7280', lineHeight: 1.7 }}>{v.desc}</p>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>

        <Team members={teamData?.data ?? []} />
        <Reviews initial={reviewsData?.ok ? { rating: rating?.rating ?? null, total: rating?.total ?? null, reviews: reviewsData.reviews } : null} />

        <div style={{ background: 'white', padding: '48px 0' }}>
          <div className="container">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
              <div>
                <h2 style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 800, fontSize: 28, color: '#0d2a5c', marginBottom: 20 }}>Odwiedź nasze biuro</h2>
                {[
                  { icon: MapPin, label: 'Adres',   val: 'ul. Ratuszowa 12/1 lok. 3, 78-100 Kołobrzeg' },
                  { icon: Phone,  label: 'Telefon', val: '+48 731 554 341' },
                  { icon: Mail,   label: 'Email',   val: 'biuro@investrent.com.pl' },
                ].map(c => {
                  const Icon = c.icon
                  return (
                    <div key={c.label} style={{ display: 'flex', gap: 14, marginBottom: 20 }}>
                      <div style={{ width: 44, height: 44, background: '#eff6ff', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <Icon size={18} color="#1a4fa0" />
                      </div>
                      <div>
                        <div style={{ fontSize: 10, fontWeight: 700, color: '#6b7280', letterSpacing: '.8px', textTransform: 'uppercase' as const, marginBottom: 3 }}>{c.label}</div>
                        <div style={{ fontSize: 15, fontWeight: 700, color: '#1a4fa0' }}>{c.val}</div>
                      </div>
                    </div>
                  )
                })}
              </div>
              {/* Click-to-load (25.09.2026): mapa Google laduje sie dopiero po kliknieciu (ConsentEmbed). */}
              <div style={{ borderRadius: 16, overflow: 'hidden', border: '1px solid #e5e7eb' }}>
                <MapEmbed query="Ratuszowa+12%2F1+lok.+3+Ko%C5%82obrzeg" zoom={18} height={280} title="InvestRent — lokalizacja biura" />
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer office={office} />

      <SocialSidebar office={office} />
    </>
  )
}
// redeploy podgladu
