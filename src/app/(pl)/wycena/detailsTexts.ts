// Teksty 1:1 z makiety zatwierdzonej przez wlasciciela (05.12, makieta_v2.html). Zmiana tekstu = nowa akceptacja.
export const DETAILS_TEXTS = {
  title: 'Chcesz dodać kilka szczegółów?',
  optional: 'To nieobowiązkowe. Zgłoszenie z numerem jest już zapisane.',
  add: 'Dodaj do zgłoszenia',
  skip: 'Pomiń pytania',
  thanks: 'Dziękujemy za odpowiedzi.',
  notHouses: 'Pokazane wcześniej ceny dotyczą mieszkań, nie domów.',
  notPlots: 'Pokazane wcześniej ceny dotyczą mieszkań, nie działek.',
  questions: {
    property_type: { label: 'Rodzaj nieruchomości', options: [['mieszkanie', 'Mieszkanie'], ['dom', 'Dom'], ['dzialka', 'Działka']] },
    rooms: { label: 'Liczba pokoi', options: [['1', '1'], ['2', '2'], ['3', '3'], ['4+', '4+']] },
    floor: { label: 'Piętro', options: [['parter', 'Parter'], ['1-3', '1–3'], ['4+', '4+']] },
    condition: { label: 'Stan nieruchomości', options: [['do_remontu', 'Do remontu'], ['dobry', 'Dobry'], ['po_remoncie', 'Po remoncie'], ['deweloperski', 'Stan deweloperski']] },
  },
} as const