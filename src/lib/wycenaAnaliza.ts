// Prosba o analize z ogledzinami po wyniku /wycena (kampania start 12.2026, flagi domyslnie OFF).
// Teksty ponizej to SZKIC (do akceptacji Daniela i Prawnika). Nie wlaczac flagi bez akceptacji; zmiana tekstu = nowa wersja
// i dopisanie jej w CRM do CALCULATOR_CONSENT_VERSIONS (jesli ta zmienna jest ustawiona), inaczej dowod zgody traci wersje.
import { buildLeadRequest } from './valuation.ts'

export const ANALIZA_CONSENT_VERSION = 'wycena-2026-12-03-v1'

/** Linia czytelna dla CRM i czlowieka: odroznia prosbe o analize od zwyklego zgloszenia (pelny alarm). Druga linia notatki, zeby nie obcial jej limit 500 znakow. */
export const ANALIZA_NOTE_LINE = '[Kalkulator-prosba] analiza-z-ogledzinami'
export const ANALIZA_INTENT = 'analysis_with_viewing'

export const ANALIZA_TEXTS = {
  title: 'Chcesz dokładniejszej analizy ceny?',
  intro: 'Wynik powyżej jest orientacyjny i nie jest operatem szacunkowym. Zostaw numer, a zadzwonimy, żeby umówić bezpłatne oględziny i przygotować analizę ceny.',
  nameLabel: 'Imię (opcjonalnie)',
  phoneLabel: 'Numer telefonu',
  submit: 'Chcę dokładną analizę z oględzinami',
  sending: 'Wysyłamy…',
  errPhone: 'Wpisz numer telefonu: 9 cyfr (numer polski) albo numer zaczynający się od + i kierunkowego kraju.',
  notice: 'Klikając, prosisz o kontakt telefoniczny w sprawie analizy ceny tej nieruchomości z oględzinami. To nie jest zgoda na przesyłanie ofert marketingowych.',
  clause: 'Administratorem danych jest InvestRent sp. z o.o. (ul. Ratuszowa 12/1 lok. 3, 78-100 Kołobrzeg). Numeru telefonu użyjemy do kontaktu w sprawie analizy ceny tej nieruchomości. Pełne informacje: ',
  clauseLink: 'Polityka prywatności',
  notAppraisal: 'To nie jest operat szacunkowy rzeczoznawcy majątkowego.',
  doneTitle: 'Dziękujemy, zgłoszenie zapisane',
  doneBody: 'Zadzwonimy w sprawie analizy i terminu oględzin.',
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
  const req = buildLeadRequest({ ...rest, consentVersion: ANALIZA_CONSENT_VERSION })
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