// Zdjęcie główne w galerii oferty: na telefonie wersja 828 px zamiast pełnej (do 1600 px).
// Pomiar 22.12.2026 (telefon, 1,6 Mb/s): pełny plik 130-680 KB dawał LCP 4,3-8,8 s, mniejszy ok. 2,5 s.
//
// Rozmiar robi optymalizator obrazów Next.js (/_next/image), którego strona już używa (np. zdjęcia zespołu).
// Każdy plik ma JEDEN wariant (duży 828 px, miniatura 256 px), żeby nie mnożyć przetworzeń; wynik jest trzymany 31 dni
// (minimumCacheTTL w next.config.js). Tablety, komputery i podgląd na cały ekran dalej biorą pełny plik.
// Gdy optymalizator odmówi (limit, błąd), dane zdjęcie wraca do pierwotnego pliku (onError w OfferDetailClient).

// Szerokość musi być na liście deviceSizes Next.js (domyślna lista zawiera 828), inaczej /_next/image zwraca 400.
export const OFFER_PHOTO_WIDTH = 828
export const OFFER_PHOTO_QUALITY = 60

// Galeria na telefonie ma ok. 330-400 px, więc przy ekranie 3x przeglądarka chciałaby ponad 1000 px i brałaby pełny plik.
// 276 px x 3 = 828: celowo zaniżona wartość, żeby telefon wybrał wariant 828 px. Z '100vw' Chrome bierze na ekranie 3x pełny plik.
// Tablet i komputer (galeria do ok. 870 px) mają prawdziwą szerokość: komputer dostaje pełny plik także na ekranie 1x,
// a mały tablet 1x wariant 828 px, gdy ten wystarcza na całą szerokość.
export const OFFER_PHOTO_SIZES = '(max-width: 640px) 276px, (max-width: 1023px) 100vw, 860px'

// Host i ścieżka dopuszczone w images.remotePatterns; inne adresy zostają bez wariantu.
const STORAGE_PREFIX = 'https://sqpepaiqwxginqnglspl.supabase.co/storage/v1/object/public/'

// Spacja i przecinek rozdzielają pozycje srcset, więc adres z nimi pomijamy.
function resized(url: string | null | undefined, width: number): string | undefined {
  if (!url || !url.startsWith(STORAGE_PREFIX) || /[\s,]/.test(url)) return undefined
  return `/_next/image?url=${encodeURIComponent(url)}&w=${width}&q=${OFFER_PHOTO_QUALITY}`
}

export function offerPhotoSrcSet(url: string | null | undefined): string | undefined {
  const small = resized(url, OFFER_PHOTO_WIDTH)
  return small && `${small} ${OFFER_PHOTO_WIDTH}w, ${url} 1600w`
}

// Miniatury w galerii mają 76 px (228 px na ekranie 3x). Pliki 480 px ważą do 75 KB i zajmowały łącze zdjęciu głównemu.
// 256 musi być na liście imageSizes Next.js (domyślna lista ją zawiera). Adres spoza magazynu zostaje bez zmian.
export function offerThumbSrc(url: string): string {
  return resized(url, 256) ?? url
}
