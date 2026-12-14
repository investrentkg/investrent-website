// Ekran 1 kalkulatora (/wycena): oczekiwanie na token Cloudflare Turnstile po kliknieciu przycisku.
// Czysta logika (bez React i bez importow), zeby dalo sie ja testowac przez node --test.
// Flaga NEXT_PUBLIC_WYCENA_AUTOSUBMIT_ON_TOKEN (wycenaFlags.ts) OFF = zachowanie dotychczasowe:
// klikniecie bez tokenu pokazuje komunikat "jeszcze sie laduje" i nic nie wysyla, a blad widgetu wylacza kalkulator.

export type S1ClickInput = {
  autosubmit: boolean // flaga ON
  needsToken: boolean // jest klucz strony Turnstile (widget wlaczony)
  hasToken: boolean
  waiting: boolean // klik zostal juz zapamietany, czekamy na token
  stuck: boolean // minal limit oczekiwania (TS_STUCK_MS)
  failed: boolean // blad widgetu po ponowieniach (onFail)
}

/**
 * Co zrobic po kliknieciu "Pokaz ..." (lub Enter w formularzu), gdy dane sa poprawne:
 *  send           - wyslij teraz (token jest albo widget wylaczony)
 *  legacy_pending - flaga OFF: dotychczasowy komunikat "jeszcze sie laduje", bez wysylki
 *  wait           - flaga ON: zapamietaj klik, przycisk "Sprawdzam...", wysylka po tokenie
 *  ignore         - flaga ON: juz czekamy, kolejny klik nic nie robi (bez podwojnej wysylki)
 *  fallback       - flaga ON: widget zepsuty lub zawieszony, pokaz wyjscie awaryjne (Zadzwon/WhatsApp) i mozliwosc ponowienia
 */
export type S1ClickAction = 'send' | 'legacy_pending' | 'wait' | 'ignore' | 'fallback'
export function s1ClickAction(i: S1ClickInput): S1ClickAction {
  if (!i.needsToken || i.hasToken) return 'send'
  if (!i.autosubmit) return 'legacy_pending'
  if (i.failed || i.stuck) return 'fallback'
  if (i.waiting) return 'ignore'
  return 'wait'
}

/** Gdy widget zglosi trwaly blad (onFail): dotychczas wylaczenie calego kalkulatora, przy fladze ON tylko wyjscie awaryjne. */
export function s1FailAction(autosubmit: boolean): 'disable_calculator' | 'fallback' {
  return autosubmit ? 'fallback' : 'disable_calculator'
}

/** Efekt "czekamy na token": send = token przyszedl, wysylamy zapamietane zgloszenie; keep = dalej czekamy; stop = przerwane (blad widgetu lub limit czasu). */
export function s1WaitingStep(i: { waiting: boolean; hasToken: boolean; stuck: boolean; failed: boolean }): 'idle' | 'send' | 'keep' | 'stop' {
  if (!i.waiting) return 'idle'
  if (i.failed || i.stuck) return 'stop'
  return i.hasToken ? 'send' : 'keep'
}