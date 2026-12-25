"use client"
import { Analytics } from '@vercel/analytics/next'
import { SpeedInsights } from '@vercel/speed-insights/next'
import { useConsent, hasAnalyticsConsent } from '@/lib/consentStore'
import { analyticsAllowed } from '@/lib/consent'

// Vercel Web Analytics + Speed Insights (zgoda właściciela 19.12.2026). Według dokumentacji dostawcy bez cookies podmiotów trzecich, ale to też pomiar ruchu i wydajności
// z urządzenia odwiedzającego, więc trzymamy tę samą zasadę co GA4 (components/GoogleAnalytics.tsx): skrypty ładują się
// DOPIERO po zgodzie na kategorię "Analityczne"; przed zgodą nie ma żadnego żądania do /_vercel/*.
// Wycofanie zgody bez przeladowania: beforeSend odrzuca zdarzenia (null), gdy nie ma zgody na analityke.
const gate = <T,>(e: T): T | null => (hasAnalyticsConsent() ? e : null)

export default function VercelMetrics() {
  const consent = useConsent()
  if (!analyticsAllowed(consent)) return null
  return (
    <>
      <Analytics beforeSend={gate} />
      <SpeedInsights beforeSend={gate} />
    </>
  )
}
