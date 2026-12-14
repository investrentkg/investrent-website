"use client"

import { useEffect, useRef, useState } from 'react'
import { fetchMarketCard, trackCardShown, type CardCondition, type MarketCardFilters, type MarketCardView } from './marketCard'

/** Wspólny stan karty rynku; odrzuca odpowiedzi ze starszego wyszukiwania. */
export function useMarketCard(token: string | null, filters?: MarketCardFilters, initialCondition: CardCondition | null = null, preserveCardOnFailure = false) {
  const [view, setView] = useState<MarketCardView | null>(null)
  const [condition, setCondition] = useState<CardCondition | null>(initialCondition)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const tracked = useRef(false)
  const sequence = useRef(0)

  useEffect(() => {
    const current = ++sequence.current
    if (!token) {
      setView({ kind: 'none' })
      setBusy(false)
      return
    }

    setBusy(true)
    void fetchMarketCard(token, condition, filters ? { filters } : {}).then(next => {
      if (current !== sequence.current) return
      setFailed(next.kind === 'none' || next.kind === 'nodata')
      setView(previous => preserveCardOnFailure && (next.kind === 'none' || next.kind === 'nodata') && previous?.kind === 'card' ? previous : next)
      setBusy(false)
      if (next.kind === 'card' && !tracked.current) {
        tracked.current = true
        trackCardShown()
      }
    }).catch(() => {
      if (current !== sequence.current) return
      setFailed(true)
      if (!preserveCardOnFailure || view?.kind !== 'card') setView({ kind: 'none' })
      setBusy(false)
    })

    return () => { sequence.current += 1 }
  }, [token, condition, filters?.rooms, filters?.floor_group, filters?.district, preserveCardOnFailure])

  return { view, condition, setCondition, busy, failed }
}
