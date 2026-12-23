import { BLOCK_KUPUJACY, BLOCK_SPRZEDAJACY, SOURCE_LINE1, SOURCE_LINE2, SCOPE_NOTE, REPORT_PATH } from '@/content/rynekCen'

// Sekcja o cenach transakcyjnych w Kołobrzegu (jedno źródło liczb: content/rynekCen.ts).
// Używana na /mieszkania-na-sprzedaz-kolobrzeg (kupujący) i /sprzedaz (sprzedający). FAQ idzie do wspólnej listy FAQ strony.
export default function CenyRynkuBlock({ variant }: { variant: 'kupujacy' | 'sprzedajacy' }) {
  const b = variant === 'kupujacy' ? BLOCK_KUPUJACY : BLOCK_SPRZEDAJACY
  return (
    <section style={{ marginBottom: 32 }} aria-labelledby={`ceny-${variant}`}>
      <h2 id={`ceny-${variant}`} style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 800, fontSize: 22, color: '#0d2a5c', marginBottom: 12 }}>{b.heading}</h2>
      {b.paragraphs.map(t => <p key={t} style={{ fontSize: 15, color: '#374151', lineHeight: 1.8, marginBottom: 12 }}>{t}</p>)}
      <p style={{ fontSize: 15, color: '#374151', lineHeight: 1.8, marginBottom: 12 }}>
        Pełne zestawienie lat 2017–2026 znajdziesz w <a href={REPORT_PATH} style={{ color: '#1a4fa0', fontWeight: 600 }}>raporcie cen mieszkań w Kołobrzegu</a>.
      </p>
      <p style={{ fontSize: 12.5, color: '#6b7280', lineHeight: 1.7 }}>{SOURCE_LINE1} {SOURCE_LINE2} {SCOPE_NOTE}</p>
    </section>
  )
}
