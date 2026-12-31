import { FAQ_KUPUJACY } from '../rynekCen'

// Treści stron listingu sprzedaży (SEO, plan TOP Kołobrzeg poz. 1; specyfikacja: _wspolne_pliki/SEO_specyfikacja_strony_sprzedazy_i_miejscowosci_dla_Codexa_2026_10_12.md).
// Zasady: bez liczb cen z pamięci, bez obietnic i twierdzeń prawnych, Kołobrzeg opisany neutralnie-pozytywnie, bez nazw inwestycji deweloperskich.

export type SaleSection = { heading: string; paragraphs: string[]; bullets?: string[] }
export type SaleListingContent = {
  priceBlock?: 'kupujacy'
  propertyType: 'mieszkanie' | 'dom' | 'dzialka'
  path: string
  title: string
  description: string
  h1: string
  lead: string
  sections: SaleSection[]
  faq: { q: string; a: string }[]
  breadcrumb: string
  cta?: string
}

export const MIESZKANIA: SaleListingContent = {
  priceBlock: 'kupujacy',
  propertyType: 'mieszkanie',
  path: '/mieszkania-na-sprzedaz-kolobrzeg',
  title: 'Mieszkania na sprzedaż Kołobrzeg – oferty',
  description: 'Mieszkania na sprzedaż w Kołobrzegu: oferty InvestRent i ceny za m² z transakcji w mieście. Sprawdź, ile kosztuje metr.',
  h1: 'Mieszkania na sprzedaż w Kołobrzegu',
  breadcrumb: 'Mieszkania na sprzedaż',
  lead: 'Aktualne oferty mieszkań w Kołobrzegu i okolicach. Pomagamy znaleźć lokal, który pasuje do Twojego budżetu i sposobu korzystania, od apartamentu blisko plaży po mieszkanie na stałe.',
  sections: [
    {
      heading: 'Jak wygląda rynek mieszkań w Kołobrzegu',
      paragraphs: [
        'Kołobrzeg to miasto o dwóch rytmach: sezonowym i całorocznym. Część mieszkań kupowana jest z myślą o wypoczynku i wynajmie krótkoterminowym, część przez osoby, które chcą tu mieszkać na stałe. To wpływa na ofertę: w centrum i blisko morza przeważają niewielkie apartamenty, a w dzielnicach oddalonych od plaży częściej znajdziesz większe lokale rodzinne.',
        'Ceny zależą od lokalizacji, piętra, standardu i stanu technicznego. Aktualne ceny ofertowe zobaczysz przy każdym ogłoszeniu, a ceny transakcyjne z miasta Kołobrzeg znajdziesz poniżej.',
      ],
    },
    {
      heading: 'Na co zwrócić uwagę przed zakupem',
      paragraphs: ['Przy wyborze mieszkania warto przejść przez krótką listę kontrolną:'],
      bullets: [
        'cel zakupu: mieszkanie na stałe, wypoczynek czy wynajem; od tego zależy lokalizacja i metraż,',
        'odległość od morza i komunikacji, a także hałas w sezonie,',
        'stan techniczny budynku i wspólnoty (fundusz remontowy, planowane prace),',
        'forma własności, księga wieczysta i ewentualne obciążenia,',
        'koszty utrzymania: czynsz administracyjny, ogrzewanie, opłaty sezonowe.',
      ],
    },
    {
      heading: 'Jak pracujemy z kupującymi',
      paragraphs: [
        'Dla osoby kupującej nasza pomoc w poszukiwaniu i negocjacjach jest bezpłatna. Poznajemy Twoje potrzeby, przedstawiamy dopasowane oferty, organizujemy oglądanie i towarzyszymy w formalnościach. Szczegóły znajdziesz na stronie o kupnie nieruchomości, a jeśli chcesz najpierw sprawdzić wartość własnego mieszkania, skorzystaj z kalkulatora wyceny.',
      ],
    },
  ],
  faq: [
    ...FAQ_KUPUJACY,
    { q: 'Czy w ofertach są tylko mieszkania z samego Kołobrzegu?', a: 'Pokazujemy mieszkania z Kołobrzegu i okolicznych miejscowości nadmorskich. Lokalizację widać przy każdej ofercie, a listę można zawęzić filtrem.' },
    { q: 'Czy mogę obejrzeć mieszkanie, jeśli mieszkam daleko?', a: 'Tak. Umawiamy termin oglądania z wyprzedzeniem i dopasowujemy go do Twojego przyjazdu. Przed spotkaniem możemy przesłać dodatkowe informacje i zdjęcia.' },
    { q: 'Czy pomagacie w sprawach formalnych przy zakupie?', a: 'Towarzyszymy w kolejnych krokach transakcji i wskazujemy, jakie dokumenty warto sprawdzić. W kwestiach prawnych zalecamy konsultację z notariuszem lub prawnikiem.' },
    { q: 'Jak szybko dostanę odpowiedź po zgłoszeniu?', a: 'Odpowiadamy najpóźniej w ciągu 24 godzin od zgłoszenia.' },
  ],
}

export const DOMY: SaleListingContent = {
  propertyType: 'dom',
  path: '/domy-na-sprzedaz-kolobrzeg',
  title: 'Domy na sprzedaż Kołobrzeg – oferty',
  description: 'Domy nad morzem na sprzedaż w Kołobrzegu i okolicy. Aktualne oferty Invest Rent, lista kontrolna przed zakupem i pomoc w wyborze.',
  h1: 'Domy na sprzedaż w Kołobrzegu i nad morzem',
  breadcrumb: 'Domy na sprzedaż',
  lead: 'Domy nad morzem na sprzedaż w Kołobrzegu i pobliskich miejscowościach. Dobierzemy oferty pod Twoje potrzeby i zorganizujemy prezentację nieruchomości.',
  sections: [
    {
      heading: 'Domy nad morzem w Kołobrzegu i okolicy',
      paragraphs: [
        'W samym Kołobrzegu domów jest mniej niż mieszkań, dlatego warto spojrzeć też na okoliczne miejscowości nad morzem, takie jak Grzybowo, Dźwirzyno, Ustronie Morskie czy Sianożęty. Miejscowość widać przy każdej ofercie, a aktualne ceny ofertowe przy ogłoszeniach.',
      ],
    },
    {
      heading: 'Co sprawdzić przed zakupem domu',
      paragraphs: [],
      bullets: [
        '**Zagrożenie powodziowe.** Urzędowe mapy w Hydroportalu Wód Polskich pokazują zagrożenie od strony morza i rzek.',
        '**Pas nadbrzeżny.** Przy brzegu morza obowiązują pasy techniczny i ochronny. Sprawdź w urzędzie morskim, czy działka leży w którymś z nich.',
        '**Strefy uzdrowiskowe.** Kołobrzeg jest uzdrowiskiem ze strefami ochrony A, B i C. Co wolno w każdej z nich, określa statut uzdrowiska w BIP miasta.',
        '**Przeznaczenie terenu.** Sprawdź plan miejscowy, a gdy go nie ma, warunki zabudowy. Dotyczy to także domu, który ma służyć turystom.',
        '**Media i stan techniczny.** Przyłącza, ogrzewanie, dach, instalacje i koszty utrzymania.',
        '**Stan prawny.** Księga wieczysta działki i budynku: właściciel, obciążenia, służebności.',
      ],
    },
    {
      heading: 'Co dla Ciebie robimy',
      paragraphs: [
        'Dobieramy oferty do Twoich potrzeb, organizujemy prezentacje nieruchomości, pomagamy przy dokumentach i negocjacjach. Dla kupującego nasza pomoc jest bezpłatna. Dom z nietypowym stanem prawnym lub technicznym? Zajrzyj na stronę o trudnych nieruchomościach.',
      ],
    },
  ],
  faq: [
    { q: 'Czy w ofertach są tylko domy z Kołobrzegu?', a: 'Nie. Pokazujemy też domy z okolicznych miejscowości nadmorskich. Miejscowość widać przy każdej ofercie.' },
    { q: 'Czy dom nad morzem można wynajmować turystom?', a: 'Zależy to od przeznaczenia terenu i formy najmu. Obiekt, w którym świadczy się usługi noclegowe, zgłasza się do ewidencji prowadzonej przez gminę. Kwestie podatkowe najlepiej omówić z doradcą podatkowym przed zakupem.' },
    { q: 'Czy dom z działką jest w jednej ofercie?', a: 'Zwykle tak. Opis podaje powierzchnię działki i budynku, a szczegóły potwierdzamy przed prezentacją.' },
    { q: 'Czy sprawdzacie stan prawny przed transakcją?', a: 'Zwracamy uwagę na dokumenty i księgę wieczystą oraz wskazujemy, co warto zweryfikować. W sprawach prawnych zalecamy konsultację z notariuszem lub prawnikiem.' },
    { q: 'Jak szybko dostanę odpowiedź po zgłoszeniu?', a: 'Odpowiadamy najpóźniej w ciągu 24 godzin od zgłoszenia.' },
  ],
  cta: 'Napisz lub zadzwoń i powiedz, jakiego domu szukasz, a my wskażemy pasujące oferty.',
}

export const DZIALKI: SaleListingContent = {
  propertyType: 'dzialka',
  path: '/dzialki-na-sprzedaz-kolobrzeg',
  title: 'Działki na sprzedaż Kołobrzeg i okolice – oferty',
  description: 'Działki na sprzedaż w Kołobrzegu i okolicznych miejscowościach nad Bałtykiem: aktualne oferty biura InvestRent i wskazówki przed zakupem.',
  h1: 'Działki na sprzedaż w Kołobrzegu i okolicy',
  breadcrumb: 'Działki na sprzedaż',
  lead: 'Aktualne oferty działek w Kołobrzegu i okolicznych miejscowościach nad morzem. Pomagamy wybrać działkę pod dom, inwestycję lub rekreację i zebrać informacje, które warto sprawdzić przed zakupem.',
  sections: [
    {
      heading: 'Działki w Kołobrzegu i okolicznych miejscowościach',
      paragraphs: [
        'Działki oferujemy w Kołobrzegu i w okolicznych miejscowościach nadmorskich oraz gminach sąsiednich; miejscowość widać przy każdej ofercie. Cena, możliwości zabudowy i odległość od morza różnią się zależnie od miejsca, więc nie podajemy jednej „średniej”. Aktualne ceny ofertowe widzisz przy każdym ogłoszeniu.',
        'Przy działkach wiele zależy od celu: inaczej wybiera się teren pod dom całoroczny, inaczej pod inwestycję lub działkę rekreacyjną. Zanim zawęzisz poszukiwania, warto określić, ile ma kosztować całość: zakup, przyłącza, prace przygotowawcze i budowa.',
      ],
    },
    {
      heading: 'Na co zwrócić uwagę przed zakupem działki',
      paragraphs: ['Przy każdej działce warto zebrać te same informacje:'],
      bullets: [
        'przeznaczenie terenu i zasady zabudowy (plan miejscowy albo decyzja o warunkach zabudowy w urzędzie gminy),',
        'dostęp do drogi publicznej i stan drogi dojazdowej,',
        'media: prąd, woda, kanalizacja, gaz; odległość do przyłączy i koszt ich doprowadzenia,',
        'kształt, ukształtowanie i warunki gruntowe,',
        'księga wieczysta, obciążenia i służebności,',
        'otoczenie: sąsiednia zabudowa, hałas, sezonowość ruchu.',
      ],
    },
    {
      heading: 'Jak możemy pomóc',
      paragraphs: [
        'Przedstawiamy dopasowane oferty, umawiamy oglądanie i towarzyszymy w negocjacjach. Dla kupującego nasza pomoc jest bezpłatna. W sprawach prawnych i formalnych dotyczących konkretnej działki zalecamy konsultację z notariuszem lub prawnikiem. Więcej o samym mieście znajdziesz na stronie o nieruchomościach w Kołobrzegu.',
      ],
    },
  ],
  faq: [
    { q: 'Czy w ofertach są tylko działki z Kołobrzegu?', a: 'Pokazujemy działki z Kołobrzegu i okolicznych miejscowości. Lokalizacja jest podana przy każdej ofercie.' },
    { q: 'Czy mogę zapytać o możliwość zabudowy konkretnej działki?', a: 'Tak, przekażemy dostępne informacje z oferty. Ostateczne ustalenia dotyczące zabudowy należy potwierdzić w urzędzie gminy.' },
    { q: 'Czy pomagacie w sprawach formalnych przy zakupie?', a: 'Towarzyszymy w kolejnych krokach transakcji i wskazujemy, jakie dokumenty warto sprawdzić. W kwestiach prawnych zalecamy konsultację z notariuszem lub prawnikiem.' },
    { q: 'Jak szybko dostanę odpowiedź po zgłoszeniu?', a: 'Odpowiadamy najpóźniej w ciągu 24 godzin od zgłoszenia.' },
  ],
}
