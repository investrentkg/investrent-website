import type { Metadata } from 'next'
import Nav from '@/components/Nav'
import Footer from '@/components/Footer'
import SocialSidebar from '@/components/SocialSidebar'
import Breadcrumb from '@/components/Breadcrumb'
import { getOffice } from '@/lib/api'
import { serializeJsonLd } from '@/lib/jsonLd'
import { buildBreadcrumbJsonLd, buildServiceJsonLd } from '@/lib/seoSchemas'
import { buildPageMeta } from '@/lib/buildPageMeta'

const BASE = 'https://www.investrent.com.pl'
const PATH = '/sprzedaz-domu-kolobrzeg'
const TITLE = 'Sprzedaż domu w Kołobrzegu i okolicy | Invest Rent'
const DESCRIPTION = 'Sprzedajesz dom w Kołobrzegu lub okolicy? Jakie dokumenty i od czego zależy cena. Zadzwoń po bezpłatną analizę ceny, bez umowy.'
const H1 = 'Sprzedaż domu w Kołobrzegu'
const LEAD = 'Dom to działka, budynek i dokumenty, które trzeba złożyć w całość. Invest Rent prowadzi sprzedaż domów w Kołobrzegu i okolicy.'

export const revalidate = 3600

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: `${BASE}${PATH}` },
  ...buildPageMeta({ title: { absolute: TITLE }, description: DESCRIPTION, path: PATH }),
}

const FALLBACK_OFFICE = {
  name: 'Invest Rent',
  logo_url: '/logo.png',
  address: '',
  phone: '+48 731 554 341',
  email: 'biuro@investrent.com.pl',
  website: null,
  working_hours: null,
}

const FAQ = [
  { q: 'Czy analiza ceny domu jest płatna?', a: 'Nie. Bezpłatną analizę ceny domu przygotowuje biuro Invest Rent, bez umowy i bez zobowiązań.' },
  { q: 'Czym różni się analiza ceny od operatu szacunkowego?', a: 'Analiza ceny to wstępna ocena biura, która pomaga zdecydować o sprzedaży. Operat szacunkowy sporządza rzeczoznawca majątkowy po oględzinach i bywa potrzebny na przykład bankowi lub w sprawach spadkowych.' },
  { q: 'Jakie dokumenty są potrzebne do sprzedaży domu?', a: 'Zwykle odpis z księgi wieczystej, dokument nabycia, wypis z rejestru gruntów i mapa działki, dokumenty budynku, świadectwo charakterystyki energetycznej oraz informacje o przeznaczeniu działki i mediach. Pełną listę dla Twojego domu wskaże notariusz.' },
  { q: 'Czy można sprzedać dom, gdy sprawa spadkowa nie jest zamknięta albo jest kilku właścicieli?', a: 'Najpierw trzeba uporządkować prawa do domu. Kto i jakie zgody musi wyrazić, sprawdź z notariuszem lub prawnikiem, a my pomożemy zebrać dokumenty. Więcej o takich sprawach na stronie Trudne nieruchomości.' },
  { q: 'Czy sprzedajecie domy także poza Kołobrzegiem?', a: 'Tak, w okolicznych miejscowościach, między innymi w Grzybowie, Dźwirzynie, Ustroniu Morskim i Sianożętach. Zakres omawiamy w rozmowie, bo zależy od konkretnego domu.' },
]

const FAQ_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQ.map(item => ({
    '@type': 'Question',
    name: item.q,
    acceptedAnswer: { '@type': 'Answer', text: item.a },
  })),
}

export default async function SprzedazDomuPage() {
  const office = (await getOffice().catch(() => null)) ?? FALLBACK_OFFICE
  const schemas = [
    buildBreadcrumbJsonLd([
      { name: 'Strona główna', path: '/' },
      { name: H1, path: PATH },
    ]),
    buildServiceJsonLd({
      name: H1,
      description: DESCRIPTION,
      provider: 'Invest Rent',
      areaServed: 'Kołobrzeg i okolica',
      path: PATH,
    }),
    FAQ_SCHEMA,
  ]

  return (
    <>
      <Nav office={office} />
      <main id="glowna-tresc">
        <section className="sale-home-hero">
          <div className="sale-home-container">
            <Breadcrumb light crumbs={[{ label: 'Strona główna', href: '/' }, { label: H1 }]} />
            <h1>{H1}</h1>
            <p>{LEAD}</p>
            <div className="sale-home-hero-actions">
              <a className="sale-home-hero-phone" href="tel:+48731554341">731 554 341</a>
              <a className="sale-home-hero-contact" href="/kontakt">Napisz do nas</a>
            </div>
          </div>
        </section>

        <div className="sale-home-container sale-home-content">
          <section aria-labelledby="wartosc-domu">
            <h2 id="wartosc-domu">Z czego składa się wartość domu</h2>
            <p>Wartość domu zależy od wielu rzeczy naraz. Liczą się powierzchnia działki, jej położenie, rodzaj i wiek budynku oraz stan techniczny: dach, instalacje, ogrzewanie, ściany i okna.</p>
            <p>Dwa domy w tej samej okolicy mogą być warte różnie, bo różnią się działką, układem i stanem budynku. Dlatego rozmowę o cenie domu zaczynamy od szczegółów.</p>
          </section>

          <section aria-labelledby="dokumenty-domu">
            <h2 id="dokumenty-domu">Dokumenty domu</h2>
            <p>Dom ma więcej dokumentów niż mieszkanie, bo osobno trzeba potwierdzić prawa do działki i do budynku. Zakres zależy od konkretnego domu, a ostateczną listę wskaże notariusz. Zwykle potrzebne są:</p>
            <ul className="sale-home-document-list">
              <li>odpis z księgi wieczystej oraz sprawdzenie wpisów w niej, na przykład hipoteki,</li>
              <li>dokument, na podstawie którego jesteś właścicielem: akt zakupu lub darowizny albo dokument spadkowy,</li>
              <li>wypis z rejestru gruntów i mapa działki, z potwierdzeniem, że powierzchnia i granice zgadzają się z dokumentami,</li>
              <li>dokumenty budynku: pozwolenie na budowę lub zgłoszenie, dokument zakończenia budowy albo pozwolenie na użytkowanie, a przy rozbudowach także dokumenty tych prac,</li>
              <li>świadectwo charakterystyki energetycznej (czy jest potrzebne w Twoim przypadku, sprawdź z notariuszem lub prawnikiem),</li>
              <li>przeznaczenie działki: miejscowy plan zagospodarowania albo decyzja o warunkach zabudowy,</li>
              <li>media, przyłącza i dojazd: umowy z dostawcami, informacja o wodzie, kanalizacji lub szambie, o gazie i prądzie oraz sposób dojazdu do działki.</li>
            </ul>
            <p>Jeśli dom ma kilku właścicieli albo sprawa spadkowa nie jest zamknięta, najpierw trzeba uporządkować prawa do nieruchomości. Jakie zgody i dokumenty są potrzebne w Twojej sytuacji, sprawdź z notariuszem lub prawnikiem. My pomagamy zebrać dokumenty i sprawdzić, czego brakuje, zanim dom trafi do kupujących.</p>
          </section>

          <section aria-labelledby="dom-nad-morzem">
            <h2 id="dom-nad-morzem">Dom nad morzem i w okolicznych miejscowościach</h2>
            <p>Sprzedajemy domy w Kołobrzegu i w okolicy, między innymi w Grzybowie, Dźwirzynie, Ustroniu Morskim i Sianożętach. Grzybowo i Dźwirzyno leżą w gminie Kołobrzeg, a Ustronie Morskie i Sianożęty w gminie Ustronie Morskie. Plan miejscowy i zasady zabudowy sprawdza się w urzędzie właściwym dla danej działki.</p>
            <p>Przy domach blisko morza na działce mogą obowiązywać dodatkowe ograniczenia, na przykład związane z ochroną przyrody, ochroną brzegu morskiego albo zagrożeniem powodziowym. Nie da się ich ocenić z samej nazwy miejscowości. Sprawdza się je w dokumentach i w urzędzie.</p>
            <p>Kupujący często pytają o to, czy dom nadaje się do mieszkania przez cały rok, czym jest ogrzewany i jak wygląda dojazd poza sezonem. Warto przygotować odpowiedzi z wyprzedzeniem.</p>
          </section>

          <section aria-labelledby="analiza-ceny">
            <h2 id="analiza-ceny">Analiza ceny a operat rzeczoznawcy</h2>
            <p>Bezpłatna analiza ceny, którą przygotowuje biuro Invest Rent, jest wstępną oceną, ile może być wart Twój dom. Pomaga zdecydować, czy i za ile wystawić dom na sprzedaż. Nie jest operatem szacunkowym.</p>
            <p>Operat szacunkowy to dokument, który sporządza rzeczoznawca majątkowy po oględzinach nieruchomości. Bywa potrzebny na przykład bankowi, w sprawach spadkowych lub w sądzie. Do samej sprzedaży nie zawsze jest wymagany. Czy operat jest potrzebny w Twojej sprawie, powie instytucja, która o niego prosi.</p>
            <p><a href="/wycena">Wstępna wycena online</a> dotyczy mieszkań. Cenę domu omawiamy z Tobą w rozmowie.</p>
          </section>

          <section aria-labelledby="przygotowanie-domu">
            <h2 id="przygotowanie-domu">Przygotowanie domu do prezentacji</h2>
            <p>Zanim kupujący wejdą do środka, uporządkuj dom i działkę. Skoszona trawa, odśnieżony podjazd, drobne naprawy i uprzątnięte pomieszczenia gospodarcze poprawiają pierwsze wrażenie.</p>
            <p>Spisz, co zostaje w domu: wyposażenie w cenie, zabudowy kuchenne, wiaty, urządzenia w kotłowni. Ustalenia przed prezentacją oszczędzają nieporozumień przy akcie.</p>
            <p>Znane usterki lepiej podać od razu: rozmowa o znanej wadzie jest prostsza niż o odkrytej po prezentacji. Możemy porozmawiać o tym, co warto naprawić, a co zostawić.</p>
          </section>

          <section aria-labelledby="prowadzenie-sprzedazy">
            <h2 id="prowadzenie-sprzedazy">Kto prowadzi sprzedaż po Twojej stronie</h2>
            <p>Za Ciebie prowadzimy rozmowy z kupującymi i prezentacje. Pomagamy przy dokumentach do aktu i towarzyszymy Ci u notariusza, który sporządza akt. Ty decydujesz o cenie i o warunkach sprzedaży.</p>
            <p>Prezentacje możemy prowadzić bez Twojej obecności, jeśli tak wolisz. Informujemy Cię o przebiegu sprzedaży.</p>
            <p>Za pracę biura nie płacisz z góry. Wynagrodzenie ustalamy w umowie, zanim ruszymy ze sprzedażą. Koszty niezależne od biura, takie jak odpisy czy świadectwo energetyczne, omawiamy osobno.</p>
          </section>

          <section aria-labelledby="faq-dom">
            <h2 id="faq-dom">Najczęściej zadawane pytania</h2>
            <div className="sale-home-faq">
              {FAQ.map(item => (
                <article key={item.q}>
                  <h3>{item.q}</h3>
                  <p>{item.q.startsWith('Czy można sprzedać dom') ? <>{item.a.split('Trudne nieruchomości')[0]}<a href="/trudne-nieruchomosci">Trudne nieruchomości</a>.</> : item.a}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="sale-home-contact" aria-label="Kontakt">
            <p>Zadzwoń lub napisz po bezpłatną analizę ceny domu, bez umowy i bez zobowiązań.</p>
            <p>Telefon: <a className="sale-home-phone" href="tel:+48731554341">+48 731 554 341</a></p>
            <p>E-mail: <a href="mailto:biuro@investrent.com.pl">biuro@investrent.com.pl</a></p>
            <p>Pon-Pt 8:00-16:00, Sob 10:00-15:00</p>
          </section>
          <section className="sale-home-related" aria-labelledby="zobacz-tez">
            <h2 id="zobacz-tez">Zobacz też</h2>
            <ul>
              <li><a href="/wycena">Wstępna wycena mieszkania online</a></li>
              <li><a href="/sprzedaz">Sprzedaż mieszkania</a></li>
              <li><a href="/domy-na-sprzedaz-kolobrzeg">Domy na sprzedaż w Kołobrzegu</a></li>
              <li><a href="/nadmorskie-miejscowosci-kolobrzeg">Nadmorskie miejscowości koło Kołobrzegu</a></li>
              <li><a href="/trudne-nieruchomosci">Trudne nieruchomości: spadki, współwłasność, długi</a></li>
            </ul>
          </section>
        </div>
        {schemas.map((schema, index) => <script key={index} type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }} />)}
      </main>
      <Footer office={office} />
      <SocialSidebar office={office} />
      <style>{`
        .sale-home-hero { background: linear-gradient(135deg, #92400e, #d97706); padding: 56px 0 48px; color: white; position: relative; overflow: hidden; }
        .sale-home-hero::after { content: ''; position: absolute; top: -80px; right: max(calc((100vw - 760px) / 2 - 80px), -80px); width: 320px; height: 320px; border-radius: 50%; border: 2px solid rgba(255,255,255,.1); pointer-events: none; }
        .sale-home-hero .sale-home-container { position: relative; z-index: 1; }
        .sale-home-container { width: min(100% - 32px, 760px); margin-inline: auto; }
        .sale-home-hero h1 { font-family: var(--font-montserrat); font-size: clamp(32px, 7vw, 44px); font-weight: 800; letter-spacing: -1px; line-height: 1.12; margin: 20px 0 16px; }
        .sale-home-hero p { color: rgba(255,255,255,.92); font-size: 16px; line-height: 1.8; margin: 0; }
        .sale-home-hero-actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 24px; }
        .sale-home-hero-actions a { display: inline-flex; min-height: 48px; align-items: center; justify-content: center; padding: 12px 24px; border-radius: 12px; color: white; font-size: 15px; font-weight: 800; text-decoration: none; }
        .sale-home-hero-actions .sale-home-hero-phone { background: rgba(255,255,255,.2); }
        .sale-home-hero-actions .sale-home-hero-contact { background: white; color: #92400e; }
        .sale-home-content { padding-top: 40px; padding-bottom: 48px; color: #374151; }
        .sale-home-content section { margin: 0 0 34px; }
        .sale-home-content h2 { color: #0d2a5c; font-family: var(--font-montserrat); font-size: clamp(21px, 5vw, 24px); font-weight: 800; line-height: 1.3; margin: 0 0 12px; }
        .sale-home-content p, .sale-home-content li { font-size: 15px; line-height: 1.8; }
        .sale-home-content p { margin: 0 0 12px; }
        .sale-home-content ul { display: flex; flex-direction: column; gap: 8px; margin: 0 0 16px; padding-left: 22px; }
        .sale-home-content .sale-home-document-list { list-style: none; padding-left: 0; }
        .sale-home-document-list li { position: relative; padding-left: 28px; }
        .sale-home-document-list li::before { content: '✓'; position: absolute; left: 2px; top: 0; color: #15803d; font-weight: 800; }
        .sale-home-content a { color: #1a4fa0; font-weight: 600; text-decoration: underline; text-underline-offset: 2px; }
        .sale-home-faq { display: flex; flex-direction: column; gap: 12px; }
        .sale-home-faq article { background: #f8fafc; border: 1px solid #e5e7eb; border-radius: 12px; padding: 18px 20px; }
        .sale-home-faq h3 { color: #0d2a5c; font-family: var(--font-montserrat); font-size: 15px; font-weight: 700; line-height: 1.5; margin: 0 0 8px; }
        .sale-home-faq p { color: #6b7280; font-size: 14px; margin: 0; }
        .sale-home-contact { align-items: flex-start; background: #f1f5fb; border: 1px solid #dbe5f5; border-radius: 14px; display: flex; flex-direction: column; gap: 10px; padding: 22px; }
        .sale-home-contact p { color: #0d2a5c; font-weight: 600; margin: 0; }
        .sale-home-contact .sale-home-phone { color: #0d2a5c; font-size: 19px; font-weight: 800; text-decoration: none; }
        .sale-home-related { background: #f8fafc; border: 1px solid #e5e7eb; border-radius: 14px; padding: 22px; margin-top: 30px; }
        .sale-home-related h2 { margin-bottom: 12px; }
        .sale-home-related ul { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); gap: 10px 18px; }
        .sale-home-related li { min-width: 0; }
        @media (max-width: 420px) { .sale-home-hero { padding: 36px 0; } .sale-home-container { width: min(100% - 28px, 760px); } .sale-home-faq article { padding: 16px; } }
      `}</style>
    </>
  )
}
