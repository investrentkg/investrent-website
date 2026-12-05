// Ponowne wyslanie tego samego numeru z kalkulatora w 24 h nie jest drugim leadem w pomiarze (wycena_lead, krok submit, Pixel, generate_lead).
// CRM celowo nie mowi, czy numer juz sie zglaszal, wiec pamieta to sama strona: WYLACZNIE w pamieci tej karty (bez cookie,
// localStorage i sessionStorage). Po odswiezeniu strony albo w nowej karcie ponowienie liczy sie znowu.
const WINDOW_MS = 24 * 3600_000
const counted = new Map<string, number>()

export const KALKULATOR_LEAD_SOURCES: readonly string[] = ['wycena_lp', 'wycena_modal']

function phoneKey(phone: string): string {
  const digits = phone.replace(/\D/g, '').replace(/^00/, '')
  return digits.length === 11 && digits.startsWith('48') ? digits.slice(2) : digits
}

/** Wolac RAZ na udana wysylke. true = ten numer byl juz policzony; false = nowy (i od teraz zapamietany). */
export function markLeadSent(phone: string | undefined, now: number = Date.now()): boolean {
  const key = phoneKey(phone ?? '')
  if (typeof window === 'undefined' || !key) return false
  const at = counted.get(key)
  if (at !== undefined && now - at < WINDOW_MS) return true
  counted.set(key, now)
  return false
}
