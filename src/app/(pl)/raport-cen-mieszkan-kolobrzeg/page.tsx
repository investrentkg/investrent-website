import type { Metadata } from 'next'
import Nav from '@/components/Nav'
import Footer from '@/components/Footer'
import SocialSidebar from '@/components/SocialSidebar'
import Breadcrumb from '@/components/Breadcrumb'
import { serializeJsonLd } from '@/lib/jsonLd'
import { getOffice } from '@/lib/api'
import { buildPageMeta } from '@/lib/buildPageMeta'
import {
  REPORT, REPORT_PATH, YEARLY, LAST12, PREV12, LAST12_PIERWOTNY, nf, growthPct,
  SOURCE_LINE1, SOURCE_LINE2, SCOPE_NOTE, STAN_DO_KROTKO, REPORT_DATE_PUBLISHED, REPORT_DATE_MODIFIED,
} from '@/content/rynekCen'

export const revalidate = 86400

const BASE = 'https://www.investrent.com.pl'
const FALLBACK_OFFICE = { name: 'InvestRent Nieruchomości', logo_url: '/logo.png', address: 'ul. Ratuszowa 12/1 lok. 3, 78-100 Kołobrzeg', phone: '+48 731 554 341', email: 'biuro@investrent.com.pl', website: null, working_hours: null }
const link = { color: '#1a4fa0', fontWeight: 600 }
const h2 = { fontFamily: 'var(--font-montserrat)', fontWeight: 800, fontSize: 22, color: '#0d2a5c', marginBottom: 12 } as const
const p = { fontSize: 15, color: '#374151', lineHeight: 1.8, marginBottom: 12 } as const
// Cienie na krawedziach pokazuja, ze tabele mozna przewinac w bok (telefon).
const scrollBox = { overflowX: 'auto', background: 'linear-gradient(to right, #fff 30%, rgba(255,255,255,0)) 0 0 / 40px 100% no-repeat local, linear-gradient(to left, #fff 30%, rgba(255,255,255,0)) 100% 0 / 40px 100% no-repeat local, radial-gradient(farthest-side at 0 50%, rgba(13,42,92,.22), rgba(13,42,92,0)) 0 0 / 14px 100% no-repeat scroll, radial-gradient(farthest-side at 100% 50%, rgba(13,42,92,.22), rgba(13,42,92,0)) 100% 0 / 14px 100% no-repeat scroll' } as const
const th = { padding: '8px 10px', textAlign: 'right', background: '#eef3fb', color: '#0d2a5c', border: '1px solid #e5e7eb', fontSize: 13 } as const
const td = { padding: '7px 10px', textAlign: 'right', border: '1px solid #e5e7eb', fontSize: 13.5, color: '#374151' } as const

export const metadata: Metadata = {
  title: { absolute: REPORT.title + ' | InvestRent' },
  description: REPORT.description,
  alternates: { canonical: BASE + REPORT_PATH },
  ...buildPageMeta({ title: REPORT.title + ' | InvestRent', description: REPORT.description, path: REPORT_PATH }),
}

function Chart() {
  // Czcionka 24 w viewBox 640: przy kontenerze 326 px (telefon 390) to ok. 12,2 px.
  const W = 640, H = 370, L = 104, R = 40, T = 60, B = 48, mn = 4000, mx = 12000
  const X = (i: number) => L + (i * (W - L - R)) / (YEARLY.length - 1)
  const Y = (v: number) => T + ((mx - v) * (H - T - B)) / (mx - mn)
  const line = (key: 'wtorny' | 'pierwotny') => YEARLY.map((r, i) => `${X(i).toFixed(0)},${Y(r[key]).toFixed(0)}`).join(' ')
  const labelIdx = YEARLY.map((_, i) => i).filter(i => i % 3 === 0 || i === YEARLY.length - 1)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Mediana ceny za metr kwadratowy mieszkań w Kołobrzegu w latach 2017–2026, rynek wtórny i pierwotny" style={{ maxWidth: 640 }} fontFamily="inherit" fontSize={24}>
      {[4000, 6000, 8000, 10000, 12000].map(v => (
        <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke="#e5e7eb" /><text x={L - 10} y={Y(v) + 8} textAnchor="end" fill="#4b5563">{v / 1000} tys.</text></g>
      ))}
      {labelIdx.map(i => <text key={YEARLY[i].year} x={X(i)} y={H - 12} textAnchor={i === YEARLY.length - 1 ? 'end' : i === 0 ? 'start' : 'middle'} fill="#4b5563">{YEARLY[i].year}</text>)}
      <polyline fill="none" stroke="#5b6f99" strokeWidth={3} strokeDasharray="7 5" points={line('pierwotny')} />
      <polyline fill="none" stroke="#0d2a5c" strokeWidth={3.5} points={line('wtorny')} />
      {YEARLY.map((r, i) => <g key={r.year}><circle cx={X(i)} cy={Y(r.pierwotny)} r={4} fill="#5b6f99" /><circle cx={X(i)} cy={Y(r.wtorny)} r={4.5} fill="#0d2a5c" /></g>)}
      <line x1={L} x2={L + 28} y1={22} y2={22} stroke="#0d2a5c" strokeWidth={3.5} /><text x={L + 36} y={30} fill="#0d2a5c" fontWeight={700}>rynek wtórny</text>
      <line x1={L + 230} x2={L + 258} y1={22} y2={22} stroke="#5b6f99" strokeWidth={3} strokeDasharray="7 5" /><text x={L + 266} y={30} fill="#3f4f73" fontWeight={700}>rynek pierwotny</text>
    </svg>
  )
}

export default async function Page() {
  const office = (await getOffice()) ?? FALLBACK_OFFICE
  const url = BASE + REPORT_PATH
  const ld: object[] = [
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Strona główna', item: BASE },
      { '@type': 'ListItem', position: 2, name: 'Raport cen mieszkań w Kołobrzegu', item: url },
    ] },
    { '@context': 'https://schema.org', '@type': 'Article', headline: REPORT.h1, image: BASE + '/logo.png', description: REPORT.description, url, mainEntityOfPage: url,
      datePublished: REPORT_DATE_PUBLISHED, dateModified: REPORT_DATE_MODIFIED, inLanguage: 'pl-PL',
      author: { '@type': 'Organization', name: 'InvestRent Nieruchomości', url: BASE }, publisher: { '@type': 'Organization', name: 'InvestRent Nieruchomości', url: BASE } },
  ]
  return (
    <>
      <Nav office={office} />
      <main>
        <div style={{ background: 'linear-gradient(135deg, #0d2a5c, #1a4fa0)', padding: '56px 0 48px' }}>
          <div className="container">
            <Breadcrumb light={true} crumbs={[{ label: 'Strona główna', href: '/' }, { label: 'Raport cen mieszkań' }]} />
            <h1 style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 800, fontSize: 36, color: 'white', letterSpacing: '-1px', lineHeight: 1.15, marginBottom: 16 }}>{REPORT.h1}</h1>
            <p style={{ color: 'rgba(255,255,255,.9)', fontSize: 17, maxWidth: 700, lineHeight: 1.7, fontWeight: 600 }}>{REPORT.lead}</p>
          </div>
        </div>
        <div style={{ padding: '48px 0 24px', background: 'white' }}>
          <div className="container" style={{ maxWidth: 760 }}>
            <p style={p}>{REPORT.intro}</p>

            <section style={{ margin: '28px 0' }}>
              <h2 style={h2}>Mediana ceny za m², 2017–2026</h2>
              <Chart />
              <p style={{ fontSize: 12.5, color: '#6b7280', marginTop: 6 }}>Rok 2026: dane do {STAN_DO_KROTKO}.</p>
              <div style={{ ...scrollBox, marginTop: 12 }}>
                <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: 520 }}>
                  <caption style={{ position: 'absolute', left: -9999 }}>Mediana ceny za m² mieszkań w Kołobrzegu, lata 2017–2026</caption>
                  <thead><tr><th scope="col" style={{ ...th, textAlign: 'left' }}>Rok</th><th scope="col" style={th}>Rynek wtórny (zł/m²)</th><th scope="col" style={th}>Transakcje użyte do mediany</th><th scope="col" style={th}>Rynek pierwotny (zł/m²)</th><th scope="col" style={th}>Transakcje użyte do mediany</th></tr></thead>
                  <tbody>
                    {YEARLY.map(r => (
                      <tr key={r.year}>
                        <td style={{ ...td, textAlign: 'left', whiteSpace: 'nowrap' }}>{r.year === 2026 ? `2026 (do ${STAN_DO_KROTKO})` : r.year}</td>
                        <td style={td}>{nf(r.wtorny)}</td><td style={td}>{r.wtornyN}</td><td style={td}>{nf(r.pierwotny)}</td><td style={td}>{r.pierwotnyN}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p style={{ fontSize: 12.5, color: '#6b7280', lineHeight: 1.7, marginTop: 8 }}>Rynek pierwotny w 2026 r. ma mniejszą liczbę transakcji w medianie, więc ten wynik może się jeszcze zmienić.</p>
            </section>

            <section style={{ margin: '28px 0' }}>
              <h2 style={h2}>Ostatnie 12 miesięcy i rok wcześniej (rynek wtórny)</h2>
              <div style={scrollBox}>
                <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: 480 }}>
                  <caption style={{ position: 'absolute', left: -9999 }}>Ostatnie 12 miesięcy i rok wcześniej, rynek wtórny</caption>
                  <thead><tr><th scope="col" style={{ ...th, textAlign: 'left' }}>Okres</th><th scope="col" style={th}>Mediana (zł/m²)</th><th scope="col" style={th}>Transakcje użyte do mediany</th><th scope="col" style={th}>Odnotowane transakcje</th></tr></thead>
                  <tbody>
                    <tr><td style={{ ...td, textAlign: 'left' }}>{LAST12.period}</td><td style={td}>{nf(LAST12.median)}</td><td style={td}>{LAST12.nMedian}</td><td style={td}>{LAST12.registered}</td></tr>
                    <tr><td style={{ ...td, textAlign: 'left' }}>{PREV12.period}</td><td style={td}>{nf(PREV12.median)}</td><td style={td}>{PREV12.nMedian}</td><td style={td}>{PREV12.registered}</td></tr>
                  </tbody>
                </table>
              </div>
              <p style={{ ...p, marginTop: 10 }}>Mediana jest na podobnym poziomie, a transakcji odnotowano ok. {growthPct()}% więcej. Średnia powierzchnia mieszkań na rynku wtórnym w ostatnich 12 miesiącach to {LAST12.avgArea} m². Na rynku pierwotnym w tym samym okresie mediana wyniosła {nf(LAST12_PIERWOTNY.median)} zł/m² ({LAST12_PIERWOTNY.registered} transakcji, {LAST12_PIERWOTNY.nMedian} w medianie).</p>
            </section>

            <section style={{ margin: '28px 0' }}>
              <h2 style={h2}>Jak czytamy dane</h2>
              <ul style={{ paddingLeft: 20, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {REPORT.howToRead.map(t => <li key={t} style={{ fontSize: 15, color: '#374151', lineHeight: 1.7 }}>{t}</li>)}
              </ul>
            </section>

            <section style={{ margin: '28px 0' }}>
              <h2 style={h2}>Co to znaczy dla kupującego</h2>
              <p style={p}>{REPORT.buyer} Zobacz <a href="/mieszkania-na-sprzedaz-kolobrzeg" style={link}>aktualne mieszkania na sprzedaż w Kołobrzegu</a>.</p>
              <h2 style={h2}>Co to znaczy dla sprzedającego</h2>
              <p style={p}>{REPORT.seller} Jak pracujemy przy <a href="/sprzedaz" style={link}>sprzedaży mieszkania w Kołobrzegu</a>, opisujemy na osobnej stronie.</p>
            </section>

            <section style={{ margin: '28px 0' }}>
              <h2 style={h2}>Kontakt dla mediów</h2>
              <p style={p}>{REPORT.contact}</p>
            </section>

            <p style={{ fontSize: 12.5, color: '#6b7280', lineHeight: 1.7, borderTop: '1px solid #e5e7eb', paddingTop: 14 }}>
              {SOURCE_LINE1} {SOURCE_LINE2} {SCOPE_NOTE}
            </p>
          </div>
        </div>
        {ld.map((o, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(o) }} />)}
      </main>
      <Footer office={office} />
      <SocialSidebar office={office} />
    </>
  )
}
