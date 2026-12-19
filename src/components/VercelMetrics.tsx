"use client"
import { Analytics } from '@vercel/analytics/next'
import { SpeedInsights } from '@vercel/speed-insights/next'
import { useConsent } from '@/lib/consentStore'
import { analyticsAllowed } from '@/lib/consent'

// Vercel Web Analytics + Speed Insights (zgoda właściciela 19.12.2026). Bez cookies, ale to też pomiar ruchu i wydajności
// z urządzenia odwiedzającego, więc trzymamy tę samą zasadę co GA4 (components/GoogleAnalytics.tsx): skrypty ładują się
// DOPIERO po zgodzie na kategorię "Analityczne"; przed zgodą nie ma żadnego żądania do /_vercel/*.
export default function VercelMetrics() {
  const consent = useConsent()
  if (!analyticsAllowed(consent)) return null
  return (
    <>
      <Analytics />
      <SpeedInsights />
    </>
  )
}
