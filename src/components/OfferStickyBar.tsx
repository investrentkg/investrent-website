import { Phone, Mail } from 'lucide-react'
import { pickOfferContactPhone } from '@/lib/phone'

// Przyklejony pasek kontaktu na stronie oferty, tylko telefon (<= 768 px, CSS .offer-sticky w globals.css).
// Na telefonie formularz i numer opiekuna sa dopiero pod opisem i mapa, pasek daje do nich skrot.
// - "Zadzwoń": zwykly link tel: (numer opiekuna, a bez niego numer biura). Klik liczy globalny TelClickTracker
//   (phone_click, placement tel_<sciezka>), wiec bez wlasnego onClick i bez nowych zdarzen.
// - "Zapytaj o ofertę": kotwica do istniejacego formularza (#zapytaj-o-oferte w OfferDetailClient), bez JS.
// Baner zgod i czat: patrz komentarz przy .offer-sticky w globals.css. Komponent serwerowy, bez stanu.
export const OFFER_INQUIRY_ANCHOR = 'zapytaj-o-oferte'

export default function OfferStickyBar({ agentPhone, officePhone }: { agentPhone?: string | null; officePhone?: string | null }) {
  const phone = pickOfferContactPhone(agentPhone, officePhone)
  return (
    <>
      {/* Miejsce na pasek pod stopka, zeby nie zaslanial jej konca (widoczne tylko razem z paskiem). */}
      <div className="offer-sticky-spacer" aria-hidden="true" />
      <nav className="offer-sticky" aria-label="Kontakt w sprawie oferty">
        {phone && (
          <a className="offer-sticky-btn offer-sticky-call" href={phone.href} aria-label={`Zadzwoń: ${phone.display}`}>
            <Phone size={18} aria-hidden="true" /> Zadzwoń
          </a>
        )}
        <a className="offer-sticky-btn offer-sticky-ask" href={`#${OFFER_INQUIRY_ANCHOR}`}>
          <Mail size={18} aria-hidden="true" /> Zapytaj o ofertę
        </a>
      </nav>
    </>
  )
}
