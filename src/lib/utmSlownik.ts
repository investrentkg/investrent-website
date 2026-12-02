// Wspolny slownik UTM dla linkow do kalkulatora /wycena (reklama, wizytowka Google, strona sprzedazy, ulotka QR, partnerzy).
// Najostrzejsza regula w lancuchu to licznik lejka (lib/funnel.ts): male litery, cyfry, "_" i "-", max 40 znakow; wartosc z kropka,
// spacja lub polskim znakiem jest po cichu pomijana. Licznik przyjmuje tylko utm_source i utm_campaign.
export const WYCENA_URL = 'https://www.investrent.com.pl/wycena'

export const UTM_SLOWNIK = {
  meta_kalkulator: { utm_source: 'meta', utm_medium: 'cpc', utm_campaign: 'wycena_2026_12' },
  google_wizytowka: { utm_source: 'google_gbp', utm_medium: 'organic', utm_campaign: 'wycena_gbp' },
  strona_sprzedaz: { utm_source: 'strona', utm_medium: 'internal', utm_campaign: 'wycena_sprzedaz' },
  ulotka_qr: { utm_source: 'ulotka', utm_medium: 'qr', utm_campaign: 'wycena_ulotka' },
  partner: { utm_source: 'partner', utm_medium: 'referral', utm_campaign: 'wycena_partner' }, // konkretny partner w utm_content
  email: { utm_source: 'email', utm_medium: 'email', utm_campaign: 'wycena_email' },
} as const

// UWAGA: strona_sprzedaz to link WEWNETRZNY; nowe utm_* nadpisuje w sesji atrybucje z reklamy (lib/attribution.ts mergeAttribution),
// dlatego linku wewnetrznego nie oznaczac UTM bez decyzji Marketingu.
export function wycenaLink(key: keyof typeof UTM_SLOWNIK, content?: string): string {
  const q = new URLSearchParams(UTM_SLOWNIK[key] as Record<string, string>)
  if (content) q.set('utm_content', content)
  return `${WYCENA_URL}?${q}`
}
