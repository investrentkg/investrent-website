// GA4 ładuje się dopiero po zgodzie na analitykę (GoogleAnalytics.tsx), a skrypt `afterInteractive` powstaje już po
// efektach montowania. Zdarzenie wysłane od razu przepada, więc czekamy krótko, aż window.gtag będzie dostępny.
// Wywołuje `send` najwyżej raz; po `maxTries` rezygnuje. Zwraca funkcję anulującą. Nic nie zapisuje i nie buforuje bez zgody.
export function whenGtagReady(
  send: () => void,
  isReady: () => boolean = () => typeof window !== 'undefined' && typeof (window as unknown as { gtag?: unknown }).gtag === 'function',
  intervalMs = 250,
  maxTries = 40,
): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null
  let tries = 0
  const attempt = () => {
    if (isReady()) { send(); return }
    tries += 1
    if (tries < maxTries) timer = setTimeout(attempt, intervalMs)
  }
  attempt()
  return () => { if (timer) clearTimeout(timer) }
}