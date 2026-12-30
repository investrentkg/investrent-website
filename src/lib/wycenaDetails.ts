// Nieobowiazkowe pytania po zostawieniu numeru (makieta v2, 05.12). DOMYSLNIE WYLACZONE: NEXT_PUBLIC_WYCENA_DETAILS=on
// oraz CRM PUBLIC_VALUATION_DETAILS_ENABLED=true (CRM dodaje wtedy `details_grant` do udanej odpowiedzi /api/public/leads).
// Bez zdarzen GA4/Pixel i bez drugiego leada.
export const WYCENA_DETAILS_ON: boolean = process.env.NEXT_PUBLIC_WYCENA_DETAILS === 'on'

let lastGrantRoute: { grant: string; apiBaseUrl: string } | null = null
export const takeDetailsGrant = (): string | null => lastGrantRoute?.grant ?? null
export const takeDetailsApiBaseUrl = (): string | null => lastGrantRoute?.apiBaseUrl ?? null

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

/** Opakowanie fetch dla /api/public/leads: zapamietuje `details_grant` z ostatniej odpowiedzi. Nigdy nie zmienia wyniku zapisu. */
export function withDetailsGrantCapture(f: FetchLike, enabled: boolean = WYCENA_DETAILS_ON): FetchLike {
  if (!enabled) return f // flaga OFF: zadnego klonowania ani czytania odpowiedzi formularzy
  return async (input, init) => {
    const target: unknown = input
    const requestUrl = typeof target === 'string' ? target : target instanceof URL ? target.toString() : (target as Request).url
    const isLead = requestUrl.endsWith('/api/public/leads')
    if (isLead) lastGrantRoute = null
    const res = await f(input, init)
    if (isLead && res.ok) {
      try {
        const data = await res.clone().json()
        if (typeof data?.details_grant === 'string') {
          lastGrantRoute = { grant: data.details_grant, apiBaseUrl: new URL(requestUrl).origin }
        }
      } catch { /* brak uprawnienia = bez pytan */ }
    }
    return res
  }
}

export type DetailsKey = 'property_type' | 'rooms' | 'floor' | 'condition'
export type DetailsAnswers = Partial<Record<DetailsKey, string>>

/** Dom: bez pietra. Dzialka: tylko rodzaj. */
export function visibleQuestions(type: string | undefined): DetailsKey[] {
  if (type === 'dzialka') return ['property_type']
  if (type === 'dom') return ['property_type', 'rooms', 'condition']
  return ['property_type', 'rooms', 'floor', 'condition']
}

/** Tylko odpowiedzi na widoczne pytania; null = nic nie zaznaczono (nic nie wysylamy). */
export function detailsPayload(a: DetailsAnswers): DetailsAnswers | null {
  const out: DetailsAnswers = {}
  for (const k of visibleQuestions(a.property_type)) if (a[k]) out[k] = a[k]
  return Object.keys(out).length ? out : null
}

export async function sendDetails(url: string, body: { grant: string; phone: string; answers: DetailsAnswers }, f: FetchLike = (u, i) => fetch(u, i)): Promise<void> {
  try {
    await f(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true })
  } catch { /* odpowiedzi nieobowiazkowe: zgloszenie z numerem jest juz zapisane */ }
}
