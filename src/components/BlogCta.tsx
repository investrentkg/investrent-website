// Przyciski pod treścią wpisu bloga (/blog/[slug]): wycena i kontakt.
// Etykiety jak w istniejących CTA witryny (np. „Skontaktuj się” w /oferty), kolory ze zmiennych
// :root w globals.css. Komponent serwerowy, zwykłe linki - bez skryptów i bez zdarzeń analitycznych
// (src/lib/track.ts obejmuje tylko zdarzenia kontaktu: telefon, WhatsApp, czat).
// Na zlotym tle tekst granatowy (--navy): bialy na #f5a623 nie spelnia kontrastu WCAG AA.
const btn = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontWeight: 700,
  fontSize: 15,
  padding: '12px 24px',
  borderRadius: 10,
  textDecoration: 'none',
} as const

export default function BlogCta() {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 40, paddingTop: 28, borderTop: '1px solid #e5e7eb' }}>
      <a href="/wycena" style={{ ...btn, background: 'var(--gold)', color: 'var(--navy)' }}>Sprawdź wycenę nieruchomości</a>
      <a href="/kontakt" style={{ ...btn, background: 'var(--blue)', color: 'white' }}>Skontaktuj się</a>
    </div>
  )
}
