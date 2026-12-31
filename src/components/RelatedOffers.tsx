import Link from 'next/link'
import { OfferCard } from '@/components/OffersSection'
import { getPublicOffers } from '@/lib/api'
import { categoryLink, collectAllPages, pickRelated, RELATED_OFFERS_LIMIT } from '@/lib/relatedOffers'

// SEO (02.11.2026): linki kontekstowe ze strony oferty: kategoria + do 4 podobnych ofert (ten sam typ i rodzaj transakcji,
// trzy: najpierw ta sama miejscowość, potem najbliższa cena; czwarta rotacyjnie, żeby każda oferta miała link). Daje ofertom dodatkowe ścieżki wejścia i kupującemu następny krok. Renderowane po stronie serwera
// (zwykłe linki w HTML); brak odpowiedzi API = sam link do kategorii, strona nie zależy od tego bloku.
export default async function RelatedOffers({ offer }: { offer: { id: string; slug?: string | null; property_type?: string | null; transaction_type?: string | null; address_city?: string | null; price?: number | null } }) {
  const cat = categoryLink(offer)
  // Wybór po cenie i rotacja wymagają całej listy danego typu, więc pobieramy wszystkie strony po 100 (maksimum API).
  // Do 100 ofert danego typu to jedno zapytanie, wspólne w pamięci podręcznej (60 s) dla wszystkich ofert tego typu.
  const { property_type, transaction_type } = offer
  let candidates: import('@/types').Offer[] = []
  if (property_type && transaction_type) {
    try {
      candidates = await collectAllPages(page => getPublicOffers({ property_type, transaction_type, limit: 100, page }))
    } catch {
      return null
    }
  }
  const related = pickRelated(offer, candidates, RELATED_OFFERS_LIMIT)
  return (
    <section className="container" style={{ margin: '8px auto 40px', maxWidth: 1100 }} aria-labelledby="podobne-heading">
      <h2 id="podobne-heading" style={{ fontFamily: 'var(--font-montserrat)', fontWeight: 700, fontSize: 22, color: '#0d2a5c', marginBottom: 12 }}>
        Podobne oferty
      </h2>
      {related.length > 0 && (
        <div className="related-offers-grid">
          {related.map(o => <OfferCard key={o.id} offer={o} tab="new" />)}
        </div>
      )}
      <p style={{ fontSize: 15, margin: 0 }}>
        <Link href={cat.href} style={{ color: '#1a4fa0', fontWeight: 600 }}>{cat.label}</Link>
      </p>
    </section>
  )
}
