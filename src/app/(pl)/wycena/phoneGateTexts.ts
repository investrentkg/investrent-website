// Teksty układu wyniku z prośbą o telefon (flaga NEXT_PUBLIC_WYCENA_PHONE_GATE, domyślnie OFF). Forma „Państwo”.
// Źródło: DOWODY_13_12\kalkulator_konkluzja_fable.md pkt 2 (zaakceptowane przez właściciela) oraz dopisek Prawnika 13.12 pod przyciskiem.
// Formularz BEZ pola zaznaczenia (decyzja Prawnika 13.12): do CRM nie idzie znacznik [Zgoda-kalkulator], tylko opis prośby z tą wersją tekstu.
// Zmiana tekstów karty telefonu = nowy numer wersji.
export const PHONE_GATE_NOTICE_VERSION = 'wycena-2026-12-13-v1'

const promise = {
  body: 'Przedział cen, za które faktycznie sprzedano w Kołobrzegu mieszkania o podobnym metrażu, poda Państwu doradca InvestRent przez telefon. Na stronie go nie pokazujemy. Rozmowa jest bezpłatna i do niczego nie zobowiązuje. Jesteśmy biurem z Kołobrzegu, za nami ponad 150 transakcji.',
  submit: 'Proszę o telefon z cenami sprzedaży',
  doneBody: 'Doradca InvestRent zadzwoni do Państwa z cenami sprzedaży.',
}
// Za mało transakcji (poniżej 15) albo miejscowość poza Kołobrzegiem: bez obietnicy przedziału.
const few = {
  body: 'Dla tego metrażu w rejestrze jest za mało transakcji, żeby podać wiarygodny przedział. Doradca InvestRent powie Państwu przez telefon, co wiemy o cenach sprzedaży w okolicy. Rozmowa jest bezpłatna i do niczego nie zobowiązuje.',
  submit: 'Proszę o telefon od doradcy',
  doneBody: 'Doradca InvestRent zadzwoni do Państwa.',
}
// Nie wiemy, ile jest transakcji (błąd pobrania danych): nie twierdzimy, że jest ich za mało, i niczego nie obiecujemy.
const unknown = {
  ...few,
  body: 'Doradca InvestRent powie Państwu przez telefon, co wiemy o cenach sprzedaży w okolicy. Rozmowa jest bezpłatna i do niczego nie zobowiązuje.',
}

export const PHONE_GATE_TEXTS = {
  headline: (homeCity: boolean) => `Za ile wystawia się dziś ${homeCity ? 'w Kołobrzegu ' : ''}mieszkania takie jak Państwa?`,
  offers: {
    title: 'Ceny z ogłoszeń podobnych mieszkań',
    base: (count: string) => `Połowa ofert mieści się w tym przedziale. Na podstawie ${count} ogłoszeń z portali.`,
    glossary: '„Typowa” to mediana, „połowa cen” to środkowe 50% cen (od 25% do 75%). Nie wyliczamy z tego jednej ceny Państwa mieszkania.',
  },
  // nadpisuje WYCENA_RESULT_V4F_TEXTS.narrow (te same klucze): bez wzmianek o transakcjach i bez formy „Ty”
  narrow: {
    accTitle: 'Zawężanie cen z ogłoszeń',
    title: 'Zawężenie wyniku',
    sub: 'Dotyczy tylko cen ofertowych. Pokoje i piętro z wejścia są już uwzględnione; można je tu zmienić.',
    subNone: 'Dotyczy tylko cen ofertowych. Można tu ustawić pokoje i piętro.',
    liveEntry: (label: string, count: string) => `Uwzględniono ${label}: ${count}. Po wyborze stanu lub dzielnicy wynik ofert przeliczy się od razu.`,
    liveEntryNone: (count: string) => `Bez filtra pokoi i piętra: ${count}. Po wyborze pokoi, piętra, stanu lub dzielnicy wynik ofert przeliczy się od razu.`,
    liveChanging: (what: string, count: string) => `Zmiana: ${what}. Wynik ofert przeliczy się od razu po wyborze. Obecnie ${count}.`,
    liveNarrowed: (what: string, lo: string, hi: string, count: string, base: string) => `Po zawężeniu (${what}): ceny ofertowe ${lo} – ${hi}, ${count}${base}.`,
    liveTooFew: (dropped: string, label: string, count: string) => `Za mało wpisów dla wybranych filtrów, pominięto: ${dropped}. Wynik dla ${label} (${count}).`,
  },
  lead: {
    title: 'Tyle chcą sprzedający. A ile płacą kupujący?',
    variants: { ok: promise, few, unknown },
    phoneLabel: 'Numer telefonu, na który zadzwoni doradca',
    windowLabel: 'Kiedy zadzwonić? (opcjonalnie)',
    underBeforeLink: 'Klikając, proszą Państwo o telefon od doradcy w sprawie cen i wyceny tego mieszkania. To nie jest zgoda na oferty marketingowe, numer wykorzystamy wyłącznie do tego kontaktu. Jak przetwarzamy numer: ',
    linkLabel: 'polityka prywatności',
    underAfterLink: '. Wynik to orientacyjny przedział, nie operat szacunkowy.',
    doneTitle: 'Dziękujemy.',
    errPhone: 'Proszę wpisać numer telefonu: 9 cyfr (numer polski) albo numer zaczynający się od + i kierunkowego kraju.',
    turnstileQueued: 'Weryfikacja antyspamowa jeszcze się ładuje. Wyślemy zgłoszenie automatycznie, gdy będzie gotowa.',
    turnstilePending: 'Weryfikacja antyspamowa jeszcze się ładuje. Proszę chwilę poczekać i spróbować ponownie.',
    turnstileRetry: 'Spróbować ponownie',
    altBody: 'Można zadzwonić do biura albo napisać na WhatsApp. Bez formularza i bez zostawiania numeru.',
    leadFail: 'Nie udało się wysłać numeru. Proszę spróbować ponownie lub zadzwonić:',
  },
  screen1: {
    intro: 'Po odpowiedzi na kilka pytań pokażemy ceny z ogłoszeń podobnych mieszkań (o ile mamy dość danych). To nie jest operat rzeczoznawcy (taki dokument bywa potrzebny na przykład w banku). Dokładniejszy szacunek przygotuje agent po rozmowie z Państwem. Ceny z ogłoszeń zobaczą Państwo od razu.',
    introShort: 'Ceny z ogłoszeń zobaczą Państwo od razu. To nie jest operat rzeczoznawcy.',
    noPhone: 'Ceny z ogłoszeń zobaczą Państwo od razu.',
    areaError: 'Proszę wpisać metraż w m², np. 45.',
    cityPlaceholder: 'Proszę wpisać miejscowość',
    districtPlaceholder: 'Proszę wybrać z listy…',
    districtHint: 'Proszę wybrać dzielnicę lub osiedle z listy albo „Inna dzielnica”, jeśli Państwa nie ma na liście.',
    tryAgain: 'Nie udało się wysłać zapytania. Proszę spróbować ponownie za chwilę.',
    errorSummary: 'Proszę uzupełnić lub poprawić zaznaczone pola.',
    callInstead: 'Wolą Państwo, żebyśmy zadzwonili?',
    callInsteadLink: 'Proszę zostawić numer telefonu',
    how: 'Porównujemy dane Państwa nieruchomości z cenami transakcyjnymi i ofertowymi podobnych nieruchomości z okolicy. Szacunek liczymy automatycznie z użyciem sztucznej inteligencji, bez oględzin. Ceny ofertowe bywają wyższe od faktycznie zapłaconych. W mniejszych miejscowościach przedział jest szerszy, bo danych jest mniej.',
  },
} as const

// Komunikaty walidacji z lib/valuation.ts w formie „Państwo” (początek zdania zamieniamy, reszta bez zmian).
export function formalError(message: string): string {
  return message
    .replace(/^Podaj /, 'Proszę podać ')
    .replace(/^Wybierz (dzielnicę lub osiedle|dzielnicę|miejscowość)/, 'Proszę wybrać $1')
    .replace('Jeśli nie ma na niej Twojej, wybierz', 'Jeśli nie ma na niej Państwa dzielnicy, należy wybrać')
}
