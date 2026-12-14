// SZKIC (03.12.2026): strona jednej osoby. NIE publikować bez zgody tej osoby i akceptacji Daniela.
// Opis i specjalizacja pochodzą z CRM (dziś puste) - nic nie dopisujemy za osobę.
// Przed publikacją: trwały adres (np. imię-nazwisko) zamiast identyfikatora, obszar działania, noindex do zdjęcia.
export const revalidate = 300

import Link from 'next/link'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import Nav from '@/components/Nav'
import Footer from '@/components/Footer'
import Breadcrumb from '@/components/Breadcrumb'
import { getTeamWithOfferCounts, getOffice } from '@/lib/api'

export async function generateStaticParams() {
  return []
}

export const metadata: Metadata = { title: 'Zespół biura w Kołobrzegu', robots: { index: false, follow: false } }

const FALLBACK_OFFICE = { name: 'InvestRent Nieruchomości', logo_url: '/logo.png', address: 'ul. Ratuszowa 12/1 lok. 3, 78-100 Kołobrzeg', phone: '+48 731 554 341', email: 'biuro@investrent.com.pl', website: null, working_hours: null }

export default async function OsobaPage({ params }: { params: { id: string } }) {
  const [team, officeData] = await Promise.all([getTeamWithOfferCounts(), getOffice()])
  const m = team?.data?.find(x => x.id === params.id)
  if (!m) notFound()
  const office = officeData ?? FALLBACK_OFFICE
  return (
    <>
      <Nav office={office} />
      <main>
        <div className="container" style={{ maxWidth: 760, padding: '40px 0 56px' }}>
          <Breadcrumb light={false} crumbs={[{ label: 'Strona główna', href: '/' }, { label: 'Zespół', href: '/zespol' }, { label: m.full_name }]} />
          {m.avatar_url && <Image src={m.avatar_url} alt={m.full_name} width={280} height={280} style={{ objectFit: 'cover', borderRadius: 14 }} />}
          <h1 style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 800, fontSize: 32, color: '#0d2a5c', marginTop: 16 }}>{m.full_name}</h1>
          <p style={{ color: '#6b7280' }}>{m.role_label}</p>
          {m.specialization && <p>Specjalizacja: {m.specialization}</p>}
          {m.bio && <p style={{ lineHeight: 1.75 }}>{m.bio}</p>}
          {!!m.offer_count && <p><Link href={`/oferty?agent_id=${m.id}`}>Oferty: {m.offer_count}</Link></p>}
        </div>
      </main>
      <Footer office={office} />
    </>
  )
}
