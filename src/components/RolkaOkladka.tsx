// Napis na okładce rolki (cena z oferty albo „Sprzedane") i znak odtwarzania. Wspólne dla galerii oferty i paska na /sprzedaz.
// Krój ceny to podzbiór znaków (2 KB, globals.css), pobierany tylko tam, gdzie okładka jest na stronie.
// Tysiące rozdzielone jawnym odstępem (.rk-sp), bo odstęp ze spacji nierozdzielającej zależy od kroju i słowa-odstępu i potrafił zniknąć („699000").
export function RolkaNapis({ cena, sprzedana = false, wynajem = false }: { cena?: string; sprzedana?: boolean; wynajem?: boolean }) {
  if (sprzedana) return <span className="rk-napis">Sprzedane</span>
  if (!cena) return null
  const grupy = cena.split('\u00a0')
  return (
    <span className="rk-napis">
      {grupy.map((g, i) => <span key={i}>{i > 0 && <span className="rk-sp" />}{g}</span>)}
      <sup>{wynajem ? 'zł/mies.' : 'zł'}</sup>
    </span>
  )
}

export function ZnakPlay({ size }: { size: number }) {
  return (
    <span className="rk-play" aria-hidden="true">
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.53.85l12-7.5a1 1 0 0 0 0-1.7l-12-7.5A1 1 0 0 0 7 4.5Z" /></svg>
    </span>
  )
}
