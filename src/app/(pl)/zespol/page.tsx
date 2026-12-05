// SZKIC (03.12.2026): strona "Zespół". NIE publikować bez zgody każdej osoby i akceptacji Daniela.
// noindex i brak w sitemap do czasu akceptacji. Dane wyłącznie z /api/public/team.
export const revalidate = 300

import Link from 'next/link'
import Image from 'next/image'
import type { Metadata } from 'next'
import Nav from '@/components/Nav'
import Footer from '@/components/Footer'
import Breadcrumb from '@/components/Breadcrumb'
import { getTeamWithOfferCounts, getOffice } from '@/lib/api'

export const metadata: Metadata = {
  title: 'Zespół biura w Kołobrzegu',
  robots: { index: false, follow: false },
}

const FALLBACK_OFFICE = { name: 'InvestRent Nieruchomości', logo_url: '/logo.png', address: 'ul. Ratuszowa 12/1 lok. 3, 78-100 Kołobrzeg', phone: '+48 731 554 341', email: 'biuro@investrent.com.pl', website: null, working_hours: null }

export default async function ZespolPage() {
  const [team, officeData] = await Promise.all([getTeamWithOfferCounts(), getOffice()])
  const office = officeData ?? FALLBACK_OFFICE
  return (
    <>
      <Nav office={office} />
      <main>
        <div className="container" style={{ padding: '40px 0 56px' }}>
          <Breadcrumb light={false} crumbs={[{ label: 'Strona główna', href: '/' }, { label: 'Zespół' }]} />
          <h1 style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 800, fontSize: 32, color: '#0d2a5c', marginBottom: 24 }}>Zespół</h1>
          <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20 }}>
            {(team?.data ?? []).map(m => (
              <li key={m.id}>
                <Link href={`/zespol/${m.id}`} style={{ textDecoration: 'none', color: '#0d2a5c' }}>
                  {m.avatar_url && <Image src={m.avatar_url} alt={m.full_name} width={220} height={220} style={{ objectFit: 'cover', borderRadius: 14 }} />}
                  <h2 style={{ fontSize: 17, fontWeight: 700, marginTop: 10 }}>{m.full_name}</h2>
                  <p style={{ fontSize: 13, color: '#6b7280' }}>{m.role_label}</p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </main>
      <Footer office={office} />
    </>
  )
}
