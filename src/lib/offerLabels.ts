// Etykiety wartosci slownikowych oferty (pole `condition` z publicznego API CRM).
// API zwraca surowe klucze (np. 'do_zamieszkania'); strona nie moze ich pokazywac wprost.
// Klucze zgodne ze slownikiem CRM (investrent-crm: frontend/src/lib/offerLabels.ts, condLabels;
// backend/src/lib/archiveTechFields.ts, VIEW_CONDITION_KEYS) + alias 'stan_deweloperski'.

export type OfferLabelLocale = 'pl' | 'de'

export const OFFER_CONDITION_LABELS: Record<OfferLabelLocale, Readonly<Record<string, string>>> = {
  pl: {
    do_wykonczenia: 'Do wykończenia',
    deweloperski: 'Stan deweloperski',
    stan_deweloperski: 'Stan deweloperski',
    do_zamieszkania: 'Do zamieszkania',
    po_remoncie: 'Po remoncie',
    wysoki_standard: 'Wysoki standard',
    do_remontu: 'Do remontu',
    do_odnowienia: 'Do odnowienia',
    dobry: 'Dobry',
    bardzo_dobry: 'Bardzo dobry',
  },
  de: {
    do_wykonczenia: 'Zum Ausbau',
    deweloperski: 'Bauträgerstandard',
    stan_deweloperski: 'Bauträgerstandard',
    do_zamieszkania: 'Bezugsfertig',
    po_remoncie: 'Renoviert',
    wysoki_standard: 'Gehobener Standard',
    do_remontu: 'Renovierungsbedürftig',
    do_odnowienia: 'Auffrischungsbedürftig',
    dobry: 'Gut',
    bardzo_dobry: 'Sehr gut',
  },
}

const normalizeKey = (raw: string): string => raw.trim().toLowerCase().replace(/[\s-]+/g, '_')

// Nieznana wartosc: '_' -> spacja, pierwsza litera wielka. Nigdy surowy klucz z podkresleniem.
export function humanizeDictValue(raw: string): string {
  const text = raw.replace(/_+/g, ' ').replace(/\s+/g, ' ').trim().toLocaleLowerCase('pl-PL')
  return text ? text.charAt(0).toLocaleUpperCase('pl-PL') + text.slice(1) : ''
}

// Zwraca etykiete stanu nieruchomosci albo '' dla pustej wartosci (wtedy wiersz nie powinien sie pokazac).
export function offerConditionLabel(raw: string | null | undefined, locale: OfferLabelLocale = 'pl'): string {
  if (typeof raw !== 'string' || raw.trim() === '') return ''
  const key = normalizeKey(raw)
  const own = (map: Readonly<Record<string, string>>): string | undefined =>
    Object.prototype.hasOwnProperty.call(map, key) ? map[key] : undefined
  return own(OFFER_CONDITION_LABELS[locale]) ?? own(OFFER_CONDITION_LABELS.pl) ?? humanizeDictValue(raw)
}
