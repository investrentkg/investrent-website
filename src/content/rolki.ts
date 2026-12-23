// Rolki ofert: jedyne miejsce, w którym dodaje się film do strony oferty i do paska „Tak pokazujemy nieruchomości" na /sprzedaz.
//
// ZASADA: repozytorium jest publiczne, więc wpis dodajemy DOPIERO po zatwierdzeniu rolki. Pliki filmów i okładek nie trafiają do repo:
// leżą w magazynie zdjęć ofert (bucket offer-photos, katalog rolki/).
// - film: MP4 H.264, 720 x 1280, 6-8 MB, z „faststart" (początek odtwarza się przed pobraniem całości);
// - okładki: WebP BEZ ceny i bez napisów na grafice. Cenę z oferty i słowo „Sprzedane" nakłada strona, więc po zmianie ceny
//   albo sprzedaży nie trzeba robić nowej okładki.
//
// Oferta sprzedana: wystarczy zmienić status na 'sprzedana'. Oferta wycofana (status 'aktywna', ale nie ma jej w ofertach) znika z paska sama.

export type Rolka = {
  /** Numer oferty z CRM, np. 'INV-2026-001'. */
  oferta: string
  status: 'aktywna' | 'sprzedana'
  /** Tylko true jest pokazywane na stronie. */
  zatwierdzona: boolean
  /** Podpis pod kartą, np. 'Mieszkanie, 43,69 m²'. */
  opis: string
  miejscowosc: string
  /** Okładka 3:4 (ok. 840 x 1120) na pasek. */
  okladka: string
  /** Okładka 4:3 (ok. 1600 x 1200) do galerii oferty. */
  okladkaPozioma: string
  film: string
  /** Długość filmu w sekundach (dane strukturalne). */
  sekundy: number
  /** Data publikacji RRRR-MM-DD (dane strukturalne). */
  data: string
}

export const ROLKI: readonly Rolka[] = []
