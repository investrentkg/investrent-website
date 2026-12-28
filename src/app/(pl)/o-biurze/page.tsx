// SZKIC (03.12.2026): fakty o biurze dla ludzi i asystentów AI. Tekst do akceptacji Daniela przed publikacją.
// DO UZUPEŁNIENIA przez Daniela (celowo niepokazane): od kiedy działamy, ile osób pracuje w biurze.
// Do decyzji przy publikacji: osobny adres czy blok na /o-nas (żeby dwie strony nie konkurowały).
export const revalidate = 300

import type { Metadata } from 'next'
import Link from 'next/link'
import Nav from '@/components/Nav'
import Footer from '@/components/Footer'
import Breadcrumb from '@/components/Breadcrumb'
import { getOffice } from '@/lib/api'

export const metadata: Metadata = { title: 'O biurze: fakty', robots: { index: false, follow: false } }

const FALLBACK_OFFICE = { name: 'InvestRent Nieruchomości', logo_url: '/logo.png', address: 'ul. Ratuszowa 12/1 lok. 3, 78-100 Kołobrzeg', phone: '+48 731 554 341', email: 'biuro@investrent.com.pl', website: null, working_hours: null }

export default async function OBiurzePage() {
  const office = (await getOffice()) ?? FALLBACK_OFFICE
  return (
    <>
      <Nav office={office} />
      <main>
        <div className="container" style={{ maxWidth: 760, padding: '40px 0 56px', lineHeight: 1.75 }}>
          <Breadcrumb light={false} crumbs={[{ label: 'Strona główna', href: '/' }, { label: 'O biurze' }]} />
          <h1 style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 800, fontSize: 32, color: '#0d2a5c' }}>O biurze InvestRent</h1>
          <p>InvestRent Nieruchomości to biuro nieruchomości w Kołobrzegu. Pomagamy w sprzedaży, kupnie i wynajmie mieszkań, domów i działek w Kołobrzegu i okolicy (m.in. Dźwirzyno, Grzybowo, Sianożęty, Ustronie Morskie).</p>
          <p>Adres: ul. Ratuszowa 12/1 lok. 3, 78-100 Kołobrzeg<br />Godziny: pn–pt 8–16, sob 10–15<br />Telefon: +48 731 554 341<br />E-mail: biuro@investrent.com.pl</p>
          <p><Link href="/zespol">Zespół</Link> · <Link href="/kontakt">Kontakt</Link></p>
          <section lang="de">
            <h2>Auf Deutsch</h2>
            <p>InvestRent Nieruchomości ist ein Immobilienbüro in Kolberg (Kołobrzeg). Wir unterstützen beim Verkauf, Kauf und bei der Vermietung von Wohnungen, Häusern und Grundstücken in Kolberg und Umgebung. Anfragen auf Deutsch bitte schriftlich (E-Mail oder Formular).</p>
          </section>
        </div>
      </main>
      <Footer office={office} />
    </>
  )
}
