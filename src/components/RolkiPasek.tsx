"use client"
import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import type { KartaRolki } from '@/lib/rolki'
import RolkaPlayer from '@/components/RolkaPlayer'
import { RolkaNapis, ZnakPlay } from '@/components/RolkaOkladka'

// Pasek „Tak pokazujemy nieruchomości" na /sprzedaz (makieta V2 zatwierdzona 22.12.2026). Strona renderuje go tylko przy co najmniej
// 3 gotowych rolkach (rolkiDoPaska). Karty mają wygląd kart ofert ze strony głównej (.m3-oc).
export default function RolkiPasek({ karty }: { karty: KartaRolki[] }) {
  const [playing, setPlaying] = useState<KartaRolki | null>(null)
  return (
    <div className="m3-offers rk-pasek">
      <div className="container">
        <div className="m3-sechead">
          <h2 className="m3-h2">Tak pokazujemy nieruchomości</h2>
          <div className="m3-tabs"><a className="more" href="#kontakt">Chcę tak pokazać swoją nieruchomość <ArrowRight size={16} strokeWidth={2.5} aria-hidden="true" /></a></div>
        </div>
        <div className="rk-tor">
          {karty.map(k => {
            const podpis = [k.miejscowosc, k.cena && `${k.cena} zł${k.wynajem ? '/mies.' : ''}`].filter(Boolean).join(' · ')
            return (
              <button key={k.oferta} type="button" className="m3-oc rk-karta" onClick={() => setPlaying(k)}
                aria-label={`Odtwórz film: ${k.opis}, ${podpis}${k.sprzedana ? ', sprzedane' : ''}`}>
                <span className="ph rk-okladka">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={k.okladka} alt="" width={840} height={1120} loading="lazy" decoding="async" />
                  <RolkaNapis cena={k.cena} sprzedana={k.sprzedana} wynajem={k.wynajem} />
                  <ZnakPlay size={24} />
                </span>
                <span className="ob">
                  <span className="lc">{k.opis}</span>
                  <span className="tt">{podpis}</span>
                </span>
              </button>
            )
          })}
        </div>
      </div>
      {playing && <RolkaPlayer film={playing.film} okladka={playing.okladka} tytul={`Film: ${playing.opis}, ${playing.miejscowosc}`} onClose={() => setPlaying(null)} />}
    </div>
  )
}
