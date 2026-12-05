// Ponowne wyslanie tego samego numeru z kalkulatora w 24 h nie jest drugim leadem w pomiarze (wycena_lead, krok submit, Pixel, generate_lead).
// CRM celowo nie mowi, czy numer juz sie zglaszal, wiec pamieta to sama strona: WYLACZNIE w pamieci tej karty (bez cookie,
// localStorage i sessionStorage). Po odswiezeniu strony albo w nowej karcie ponowienie liczy sie znowu.
const WINDOW_MS = 24 * 3600_000
const counted = new Map<number, number>() // klucz: skrot numeru (nie zabezpieczenie, tylko nie trzymamy numeru wprost)

const KALKULATOR_LEAD_SOURCES: readonly string[] = ['wycena_lp', 'wycena_modal']

function phoneKey(phone: string): number | null {
  const digits = phone.replace(/\D/g, '').replace(/^00/, '')
  const national = digits.length === 11 && digits.startsWith('48') ? digits.slice(2) : digits
  if (!national) return null
  let h = 0x811c9dc5 // FNV-1a
  for (const c of national) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0
  return h
}

/** Wolac RAZ na udana wysylke. true = ten numer byl juz policzony; false = nowy (i od teraz zapamietany). */
export function markLeadSent(phone: string | undefined, now: number = Date.now()): boolean {
  const key = phoneKey(phone ?? '')
  if (typeof window === 'undefined' || key === null) return false
  const at = counted.get(key)
  if (at !== undefined && now - at < WINDOW_MS) return true
  counted.set(key, now)
  return false
}

/** Wysylka przez /api/public/leads: tylko zrodla kalkulatora; inne formularze nic nie zapamietuja. */
export function markFormLeadSent(source: string | undefined, phone: string | undefined, now?: number): boolean {
  return KALKULATOR_LEAD_SOURCES.includes(source ?? '') && markLeadSent(phone, now)
}
