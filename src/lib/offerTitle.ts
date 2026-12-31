// Tytuł strony oferty (<title>, og:title, twitter:title) składany z danych oferty, a nie z tytułu wpisanego w ogłoszeniu:
// „Mieszkanie na sprzedaż, Kołobrzeg, 2 pokoje, 43,69 m² | InvestRent". Marka tylko wtedy, gdy całość mieści się w 60 znakach.
// Bez ulicy, numeru, dzielnicy i ceny. Nagłówek H1 na stronie i dane strukturalne zostają przy tytule z ogłoszenia.

import { formatAreaM2 } from './formatNumbers.ts'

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

/** Metraż po polsku: przecinek, najwyżej 2 miejsca, odstęp co trzy cyfry. Przyjmuje też zapis „1 234,56"; po zaokrągleniu 0 = brak. */
export function areaLabel(area: number | string | null | undefined): string {
  return formatAreaM2(area)
}

/** Miejscowość w jednym wierszu, bez podwójnych odstępów i bez interpunkcji na brzegach („Kołobrzeg, " -> „Kołobrzeg"). */
export function cityLabel(city: string | null | undefined): string {
  return (city ?? '').replace(/[\s\u0000-\u001f\u007f-\u009f]+/g, ' ').replace(/^[\s,;:.|/-]+|[\s,;:.|/-]+$/g, '')
}

// Pensjonat jest w systemie domem albo lokalem, a kupujący szuka go po nazwie. Rozstrzyga pierwsze słowo w tytule ogłoszenia, które
// nazywa typ: „Kup pensjonat nad morzem" to pensjonat, a „Dom obok pensjonatu", „Lokal przy pensjonacie" i „Dom, dawniej pensjonat" nie.
const TYPE_WORDS = 'pensjonat|dom|domek|domki|will[aę]|kamienic[aę]|budynek|lokal|apartament|mieszkanie|działk[aęi]|hal[aęi]'
// Bez lookbehind: ten plik trafia też do przeglądarki (karty ofert), a Safari starsze niż 16.4 go nie zna.
const FIRST_TYPE_WORD = new RegExp(`(?:^|[^\\p{L}])(${TYPE_WORDS})(?!\\p{L})`, 'iu')

function typeLabel(offer: TitleOffer): string {
  const type = offer.property_type ?? ''
  if ((type === 'dom' || type === 'lokal') && FIRST_TYPE_WORD.exec(offer.title ?? '')?.[1].toLowerCase() === 'pensjonat') return 'Pensjonat'
  return TYPE_LABEL[type] ?? 'Nieruchomość'
}

function roomsPartOf(offer: TitleOffer): string {
  const rooms = Number(offer.rooms_count)
  return TYPES_WITH_ROOMS.has(offer.property_type ?? '') && Number.isInteger(rooms) && rooms > 0 ? roomsLabel(rooms) : ''
}

/** Tytuł karty na liście: „Mieszkanie 2 pokoje, 30,18 m²"; miejscowość jest na karcie osobno. */
export function offerCardTitle(offer: TitleOffer): string {
  return [[typeLabel(offer), roomsPartOf(offer)].filter(Boolean).join(' '), areaLabel(offer.area)].filter(Boolean).join(', ')
}

/** Opis zdjęć oferty (alt): typ, pokoje, metraż i miejscowość; składany tylko z dostępnych, oczyszczonych członów, bez ulicy, nazwy inwestycji i tytułu ogłoszenia. */
export function offerPhotoAlt(offer: TitleOffer): string {
  return [offerCardTitle(offer), cityLabel(offer.address_city)].filter(Boolean).join(', ')
}

export function offerPageTitle(offer: TitleOffer): string {
  const head = [typeLabel(offer), TRANSACTION_LABEL[offer.transaction_type ?? '']].filter(Boolean).join(' ')
  const city = cityLabel(offer.address_city)
  const roomsPart = roomsPartOf(offer)
  const join = (...parts: string[]) => parts.filter(Boolean).join(', ')
  const area = areaLabel(offer.area)
  const full = join(head, city, roomsPart, area)
  if (full.length + BRAND.length <= OFFER_TITLE_MAX) return full + BRAND
  // Za długi: najpierw bez pokoi, potem bez metrażu, na końcu ucięta nazwa miejscowości (granica słowa).
  const fitting = [full, join(head, city, area), join(head, city)].find(t => t.length <= OFFER_TITLE_MAX)
  return fitting ?? join(head, city).slice(0, OFFER_TITLE_MAX + 1).replace(/[\s,-]+[^\s,-]*$/, '')
}
