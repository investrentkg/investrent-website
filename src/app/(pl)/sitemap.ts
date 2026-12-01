// NAPRAWA (audyt SEO, Daniel 30.07.2026): sitemap.xml calkowicie brakowalo.
// Dla nowo startujacej strony (zero historii indeksowania) to istotnie
// przyspiesza wykrycie i zaindeksowanie wszystkich podstron przez Google,
// zwlaszcza pojedynczych ofert (dynamiczne, bez sitemap trudniej je znalezc).
// Konwencja Next.js App Router - automatycznie dostepne pod /sitemap.xml.

import { MetadataRoute } from 'next'
import { getPublicOffers, getPublicBlogPosts } from '@/lib/api'
import { LOCALITIES } from '@/content/miejscowosci'
import { sitemapOfferEntries } from '@/lib/offerIndexing'
import { isCommercialHubOn } from '@/lib/commercialHub'

const BASE_URL = 'https://www.investrent.com.pl'

const LANGUAGE_ALTERNATES: Record<string, Record<string, string>> = {
  '': { pl: BASE_URL, de: `${BASE_URL}/de/immobilien-kolberg`, 'x-default': BASE_URL },
  '/de/immobilien-kolberg': { pl: BASE_URL, de: `${BASE_URL}/de/immobilien-kolberg`, 'x-default': BASE_URL },
  // Strona PL /rodo ma noindex, więc nie deklarujemy hreflang dla DE.
}

const STATIC_PAGES = [
  { path: '', priority: 1.0, changeFrequency: 'daily' as const },
  { path: '/oferty', priority: 0.9, changeFrequency: 'daily' as const },
  // NOWE (21.09.2026, SEO+Rozwój Produktu) — strona hub pod fraze
  // "nieruchomosci kolobrzeg" (informacyjna, nie duplikuje "biuro
  // nieruchomosci kolobrzeg" ktora zostaje przypisana do strony glownej).
  { path: '/kolobrzeg', priority: 0.85, changeFrequency: 'weekly' as const },
  { path: '/nadmorskie-miejscowosci-kolobrzeg', priority: 0.7, changeFrequency: 'weekly' as const },
  { path: '/mieszkania-na-sprzedaz-kolobrzeg', priority: 0.85, changeFrequency: 'daily' as const },
  { path: '/domy-na-sprzedaz-kolobrzeg', priority: 0.8, changeFrequency: 'daily' as const },
  { path: '/dzialki-na-sprzedaz-kolobrzeg', priority: 0.75, changeFrequency: 'daily' as const },
  { path: '/kupno', priority: 0.8, changeFrequency: 'weekly' as const },
  { path: '/sprzedaz', priority: 0.8, changeFrequency: 'weekly' as const },
  { path: '/wynajem', priority: 0.8, changeFrequency: 'weekly' as const },
  { path: '/zarzadzanie-najmem', priority: 0.7, changeFrequency: 'monthly' as const },
  { path: '/wycena', priority: 0.8, changeFrequency: 'monthly' as const },
  { path: '/kalkulator', priority: 0.6, changeFrequency: 'monthly' as const },
  { path: '/trudne-nieruchomosci', priority: 0.6, changeFrequency: 'monthly' as const },
  { path: '/blog', priority: 0.7, changeFrequency: 'weekly' as const },
  { path: '/o-nas', priority: 0.7, changeFrequency: 'monthly' as const },
  { path: '/kontakt', priority: 0.7, changeFrequency: 'monthly' as const },
  // NOWE (25.09.2026): niemieckie strony prawne (index,follow) - wymagane pod
  // formularze Meta "Suchwunsche" dla odbiorcow z Niemiec.
  { path: '/de/immobilien-kolberg', priority: 0.7, changeFrequency: 'monthly' as const },
  { path: '/de/datenschutz', priority: 0.3, changeFrequency: 'yearly' as const },
  { path: '/de/impressum', priority: 0.3, changeFrequency: 'yearly' as const },
  // /rodo CELOWO pominiete - oznaczone noindex (patrz rodo/page.tsx), obecnosc
  // w sitemapie razem z noindex to sprzeczny sygnal dla Google.
]

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Bez lastModified dla stron statycznych: new Date() udawalo zmiane tresci przy kazdym odczycie,
  // a Google uczy sie ignorowac lastmod z takiej mapy. Daty zostaja tam, gdzie sa prawdziwe
  // (oferty: created_at, blog: published_at).
  // Podstrony miejscowości trafiają do sitemap TYLKO ze statusem 'approved' (domyślnie 'draft' = noindex, poza mapą).
  const localityPages = LOCALITIES.filter(l => l.status === 'approved').map(l => ({ path: `/nadmorskie-miejscowosci-kolobrzeg/${l.slug}`, priority: 0.6, changeFrequency: 'monthly' as const }))
  // Strona komercyjna: w mapie TYLKO przy wlaczonej fladze (inaczej 404).
  const commercialPage = isCommercialHubOn() ? [{ path: '/nieruchomosci-komercyjne', priority: 0.8, changeFrequency: 'weekly' as const }] : []
  const staticEntries: MetadataRoute.Sitemap = [...STATIC_PAGES, ...commercialPage, ...localityPages].map(p => ({
    url: `${BASE_URL}${p.path}`,
    alternates: LANGUAGE_ALTERNATES[p.path] ? { languages: LANGUAGE_ALTERNATES[p.path] } : undefined,
    changeFrequency: p.changeFrequency,
    priority: p.priority,
  }))

  // Wszystkie aktywne oferty - paginowane po stronie API, wiec pobieramy
  // strona po stronie az do konca (limit 100/req, zabezpieczenie 20 stron =
  // max 2000 ofert, z zapasem ponad realna skale biura).
  //
  // NAPRAWA (01.08.2026, Google Search Console: "Nie udalo sie pobrac" przy
  // proble mapy strony): backend na Railway usypia przy bezczynnosci -
  // pierwsze zapytanie po przerwie bywa wolne (znany, wczesniejszy problem
  // w tym projekcie). fetch() w apiFetch() nie mial ZADNEGO limitu czasu -
  // przy wolnym "wybudzeniu" backendu, generowanie calej mapy strony moglo
  // sie nie zdazyc na czas, i Google dostawal blad zamiast tresci zamiast
  // przynajmniej statycznych podstron. Dodany jawny, krotki timeout (8s) -
  // w najgorszym razie mapa strony wraca z samymi statycznymi podstronami
  // zamiast wisiec/zawiesic sie calkowicie.
  let offerEntries: MetadataRoute.Sitemap = []
  let page = 1
  let pages = 1
  try {
    do {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 8000)
      let res
      try {
        res = await getPublicOffers({ page, limit: 100 }, controller.signal)
      } finally {
        clearTimeout(timeoutId)
      }
      if (!res) break
      offerEntries = offerEntries.concat(
        sitemapOfferEntries(res.data as any[], BASE_URL)
      )
      pages = res.pagination.pages
      page++
    } while (page <= pages && page <= 20)
  } catch (error) {
    console.error('[sitemap] Nie udało się pobrać ofert; mapa zawiera tylko dostępne wpisy.', error)
    // Jesli API akurat niedostepne przy generowaniu sitemapy - lepiej zwrocic
    // same strony statyczne niz wywalic caly build.
  }

  if (page > 20 && pages >= page) {
    console.warn('[sitemap] Osiągnięto limit 20 stron ofert; dalsze wpisy nie zostały pobrane.')
  }

  // NOWE (14.08) - wpisy bloga, ten sam wzorzec ochronny co oferty wyzej
  // (jesli API akurat niedostepne, zwracamy sitemape bez tej czesci
  // zamiast wywalic caly build).
  let blogEntries: MetadataRoute.Sitemap = []
  try {
    const posts = await getPublicBlogPosts()
    blogEntries = (posts || []).map(p => ({
      url: `${BASE_URL}/blog/${p.slug}`,
      lastModified: new Date(p.published_at),
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    }))
  } catch (error) {
    console.error('[sitemap] Nie udało się pobrać wpisów bloga; mapa nie zawiera wpisów blogowych.', error)
    // jw.
  }

  return [...staticEntries, ...offerEntries, ...blogEntries]
}
