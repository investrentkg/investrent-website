// Tytuł strony oferty (<title>, og:title, twitter:title) składany z danych oferty, a nie z tytułu wpisanego w ogłoszeniu:
// „Mieszkanie na sprzedaż, Kołobrzeg, 2 pokoje, 43,69 m² | InvestRent". Marka tylko wtedy, gdy całość mieści się w 60 znakach.
// Bez ulicy, numeru, dzielnicy i ceny. Nagłówek H1 na stronie i dane strukturalne zostają przy tytule z ogłoszenia.

export const OFFER_TITLE_MAX = 60
const BRAND = ' | InvestRent'

export type TitleOffer = {
  title?: string | null
  property_type?: string | null
  transaction_type?: string | null
  address_city?: string | null
  rooms_count?: number | null
  area?: number | string | null
}

const TYPE_LABEL: Record<string, string> = {
  mieszkanie: 'Mieszkanie', dom: 'Dom', dzialka: 'Działka', lokal: 'Lokal użytkowy', biuro: 'Biuro',
  magazyn: 'Hala/Magazyn', garaz: 'Garaż', inwestycja: 'Inwestycja',
}
const TRANSACTION_LABEL: Record<string, string> = { sprzedaz: 'na sprzedaż', wynajem: 'na wynajem', dzierzawa: 'do dzierżawy' }
// Liczba pokoi tylko tam, gdzie coś mówi kupującemu; działki, lokale, hale i garaże bez pokoi.
const TYPES_WITH_ROOMS = new Set(['mieszkanie', 'dom'])

/** 1 pokój, 2-4 pokoje, 5-21 pokoi, 22-24 pokoje, 25 pokoi itd. */
export function roomsLabel(n: number): string {
  if (n === 1) return '1 pokój'
  const few = n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14)
  return `${n} ${few ? 'pokoje' : 'pokoi'}`
}

/** Metraż po polsku: przecinek, najwyżej 2 miejsca, odstęp co trzy cyfry. */
export function areaLabel(area: number | string | null | undefined): string {
  const n = Number(area)
  if (!Number.isFinite(n) || n <= 0) return ''
  const [int, dec] = String(Math.round(n * 100) / 100).split('.')
  return `${int.replace(/\B(?=(\d{3})+$)/g, ' ')}${dec ? ',' + dec : ''} m²`
}

// Pensjonat jest w systemie domem albo lokalem, a kupujący szuka go po nazwie, więc zostaje pensjonatem.
function typeLabel(offer: TitleOffer): string {
  const type = offer.property_type ?? ''
  if ((type === 'dom' || type === 'lokal') && /\bpensjonat/i.test(offer.title ?? '')) return 'Pensjonat'
  return TYPE_LABEL[type] ?? 'Nieruchomość'
}

export function offerPageTitle(offer: TitleOffer): string {
  const head = [typeLabel(offer), TRANSACTION_LABEL[offer.transaction_type ?? '']].filter(Boolean).join(' ')
  const city = (offer.address_city ?? '').trim()
  const rooms = Number(offer.rooms_count)
  const roomsPart = TYPES_WITH_ROOMS.has(offer.property_type ?? '') && Number.isInteger(rooms) && rooms > 0 ? roomsLabel(rooms) : ''
  const join = (...parts: string[]) => parts.filter(Boolean).join(', ')
  const full = join(head, city, roomsPart, areaLabel(offer.area))
  if (full.length + BRAND.length <= OFFER_TITLE_MAX) return full + BRAND
  return full.length <= OFFER_TITLE_MAX ? full : join(head, city, areaLabel(offer.area))
}
