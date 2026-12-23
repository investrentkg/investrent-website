/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // NAPRAWA (22.08, audyt PageSpeed - zgoda Daniela po sprawdzeniu cennika
    // Vercel): "unoptimized: true" bylo TU wczesniej, wylaczajac calkowicie
    // wbudowana kompresje/skalowanie/konwersje do WebP dla calej strony -
    // glowna przyczyna 7+ MB niepotrzebnie ciezkich zdjec ofert (LCP 9,2s na
    // telefonie). Plan Vercel liczy koszt per UNIKALNE zrodlowe zdjecie
    // przetworzone (nie per odslona - raz zoptymalizowane jest cache'owane),
    // przy skali InvestRent (~30-40 aktywnych ofert) realistyczny koszt to
    // praktycznie zero w darmowym limicie 5000/miesiac.
    //
    // NAPRAWA (25.08, Daniel: limit 5000/miesiac wyczerpany w 3 dni od
    // powyzszej zmiany - realne zuzycie okazalo sie wyzsze niz zaklada
    // powyzszy komentarz). Zbadane: prawie wszystkie komponenty <Image> juz
    // mialy poprawnie ustawiony "sizes" (ograniczajacy liczbe generowanych
    // wariantow szerokosci) - to NIE byla glowna przyczyna, tylko 3 drobne,
    // stale-wymiarowe miniaturki/awatary go nie mialy (dopisane przy okazji).
    // Prawdopodobniejsza przyczyna: brak jawnego minimumCacheTTL - bez tego
    // Next.js uzywa krotkiego domyslnego czasu cache na krawedzi sieci, wiec
    // TO SAMO zdjecie w TYM SAMYM rozmiarze mogло byc liczone jako nowa
    // transformacja przy kazdej wizycie po wygasnieciu cache (np. boty
    // indeksujace, powracajacy odwiedzajacy). Zdjecia ofert nieruchomosci
    // nie zmieniaja sie czesto - dlugi czas cache (31 dni) jest bezpieczny i
    // powinien znaczaco ograniczyc tempo zuzywania limitu w kolejnym
    // miesiacu rozliczeniowym.
    minimumCacheTTL: 2678400, // 31 dni w sekundach
    remotePatterns: [
      { protocol: 'https', hostname: 'sqpepaiqwxginqnglspl.supabase.co' },
      { protocol: 'https', hostname: 'images.unsplash.com' },
    ],
  },
  eslint: {
    ignoreDuringBuilds: true,  // ignoruj błędy ESLint przy buildzie
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  // ═══════════════════════════════════════════════════════════════════
  // PRZEKIEROWANIA 301 ZE STAREJ STRONY (Virgo Galactica) — KRYTYCZNE
  // (Daniel 30.07.2026: "nie chcę żeby zmiana platformy zaszkodziła
  // pozycjonowaniu, to ma byc terapia bez szoku dla Google").
  //
  // Stara strona (investrent.com.pl, platforma Virgo) ma inna strukture URL
  // niz nowa. Bez przekierowan kazdy stary, zaindeksowany adres zwrocilby
  // 404 w momencie przelaczenia domeny - Google traktuje to jako sygnal
  // negatywny (utracona tresc), a realni odwiedzajacy z linkow/zakladek
  // trafialiby na blad zamiast na strone.
  //
  // permanent: true = kod 301 (przekazuje "moc" SEO starego adresu na nowy,
  // nie 302 ktory tego nie robi).
  // ═══════════════════════════════════════════════════════════════════
  async redirects() {
    return [
      { source: '/de', destination: '/de/immobilien-kolberg', statusCode: 301 },
      // NAPRAWA (19.08, Google Search Console: "Duplikat, uzytkownik nie
      // oznaczyl strony kanonicznej" - alert). Kazda podstrona ma poprawnie
      // ustawiony <link rel="canonical"> zawsze wskazujacy na wersje z
      // "www" (patrz BASE_URL w oferty/page.tsx, oferty/[id]/page.tsx i
      // innych), ale bez fizycznego przekierowania serwera Google mogl
      // niezaleznie zaindeksowac obie wersje hosta. TA regula, nie osobny
      // middleware.ts - next.config redirects() wykonuja sie PRZED
      // middleware w kolejnosci Next.js, wiec umieszczenie tego tutaj
      // (zamiast w middleware) unika podwojnego przekierowania dla
      // wszystkich pozostalych regul ponizej (stary adres bez www ->
      // nowy adres bez www -> dopiero potem www, gdyby to bylo w middleware).
      // Jeden skok zamiast dwoch, dla kazdego zaindeksowanego adresu.
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'investrent.com.pl' }],
        destination: 'https://www.investrent.com.pl/:path*',
        permanent: true,
      },
      // Opinie Google po transakcji (Marketing, 02.11.2026): krotki stabilny adres do kodow QR i kart; 302 (tymczasowy), zeby cel
      // mozna bylo zmienic bez ponownego druku. Bez bramki i bez pytania o zadowolenie (formularz opinii Google od razu).
      // Nie ma w sitemapie; query (np. ?src=qr) dziala i jest ignorowane przez Google.
      { source: '/opinia', destination: 'https://search.google.com/local/writereview?placeid=ChIJeeKGItkVAEcR9xa56dLOQ_M', statusCode: 302 },
      // Proste zmiany nazw (czasowniki -> rzeczowniki)
      { source: '/kup',      destination: '/kupno',    permanent: true },
      { source: '/sprzedaj', destination: '/sprzedaz', permanent: true },
      { source: '/wynajmij', destination: '/wynajem',  permanent: true },
      // NAPRAWA (06.08, weryfikacja marki Google Ads API): ten adres zostal
      // juz podany Google jako link do polityki prywatnosci we wniosku o
      // Basic Access, ale strona nigdy nie istniala pod tym adresem -
      // prawdziwy jest /rodo. Przekierowanie zeby link nie 404-owal.
      { source: '/polityka-prywatnosci', destination: '/rodo', permanent: true },
      // SEO (31.10): /de nie istnial (404), a jedyna tresc DE to
      // /de/immobilien-kolberg - katalog /de ma tylko layout i strony prawne.
      { source: '/de', destination: '/de/immobilien-kolberg', permanent: true },
      // SEO (19.12): adresy zwracajace 404, ktore Google lub uzytkownicy probuja otwierac.
      // Bledne nazwy (sklejone z nazwa miejscowosci) kieruja na wlasciwa strone, skroty miejscowosci na liste miejscowosci.
      { source: '/kolobrzegKolobrzeg', destination: '/kolobrzeg', permanent: true },
      { source: '/kolobrzegKołobrzeg', destination: '/kolobrzeg', permanent: true },
      { source: '/kolobrzegKo%C5%82obrzeg', destination: '/kolobrzeg', permanent: true },
      { source: '/nadmorskie-miejscowosci-kolobrzeg/grzybowoGrzybowo', destination: '/nadmorskie-miejscowosci-kolobrzeg/grzybowo', permanent: true },
      { source: '/dzwirzyno', destination: '/nadmorskie-miejscowosci-kolobrzeg', permanent: true },
      { source: '/Dzwirzyno', destination: '/nadmorskie-miejscowosci-kolobrzeg', permanent: true },
      { source: '/sianozety', destination: '/nadmorskie-miejscowosci-kolobrzeg', permanent: true },
      { source: '/mrzezyno', destination: '/nadmorskie-miejscowosci-kolobrzeg', permanent: true },

      // Zaindeksowane kategorie sprzedazy kierujemy na dedykowane landing pages,
      // ktore maja wlasny canonical zamiast na filtrowana liste /oferty.
      { source: '/oferty/mieszkania', destination: '/mieszkania-na-sprzedaz-kolobrzeg', permanent: true },
      { source: '/oferty/domy',       destination: '/domy-na-sprzedaz-kolobrzeg',      permanent: true },
      { source: '/oferty/dzialki',    destination: '/dzialki-na-sprzedaz-kolobrzeg',   permanent: true },
      { source: '/oferty/lokale',     destination: '/oferty?property_type=lokal',      permanent: true },
      { source: '/oferty/hale',       destination: '/oferty?property_type=magazyn',    permanent: true },
      // NAPRAWA (31.07, Daniel: "zmiana nie moze byc szokiem dla wyszukiwarek"):
      // powyzsze reguly obejmowaly TYLKO gole, dwuczlonowe adresy. Sprawdzone
      // bezposrednio w indeksie Google (site:investrent.com.pl) - stara strona
      // mial TEZ trzeci segment (miasto/dzielnica) po typie nieruchomosci, np.
      // "/oferty/mieszkania/kolobrzeg" - realnie zaindeksowany adres, ktory
      // BEZ tej reguly zwracalby 404 zamiast przekierowania. Wildcard lapie
      // kazdy taki wariant (dowolne miasto/filtr), niezaleznie od tego czy go
      // znalazlem w wyszukiwarce czy nie.
      // Stare adresy wynajmu (np. /oferty/mieszkania/wynajem/ustronie-morskie) kierujemy na strone wynajmu, nie sprzedazy.
      { source: '/oferty/mieszkania/wynajem', destination: '/wynajem', permanent: true },
      { source: '/oferty/mieszkania/wynajem/:path*', destination: '/wynajem', permanent: true },
      { source: '/oferty/domy/wynajem', destination: '/wynajem', permanent: true },
      { source: '/oferty/domy/wynajem/:path*', destination: '/wynajem', permanent: true },
      { source: '/oferty/mieszkania/:path*', destination: '/mieszkania-na-sprzedaz-kolobrzeg', permanent: true },
      { source: '/oferty/domy/:path*',       destination: '/domy-na-sprzedaz-kolobrzeg',      permanent: true },
      { source: '/oferty/dzialki/:path*',    destination: '/dzialki-na-sprzedaz-kolobrzeg',   permanent: true },
      { source: '/oferty/lokale/:path*',     destination: '/oferty?property_type=lokal',      permanent: true },
      { source: '/oferty/hale/:path*',       destination: '/oferty?property_type=magazyn',    permanent: true },
      // "Obiekty" nie ma odpowiednika w nowym systemie typow nieruchomosci -
      // przekierowanie do ogolnej listy zamiast 404
      { source: '/oferty/obiekty',    destination: '/oferty', permanent: true },
      { source: '/oferty/obiekty/:path*', destination: '/oferty', permanent: true },

      // Strony per-agent (stare ID Virgo typu "ag-25731" nie maja odpowiednika
      // w nowych ID uzytkownikow CRM - nie da sie 1:1 zmapowac) -> ogolna lista
      { source: '/oferty/sf/:agentSlug*', destination: '/oferty', permanent: true },

      // Funkcje bez odpowiednika w nowym serwisie (ulubione po stronie
      // klienta, formularze "zglos nieruchomosc") -> strona glowna/kontakt
      { source: '/obserwowane',          destination: '/',        permanent: true },
      { source: '/oferuje-nieruchomosc', destination: '/sprzedaz', permanent: true },
      { source: '/szukam-nieruchomosci', destination: '/kupno',    permanent: true },

      // NOWE (14.08, Daniel: "jezeli uznasz ze blog bedzie przydatny w
      // pozycjonowaniu, mozemy zrobic taka podstrone") - blog TERAZ
      // FAKTYCZNIE ISTNIEJE (src/app/blog/), wiec przekierowanie ktore
      // wczesniej tu bylo ("/blog -> strona glowna, do czasu ewentualnego
      // zbudowania odpowiednika") stalo sie sprzeczne - blokowaloby
      // dostep do nowej, prawdziwej strony. Usuniete.

      // NAPRAWA (22.09, zgloszenie SEO/Pozycjonowanie): generator slugow
      // bloga (investrent-crm, blog.ts/blogScheduler.ts) mial bug NFD -
      // "l" nie ma dekompozycji kanonicznej w Unicode, wiec "Kolobrzeg"
      // stawalo sie "koobrzeg" zamiast "kolobrzeg" (naprawione u zrodla w
      // PR #364, ale TYLKO dla nowo generowanych slugow - 5 juz
      // opublikowanych, zaindeksowanych postow zostalo ze starym, blednym
      // slugiem). Te 5 wpisow zostalo recznie poprawionych w bazie na
      // docelowy, poprawny slug (ta sama, juz naprawiona funkcja slugify) -
      // te reguly przekierowuja stary, zaindeksowany przez Google adres na
      // nowy, zeby nie 404-owal i zeby "moc" SEO starego adresu przeszla
      // na nowy (301, nie 302).
      { source: '/blog/wynajem-mieszkania-w-koobrzegu-kompletny-przewodnik-dla-najemcow-i-wascicieli',
        destination: '/blog/wynajem-mieszkania-w-kolobrzegu-kompletny-przewodnik-dla-najemcow-i-wlascicieli', permanent: true },
      { source: '/blog/inwestycja-w-nieruchomosci-w-koobrzegu-czy-to-sie-naprawde-opaca',
        destination: '/blog/inwestycja-w-nieruchomosci-w-kolobrzegu-czy-to-sie-naprawde-oplaca', permanent: true },
      { source: '/blog/nieruchomosci-koobrzeg-co-warto-wiedziec-przed-zakupem-sprzedaza-lub-wynajmem-na',
        destination: '/blog/nieruchomosci-kolobrzeg-co-warto-wiedziec-przed-zakupem-sprzedaza-lub-wynajmem-n', permanent: true },
      { source: '/blog/jak-wybrac-biuro-nieruchomosci-w-koobrzegu-praktyczny-przewodnik-przed-podpisani',
        destination: '/blog/jak-wybrac-biuro-nieruchomosci-w-kolobrzegu-praktyczny-przewodnik-przed-podpisan', permanent: true },
      { source: '/blog/trudne-nieruchomosci-w-koobrzegu-czym-sa-i-jak-skutecznie-je-sprzedac-lub-kupic',
        destination: '/blog/trudne-nieruchomosci-w-kolobrzegu-czym-sa-i-jak-skutecznie-je-sprzedac-lub-kupic', permanent: true },

      // SEO (03.11.2026, krok 2 planu SEO v4): stare adresy ofert Virgo z prefiksem typu
      // ("/mieszkania-na-sprzedaz-419000zl-29m2-kolobrzeg-gw/7139368") kierujemy na
      // kategorie tego samego typu zamiast na ogolne /oferty - przekierowanie na
      // niepowiazana strone Google moze traktowac jak "miekki 404". Reguly musza byc
      // PRZED katch-all ponizej (pierwsza pasujaca wygrywa); typ "obiekty" zostaje
      // na /oferty (nowy system nie ma takiego typu).
      { source: '/mieszkania-na-sprzedaz-:slug/:id(\\d+)', destination: '/mieszkania-na-sprzedaz-kolobrzeg', permanent: true },
      { source: '/domy-na-sprzedaz-:slug/:id(\\d+)',       destination: '/domy-na-sprzedaz-kolobrzeg',      permanent: true },
      { source: '/dzialki-na-sprzedaz-:slug/:id(\\d+)',    destination: '/dzialki-na-sprzedaz-kolobrzeg',   permanent: true },
      { source: '/lokale-na-sprzedaz-:slug/:id(\\d+)',     destination: '/oferty?property_type=lokal',      permanent: true },
      { source: '/hale-na-sprzedaz-:slug/:id(\\d+)',       destination: '/oferty?property_type=magazyn',    permanent: true },

      // Kody QR z juz wygenerowanych PDF-ow prowadza na "/oferta/<slug>" (l. pojedyncza),
      // a strona oferty zyje pod "/oferty/<slug>". Musi byc PRZED katch-all ponizej.
      { source: '/oferta/:slug', destination: '/oferty/:slug', permanent: true },

      // KATCH-ALL: pojedyncze strony ofert na starej stronie mialy adresy typu
      // "/hale-na-sprzedaz-1390000zl-4000m2-gryfice/7150775" (slug + numeryczne
      // ID Virgo) - te ID nie maja zadnego odpowiednika w nowej bazie (inny
      // system, inne ID). Zamiast 404, przekierowanie do listy ofert - to
      // wciaz duzo lepszy sygnal dla Google (przekierowanie) niz strona bledu,
      // i realny odwiedzajacy trafia gdzies uzytecznie zamiast na "404".
      // Dopasowuje TYLKO adresy dwuczlonowe gdzie drugi czlon jest czysto
      // liczbowy - nie koliduje z zadna z istniejacych, znanych tras strony.
      { source: '/:slug/:id(\\d+)', destination: '/oferty', permanent: true },
    ]
  },
  // NAPRAWA BEZPIECZENSTWA (audyt koncowy 01.08) - strona nie miala ZADNYCH
  // jawnie skonfigurowanych naglowkow bezpieczenstwa. Celowo NIE dodaje tu
  // pelnego Content-Security-Policy - zle skonfigurowany CSP moglby zablokowac
  // Google Analytics/mapy/inne skrypty bez dokladnego przetestowania kazdego
  // z osobna, co byloby gorsze niz jego brak. Ponizsze sa bezpieczne,
  // standardowe i nie wymagaja dodatkowego strojenia.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          // Ochrona przed clickjackingiem - strona z formularzem kontaktowym
          // (lead gen) nie powinna dac sie osadzic w ukrytej ramce na cudzej
          // stronie w celu oszukania odwiedzajacego.
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          // Zapobiega "zgadywaniu" typu pliku przez przegladarke wbrew
          // deklarowanemu Content-Type - typowa ochrona przed niektorymi
          // atakami przez zle rozpoznane pliki.
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          // Ogranicza ile informacji o poprzedniej stronie (URL) wysylane jest
          // przy przechodzeniu na inna domene - rozsadny, prywatnosciowy domyslny.
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          // Jawnie wylacza dostep do kamery/mikrofonu/lokalizacji dla tej
          // strony - nie sa nigdzie uzywane, wiec nie ma powodu ich udostepniac.
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
      // NAPRAWA (audyt SEO/Core Web Vitals 09.09.2026): pliki statyczne z
      // /public (hero.jpg, hero-video.mp4, logo.png...) sa serwowane bez
      // hashowanej nazwy w URL, wiec Next.js domyslnie wysyla je z
      // "public, max-age=0, must-revalidate" - kazde odwiedziny wymuszaja
      // round-trip rewalidacji zamiast dlugiego cache jak przy /_next/static
      // (ktore MAJA hash w nazwie). Te konkretne pliki zmieniaja sie rzadko i
      // recznie (deploy), wiec dlugi cache jest bezpieczny - przy realnej
      // podmianie pliku warto dopisac wersje do nazwy (np. hero-v2.jpg).
      {
        source: '/:path*.(jpg|jpeg|png|webp|avif|svg|mp4|webm|ico)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=2592000, stale-while-revalidate=86400' },
        ],
      },
    ]
  },
}

module.exports = nextConfig
