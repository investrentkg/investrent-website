"use client"
import { useState } from 'react'
import RolkaPlayer from '@/components/RolkaPlayer'
import { FILM_SPRZEDAZ as F } from '@/content/filmSprzedaz'

// Film na /sprzedaz. Na stronie jest tylko okładka (jedno zdjęcie, ładowane leniwie); film pobiera się dopiero po kliknięciu,
// bo RolkaPlayer jest montowany wtedy, a <video> ma preload="none".
export default function FilmSprzedaz() {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Odtwórz film: ${F.tytul}`}
        style={{ display: 'block', width: '100%', padding: 0, border: 0, cursor: 'pointer', position: 'relative', borderRadius: 16, overflow: 'hidden', boxShadow: '0 18px 44px rgba(13,42,92,.22)', aspectRatio: '4 / 3', background: '#0d2a5c' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={F.okladka} alt="" width={1600} height={1200} loading="lazy" decoding="async" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
        <span style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(13,42,92,0) 55%, rgba(13,42,92,.55))' }} />
        <span style={{ position: 'absolute', left: '50%', top: '50%', width: 76, height: 76, margin: -38, borderRadius: '50%', background: '#f5a623', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 24px rgba(0,0,0,.35)' }}>
          <svg width="30" height="30" viewBox="0 0 24 24" fill="#0d2a5c" aria-hidden="true"><path d="M7 4l14 8-14 8z" /></svg>
        </span>
        <span style={{ position: 'absolute', left: 18, bottom: 14, color: '#fff', fontSize: 13, fontWeight: 600, textAlign: 'left' as const }}>{F.podpis}</span>
      </button>
      <h3 style={{ margin: '22px 0 8px', fontSize: 19, fontWeight: 800, color: '#0d2a5c', lineHeight: 1.3 }}>Zobacz, jak pokazujemy mieszkania</h3>
      <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.7, color: '#475569' }}>To film jednej z naszych ofert. Twoje mieszkanie też pokażemy tak, żeby było widać jego atuty.</p>
      {open && <RolkaPlayer film={F.film} okladka={F.okladkaPion} tytul={F.tytul} onClose={() => setOpen(false)} />}
    </div>
  )
}
