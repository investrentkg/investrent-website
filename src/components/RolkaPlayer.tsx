"use client"
import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

// Odtwarzacz rolki. Montowany dopiero po kliknięciu, więc wcześniej nie ma ani jednego żądania o film.
// <dialog> z showModal(): Esc, uwięzienie fokusu i warstwa ponad paskiem kontaktu i czatem są wbudowane w przeglądarkę.
// Dźwięk jest włączony, bo odtwarzanie zaczyna się po geście użytkownika; gdy przeglądarka odmówi, zostają przyciski odtwarzacza.
export default function RolkaPlayer({ film, okladka, tytul, onClose }: { film: string; okladka: string; tytul: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const video = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const d = dialog.current
    const opener = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    if (d && !d.open) {
      if (typeof d.showModal === 'function') d.showModal()
      else d.setAttribute('open', '') // Safari starsze niż 15.4
    }
    document.body.style.overflow = 'hidden'
    video.current?.play().catch(() => {})
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      opener?.focus?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function close() {
    const v = video.current
    if (v) { v.pause(); v.removeAttribute('src'); v.load() } // przerywa pobieranie reszty filmu
    onClose()
  }

  return (
    <dialog ref={dialog} className="rk-dialog" aria-label={tytul} onCancel={e => { e.preventDefault(); close() }} onClick={e => { if (e.target === e.currentTarget) close() }}>
      <button type="button" className="rk-zamknij" onClick={close} aria-label="Zamknij film"><X size={22} aria-hidden="true" /></button>
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <video ref={video} src={film} poster={okladka} controls playsInline preload="none" />
    </dialog>
  )
}
