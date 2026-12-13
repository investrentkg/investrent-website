// Teksty układu wyniku z prośbą o telefon (flaga NEXT_PUBLIC_WYCENA_PHONE_GATE, domyślnie OFF). Forma „Państwo”.
// Źródło: DOWODY_13_12\kalkulator_konkluzja_fable.md pkt 2 (zaakceptowane przez właściciela) oraz dopisek Prawnika 13.12 pod przyciskiem.
// Formularz BEZ pola zaznaczenia (decyzja Prawnika 13.12): do CRM nie idzie znacznik [Zgoda-kalkulator], tylko opis prośby z tą wersją tekstu.
// Zmiana tekstów karty telefonu = nowy numer wersji.
export const PHONE_GATE_NOTICE_VERSION = 'wycena-2026-12-13-v1'

// Pełna treść ekranu (nagłówek, kafel ofert, karta telefonu: wszystkie warianty i etykiety przycisków) przypisana na stałe do numeru wersji.
// Opublikowanego wpisu nie edytujemy: zmiana tekstu = nowy klucz i nowy PHONE_GATE_NOTICE_VERSION (pilnuje test z dosłowną treścią).
const promise = {
  body: 'Przedział cen, za które faktycznie sprzedano w Kołobrzegu mieszkania o podobnym metrażu, poda Państwu doradca InvestRent przez telefon. Na stronie go nie pokazujemy. Rozmowa jest bezpłatna i do niczego nie zobowiązuje. Jesteśmy biurem z Kołobrzegu, za nami ponad 150 transakcji.',
  submit: 'Proszę o telefon z cenami sprzedaży',
  doneBody: 'Doradca InvestRent zadzwoni do Państwa z cenami sprzedaży.',
}
// Za mało transakcji (poniżej 15) w Kołobrzegu: bez obietnicy przedziału.
const few = {
  body: 'Dla tego metrażu w rejestrze jest za mało transakcji, żeby podać wiarygodny przedział. Doradca InvestRent powie Państwu przez telefon, co wiemy o cenach sprzedaży w okolicy. Rozmowa jest bezpłatna i do niczego nie zobowiązuje.',
  submit: 'Proszę o telefon od doradcy',
  doneBody: 'Doradca InvestRent zadzwoni do Państwa.',
}
// Nie wiemy, ile jest transakcji (błąd pobrania, miejscowość poza Kołobrzegiem): nie twierdzimy, że jest ich za mało, i niczego nie obiecujemy.
const unknown = {
  body: 'Doradca InvestRent powie Państwu przez telefon, co wiemy o cenach sprzedaży w okolicy. Rozmowa jest bezpłatna i do niczego nie zobowiązuje.',
  submit: 'Proszę o telefon od doradcy',
  doneBody: 'Doradca InvestRent zadzwoni do Państwa.',
}

export const PHONE_GATE_SCREENS = {
  'wycena-2026-12-13-v1': {
    headline: (homeCity: boolean) => `Za ile wystawia się dziś ${homeCity ? 'w Kołobrzegu ' : ''}mieszkania takie jak Państwa?`,
    // gdy na ekranie nie ma cen z ogłoszeń (błąd pobrania, brak danych)
    headlineNoOffers: 'Wycena Państwa mieszkania: telefon od doradcy',
    offers: {
      title: 'Ceny z ogłoszeń podobnych mieszkań',
      base: (count: string) => `Połowa ofert mieści się w tym przedziale. Na podstawie ${count} ogłoszeń z portali.`,
      glossary: '„Typowa” to mediana, „połowa cen” to środkowe 50% cen (od 25% do 75%). Nie wyliczamy z tego jednej ceny Państwa mieszkania.',
    },
    lead: {
      title: 'Tyle chcą sprzedający. A ile płacą kupujący?',
      titleNoOffers: 'Ceny sprzedaży i wycena: rozmowa z doradcą',
      variants: { ok: promise, few, unknown },
      phoneLabel: 'Numer telefonu, na który zadzwoni doradca',
      windowLabel: 'Kiedy zadzwonić? (opcjonalnie)',
      underBeforeLink: 'Klikając, proszą Państwo o telefon od doradcy w sprawie cen i wyceny tego mieszkania. To nie jest zgoda na oferty marketingowe, numer wykorzystamy wyłącznie do tego kontaktu. Jak przetwarzamy numer: ',
      linkLabel: 'polityka prywatności',
      underAfterLink: '. Wynik to orientacyjny przedział, nie operat szacunkowy.',
      doneTitle: 'Dziękujemy.',
    },
  },
} as const

const SCREEN = PHONE_GATE_SCREENS[PHONE_GATE_NOTICE_VERSION]

export const PHONE_GATE_TEXTS = {
  headline: SCREEN.headline,
  headlineNoOffers: SCREEN.headlineNoOffers,
  offers: SCREEN.offers,
  again: 'Wycena innej nieruchomości',
  ctaNoNumbers: 'Prośba o kontakt od agenta',
  callCta: 'Telefon do biura',
  whatsappCta: 'WhatsApp do biura',
  // komunikaty błędów kalkulatora w formie „Państwo”
  errors: {
    disabled: 'Kalkulator jest chwilowo niedostępny. Proszę zostawić numer poniżej lub zadzwonić:',
    rateLimited: (when: string) => `Z Państwa połączenia wykonano już maksymalną liczbę wycen. Proszę spróbować ponownie za około ${when}. Można też zostawić numer poniżej lub zadzwonić:`,
    network: 'Nie udało się połączyć z kalkulatorem. Proszę spróbować ponownie za chwilę, a jeśli problem się powtórzy, sprawdzić połączenie z internetem. Można też zostawić numer poniżej lub zadzwonić:',
    server: 'Coś poszło nie tak po naszej stronie. Proszę spróbować ponownie za chwilę. Można też zostawić numer poniżej lub zadzwonić:',
    captchaFailed: 'Weryfikacja antyspamowa nie powiodła się. Proszę odświeżyć stronę i spróbować ponownie. Jeśli to nie pomoże, proszę zadzwonić:',
    invalid: 'Któreś z pól ma nieprawidłową wartość. Proszę sprawdzić formularz i spróbować ponownie. Jeśli to nie pomoże, proszę zadzwonić:',
  },
  // rozwijane „Więcej: co zapisujemy i jak długo” dla układu z prośbą o telefon (bez pola zgody i bez pola imienia)
  how: {
    more: [
      'Przedział jest zaokrąglony. Nie zastępuje operatu szacunkowego sporządzanego przez rzeczoznawcę majątkowego (np. do kredytu, sądu lub urzędu). Szacunek z kalkulatora do niczego Państwa nie zobowiązuje. Szacunek agenta to rozmowa o Państwa nieruchomości; on także nie jest operatem szacunkowym.',
      'Do dostawcy sztucznej inteligencji (Anthropic) i dostawcy danych rynkowych (Cenogram) trafiają wyłącznie dane nieruchomości, bez Państwa danych kontaktowych i adresu IP.',
      'Bez numeru: w naszej bazie zapisujemy dane nieruchomości i wynik, bez danych kontaktowych i bez adresu IP.',
      'Z numerem zostawionym w formularzu pod cenami z ogłoszeń: zapisujemy w naszym systemie numer telefonu, dane nieruchomości, wyliczony przez nas szacunek, wybraną porę rozmowy oraz informację o prośbie o telefon (wersja i wariant tekstu, napis na przycisku, czas). W tym formularzu nie pytamy o imię. Pracowników biura powiadamiamy e-mailem z odnośnikiem do zgłoszenia w naszym systemie, zwykle bez numeru telefonu; w wyjątkowych przypadkach, np. gdy przez 24 godziny od przypisania zgłoszenia agent nie nawiąże kontaktu, także z numerem. Do kalendarza Google pracownika (jeśli ma połączony kalendarz firmowy) trafia zadanie z odnośnikiem do zgłoszenia, bez numeru.',
      'W pozostałych formularzach kalkulatora (np. gdy nie liczymy przedziału online) zapisujemy także imię, jeśli zostało podane, oraz dowód zgody na telefon (wersja zgody, kanał, czas). Imię trafia też do e-maila do pracowników biura i do zadania w kalendarzu.',
      'Adres IP to numer identyfikujący połączenie z internetem. Nie zapisujemy go w naszej bazie razem z wyceną ani z Państwa danymi kontaktowymi. Przetwarzamy go tylko technicznie, żeby ograniczyć liczbę zapytań z jednego połączenia i chronić formularz. Szczegóły: polityka prywatności.',
      'Zapytanie bez numeru usuniemy po 12\u00A0miesiącach (zostanie anonimowa statystyka). Po 12\u00A0miesiącach od ostatniego kontaktu w sprawie wyceny (a gdy takiego kontaktu nie było, od zgłoszenia; najpóźniej po 24\u00A0miesiącach od zgłoszenia) usuniemy imię (jeśli zostało podane), numer telefonu i notatki oraz treść zgłoszenia; zostanie wyłącznie anonimowa statystyka, której nie da się powiązać z Państwem, oraz, jeśli była zgoda na telefon, jej dowód bez danych kontaktowych. Wyjątek: jeśli dojdzie do umowy albo poproszą nas Państwo o rozmowę na temat sprzedaży lub wynajmu nieruchomości z pomocą naszego biura, dane przechowujemy dłużej, jak opisano w polityce prywatności. O usunięcie numeru i rezygnację z telefonu można poprosić e-mailem, telefonicznie lub w rozmowie z agentem.',
    ],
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
    clearSecondary: 'Usunięcie filtra stanu i dzielnicy',
    clearAll: 'Usunięcie filtrów',
  },
  lead: {
    ...SCREEN.lead,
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
