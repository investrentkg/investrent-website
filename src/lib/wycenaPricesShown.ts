// Czy na ekranie wyniku /wycena faktycznie widac ceny (steruje dopiskiem "Pokazane wczesniej ceny dotycza mieszkan...").
import type { MarketCardView } from './marketCard'
import { summarizeMarketCardV4 } from './marketCardV4.ts'
import { buildResultModel } from './marketCardV4f.ts'

/** Czy karta rynku w ukladzie v4 (v4f, wynik_v2, v4) renderuje jakakolwiek kwote. Ladowanie, blad i brak danych = false. */
export function marketCardShowsPrices(view: MarketCardView | null, areaM2: number | null, v4f: boolean): boolean {
  if (!view || !areaM2 || !(areaM2 > 0)) return false
  if (v4f && view.kind === 'card' && view.v4) {
    const { tx, offers } = buildResultModel(view.v4, areaM2)
    return tx.kind === 'ok' || offers?.kind === 'ok' || offers?.kind === 'za_malo'
  }
  const s = summarizeMarketCardV4(view, areaM2)
  return !!(s.transactions || s.offers)
}

/** Poza ukladem v4 przedzial jest zawsze w karcie wyniku; w v4 ceny daje tylko blok oceny AI albo karta rynku. */
export function resultShowsPrices(s: { outcomeKind: string | undefined; layoutV4: boolean; aiShown: boolean; cardShowsPrices: boolean }): boolean {
  return s.outcomeKind === 'range' && (!s.layoutV4 || s.aiShown || s.cardShowsPrices)
}
