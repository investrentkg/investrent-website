// Wybór rolek do strony oferty i do paska na /sprzedaz. Czyste funkcje; dane w src/content/rolki.ts.
import type { Rolka } from '../content/rolki.ts'

/** Pasek na /sprzedaz pojawia się dopiero od tylu gotowych rolek. */
export const MIN_ROLEK_W_PASKU = 3
const MAX_ROLEK_W_PASKU = 6

const isHttps = (url: string, ext: string) => url.startsWith('https://') && url.toLowerCase().endsWith(ext)

/** Zatwierdzona i kompletna: okładki WebP, film MP4. Niekompletny wpis jest pomijany, zamiast pokazać pusty kafel. */
export function isRolkaReady(r: Rolka): boolean {
  return r.zatwierdzona === true && !!r.oferta && isHttps(r.film, '.mp4') && isHttps(r.okladka, '.webp') && isHttps(r.okladkaPozioma, '.webp')
}

/** Rolka do galerii oferty o danym numerze albo undefined. */
export function rolkaForOffer(ref: string | null | undefined, rolki: readonly Rolka[]): Rolka | undefined {
  return ref ? rolki.find(r => r.oferta === ref && isRolkaReady(r)) : undefined
}

/** Kwota na okładkę: 699000 -> „699 000" (odstęp nierozdzielający). Brak ceny = pusty napis. */
export function priceDigits(price: number | string | null | undefined): string {
  const n = Math.round(Number(price ?? 0))
  return Number.isFinite(n) && n > 0 ? String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0') : ''
}

export type KartaRolki = { oferta: string; opis: string; miejscowosc: string; okladka: string; film: string; cena: string; sprzedana: boolean; wynajem: boolean }

/**
 * Karty paska w kolejności z pliku danych. Aktywna rolka musi mieć ofertę na liście publicznej (stamtąd jest cena), sprzedana nie.
 * Pełne trójki, najwyżej 6; mniej niż MIN_ROLEK_W_PASKU = pusta lista, czyli brak paska.
 */
export function rolkiDoPaska(rolki: readonly Rolka[], offers: readonly { ref_number?: string | null; price?: number | string | null; transaction_type?: string | null }[]): KartaRolki[] {
  const cards: KartaRolki[] = []
  for (const r of rolki) {
    if (!isRolkaReady(r)) continue
    const sprzedana = r.status === 'sprzedana'
    const oferta = offers.find(o => o.ref_number === r.oferta)
    const cena = sprzedana ? '' : priceDigits(oferta?.price)
    if (sprzedana || cena) cards.push({ oferta: r.oferta, opis: r.opis, miejscowosc: r.miejscowosc, okladka: r.okladka, film: r.film, cena, sprzedana, wynajem: oferta?.transaction_type === 'wynajem' })
  }
  const count = Math.min(Math.floor(cards.length / MIN_ROLEK_W_PASKU) * MIN_ROLEK_W_PASKU, MAX_ROLEK_W_PASKU)
  return cards.slice(0, count)
}

/** Dane strukturalne filmu (schema.org VideoObject) dla strony oferty z rolką. */
export function buildRolkaJsonLd(rolka: Rolka, offer: { title: string; description?: string | null; city?: string | null }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: `Prezentacja wideo: ${offer.title}`,
    description: offer.description ? offer.description.slice(0, 500) : `Prezentacja wideo oferty: ${[offer.title, offer.city].filter(Boolean).join(', ')}`,
    thumbnailUrl: [rolka.okladkaPozioma, rolka.okladka],
    uploadDate: rolka.data,
    duration: `PT${Math.max(1, Math.round(rolka.sekundy))}S`,
    contentUrl: rolka.film,
  }
}
