// Film pokazowy na /sprzedaz („Zobacz, jak pokazujemy mieszkania"): jedna z naszych ofert, 30 sekund, muzyka z Pixabay.
// ZASADA jak w rolki.ts: repozytorium jest publiczne, pliki nie trafiają do repo. Film i okładki leżą w magazynie zdjęć ofert
// (bucket offer-photos, katalog rolki/), a tu jest tylko adres.
const BAZA = 'https://sqpepaiqwxginqnglspl.supabase.co/storage/v1/object/public/offer-photos/rolki/'

export const FILM_SPRZEDAZ = {
  /** MP4 H.264 720 x 1280, z „faststart"; pobierany dopiero po kliknięciu. */
  film: `${BAZA}inv-2026-148.mp4`,
  /** Okładka 4:3 pokazywana na stronie (WebP, ok. 290 kB). */
  okladka: `${BAZA}inv-2026-148-poziom.webp`,
  /** Okładka 9:16, plakat w odtwarzaczu na pełnym ekranie. */
  okladkaPion: `${BAZA}inv-2026-148-pion.webp`,
  sekundy: 30,
  podpis: 'Film z naszej oferty w Kołobrzegu, 30 sekund',
  tytul: 'Film z oferty w Kołobrzegu pokazujący, jak prezentujemy mieszkania',
} as const
