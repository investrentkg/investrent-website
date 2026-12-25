// Ceny mieszkań w Kołobrzegu (miasto, gmina miejska): jedno źródło liczb dla sekcji na /mieszkania-na-sprzedaz-kolobrzeg,
// /sprzedaz i strony /raport-cen-mieszkan-kolobrzeg. Dane: Cenogram.pl (mediany cen transakcyjnych, RCN), stan do 10.12.2026,
// lokale mieszkalne, transakcje wolnorynkowe wg klasyfikacji Cenogram.pl. Aktualizacja: podmienić liczby tutaj i datę STAN_DO;
// test rynekCen.test.mjs pilnuje spójności (17%, "ponad dwukrotnie") i zakazów (bez obietnic i prognoz).
// Zasady treści: bez prognoz, obietnic, cen i prowizji InvestRent, bez danych pojedynczych transakcji.

export const REPORT_PATH = '/raport-cen-mieszkan-kolobrzeg'
export const STAN_DO = '10.12.2026'
export const STAN_DO_KROTKO = STAN_DO.slice(0, 5) // 10.12
// Data publikacji raportu (do ustawienia przy wdrożeniu; używana w danych strukturalnych).
export const REPORT_DATE_PUBLISHED = '2026-12-23'
export const REPORT_DATE_MODIFIED = '2026-12-23'

export type YearRow = { year: number; wtorny: number; wtornyN: number; pierwotny: number; pierwotnyN: number }
export const YEARLY: YearRow[] = [
  { year: 2017, wtorny: 4838, wtornyN: 414, pierwotny: 5565, pierwotnyN: 233 },
  { year: 2018, wtorny: 5515, wtornyN: 372, pierwotny: 6551, pierwotnyN: 602 },
  { year: 2019, wtorny: 5891, wtornyN: 401, pierwotny: 6414, pierwotnyN: 542 },
  { year: 2020, wtorny: 6767, wtornyN: 437, pierwotny: 7317, pierwotnyN: 559 },
  { year: 2021, wtorny: 7273, wtornyN: 581, pierwotny: 7041, pierwotnyN: 896 },
  { year: 2022, wtorny: 9004, wtornyN: 384, pierwotny: 8229, pierwotnyN: 596 },
  { year: 2023, wtorny: 9667, wtornyN: 411, pierwotny: 9140, pierwotnyN: 420 },
  { year: 2024, wtorny: 10788, wtornyN: 500, pierwotny: 9334, pierwotnyN: 465 },
  { year: 2025, wtorny: 10657, wtornyN: 524, pierwotny: 10502, pierwotnyN: 570 },
  { year: 2026, wtorny: 10828, wtornyN: 594, pierwotny: 10601, pierwotnyN: 229 }, // do STAN_DO
]

// Ostatnie 12 miesięcy (11.12.2025-10.12.2026) i rok wcześniej, rynek wtórny.
export const LAST12 = { period: '11.12.2025–10.12.2026', median: 10709, nMedian: 617, registered: 636, avgArea: 48 }
export const PREV12 = { period: '11.12.2024–10.12.2025', median: 10683, nMedian: 525, registered: 543 }
export const LAST12_PIERWOTNY = { median: 11065, nMedian: 278, registered: 281 }

export const nf = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')
export const growthPct = () => Math.round((LAST12.registered / PREV12.registered - 1) * 100)

const Y = (y: number) => YEARLY.find(r => r.year === y)!
export const W2026 = Y(2026).wtorny
export const W2025 = Y(2025).wtorny
export const W2024 = Y(2024).wtorny
export const W2017 = Y(2017).wtorny
export const P2026 = Y(2026).pierwotny
export const P2026N = Y(2026).pierwotnyN

export const SOURCE_LINE1 = 'Źródło danych: Rejestr Cen Nieruchomości (RCN), państwowy zasób geodezyjny i kartograficzny. Dane przetworzone i udostępnione przez Cenogram.pl.'
export const SOURCE_LINE2 = 'Zestawienie i opis: Invest Rent.'
export const SCOPE_NOTE = `Miasto Kołobrzeg (gmina miejska), lokale mieszkalne, transakcje wolnorynkowe wg klasyfikacji Cenogram.pl, stan do ${STAN_DO}. Rejestr ma opóźnienia, więc ostatnie miesiące mogą się jeszcze uzupełnić. To nie jest wycena ani prognoza.`

export const FAQ_KUPUJACY: { q: string; a: string }[] = [
  { q: 'Ile kosztuje metr kwadratowy mieszkania w Kołobrzegu?', a: `Na rynku wtórnym mediana w 2026 r. (do ${STAN_DO}) wynosi ${nf(W2026)} zł/m², czyli ok. 10,8 tys. zł. Na rynku pierwotnym wyniosła ${nf(P2026)} zł/m², ale to mniej transakcji (${P2026N}), więc wynik może się jeszcze zmienić.` },
  { q: 'Czy ceny mieszkań w Kołobrzegu rosną?', a: `Na rynku wtórnym od dwóch lat nie widać wzrostu mediany: ${nf(W2024)} zł/m² w 2024 r., ${nf(W2025)} zł w 2025 r., ${nf(W2026)} zł w 2026 r. (do ${STAN_DO}). Transakcji jest więcej: ${LAST12.registered} w 12 miesiącach do ${STAN_DO} wobec ${PREV12.registered} w 12 miesiącach wcześniej. To dane z przeszłości, nie prognoza.` },
  { q: 'Jak zmieniły się ceny od 2017 roku?', a: `Mediana na rynku wtórnym wzrosła z ${nf(W2017)} zł/m² w 2017 r. do ${nf(W2026)} zł/m² w 2026 r., czyli nominalnie ponad dwukrotnie.` },
  { q: 'Czy mediana to cena, jaką zapłacę?', a: 'Nie. To wartość środkowa dla całego rynku, a cena konkretnego mieszkania zależy od jego cech.' },
]

export const FAQ_SPRZEDAJACY: { q: string; a: string }[] = [
  { q: 'Za ile sprzedawano mieszkania na rynku wtórnym w Kołobrzegu?', a: `W 2026 r. (do ${STAN_DO}) mediana wyniosła ${nf(W2026)} zł/m². W 2025 r. było to ${nf(W2025)} zł/m², a w 2024 r. ${nf(W2024)} zł/m². To wartości środkowe dla całego rynku, nie cena Twojego mieszkania.` },
  { q: 'Czy większa liczba transakcji oznacza wyższe ceny?', a: `W tym zestawieniu nie widać takiej zależności: w 12 miesiącach do ${STAN_DO} odnotowano ${LAST12.registered} transakcji wobec ${PREV12.registered} w 12 miesiącach wcześniej, a mediana na rynku wtórnym była na podobnym poziomie. Nie wiemy, czy i jak jedno wpłynie na drugie.` },
  { q: 'Skąd te dane i czy są kompletne?', a: `Korzystamy z danych serwisu Cenogram.pl dla miasta Kołobrzeg (gmina miejska). Publikujemy tylko wartości zbiorcze, bez adresów i nazwisk. Rejestr ma opóźnienia, więc ostatnie miesiące mogą się jeszcze uzupełnić.` },
]

export const BLOCK_KUPUJACY = {
  heading: 'Ceny mieszkań w Kołobrzegu: ile kosztuje metr kwadratowy',
  paragraphs: [
    `Na rynku wtórnym mediana ceny wyniosła w 2026 r. ${nf(W2026)} zł za m² (ok. 10,8 tys., dane do ${STAN_DO}). Mediana to wartość środkowa: połowa transakcji miała niższą cenę, połowa wyższą.`,
    `Mediana utrzymuje się na podobnym poziomie od dwóch lat: ${nf(W2024)} zł/m² w 2024 r., ${nf(W2025)} zł w 2025 r. Przybywa za to transakcji: w 12 miesiącach do ${STAN_DO} odnotowano ich ${LAST12.registered}, w 12 miesiącach wcześniej ${PREV12.registered}, czyli ok. ${growthPct()}% więcej. Od 2017 r. mediana wzrosła nominalnie ponad dwukrotnie, z ${nf(W2017)} do ${nf(W2026)} zł/m².`,
    'Porównaj cenę za m² oglądanego mieszkania z medianą i sprawdź, co je od niej odróżnia: piętro, standard albo odległość od morza. Chętnie omówimy z Tobą cenę konkretnego mieszkania.',
  ],
}

export const BLOCK_SPRZEDAJACY = {
  heading: 'Za ile sprzedają się mieszkania w Kołobrzegu',
  paragraphs: [
    `Na rynku wtórnym mediana ceny wyniosła w 2026 r. ${nf(W2026)} zł za m² (ok. 10,8 tys., dane do ${STAN_DO}). Połowa transakcji miała niższą cenę, połowa wyższą.`,
    `Mediana utrzymuje się na podobnym poziomie od dwóch lat: ${nf(W2024)} zł/m² w 2024 r., ${nf(W2025)} zł w 2025 r., ${nf(W2026)} zł w 2026 r. Przybywa za to transakcji: w 12 miesiącach do ${STAN_DO} odnotowano ich ${LAST12.registered}, w 12 miesiącach wcześniej ${PREV12.registered}. To ok. ${growthPct()}% więcej. Nie wiemy, jak te zmiany wpłyną na ceny.`,
    'Dane zbiorcze nie wyceniają konkretnego mieszkania. Cenę zmieniają m.in. lokalizacja i stan lokalu. Chcesz porozmawiać o swoim mieszkaniu? Napisz lub zadzwoń do nas.',
    'Bezpłatną analizę ceny mieszkania, domu lub działki przygotuje doradca Invest Rent, bez umowy. Opiera się na cenach z aktów notarialnych (Rejestr Cen Nieruchomości), czyli na kwotach, za które nieruchomości zostały sprzedane.',
  ],
}

export const REPORT = {
  h1: 'Ceny mieszkań w Kołobrzegu: raport z transakcji, grudzień 2026',
  title: 'Raport cen mieszkań w Kołobrzegu 2017–2026',
  description: `Mediany cen za m² mieszkań w Kołobrzegu w latach 2017–2026, rynek wtórny i pierwotny, ostatnie 12 miesięcy. Dane transakcyjne, stan do ${STAN_DO}.`,
  lead: `W ostatnich 12 miesiącach (${LAST12.period}) mediana ceny mieszkań z rynku wtórnego w Kołobrzegu wyniosła ${nf(LAST12.median)} zł/m², wobec ${nf(PREV12.median)} zł rok wcześniej. Odnotowano ok. ${growthPct()}% więcej transakcji: ${LAST12.registered} wobec ${PREV12.registered}.`,
  intro: `Raport pokazuje ceny transakcyjne mieszkań w mieście Kołobrzeg (gmina miejska) w latach 2017–2026. Od dwóch lat mediana na rynku wtórnym utrzymuje się na podobnym poziomie: ${nf(W2024)} zł/m² w 2024 r., ${nf(W2025)} zł w 2025 r., ${nf(W2026)} zł w 2026 r. (do ${STAN_DO_KROTKO}). Od 2017 r. wzrosła nominalnie ponad dwukrotnie, z ${nf(W2017)} zł/m².`,
  howToRead: [
    'Mediana to wartość środkowa: połowa transakcji miała niższą cenę za m², połowa wyższą.',
    'Rynek wtórny to mieszkania z drugiej ręki, rynek pierwotny to sprzedaż nowych lokali. Podajemy je osobno.',
    'Liczymy transakcje wolnorynkowe, tak jak klasyfikuje je Cenogram.pl.',
    'Zakres to miasto Kołobrzeg (gmina miejska). Nie podajemy adresów ani nazwisk, tylko wartości zbiorcze.',
    'Liczba transakcji użytych do mediany może być niższa od liczby odnotowanych, bo nie każda nadaje się do wyliczenia ceny za m².',
    `Mediana za 2026 r. do ${STAN_DO_KROTKO} (${nf(W2026)} zł/m²) i za 12 miesięcy od ${LAST12.period.split('–')[0]} (${nf(LAST12.median)} zł/m²) to dwie różne wartości, bo obejmują różne okresy.`,
    'Raport nie jest wyceną ani prognozą cen.',
  ],
  buyer: 'Na rynku wtórnym mediana utrzymuje się na podobnym poziomie od dwóch lat. Porównaj cenę za m² oglądanego mieszkania z tą wartością i zapytaj, skąd wynika różnica.',
  seller: 'Na rynku wtórnym odnotowano więcej transakcji niż rok wcześniej, a mediana była na podobnym poziomie. Mediana nie jest wyceną Twojego mieszkania, bo cenę zmieniają jego lokalizacja i stan.',
  contact: 'Biuro Invest Rent, tel. 731 554 341.',
}
