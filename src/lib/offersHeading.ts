// Naglowek H1 listy /oferty zalezny od ?transaction_type=.
// Czysta funkcja (bez importow aliasow), zeby dalo sie ja testowac przez node --test.

export type TransactionKind = 'sprzedaz' | 'wynajem'

// Warianty z adresu (z polskimi znakami i bez) -> wartosc kanoniczna API.
const TRANSACTION_ALIASES: Record<string, TransactionKind> = {
  sprzedaz: 'sprzedaz',
  'sprzedaż': 'sprzedaz',
  wynajem: 'wynajem',
}

/** Kanoniczna wartosc transakcji albo null, gdy wartosc nieznana/pusta. */
export function normalizeTransactionType(raw: string | string[] | null | undefined): TransactionKind | null {
  const v = Array.isArray(raw) ? raw[0] : raw
  if (typeof v !== 'string') return null
  let key = v.trim().toLowerCase()
  try { key = decodeURIComponent(key) } catch { /* zostaje surowa */ }
  return TRANSACTION_ALIASES[key.normalize('NFC')] ?? null
}

const HEADINGS: Record<TransactionKind, string> = {
  sprzedaz: 'Nieruchomości na sprzedaż',
  wynajem: 'Nieruchomości na wynajem',
}

const ALL_LINKS_HEADINGS: Record<TransactionKind, string> = {
  sprzedaz: 'Wszystkie oferty sprzedaży',
  wynajem: 'Wszystkie oferty wynajmu',
}

export const DEFAULT_OFFERS_HEADING = 'Wszystkie oferty'

/** Tekst H1. Nieznana wartosc parametru nigdy nie trafia do naglowka. */
export function offersHeading(raw: string | string[] | null | undefined): string {
  const t = normalizeTransactionType(raw)
  return t ? HEADINGS[t] : DEFAULT_OFFERS_HEADING
}

/** Naglowek bloku linkow do wszystkich ofert pod lista. */
export function offersAllLinksHeading(raw: string | string[] | null | undefined): string {
  const t = normalizeTransactionType(raw)
  return t ? ALL_LINKS_HEADINGS[t] : DEFAULT_OFFERS_HEADING
}
