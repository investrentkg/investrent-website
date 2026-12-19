import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import ConsentManager from '@/components/ConsentManager'
import GoogleAnalytics from '@/components/GoogleAnalytics'
import VercelMetrics from '@/components/VercelMetrics'
import '../globals.css'
import AttributionCapture from '@/components/AttributionCapture'
import TelClickTracker from '@/components/TelClickTracker'

// Fonty self-hostowane (src/fonts, licencja OFL): build NIE pobiera CSS z Google Fonts (09.11.2026 next/font/google
// zaczal padac na Vercelu: "Cannot read properties of null (reading '1')" - rowniez dla main). Zakres znakow: latin + latin-ext.
const montserrat = localFont({
  src: [{ path: '../../fonts/Montserrat-latin-ext-VF.woff2', weight: '100 900', style: 'normal' }],
  variable: '--font-montserrat',
  display: 'swap',
})

const inter = localFont({
  src: [{ path: '../../fonts/Inter-latin-ext-VF.woff2', weight: '100 900', style: 'normal' }],
  variable: '--font-inter',
  display: 'swap',
  // Q2 (audyt SEO 09.11): preload tylko Montserrat (naglowki/LCP); Inter (tekst) laduje sie bez preloadu, zeby nie konkurowal o lacze z LCP.
  preload: false,
})

// NAPRAWA (audyt Safari/iOS): Next.js bez jawnego eksportu `viewport` generuje
// domyślny <meta viewport> BEZ viewport-fit=cover - bez tego env(safe-area-inset-*)
// w CSS (floating WhatsApp, menu mobilne przy notchu) zawsze rozwiązuje się do 0px
// na Safari iOS. Root-owy statyczny index.html w tym repo (nieużywany przez Next -
// realny <head> generuje ten plik) miał ten sam brak, ale to był martwy kod.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export const metadata: Metadata = {
  // NAPRAWA (audyt SEO, Daniel 30.07.2026): metadataBase wymagane przez Next.js
  // do poprawnego rozwiazywania wzglednych URL-i obrazow OG - bez tego byly
  // ostrzezenia budu i obrazek podgladu mogl nie dzialac poprawnie na niektorych
  // platformach (np. WhatsApp).
  metadataBase: new URL('https://www.investrent.com.pl'),
  // Weryfikacja wlasnosci strony w Google Search Console (konto daniel.kaminski2711@gmail.com,
  // potrzebne do weryfikacji marki aplikacji OAuth w Google Cloud). NIE USUWAC -
  // usuniecie cofa weryfikacje.
  verification: {
    google: 'DPbWw1Vt5Jf3CsaKHwQUJNbde9eieF0VuieK2S1BICs',
    // Weryfikacja domeny w Meta Business Manager (kampania Kalkulator, 12.11.2026). NIE USUWAC.
    other: { 'facebook-domain-verification': '53u6nfjki6vmfu38pphuy0l5qag7oi' },
  },
  icons: {
    icon: '/favicon.ico',
    apple: '/apple-touch-icon.png',
  },
  title: {
    // NAPRAWA (audyt SEO, Daniel 30.07.2026): poprzedni tytul mial 75 znakow -
    // Google obcina wyswietlanie tytulu w wynikach wyszukiwania powyzej ok.
    // 60 znakow (doklada "..."), co wyglada nieprofesjonalnie i traci ostatnie,
    // czesto najmocniejsze slowa kluczowe. Skrocone do 61 znakow, zachowujac
    // najsilniejsze frazy (nazwa+lokalizacja+3 glowne intencje wyszukiwania).
    default: 'InvestRent Nieruchomości Kołobrzeg | Kupno, Sprzedaż, Wynajem',
    template: '%s | InvestRent Nieruchomości',
  },
  description: 'Biuro nieruchomości Kołobrzeg. Kupno, sprzedaż i wynajem mieszkań nad Bałtykiem. Odpowiadamy najpóźniej w ciągu 24 godzin. Bezpłatna wycena nieruchomości.',
  keywords: ['nieruchomości Kołobrzeg', 'mieszkania Kołobrzeg', 'kupno sprzedaż wynajem', 'biuro nieruchomości', 'apartamenty Bałtyk'],
  authors: [{ name: 'InvestRent Nieruchomości' }],
  openGraph: {
    title: 'InvestRent Nieruchomości — Kołobrzeg',
    description: 'Kupno, sprzedaż i wynajem nieruchomości nad Bałtykiem. Odpowiadamy najpóźniej w ciągu 24 godzin.',
    type: 'website',
    locale: 'pl_PL',
    url: 'https://www.investrent.com.pl',
    siteName: 'InvestRent Nieruchomości',
    // NAPRAWA: brakowalo obrazu podgladu - bez tego udostepnienie linku na
    // Facebooku/WhatsApp/Messengerze pokazywalo pusty/domyslny podglad.
    images: [{ url: '/hero.jpg', width: 1920, height: 1080, alt: 'InvestRent Nieruchomości Kołobrzeg' }],
  },
  // NAPRAWA: brakowala karta Twitter/X - bez tego udostepnienie na X tez
  // pokazywalo pusty podglad zamiast zdjecia+opisu.
  twitter: {
    card: 'summary_large_image',
    title: 'InvestRent Nieruchomości — Kołobrzeg',
    description: 'Kupno, sprzedaż i wynajem nieruchomości nad Bałtykiem. Odpowiadamy najpóźniej w ciągu 24 godzin.',
    images: ['/hero.jpg'],
  },
  // robots: celowo BEZ jawnego `index, follow` (08.10.2026, audyt: strona 404 miala DWA tagi robots naraz,
  // `noindex` dodawany przez Next.js dla not-found oraz `index, follow` z tego layoutu). Brak tagu =
  // domyślnie index, follow, więc zwykłe strony zachowują się tak samo; strony, które ustawiają własne
  // robots (np. /oferty?agent_id=, podgląd oferty, wygasła oferta), nadal je nadpisują.
}

// NAPRAWA (audyt webmasterski, Daniel 30.07.2026): usunieto stad drugi,
// KONKURUJACY zestaw danych strukturalnych JSON-LD (RealEstateAgent), ktory
// sam dodalem wczesniej NIE sprawdzajac, ze strona glowna (page.tsx, komponent
// JsonLd) juz ma wlasny, LEPSZY zestaw - dynamiczny, z prawdziwym zywym
// ratingiem Google (aggregateRating) zamiast statycznych danych. Dwa
// sprzeczne skrypty JSON-LD RealEstateAgent na tej samej stronie to realny
// blad SEO (Google nie wie ktoremu ufac). Zostaje TYLKO wersja z page.tsx -
// patrz tez poprawka bledengo URL (Railway zamiast prawdziwej domeny) tam.

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // UWAGA (03.10.2026): wbrew komentarzowi niżej zmienna NEXT_PUBLIC_GA_MEASUREMENT_ID JEST ustawiona na produkcji (GA4 działa);
  // od teraz skrypt GA nie jest ładowany bez zgody użytkownika (ConsentManager + GoogleAnalytics).
  // NOWE (31.07.2026, przygotowanie pod Google Search Console/Analytics,
  // Daniel: "chce sie polaczyc z narzedziami Google"): skrypt Google
  // Analytics (GA4) jest tu juz w pelni przygotowany, ale CELOWO nieaktywny
  // dopoki nie zostanie dodana prawdziwa zmienna srodowiskowa w Vercel
  // (NEXT_PUBLIC_GA_MEASUREMENT_ID) - to znaczy ze po zalozeniu wlasciwosci
  // GA4 przez Daniela, wystarczy wkleic numer pomiaru w panelu Vercel,
  // BEZ zadnej kolejnej zmiany w kodzie i bez ponownego wdrazania przez nas.
  const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID
  return (
    <html lang="pl" className={`${montserrat.variable} ${inter.variable}`}>
      <body>
        <AttributionCapture />
        <TelClickTracker />
        <div className="page-wrap">
          {children}
        </div>
        {/* ZMIANA (03.10.2026, baner zgód): GA4 ładuje się dopiero po zgodzie na analitykę (art. 399 PKE / § 25 TDDDG), patrz components/GoogleAnalytics.tsx. */}
        {gaId && <GoogleAnalytics gaId={gaId} secondaryId={process.env.NEXT_PUBLIC_GA_SECONDARY_ID} />}
        <VercelMetrics />
        <ConsentManager />
      </body>
    </html>
  )
}
