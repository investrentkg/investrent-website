// Identyfikatory strumieni GA4: główny (NEXT_PUBLIC_GA_MEASUREMENT_ID, z niego ładowany jest gtag.js - niesie cel Ads)
// i opcjonalny drugi (NEXT_PUBLIC_GA_SECONDARY_ID, np. usługa czytana przez licznik wejść w CRM). Zgoda: ta sama kategoria Analityczne.
export function gaMeasurementIds(primary: string, secondary?: string | null): string[] {
  const main = primary.trim()
  const extra = (secondary || '').trim()
  // Format G-XXXX: wartość trafia do skryptu inline; błędna albo powtórzona jest pomijana.
  return /^G-[A-Z0-9]+$/.test(extra) && extra !== main ? [main, extra] : [main]
}
