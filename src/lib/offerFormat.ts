// Zapis danych oferty na kartach i stronie oferty. Czyste funkcje, wspólne dla serwera i przeglądarki; logika w formatNumbers.ts.
import { formatFloor, formatFloorOfTotal, formatPlace, formatPricePerM2 } from './formatNumbers.ts'

/** Cena za m² w pełnych złotych: 16534.13 -> „16 534 zł/m²". Brak lub zero = pusty napis. */
export function pricePerM2Label(value: number | string | null | undefined): string {
  return formatPricePerM2(value)
}

/** Miejscowość, dzielnica i ulica po przecinku; dzielnica o tej samej nazwie co miejscowość jest pomijana („Kołobrzeg, Kołobrzeg"). */
export function placeLabel(city: string | null | undefined, district?: string | null, street?: string | null): string {
  return formatPlace(city, district, street)
}

/** Piętro na karcie: 0 -> „parter", 4 -> „4 p.". */
export function floorLabel(floor: number): string {
  return formatFloor(floor)
}

/** Piętro w tabeli szczegółów: „parter / 4", „2 / 4", „2". */
export function floorOfTotalLabel(floor: number, total?: number | null): string {
  return formatFloorOfTotal(floor, total)
}
