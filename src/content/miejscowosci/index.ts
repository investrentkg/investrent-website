// Treść huba „Nadmorskie miejscowości pod Kołobrzegiem" i 4 podstron miejscowości (15.10.2026).
// Źródła faktów i daty: SEO_hub_nadmorskie_miejscowosci_tekst_DO_DANIELA_2026_10_15.md (_wspolne_pliki), sekcja „Skąd te dane".
// ZASADY: Kołobrzeg nigdy nie jest negatywnym punktem odniesienia; bez nazw inwestycji deweloperskich; bez czasu sprzedaży
// i liczb o transakcjach/klientach; ceny tylko „ofertowe z naszej bazy" (kod pokazuje je wyłącznie przy próbie >= 3).
// Treść jest w danych (nie w komponentach): w produkcie SaaS każde biuro ma własny zestaw (docelowo z CRM).

import type { RcnSample } from '@/lib/localityOffers'

/**
 * 'hidden'   = szkic w repo: NIE jest renderowany na produkcji (ani na hubie, ani pod własnym URL - 404), widoczny tylko w podglądach Vercel (VERCEL_ENV != production).
 * 'draft'    = strona dostępna, ale noindex,follow i poza sitemap.
 * 'approved' = indeksowalna, w sitemap.
 */
export type LocalityStatus = 'hidden' | 'draft' | 'approved'

/** Czy miejscowość ma być renderowana w tym środowisku (hidden tylko poza produkcją). */
export function isLocalityVisible(l: { status: LocalityStatus }): boolean {
  return l.status !== 'hidden' || process.env.VERCEL_ENV !== 'production'
}

export interface LocalityContent {
  slug: string
  name: string
  /** Nazwy w polu address_city (kanoniczna + aliasy). */
  cityNames: string[]
  gmina: string
  /** Dojazd samochodem do centrum Kołobrzegu (OSM/OSRM, 15.10.2026). */
  distanceKm: string
  driveMin: string
  /** Liczba mieszkańców z NSP 2021 (GUS), tekst; null = niepotwierdzone, nie pokazujemy. */
  residents: string | null
  bus: string
  school: string | null
  /** Ceny transakcyjne z RCN (do 01.2026); null = brak danych. */
  rcn: RcnSample | null
  /** Podstrona jest indeksowalna i w sitemap TYLKO przy 'approved'. */
  status: LocalityStatus
  /** Akapit w sekcji miejscowości na hubie i na podstronie. */
  summary: string
  /** Rozszerzony, unikalny tekst podstrony (sekcje H2 + akapity); wymagany do awansu na 'approved'. */
  sections?: { heading: string; paragraphs: string[] }[]
  faq?: { q: string; a: string }[]
  /** Jedno zdanie wezwania pod treścią (telefon i przycisk dodaje szablon). */
  closing?: string
}

export const BEACH_RANGE = 'od ok. 100 m do ok. 1 km (zależnie od oferty)'

export const LOCALITIES: LocalityContent[] = [
  {
    slug: 'grzybowo',
    name: 'Grzybowo',
    cityNames: ['Grzybowo'],
    gmina: 'Kołobrzeg',
    distanceKm: 'ok. 8 km',
    driveMin: 'ok. 13 min',
    residents: null,
    bus: 'Express Bus, PKS',
    school: null,
    // RCN (Cenogram), lokale mieszkalne, wolny rynek, obręb Grzybowo, 2024-10-04..2025-12-19: 49 transakcji, mediana 12 578 zł/m2
    rcn: { n: 49, medianPerM2: 12578, period: '10.2024–12.2025' },
    status: 'approved',
    summary:
      'Grzybowo to wieś tuż za miastem — ok. 8 km i ok. 13 minut autem od centrum Kołobrzegu, w gminie Kołobrzeg. Przez miejscowość kursują autobusy Express Bus i PKS. To aktywny rynek nowych apartamentów: w Rejestrze Cen Nieruchomości od października 2024 do grudnia 2025 jest 49 transakcji lokali mieszkalnych na wolnym rynku, w większości z rynku pierwotnego, o średniej powierzchni ok. 54 m². Działamy tu szeroko: od apartamentów, przez pensjonaty, po budynki do wykończenia. Przykłady z naszej oferty to obiekty inwestycyjne; jedna z ofert znajduje się ok. 900 m od morza.',
    sections: [
      { heading: 'Charakter miejscowości', paragraphs: ['Grzybowo to wieś w gminie Kołobrzeg, położona tuż za miastem: około 8 km i około 13 minut samochodem od centrum Kołobrzegu. Kołobrzeg ma pełną infrastrukturę i największą ofertę, a Grzybowo leży 13 minut jazdy od niego i ma mniejszą skalę. Źródła turystyczne opisują miejscowość jako spokojną, bez deptaka i dużych hoteli. Jest tu więcej zieleni, okolica jest cichsza, a życie skupia się przede wszystkim w sezonie.'] },
      { heading: 'Dojazd i komunikacja', paragraphs: ['Do centrum Kołobrzegu jedzie się samochodem około 13 minut. Przez Grzybowo kursują Express Bus na trasie Kołobrzeg–Trzebiatów oraz PKS Gryfice na trasie Kołobrzeg–Świnoujście; rozkłady warto sprawdzić u przewoźników, bo mogą się zmieniać. W miejscowości są sklepy, a liceum znajduje się w Kołobrzegu. Przychodni w Grzybowie nie potwierdziliśmy, a przypisanie dzieci do szkoły podstawowej nie jest nam znane, dlatego rodziny z dziećmi powinny tę kwestię wyjaśnić w gminie jeszcze przed decyzją o zakupie.'] },
      { heading: 'Rynek nieruchomości i ceny z rejestru', paragraphs: ['Grzybowo jest miejscem aktywnego rynku nowych apartamentów. W Rejestrze Cen Nieruchomości od października 2024 do grudnia 2025 odnotowano tu 49 transakcji lokali mieszkalnych na wolnym rynku, w większości z rynku pierwotnego, o średniej powierzchni około 54 m². Mediana cen transakcyjnych wyniosła około 12,6 tys. zł/m². Rejestr publikuje dane z opóźnieniem, więc to obraz sprzed kilku miesięcy, a nie bieżący stan rynku.', 'Ceny ofertowe z naszej bazy pokazujemy w podsumowaniu powyżej tylko wtedy, gdy ofert w miejscowości jest co najmniej trzy. Nie zestawiamy ich z cenami z rejestru, bo dotyczą innych segmentów i innego okresu.'] },
      { heading: 'Dla kogo jest Grzybowo', paragraphs: ['Kupują tu osoby z całej Polski i z Niemiec, które chcą być blisko Kołobrzegu, ale szukają miejscowości o mniejszej skali i większej ilości zieleni. Rynek obejmuje zarówno lokale w nowym budownictwie, jak i większe obiekty, które kupujący może zagospodarować według własnego pomysłu.'] },
      { heading: 'Praktyczne wskazówki przy zakupie', paragraphs: ['Odległość od morza w ogłoszeniach bywa podawana w linii prostej, w minutach albo w metrach; warto sprawdzić na miejscu, jak wygląda faktyczna droga pieszo. Przy lokalu z rynku pierwotnego warto dopytać o zakres wykończenia i etap prac, a przy obiekcie do wykończenia oszacować realny koszt dokończenia. Przy porównywaniu cen dobrze odróżniać ceny ofertowe od transakcyjnych oraz lokale od całych budynków, bo to różne segmenty. Rozkłady autobusów i dojazd do szkoły lepiej sprawdzić przed zakupem niż po nim.'] },
    ],
    faq: [
      { q: 'Ile jest z Grzybowa do centrum Kołobrzegu?', a: 'Około 8 km, czyli około 13 minut samochodem. Kursują też autobusy Express Bus i PKS Gryfice.' },
      { q: 'Ile wynosi mediana cen transakcyjnych w Grzybowie?', a: 'W Rejestrze Cen Nieruchomości dla lokali mieszkalnych na wolnym rynku (październik 2024 – grudzień 2025, 49 transakcji) mediana wyniosła około 12,6 tys. zł/m². Dane rejestru są publikowane z opóźnieniem.' },
      { q: 'Ile jest od Grzybowa do morza?', a: 'Zależy od konkretnego obiektu; odległość podajemy przy każdej ofercie.' },
    ],
  },
  {
    slug: 'sianozety',
    name: 'Sianożęty',
    cityNames: ['Sianożęty', 'Sianozety'],
    gmina: 'Ustronie Morskie',
    distanceKm: 'ok. 13 km',
    driveMin: 'ok. 16 min',
    residents: 'ok. 720',
    bus: 'linia Ustronie – Kołobrzeg',
    school: 'w Ustroniu Morskim',
    // RCN, obręb Sianożęty od 2024-10-01: 3 transakcje -> brak mediany
    rcn: null,
    status: 'draft',
    summary:
      'Sianożęty to miejscowość w gminie Ustronie Morskie, tuż obok Ustronia Morskiego i ok. 13 km od centrum Kołobrzegu (ok. 16 minut autem). Najbliższa szkoła podstawowa jest w Ustroniu Morskim.',
    sections: [
      { heading: 'Charakter miejscowości', paragraphs: ['Sianożęty leżą w gminie Ustronie Morskie, nie w gminie Kołobrzeg, więc plan miejscowy, podatek od nieruchomości i opłaty lokalne ustala inna gmina niż w Kołobrzegu. Zabudowa Sianożęt łączy się z zabudową Ustronia Morskiego, ale formalnie to dwie osobne miejscowości, a Sianożęty są mniejsze. Przeważa zabudowa apartamentowa, hotelowa i pensjonatowa. Latem jest tu turystycznie, poza sezonem cicho. Szkoła podstawowa jest w Ustroniu Morskim, liceum w Kołobrzegu.'] },
      { heading: 'Dojazd i komunikacja', paragraphs: ['Do centrum Kołobrzegu jest około 13 km, samochodem około 16 minut. Autobus jedzie z Ustronia Morskiego przez Sianożęty, Bagicz i Podczele do Kołobrzegu. To linia prywatna, więc rozkład, zwłaszcza poza sezonem, trzeba sprawdzić u przewoźnika i porównać z godzinami pracy lub lekcji.'] },
      { heading: 'Rynek nieruchomości i ceny z rejestru', paragraphs: ['Rejestr Cen Nieruchomości publikuje dane z opóźnieniem. Dla Sianożęt jest w nim za mało transakcji, żeby podać wiarygodną medianę, więc jej nie podajemy. Medianę dla całej gminy Ustronie Morskie opisujemy na stronie Ustronia Morskiego; to wartość dla gminy, nie dla Sianożęt.'] },
      { heading: 'Dla kogo są Sianożęty', paragraphs: ['Przy zakupie w Sianożętach liczy się odległość od morza i od Kołobrzegu; do Kołobrzegu jest stąd nieco bliżej niż z Ustronia Morskiego. Rodziny z dziećmi powinny sprawdzić dojazd do szkoły w Ustroniu Morskim.'] },
      { heading: 'Praktyczne wskazówki przy zakupie', paragraphs: ['Plan miejscowy i uchwały gminy sprawdź w urzędzie gminy Ustronie Morskie, bez przenoszenia zasad z Kołobrzegu. Przy apartamencie w obiekcie z recepcją zapytaj o zarządcę i o to, jak rozliczane są koszty w miesiącach bez gości. W razie wątpliwości prawnych sprawdź je z notariuszem lub prawnikiem.'] },
    ],
    faq: [
      { q: 'Ile jest z Sianożęt do centrum Kołobrzegu?', a: 'Około 13 km, czyli około 16 minut samochodem. Autobus z Ustronia Morskiego jedzie przez Sianożęty, Bagicz i Podczele.' },
      { q: 'Czy Sianożęty to to samo co Ustronie Morskie?', a: 'Nie. To osobna, mniejsza miejscowość w tej samej gminie, połączona zabudową z Ustroniem Morskim. Szkoła podstawowa jest w Ustroniu.' },
      { q: 'Dlaczego nie podajecie mediany cen z rejestru dla Sianożęt?', a: 'Dla Sianożęt jest w rejestrze za mało transakcji, żeby podać wiarygodną medianę. Wartość dla całej gminy Ustronie Morskie jest na stronie Ustronia Morskiego.' },
    ],
    closing: 'Masz pytania o Sianożęty albo chcesz tu sprzedać nieruchomość? Zadzwoń lub napisz do biura Invest Rent.',
  },
  {
    slug: 'ustronie-morskie',
    name: 'Ustronie Morskie',
    cityNames: ['Ustronie Morskie'],
    gmina: 'Ustronie Morskie',
    distanceKm: 'ok. 14 km',
    driveMin: 'ok. 17 min',
    residents: 'ok. 2,4 tys.',
    bus: 'linia Ustronie – Kołobrzeg',
    school: 'w miejscowości',
    // RCN, poziom GMINY Ustronie Morskie (obejmuje Sianożęty), 2025-01-16..2026-01-22: 158 transakcji, mediana 12 462 zł/m2
    rcn: { n: 158, medianPerM2: 12462, period: '01.2025–01.2026', level: 'gmina' },
    status: 'approved',
    summary:
      'Ustronie Morskie leży ok. 14 km od centrum Kołobrzegu — samochodem ok. 17 minut. Wieś liczy ok. 2,4 tys. mieszkańców, a w sezonie liczba osób na miejscu wyraźnie rośnie. Zabudowa to przede wszystkim apartamenty, hotele i pensjonaty. Do Kołobrzegu jeździ autobus przez Sianożęty, Bagicz i Podczele; w miejscowości działa szkoła podstawowa, są sklepy i gabinety lekarza rodzinnego, a liceum jest w Kołobrzegu.',
    sections: [
      { heading: 'Charakter miejscowości', paragraphs: ['Ustronie Morskie leży około 14 km od centrum Kołobrzegu; samochodem dojazd zajmuje około 17 minut. Według spisu z 2021 roku wieś liczy około 2,4 tys. mieszkańców, a w sezonie liczba osób na miejscu wyraźnie rośnie. Poza sezonem jest znacznie spokojniej, ale mieszkają tu stali mieszkańcy. Źródła opisują okolicę jako zieloną i cichą. Z Ustroniem Morskim sąsiadują, i są z nim połączone, Sianożęty, położone w tej samej gminie.'] },
      { heading: 'Dojazd i komunikacja', paragraphs: ['Do Kołobrzegu kursuje autobus przez Sianożęty, Bagicz i Podczele; rozkład należy sprawdzić u przewoźnika. W miejscowości działa szkoła podstawowa im. Marii Konopnickiej, a liceum znajduje się w Kołobrzegu. Są tu sklepy oraz gabinety lekarza rodzinnego; godziny przyjęć i telefony trzeba potwierdzić bezpośrednio w placówce.'] },
      { heading: 'Rynek nieruchomości i ceny z rejestru', paragraphs: ['W Rejestrze Cen Nieruchomości dla gminy Ustronie Morskie od stycznia 2025 do stycznia 2026 zapisano 158 transakcji lokali mieszkalnych na wolnym rynku. Mediana cen transakcyjnych wyniosła około 12,5 tys. zł/m². Warto pamiętać, że to wartość dla całej gminy, więc obejmuje także Sianożęty, a nie wyłącznie samo Ustronie Morskie. Rejestr publikuje dane z opóźnieniem, dlatego jest to obraz minionego roku, a nie aktualny stan rynku.', 'Ceny ofertowe z naszej bazy pokazujemy w podsumowaniu powyżej tylko wtedy, gdy ofert w miejscowości jest co najmniej trzy.'] },
      { heading: 'Dla kogo jest Ustronie Morskie', paragraphs: ['Kupują tu osoby z całej Polski, a także z Niemiec. Miejscowość przyciąga tych, którzy cenią zieleń i ciszę oraz akceptują, że poza sezonem ruch jest mniejszy. Odległość od plaży zależy od konkretnej oferty i waha się od około 100 m do około 1 km, co dla jednych jest warunkiem koniecznym, a dla innych kwestią drugorzędną. Można ją rozważać zarówno jako miejsce na pobyt rekreacyjny, jak i jako adres na cały rok.'] },
      { heading: 'Praktyczne wskazówki przy zakupie', paragraphs: ['Odległość od plaży warto sprawdzić na miejscu pieszo: różnica między 100 m a 1 km to różnica między krótkim a dłuższym spacerem. Dobrze odwiedzić miejscowość w sezonie i poza nim, bo jej rytm zmienia się wyraźnie. Przy porównywaniu cen warto odróżniać medianę dla gminy od cen w konkretnej części miejscowości oraz ceny transakcyjne od ofertowych. Osoby planujące mieszkać tu na stałe powinny sprawdzić dojazd do pracy i rozkład autobusów w godzinach, w których faktycznie będą z niego korzystać.'] },
    ],
    faq: [
      { q: 'Ile jest z Ustronia Morskiego do centrum Kołobrzegu?', a: 'Około 14 km, czyli około 17 minut samochodem. Kursuje też autobus przez Sianożęty, Bagicz i Podczele.' },
      { q: 'Czy w Ustroniu Morskim mieszka się przez cały rok?', a: 'Tak, w miejscowości mieszkają stali mieszkańcy, jest szkoła podstawowa i są sklepy. Poza sezonem jest znacznie spokojniej.' },
      { q: 'Jaka jest mediana cen transakcyjnych?', a: 'Dla gminy Ustronie Morskie (razem z Sianożętami), lokale mieszkalne na wolnym rynku, styczeń 2025 – styczeń 2026, 158 transakcji: około 12,5 tys. zł/m². Dane rejestru są publikowane z opóźnieniem.' },
    ],
  },
  {
    slug: 'dzwirzyno',
    name: 'Dźwirzyno',
    cityNames: ['Dźwirzyno', 'Dzwirzyno'],
    gmina: 'Kołobrzeg',
    distanceKm: 'ok. 14 km',
    driveMin: 'ok. 22 min',
    residents: 'ok. 660',
    bus: 'Express Bus, PKS',
    school: 'w miejscowości',
    // RCN, obręb Dźwirzyno od 2024-10-01: 7 transakcji -> brak mediany (próba < 10)
    rcn: null,
    status: 'draft',
    summary:
      'Dźwirzyno leży w gminie Kołobrzeg, ok. 14 km od centrum miasta (ok. 22 minuty autem), między morzem a jeziorem Resko Przymorskie. Do Kołobrzegu kursują autobusy Express Bus i PKS; na miejscu są szkoła podstawowa i sklepy.',
    sections: [
      { heading: 'Charakter miejscowości', paragraphs: ['Dźwirzyno leży w gminie Kołobrzeg, między morzem a jeziorem Resko Przymorskie. W sezonie liczba osób na miejscu wyraźnie rośnie, poza sezonem jest cicho. Dominują apartamenty, hotele i pensjonaty. Przy zakupie liczą się tu dwie odległości zamiast jednej: do plaży i do jeziora. W ogłoszeniu nie zawsze podano obie, więc przy konkretnym lokalu warto dopytać o każdą.'] },
      { heading: 'Dojazd i komunikacja', paragraphs: ['Do centrum Kołobrzegu jest stąd około 14 km, samochodem około 22 minut; czas zależy od pory dnia i sezonu. Przez Dźwirzyno kursuje Express Bus na trasie Kołobrzeg–Grzybowo–Dźwirzyno–Mrzeżyno–Trzebiatów oraz PKS Gryfice na trasie Kołobrzeg–Świnoujście; rozkłady podają przewoźnicy. Na miejscu są sklepy i szkoła podstawowa im. Jana Pawła II, a liceum jest w Kołobrzegu.'] },
      { heading: 'Rynek nieruchomości i ceny z rejestru', paragraphs: ['Rejestr Cen Nieruchomości zbiera ceny z aktów notarialnych i publikuje je z opóźnieniem. Dla Dźwirzyna jest w nim za mało transakcji, żeby podać wiarygodną medianę, więc jej nie podajemy. Cenę konkretnego lokalu trzeba oceniać osobno, bo przy tak małej próbie jedna sprzedaż przesuwa wynik.'] },
      { heading: 'Dla kogo jest Dźwirzyno', paragraphs: ['Wśród kupujących są osoby z całej Polski i z Niemiec. Decydują zwykle dwa kryteria: odległość od morza i odległość od Kołobrzegu. W Dźwirzynie dochodzi do tego jezioro, więc przy wyborze lokalu liczy się też odległość od niego.'] },
      { heading: 'Praktyczne wskazówki przy zakupie', paragraphs: ['Trasę do plaży i do jeziora przejdź pieszo, bo odległość z ogłoszenia nie mówi, którędy się idzie. Dźwirzyno najlepiej odwiedzić dwa razy, w sezonie i poza nim; różnica w liczbie osób jest tu wyraźna. Przy apartamencie w kompleksie z obsługą hotelową przeczytaj umowę z operatorem i regulamin wspólnoty: kto prowadzi najem, jakie są koszty utrzymania poza sezonem i czy właściciel może korzystać z lokalu w każdym terminie. W razie wątpliwości prawnych sprawdź je z notariuszem lub prawnikiem. Plan miejscowy dla działki, na której stoi budynek, sprawdza się w gminie Kołobrzeg.'] },
    ],
    faq: [
      { q: 'Jak dojechać z Kołobrzegu do Dźwirzyna?', a: 'Samochodem około 14 km i około 22 minut. Kursują też Express Bus i PKS Gryfice.' },
      { q: 'W jakiej gminie leży Dźwirzyno?', a: 'W gminie Kołobrzeg, więc plan miejscowy i opłaty lokalne ustala ta gmina. Sianożęty i Ustronie Morskie leżą już w gminie Ustronie Morskie.' },
      { q: 'Dlaczego nie podajecie mediany cen z rejestru?', a: 'Dla Dźwirzyna jest w rejestrze za mało transakcji, żeby podać wiarygodną medianę.' },
    ],
    closing: 'Jeśli myślisz o kupnie lub sprzedaży w Dźwirzynie, zadzwoń lub napisz do biura Invest Rent.',
  },
  {
    // SZKIC 10.11.2026 (SEO): status 'hidden' - nic publicznego do czasu: Krytyk >= 9 + Prawnik + niezależny recenzent faktów + zgoda Daniela.
    // Fakty i źródła: _wspolne_pliki/SEO_fakty_trzebiatow_rewal_2026_11_10.md (pewność przy każdym polu).
    // DO POTWIERDZENIA przed awansem: mieszkańcy NSP 2021 (GUS BDL), przychodnia, połączenia kolejowe wg przewoźnika, rozkład autobusów, odległość do morza (Wikipedia: ok. 9 km), szkoły (źródło wtórne).
    slug: 'trzebiatow',
    name: 'Trzebiatów',
    cityNames: ['Trzebiatów', 'Trzebiatow'],
    gmina: 'Trzebiatów',
    // OSRM (publiczny router), centrum Trzebiatowa -> Kołobrzeg, 10.11.2026: 28,9 km, 33 min (czas teoretyczny, w sezonie dłuższy)
    distanceKm: 'ok. 29 km',
    driveMin: 'ok. 33 min',
    residents: null,
    bus: 'Express Bus Kołobrzeg–Trzebiatów (rozkład u przewoźnika)',
    school: 'w Trzebiatowie',
    rcn: null,
    status: 'hidden',
    summary:
      'Trzebiatów to historyczne miasto w powiecie gryfickim, ok. 29 km i ok. 33 minuty autem od centrum Kołobrzegu. Ma zachowane Stare Miasto z gotyckim kościołem z XIII wieku i fragmentami murów obronnych, a do Bałtyku jest stąd około 9 km. Szukasz domu, działki albo mieszkania w mniejszym mieście, z dojazdem do Kołobrzegu — w naszym katalogu bywają tu oferty różnych typów.',
    sections: [
      { heading: 'Charakter miejscowości', paragraphs: ['Trzebiatów to miasto, a nie nadmorski kurort: siedziba gminy miejsko-wiejskiej w powiecie gryfickim, położona około 9 km od Morza Bałtyckiego. Najcenniejszą częścią jest Stare Miasto z szachownicowym układem ulic, ujęte w całości w rejestr zabytków. Zachowały się gotycki kościół Macierzyństwa NMP z XIII wieku, fragmenty ceglanych murów miejskich i Baszta Kaszana, jest też park Królewski Gaj. Dla kupującego oznacza to inną skalę niż w miejscowościach przy plaży: zabudowa jest miejska, a życie nie kręci się wokół sezonu.'] },
      { heading: 'Dojazd i komunikacja', paragraphs: ['Do centrum Kołobrzegu jedzie się samochodem około 33 minut (około 29 km); to czas teoretyczny, w sezonie letnim droga bywa dłuższa. Na trasie Kołobrzeg–Trzebiatów kursuje Express Bus. Miasto jest też związane z koleją od końca XIX wieku, ale aktualne połączenia pociągów i godziny odjazdów sprawdź w rozkładzie przewoźnika, bo mogą się zmieniać. W Trzebiatowie działają dwie szkoły podstawowe i szkoły ponadpodstawowe; przypisanie dziecka do obwodu potwierdza gmina.'] },
      { heading: 'Oferty w Trzebiatowie', paragraphs: ['W naszym katalogu pojawiają się w Trzebiatowie mieszkania, domy, działki i lokale użytkowe. Aktualną listę widzisz poniżej na tej stronie; jeśli nic nie pasuje do Twoich potrzeb, zapytaj w biurze o propozycje, które mamy w tej miejscowości i okolicy.'] },
      { heading: 'Praktyczne wskazówki przy zakupie', paragraphs: ['Przy zakupie w Trzebiatowie sprawdź na miejscu realną drogę do plaży i czas dojazdu do pracy lub szkoły, bo odległość z ogłoszenia bywa podawana w linii prostej. Przy domach i działkach zajrzyj do miejscowego planu zagospodarowania przestrzennego i sprawdź dostęp do mediów oraz drogi. Przy starszej zabudowie w ścisłym centrum zapytaj, czy budynek podlega ochronie konserwatorskiej, bo wpływa to na zakres remontu.'] },
    ],
    faq: [
      { q: 'Ile jest z Trzebiatowa do centrum Kołobrzegu?', a: 'Około 29 km, czyli około 33 minut samochodem (czas teoretyczny, w sezonie dłuższy). Kursuje też Express Bus; rozkład sprawdź u przewoźnika.' },
      { q: 'Czy Trzebiatów leży nad morzem?', a: 'Nie bezpośrednio: do Bałtyku jest stąd około 9 km. To miasto z historycznym Starym Miastem, a nie miejscowość przy plaży.' },
      { q: 'Jakie nieruchomości są w Trzebiatowie?', a: 'W katalogu bywają mieszkania, domy, działki i lokale użytkowe; aktualna lista jest na tej stronie.' },
    ],
  },
]

export const HUB = {
  path: '/nadmorskie-miejscowosci-kolobrzeg',
  title: 'Nadmorskie miejscowości pod Kołobrzegiem — porównanie',
  description:
    'Ustronie Morskie, Sianożęty, Dźwirzyno i Grzybowo: dojazd do Kołobrzegu, plaża, komunikacja, szkoły i oferty nieruchomości w jednym porównaniu.',
  h1: 'Nadmorskie miejscowości pod Kołobrzegiem — porównanie dla kupujących',
  intro:
    'Kołobrzeg jest największym i najlepiej rozwiniętym rynkiem nieruchomości na tym odcinku wybrzeża: ma pełną infrastrukturę i najszerszą ofertę, także w naszym katalogu. Wokół miasta leżą mniejsze miejscowości o innym charakterze — spokojniejsze, bardziej zielone, o mniejszej skali i innym typie zabudowy. Dla części kupujących to dobre uzupełnienie rynku kołobrzeskiego, a nie jego zamiennik. Poniżej porównujemy cztery z nich — Ustronie Morskie, Sianożęty, Dźwirzyno i Grzybowo — na podstawie faktów, które sprawdzamy w pracy: dojazd, komunikacja, szkoły, plaża i aktualna oferta.',
  tableNote:
    'Ceny ofertowe pochodzą z naszej bazy ofert (nie są cenami transakcyjnymi ani poziomem całego rynku); zakres pokazujemy tylko przy co najmniej 3 ofertach. Ceny transakcyjne pochodzą z Rejestru Cen Nieruchomości (RCN; dane do stycznia 2026 — rejestr publikuje z opóźnieniem) i dotyczą lokali mieszkalnych na wolnym rynku; medianę podajemy tylko przy próbie co najmniej 10 transakcji. Mediana dla gminy Ustronie Morskie obejmuje także Sianożęty, więc te dwie wartości nie są niezależne. Wartości z różnych miejscowości nie są wprost porównywalne: różnią się strukturą (nowe apartamenty i rynek wtórny, powierzchnia lokali).',
  buyersHeading: 'Kto kupuje w tych miejscowościach',
  buyers:
    'Kupują osoby z całej Polski, a także Niemcy. Mają różne potrzeby: inną skalę miejscowości, inny typ zabudowy, inną okolicę. Przy wyborze najczęściej liczą się dwie rzeczy: odległość od morza i odległość od Kołobrzegu.',
  differentHeading: 'Co wyróżnia te miejscowości',
  different:
    'Są to miejscowości o innym charakterze niż miasto: mniejsza skala, więcej zieleni i natury, spokojniejsza okolica. Jest też uczciwa uwaga: życie koncentruje się w nich głównie w sezonie, a poza sezonem jest tu wyraźnie ciszej — mieszkają stali mieszkańcy, ale ruch jest mniejszy. Dla jednych to zaleta, dla innych powód, by wybrać inną lokalizację; każda miejscowość znajduje swojego odbiorcę.',
  dailyHeading: 'Dojazd i codzienność',
  daily:
    'Do każdej z tych miejscowości dojeżdża się z Kołobrzegu samochodem w kilkanaście minut, kursują też autobusy; rozkłady sprawdzaj u przewoźników. Sklepy są w każdej z nich, a liceum jest w Kołobrzegu. Transakcje odbywają się przez cały rok, w zależności od tego, czego kto szuka.',
  faq: [
    { q: 'Która miejscowość jest najbliżej Kołobrzegu?', a: 'Grzybowo: ok. 8 km, ok. 13 minut samochodem.' },
    { q: 'Czy da się tu mieszkać przez cały rok?', a: 'Tak, są stali mieszkańcy; poza sezonem jest wyraźnie ciszej.' },
    { q: 'Ile jest do plaży?', a: 'Zależy od oferty: od ok. 100 m do ok. 1 km.' },
    {
      q: 'Czym te miejscowości różnią się od Kołobrzegu?',
      a: 'Charakterem, skalą i typem zabudowy: są mniejsze i bardziej zielone, a zabudowa to głównie apartamenty, hotele i pensjonaty (Grzybowo — również domy i obiekty inwestycyjne). Kołobrzeg ma pełną infrastrukturę i największą ofertę.',
    },
    { q: 'Skąd wiecie, jaka jest oferta?', a: 'Aktualne oferty widać w katalogu; jeśli nie ma tam odpowiedniej, zapytaj w biurze o propozycje.' },
  ],
  cta: 'Napisz lub zadzwoń do biura — powiemy, jakie propozycje mamy aktualnie w tych miejscowościach i w Kołobrzegu.',
}

export function getLocality(slug: string): LocalityContent | undefined {
  return LOCALITIES.find(l => l.slug === slug)
}
