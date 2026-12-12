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

/** Tryb v4f z flaga ON: pasek zostaje w DOM i jest ukrywany (visibility + inert) zamiast odmontowywany; dziala histereza. */
export function isV4fCtaMode(ctaOn: boolean, cardKind: StickyInput['cardKind']): boolean {
  return ctaOn && cardKind === 'v4f'
}

function layoutOk(s: StickyInput): boolean {
  return s.cardKind === 'v4f' ? s.ctaOn : !s.v2Active
}

/**
 * Czy pokazac przyklejony pasek kontaktu.
 * Flaga OFF: dotychczasowe zachowanie (pasek wylaczony dla v4f i dla wyniku v2).
 * Flaga ON: dla v4f pasek jest aktywny (v2Active nie ma tu znaczenia, bo v4f zastepuje uklad v2); dla pozostalych wynikow bez zmian.
 * W obu przypadkach pasek chowa sie, gdy formularz kontaktu albo przycisk pod przedzialem jest w polu widzenia lub formularz wyslano.
 */
export function showStickyBar(s: StickyInput): boolean {
  return layoutOk(s) && s.available && s.phase === 'after' && s.hasOutcome && s.armed && !s.leadInView && !s.ctaInView && !s.leadDone
}

/**
 * Stan paska: 'shown' (widoczny), 'hidden' (zamontowany, ale visibility:hidden + inert; tylko tryb v4f z flaga ON, zeby dalo sie animowac i nie lapal fokusu),
 * 'absent' (odmontowany, jak dotad). Po wyslaniu formularza (leadDone) pasek jest zawsze 'absent'.
 */
export function stickyState(s: StickyInput): 'shown' | 'hidden' | 'absent' {
  if (showStickyBar(s)) return 'shown'
  const mounted = isV4fCtaMode(s.ctaOn, s.cardKind) && layoutOk(s) && s.available && s.phase === 'after' && s.hasOutcome && !s.leadDone
  return mounted ? 'hidden' : 'absent'
}

/** Przycisk pod przedzialem: rodzic podaje handler wylacznie przy fladze ON (OFF = brak handlera = brak przycisku); nie gdy formularz stoi juz bezposrednio pod kaflami (ctaFirst). */
export function showResultCtaButton(hasHandler: boolean, ctaFirst: boolean): boolean {
  return hasHandler && !ctaFirst
}

/** Margines obserwatora WEJSCIA formularza: v4f z flaga ON = 0 (pasek znika, gdy tylko cokolwiek z formularza jest na ekranie, wiec nie zaslania pola ani przycisku wysylki); inaczej dotychczasowe -35%. */
export function stickyLeadRootMargin(v4fCtaActive: boolean): string {
  return v4fCtaActive ? '0px' : '0px 0px -35% 0px'
}

/** Margines obserwatora WYJSCIA: rozszerza obszar o tyle w gore, ze pasek wraca dopiero po przewinieciu dalej za formularz (histereza: prog wejscia != prog wyjscia). */
export const STICKY_RETURN_PX = 160
export const STICKY_EXIT_ROOT_MARGIN = `${STICKY_RETURN_PX}px 0px 0px 0px`

/** Obserwator wejscia. Tryb zwykly: jak dotad (w widoku albo juz przewiniety = true). Histereza: w widoku = true, formularz ponizej = false, tuz za ekranem u gory = bez zmian (decyduje obserwator wyjscia). */
export function leadViewOnEnter(prev: boolean, isIntersecting: boolean, bottom: number, hysteresis: boolean): boolean {
  if (!hysteresis) return isIntersecting || bottom <= 0
  if (isIntersecting) return true
  return bottom <= 0 ? prev : false
}

/** Obserwator wyjscia (tylko histereza): formularz minieto i przewinieto dalej o >= STICKY_RETURN_PX = pasek wraca. */
export function leadViewOnExit(prev: boolean, isIntersecting: boolean, bottom: number): boolean {
  return !isIntersecting && bottom <= 0 ? false : prev
}
