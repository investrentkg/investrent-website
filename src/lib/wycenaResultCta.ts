// Przycisk kontaktu pod przedzialem ceny i przyklejony pasek dla wyniku v4f (flaga NEXT_PUBLIC_WYCENA_RESULT_CTA, domyslnie OFF).
// Czyste funkcje, zeby warunki dalo sie przetestowac bez przegladarki. Bez danych osobowych i bez cookies.

export type StickyInput = {
  /** Flaga NEXT_PUBLIC_WYCENA_RESULT_CTA. */
  ctaOn: boolean
  v2Active: boolean
  available: boolean
  cardKind: 'card' | 'nodata' | 'none' | 'v4f' | null
  phase: 'form' | 'loading' | 'after'
  hasOutcome: boolean
  armed: boolean
  leadInView: boolean
  ctaInView: boolean
  leadDone: boolean
}

/**
 * Czy pokazac przyklejony pasek kontaktu.
 * Flaga OFF: dotychczasowe zachowanie (pasek wylaczony dla v4f i dla wyniku v2).
 * Flaga ON: dla v4f pasek jest aktywny (v2Active nie ma tu znaczenia, bo v4f zastepuje uklad v2); dla pozostalych wynikow bez zmian.
 * W obu przypadkach pasek chowa sie, gdy formularz kontaktu albo przycisk pod przedzialem jest w polu widzenia lub formularz wyslano.
 */
export function showStickyBar(s: StickyInput): boolean {
  const layoutOk = s.cardKind === 'v4f' ? s.ctaOn : !s.v2Active
  return layoutOk && s.available && s.phase === 'after' && s.hasOutcome && s.armed && !s.leadInView && !s.ctaInView && !s.leadDone
}

/** Przycisk pod przedzialem: rodzic podaje handler wylacznie przy fladze ON (OFF = brak handlera = brak przycisku); nie gdy formularz stoi juz bezposrednio pod kaflami (ctaFirst). */
export function showResultCtaButton(hasHandler: boolean, ctaFirst: boolean): boolean {
  return hasHandler && !ctaFirst
}

/**
 * Margines obserwatora formularza. Domyslnie dolne 35% ekranu nie liczy sie jako "widoczny formularz" (dotychczasowe zachowanie).
 * Dla v4f przy fladze ON: zero marginesu, czyli pasek znika, gdy tylko jakakolwiek czesc formularza jest na ekranie
 * (pasek nigdy nie zaslania pola telefonu ani przycisku wysylki).
 */
export function stickyLeadRootMargin(v4fCtaActive: boolean): string {
  return v4fCtaActive ? '0px' : '0px 0px -35% 0px'
}
