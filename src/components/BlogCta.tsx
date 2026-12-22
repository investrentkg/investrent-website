// Przyciski pod treścią wpisu bloga (/blog/[slug]): wycena i kontakt.
// Etykiety jak w istniejących CTA witryny (np. „Skontaktuj się” w /oferty), kolory ze zmiennych
// :root w globals.css. Komponent serwerowy, zwykłe linki - bez skryptów i bez zdarzeń analitycznych
// (src/lib/track.ts obejmuje tylko zdarzenia kontaktu: telefon, WhatsApp, czat).
const btn = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: 'white',
  fontWeight: 700,
  fontSize: 15,
  padding: '12px 24px',
  borderRadius: 10,
  textDecoration: 'none',
} as const

export default function BlogCta() {
  return (
    <nav aria-label="Wycena i kontakt" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 40, paddingTop: 28, borderTop: '1px solid #e5e7eb' }}>
      <a href="/wycena" style={{ ...btn, background: 'var(--gold)' }}>Sprawdź wycenę nieruchomości</a>
      <a href="/kontakt" style={{ ...btn, background: 'var(--blue)' }}>Skontaktuj się</a>
    </nav>
  )
}
