// Linkowanie kontekstowe ze strony oferty: link do kategorii + do 4 podobnych ofert.
// Cel SEO: oferty dostają dodatkowe ścieżki wejścia (Google w GSC pokazuje "strona odsyłająca: nie wykryto"
// dla ofert niezindeksowanych), a kupujący ma gdzie pójść dalej. Funkcje czyste, bez efektów ubocznych.

export type RelatedCandidate = {
  id: string
  slug?: string | null
  property_type?: string | null
  transaction_type?: string | null
  address_city?: string | null
  price?: number | null
}

export const RELATED_OFFERS_LIMIT = 4

const SALE_CATEGORY: Record<string, { href: string; label: string }> = {
  mieszkanie: { href: '/mieszkania-na-sprzedaz-kolobrzeg', label: 'Zobacz więcej mieszkań na sprzedaż w Kołobrzegu' },
  dom: { href: '/domy-na-sprzedaz-kolobrzeg', label: 'Zobacz więcej domów na sprzedaż w Kołobrzegu' },
  dzialka: { href: '/dzialki-na-sprzedaz-kolobrzeg', label: 'Zobacz więcej działek na sprzedaż w Kołobrzegu' },
}

// Kategoria dla sprzedaży mieszkań/domów/działek; wszystko inne (wynajem, lokale, hale, garaże) wraca na ogólną listę.
export function categoryLink(offer: Pick<RelatedCandidate, 'property_type' | 'transaction_type'>): { href: string; label: string } {
  if (offer.transaction_type === 'sprzedaz' && offer.property_type && SALE_CATEGORY[offer.property_type]) {
    return SALE_CATEGORY[offer.property_type]
  }
  return { href: '/oferty', label: 'Zobacz wszystkie oferty' }
}

// Wszystkie strony listy z API (najwyżej maxPages). Strona, której nie udało się pobrać, jest pomijana.
export async function collectAllPages<T>(
  fetchPage: (page: number) => Promise<{ data: T[]; pagination: { pages: number } } | null>,
  maxPages = 20,
): Promise<T[]> {
  const first = await fetchPage(1)
  if (!first) return []
  const count = Math.min(first.pagination?.pages ?? 1, maxPages)
  const rest = await Promise.all(Array.from({ length: Math.max(0, count - 1) }, (_, i) => fetchPage(i + 2)))
  return [first, ...rest].flatMap(p => p?.data ?? [])
}

// Podobne: ten sam typ i rodzaj transakcji (filtrowane po stronie API), bez bieżącej oferty; najpierw ta sama miejscowość,
// potem pozostałe. W obu grupach od najbliższej ceny; brak ceny na końcu, przy remisie kolejność z API (sort jest stabilny).
// Oferty bez adresu URL (brak slug i id) pomijane.
// Ostatnie miejsce jest rotacyjne: następna oferta w pętli po id z całej grupy. Każda oferta ma w tej pętli poprzednika, który do niej
// linkuje (z miejsca rotacyjnego albo już z miejsc po cenie), więc żadna nie zostaje bez linku. Warunek: kandydaci to pełna lista grupy.
function byPriceDistance(price: number | null | undefined) {
  const distance = (c: RelatedCandidate) => (price && c.price ? Math.abs(Number(c.price) - Number(price)) : Number.MAX_VALUE)
  return (a: RelatedCandidate, b: RelatedCandidate) => distance(a) - distance(b)
}

export function pickRelated<T extends RelatedCandidate>(current: RelatedCandidate, candidates: readonly T[], limit = RELATED_OFFERS_LIMIT): T[] {
  const city = (current.address_city ?? '').trim().toLowerCase()
  // Po id bez powtórek: lista w API może się przesunąć między stronami i ta sama oferta trafia na dwie z nich.
  const unique = Array.from(new Map(candidates.filter(c => c.id).map(c => [c.id, c] as const)).values())
  const others = unique.filter(c => c.id !== current.id && (c.slug ?? c.id) !== (current.slug ?? current.id))
  const sameCity = city ? others.filter(c => (c.address_city ?? '').trim().toLowerCase() === city) : []
  const cityIds = new Set(sameCity.map(c => c.id))
  const rest = others.filter(c => !cityIds.has(c.id))
  const closest = byPriceDistance(current.price)
  const byPrice = [...sameCity.sort(closest), ...rest.sort(closest)]
  if (byPrice.length <= limit) return byPrice
  const picked = byPrice.slice(0, Math.max(0, limit - 1))
  const ring = [...others].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  const next = [...ring.filter(o => o.id > current.id), ...ring.filter(o => o.id < current.id)].find(o => !picked.some(p => p.id === o.id))
  return next ? [...picked, next].slice(0, limit) : picked
}
