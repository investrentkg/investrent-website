// Odczyt filtrow listy ofert z parametrow adresu (/oferty?city=...&property_type=...).
// Czysta funkcja (bez importow aliasow), zeby dalo sie ja testowac przez node --test.

export interface OffersFilters {
  market_type: string
  transaction_type: string
  property_type: string
  city: string
  rooms: string
  price_min: string
  price_max: string
  area_min: string
  area_max: string
}

export const EMPTY_OFFERS_FILTERS: OffersFilters = {
  market_type: '', transaction_type: '', property_type: '',
  city: '', rooms: '', price_min: '', price_max: '', area_min: '', area_max: '',
}

type ParamValue = string | string[] | undefined | null
export type SearchParamsLike = Record<string, ParamValue> | URLSearchParams | null | undefined

function read(sp: SearchParamsLike, key: string): string {
  if (!sp) return ''
  let v: ParamValue
  if (typeof (sp as URLSearchParams).get === 'function') v = (sp as URLSearchParams).get(key)
  else v = (sp as Record<string, ParamValue>)[key]
  if (Array.isArray(v)) v = v[0]
  return typeof v === 'string' ? v.trim() : ''
}

const SLUG_RE = /^[a-z_]{1,40}$/
const INT_RE = /^\d{1,9}$/
const ROOMS = new Set(['1', '2', '3', '4', '5'])

/** Filtry z adresu URL. Nieprawidlowe wartosci sa pomijane (pusty napis). */
export function offersFilterFromUrl(sp: SearchParamsLike): OffersFilters {
  const slug = (k: string) => { const v = read(sp, k).toLowerCase(); return SLUG_RE.test(v) ? v : '' }
  const int = (k: string) => { const v = read(sp, k); return INT_RE.test(v) ? v : '' }
  const rooms = read(sp, 'rooms')
  return {
    market_type: slug('market_type'),
    transaction_type: slug('transaction_type'),
    property_type: slug('property_type'),
    city: read(sp, 'city').replace(/\s+/g, ' ').slice(0, 60),
    rooms: ROOMS.has(rooms) ? rooms : '',
    price_min: int('price_min'),
    price_max: int('price_max'),
    area_min: int('area_min'),
    area_max: int('area_max'),
  }
}

/** Czy sa filtry, ktore lista stosuje po stronie przegladarki (API ich nie obsluguje). */
export function hasClientFilters(f: OffersFilters): boolean {
  return !!(f.city || f.rooms || f.price_min || f.price_max || f.area_min || f.area_max)
}

/** Porownanie bez wielkosci liter i polskich znakow (Kołobrzeg = kolobrzeg = Kolobrzeg). */
export function foldCity(s: string): string {
  return s.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim()
}

/** Czy miejscowosc oferty pasuje do wpisanej/wybranej (fragment, np. "Kołobrzeg" pasuje do "Kołobrzeg - Podczele"). */
export function cityMatches(offerCity: string | null | undefined, wanted: string): boolean {
  const w = foldCity(wanted)
  if (!w) return true
  return foldCity(offerCity ?? '').includes(w)
}
