// Prosba o analize po wyniku /wycena (kampania start 12.2026, flagi domyslnie OFF). Ogledziny sa opcjonalne (wlasciciel 04.12): teksty ich nie narzucaja.
// Wartosci techniczne ANALIZA_NOTE_LINE i ANALIZA_INTENT zostaja bez zmian: CRM dopasowuje je doslownie.
// Teksty ponizej to SZKIC (do akceptacji Daniela). Nie wlaczac flagi bez akceptacji.
// Zgoda na telefon, link do /rodo i wersja zgody sa wspolne z produkcyjnym wynikiem v2 (wycenaV2Texts.ts, Prawnik 04.12).
import { buildLeadRequest } from './valuation.ts'
import { WYCENA_V2_TEXTS as V2 } from '../app/(pl)/wycena/wycenaV2Texts.ts'

/** Linia czytelna dla CRM i czlowieka: odroznia prosbe o analize od zwyklego zgloszenia (pelny alarm). Druga linia notatki, zeby nie obcial jej limit 500 znakow. */
export const ANALIZA_NOTE_LINE = '[Kalkulator-prosba] analiza-z-ogledzinami'
export const ANALIZA_INTENT = 'analysis_with_viewing'

export const ANALIZA_TEXTS = {
  title: 'Chcesz analizy ceny swojej nieruchomości?',
  intro: 'Kalkulator nie widzi stanu, standardu ani otoczenia. Zostaw numer: zadzwonimy w sprawie analizy ceny. Może powstać na podstawie rozmowy i zdjęć, oględziny są opcjonalne.',
  nameLabel: 'Imię (opcjonalnie)',
  phoneLabel: 'Numer telefonu',
  submit: 'Proszę o analizę ceny',
  sending: 'Wysyłamy…',
  errPhone: 'Wpisz 9 cyfr. Numer zagraniczny zacznij od + i numeru kierunkowego kraju.',
  notAppraisal: 'To nie jest operat szacunkowy rzeczoznawcy majątkowego.',
  doneTitle: 'Dziękujemy, zgłoszenie dotarło.',
  doneBody: 'Zadzwonimy w sprawie analizy ceny.',
} as const

/** SZKIC zgody na pozniejszy marketing (osobna, niezaznaczona). Nieaktywna: patrz MARKETING_TEXT_APPROVED. */
export const ANALIZA_MARKETING_TEXT = 'Zgadzam się, aby InvestRent sp. z o.o. zadzwonił do mnie później z informacjami marketingowymi, np. o aktualizacji orientacyjnej wartości mojej nieruchomości. Zgodę mogę wycofać w każdej chwili.'

/** Zmienic na true dopiero po akceptacji tekstu przez Prawnika i Daniela ORAZ gdy CRM przyjmuje te zgode (CALCULATOR_PHONE_MARKETING_ENABLED). */
export const MARKETING_TEXT_APPROVED: boolean = false

export function analizaMarketingActive(flagOn: boolean, approved: boolean = MARKETING_TEXT_APPROVED): boolean {
  return flagOn && approved
}

/**
 * Cialo POST /api/public/leads: to samo co dotychczasowy formularz kalkulatora (source wycena_lp, dane nieruchomosci i przedzial w notes)
 * plus znacznik prosby o analize. Zgoda marketingowa tylko po zaznaczeniu (token marketing-telefon w znaczniku zgody).
 */
export function buildAnalizaRequest(input: Omit<Parameters<typeof buildLeadRequest>[0], 'consentVersion' | 'surname' | 'contactWindow'> & { marketing?: boolean }) {
  const { marketing, ...rest } = input
  const req = buildLeadRequest({ ...rest, consentVersion: V2.consentVersion })
  const [consentLine, ...other] = req.notes.split('\n')
  const marker = marketing ? consentLine.replace('kanał=telefon-wycena', 'kanał=telefon-wycena,marketing-telefon') : consentLine
  const notes = [marker, ANALIZA_NOTE_LINE, ...other].join('\n').slice(0, 500)
  return { ...req, notes, calculator_intent: ANALIZA_INTENT }
}

/** Co pokazac w miejscu kontaktu: 'form' = nowe pole (przedzial na ekranie), 'wait' = karta rynku jeszcze laduje, 'old' = dotychczasowy uklad. */
export function analizaSlot(enabled: boolean, layoutV4: boolean, cardKind: 'card' | 'nodata' | 'none' | 'v4f' | null): 'form' | 'wait' | 'old' {
  if (!enabled) return 'old'
  if (!layoutV4 || cardKind === 'card' || cardKind === 'v4f') return 'form'
  return cardKind === null ? 'wait' : 'old'
}