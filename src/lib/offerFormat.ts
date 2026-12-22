// Zapis danych oferty na kartach i stronie oferty. Czyste funkcje, wspólne dla serwera i przeglądarki.
import { foldCity } from './offersFilterFromUrl.ts'

/** Cena za m² w pełnych złotych: 16534.13 -> „16 534 zł/m²". Brak lub zero = pusty napis. */
export function pricePerM2Label(value: number | string | null | undefined): string {
  const n = Math.round(Number(value ?? 0))
  if (!Number.isFinite(n) || n <= 0) return ''
  return `${String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0')} zł/m²`
}

/** Miejscowość, dzielnica i ulica po przecinku; dzielnica o tej samej nazwie co miejscowość jest pomijana („Kołobrzeg, Kołobrzeg"). */
export function placeLabel(city: string | null | undefined, district?: string | null, street?: string | null): string {
  const c = (city ?? '').trim()
  const d = (district ?? '').trim()
  return [c, foldCity(d) === foldCity(c) ? '' : d, (street ?? '').trim()].filter(Boolean).join(', ')
}

/** Piętro na karcie: 0 -> „parter", 4 -> „4 p.". */
export function floorLabel(floor: number): string {
  return floor === 0 ? 'parter' : `${floor} p.`
}

/** Piętro w tabeli szczegółów: „parter / 4", „2 / 4", „2". */
export function floorOfTotalLabel(floor: number, total?: number | null): string {
  return `${floor === 0 ? 'parter' : floor}${total ? ` / ${total}` : ''}`
}
