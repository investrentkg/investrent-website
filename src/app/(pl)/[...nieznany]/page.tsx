// Trasa "lap-wszystko" dla nieistniejacych adresow (22.12.2026).
//
// Strona ma dwa osobne layouty glowne w grupach (pl) i (de) i nie ma
// app/layout.tsx ani app/not-found.tsx. W Next 14 plik (pl)/not-found.tsx
// obsluguje wtedy tylko notFound() wywolane z tras grupy (pl); adres, ktory
// nie pasuje do zadnej trasy, dostawal domyslna, angielska strone Next.js
// ("404: This page could not be found.") bez menu i stopki.
//
// Ta trasa ma najnizszy priorytet (trasy statyczne, dynamiczne, pliki z
// public/, sitemap.xml i robots.txt wygrywaja z nia), a jedyne co robi, to
// notFound() - dzieki temu nieznany adres renderuje (pl)/not-found.tsx w
// layoucie (pl) z kodem HTTP 404. Next.js przy notFound() sam dodaje
// <meta name="robots" content="noindex"> (bez wlasnego robots tutaj, zeby
// nie bylo dwoch tagow robots - patrz komentarz w (pl)/layout.tsx z 08.10).
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Nie znaleziono strony',
}

export default function NieznanyAdres() {
  return notFound()
}
