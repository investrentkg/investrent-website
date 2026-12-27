// Jedno miejsce zapisu liczb na kartach i stronach ofert (spacja tysięcy, ceny bez groszy, przecinek dziesiętny przy metrażu).
// Czyste funkcje, wspólne dla serwera i przeglądarki; bez aliasów @/, żeby dało się je testować przez node --test.
// Bez lookbehind: plik trafia do przeglądarki (karty ofert), a Safari starsze niż 16.4 go nie zna.
import { foldCity } from './offersFilterFromUrl.ts'

const NBSP = '\u00a0'

/** Liczba z wartości liczbowej lub napisu („1 234,56", „16534.13"); null, undefined, NaN i nieliczby = NaN. */
function toNumber(value: number | string | null | undefined): number {
  if (value === null || value === undefined || value === '') return NaN
  return typeof value === 'number' ? value : Number(String(value).replace(/[\s\u00a0]/g, '').replace(',', '.'))
}

/** Odstęp co trzy cyfry w części całkowitej: 68100 -> „68 100" (znak odstępu do wyboru). */
export function groupThousands(intPart: string, sep: string): string {
  return intPart.replace(/\B(?=(\d{3})+$)/g, sep)
}

/** Cena w pełnych złotych, twarda spacja tysięcy: 450000.4 -> „450 000 zł"; brak, zero lub ujemna = pusty napis. */
export function formatPricePl(value: number | string | null | undefined): string {
  const n = Math.round(toNumber(value))
  if (!Number.isFinite(n) || n <= 0) return ''
  return `${groupThousands(String(n), NBSP)} zł`
}

/** Cena za m² w pełnych złotych: 16534.13 -> „16 534 zł/m²". Brak lub zero = pusty napis. */
export function formatPricePerM2(value: number | string | null | undefined): string {
  const n = Math.round(toNumber(value))
  if (!Number.isFinite(n) || n <= 0) return ''
  return `${groupThousands(String(n), NBSP)} zł/m²`
}

/** Metraż po polsku: przecinek, najwyżej 2 miejsca, odstęp co trzy cyfry: 30.18 -> „30,18 m²", 68100 -> „68 100 m²". Po zaokrągleniu 0 = brak. */
export function formatAreaM2(area: number | string | null | undefined): string {
  const n = Math.round(toNumber(area) * 100) / 100
  if (!Number.isFinite(n) || n <= 0) return ''
  const [int, dec] = String(n).split('.')
  return `${groupThousands(int, ' ')}${dec ? ',' + dec : ''} m²`
}

/** Miejscowość, dzielnica i ulica po przecinku; dzielnica o tej samej nazwie co miejscowość jest pomijana („Kołobrzeg, Kołobrzeg" -> „Kołobrzeg"). */
export function formatPlace(city: string | null | undefined, district?: string | null, street?: string | null): string {
  const c = (city ?? '').trim()
  const d = (district ?? '').trim()
  return [c, foldCity(d) === foldCity(c) ? '' : d, (street ?? '').trim()].filter(Boolean).join(', ')
}

/** Piętro na karcie: 0 -> „parter", 4 -> „4 p."; brak lub nie-liczba = pusty napis. */
export function formatFloor(floor: number | null | undefined): string {
  if (floor === null || floor === undefined || !Number.isFinite(Number(floor))) return ''
  return Number(floor) === 0 ? 'parter' : `${floor} p.`
}

/** Piętro w tabeli szczegółów: „parter / 4", „2 / 4", „2". */
export function formatFloorOfTotal(floor: number | null | undefined, total?: number | null): string {
  if (floor === null || floor === undefined || !Number.isFinite(Number(floor))) return ''
  return `${Number(floor) === 0 ? 'parter' : floor}${total ? ` / ${total}` : ''}`
}
