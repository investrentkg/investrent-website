// Układ wyniku z prośbą o telefon (flaga NEXT_PUBLIC_WYCENA_PHONE_GATE): który wariant karty telefonu i czy widać ceny ofert.
import type { MarketCardView } from './marketCard'
import { buildResultModel } from './marketCardV4f.ts'
import { isKolobrzeg } from './valuation.ts'

/** ok = są dane transakcyjne (można obiecać przedział przez telefon); few = potwierdzone za mało w mieście domowym; unknown = nie wiemy (błąd, brak danych, inna miejscowość). */
export type GateSales = 'ok' | 'few' | 'unknown'

/** null = jeszcze ładujemy (karty telefonu nie pokazujemy). Obietnica tylko dla mieszkań w Kołobrzegu z co najmniej 15 transakcjami. */
export function gateSales(view: MarketCardView | null, areaM2: number | null, city: string): GateSales | null {
  if (!view) return null
  if (!isKolobrzeg(city) || view.kind === 'none') return 'unknown'
  if (view.transactionsGate) return view.transactionsGate === 'jest' ? 'ok' : view.transactionsGate === 'za_malo' ? 'few' : 'unknown'
  if (view.kind !== 'card' || !areaM2 || !(areaM2 > 0)) return 'unknown'
  if (view.v4) {
    if (view.v4.transactions.status === 'za_malo') return 'few'
    if (view.v4.transactions.status !== 'ok') return 'unknown'
    const kind = buildResultModel(view.v4, areaM2).tx.kind
    return kind === 'ok' ? 'ok' : kind === 'za_malo' ? 'few' : 'unknown'
  }
  const tx = view.transactions
  if (!tx) return 'unknown'
  if (tx.count < 15) return 'few'
  return tx.p25 != null && tx.p75 != null ? 'ok' : 'unknown'
}

/** Czy na ekranie widać ceny ofert (transakcji w tym układzie nie pokazujemy nigdy). */
export function gateShowsOffers(view: MarketCardView | null, areaM2: number | null): boolean {
  if (!view || view.kind !== 'card') return false
  if (view.v4 && areaM2 && areaM2 > 0) {
    const { offers } = buildResultModel(view.v4, areaM2)
    return offers?.kind === 'ok' || offers?.kind === 'za_malo'
  }
  return !!view.offers
}
