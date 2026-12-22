// Napis na okładce rolki (cena z oferty albo „Sprzedane") i znak odtwarzania. Wspólne dla galerii oferty i paska na /sprzedaz.
// Krój ceny to podzbiór znaków (2 KB, globals.css), pobierany tylko tam, gdzie okładka jest na stronie.
export function RolkaNapis({ cena, sprzedana = false }: { cena?: string; sprzedana?: boolean }) {
  if (sprzedana) return <span className="rk-napis">Sprzedane</span>
  return cena ? <span className="rk-napis">{cena}<sup>zł</sup></span> : null
}

export function ZnakPlay({ size }: { size: number }) {
  return (
    <span className="rk-play" aria-hidden="true">
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.53.85l12-7.5a1 1 0 0 0 0-1.7l-12-7.5A1 1 0 0 0 7 4.5Z" /></svg>
    </span>
  )
}
