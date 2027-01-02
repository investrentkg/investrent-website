import type { CSSProperties } from 'react'
import { ADS_AVAILABLE, GCLID_DISCLOSURE_ENABLED, GOOGLE_ADS_CONSENT_ENABLED, META_PIXEL_ENABLED } from '@/lib/consent'

// Tabela cookies i zapisow w pamieci przegladarki dla polityk prywatnosci (/rodo - PL, /de/datenschutz - DE).
// Rekomendacja Prawnika 09.10.2026 (prawnik_baner_zgod_doprecyzowanie_2026_10_09.md, pkt d): kolumny nazwa / dostawca / cel / czas zycia.
// Fakty zweryfikowane w kodzie main (09.10.2026):
//  - _ga, _ga_<ID>: src/components/GoogleAnalytics.tsx - gtag('config', ID) bez cookie_expires/cookie_domain => domyslne ustawienia Google (2 lata), ladowane DOPIERO po zgodzie "analytics".
//  - ir_consent: src/lib/consent.ts (CONSENT_STORAGE_KEY, localStorage; CONSENT_MAX_AGE_MS = 12 mies., potem ponowne pytanie).
//  - ir_attr: src/lib/attribution.ts (ATTRIBUTION_STORAGE_KEY, sessionStorage; tylko po zgodzie "attribution"; kasowany po jej wycofaniu - consentStore.ts).
//  - mapGoogleConsent: src/lib/mapConsent.ts (localStorage, 12 mies.; zapis dopiero po kliknieciu "Zaladuj mape"; kasowany linkiem cofniecia w MapEmbed).
//  - ir_launcher_hints: src/components/ChatWidget.tsx (sessionStorage, flagi podpowiedzi okna czatu).
//  - Reklamowe (Meta Pixel/CAPI): ADS_AVAILABLE (consent.ts) = NEXT_PUBLIC_META_PIXEL_ENABLED==='on'; przy OFF nic nie jest zapisywane, przy ON wiersz _fbp/_fbc (tekst do akceptacji Daniela).
// Tabela jest zrodlem prawdy dla tekstu polityki: przy zmianie zapisow (nowy klucz, inny czas zycia, nowy dostawca) zmienic ja RAZEM z CONSENT_VERSION / banerem zgod.
// Przewijanie poziome tylko w kontenerze tabeli (nie strony).

type Locale = 'pl' | 'de'

interface Row { name: string; kind: string; provider: string; purpose: string; lifetime: string }
interface Group { title: string; rows: Row[] }

const OWN = { pl: 'Invest Rent (własne)', de: 'Invest Rent (eigene)' }
const GOOGLE = 'Google Ireland Limited'

const TEXT: Record<Locale, {
  caption: string; cols: [string, string, string, string]; scroll: string; groups: Group[]
}> = {
  pl: {
    caption: 'Pliki cookie i zapisy w pamięci przeglądarki używane na stronie',
    cols: ['Nazwa', 'Dostawca', 'Cel', 'Czas życia'],
    scroll: 'Tabela plików cookie i pamięci przeglądarki (przewijana poziomo)',
    groups: [
      {
        title: 'Niezbędne (bez zgody)',
        rows: [
          { name: 'ir_consent', kind: 'pamięć lokalna (localStorage)', provider: OWN.pl, purpose: 'Zapamiętuje Państwa wybór w banerze zgód (które kategorie włączono).', lifetime: '12 miesięcy od wyboru, potem poprosimy o niego ponownie' },
          { name: 'ir_launcher_hints', kind: 'pamięć sesji (sessionStorage)', provider: OWN.pl, purpose: 'Zapamiętuje, czy okno czatu pokazało już podpowiedź. Bez danych osobowych.', lifetime: 'do zamknięcia karty przeglądarki' },
        ],
      },
      {
        title: 'Analityczne (tylko po zgodzie)',
        rows: [
          { name: '_ga', kind: 'cookie', provider: GOOGLE, purpose: 'Google Analytics 4: rozróżnia użytkowników, aby liczyć odwiedziny i sprawdzać, jak korzystają Państwo ze strony.', lifetime: '2 lata (ustawienie domyślne Google)' },
          { name: '_ga_<identyfikator>', kind: 'cookie', provider: GOOGLE, purpose: 'Google Analytics 4: utrzymuje stan sesji wizyty.', lifetime: '2 lata (ustawienie domyślne Google)' },
        ],
      },
      {
        title: 'Marketingowe (tylko po zgodzie)',
        rows: [
          { name: 'ir_attr', kind: 'pamięć sesji (sessionStorage)', provider: OWN.pl, purpose: 'Zapisuje, z jakiej kampanii Państwo przyszli (parametry UTM i znacznik wejścia z linku reklamowego Facebooka; z reklamy Google tylko informacja, że wejście z niej nastąpiło, bez wartości identyfikatora), aby dołączyć to do wysłanego zgłoszenia i mierzyć skuteczność kampanii. Dane pozostają w systemach InvestRent. Zapisuje też adres naszej podstrony wejścia oraz ogólną kategorię, skąd Państwo do nas trafili (np. Google, Facebook, wejście bezpośrednie), w celu oceny działań marketingowych.', lifetime: 'do zamknięcia karty przeglądarki; usuwany od razu po wycofaniu zgody' },
        ],
      },
      {
        title: 'Mapa Google (tylko po kliknięciu „Załaduj mapę”)',
        rows: [
          { name: 'mapGoogleConsent', kind: 'pamięć lokalna (localStorage)', provider: OWN.pl, purpose: 'Zapamiętuje Państwa wybór dotyczący mapy Google Maps, dzięki czemu mapa ładuje się przy kolejnych wizytach bez ponownego klikania. Zapisywany tylko w Państwa przeglądarce, bez plików cookies i bez przesyłania na nasz serwer.', lifetime: '12 miesięcy od wyboru; usuwany po kliknięciu „Wyłącz mapę Google / cofnij zgodę” albo po usunięciu danych strony w przeglądarce' },
        ],
      },
      {
        title: ADS_AVAILABLE ? 'Reklamowe — Meta (tylko po zgodzie)' : 'Reklamowe (planowane, obecnie brak)',
        rows: [
          ADS_AVAILABLE
          ? { name: '_fbp, _fbc', kind: 'cookie', provider: 'Meta Platforms Ireland Limited', purpose: 'Piksel Meta (ładowany dopiero po zgodzie „' + (GOOGLE_ADS_CONSENT_ENABLED ? 'Reklamowe' : 'Reklamowe (Meta)') + '”): rozpoznaje przeglądarkę i kliknięcie reklamy, aby mierzyć skuteczność reklam na Facebooku i Instagramie. Dane trafiają do Meta (odrębny administrator).', lifetime: 'do 90 dni (ustawienie Meta); usuwane od razu po wycofaniu zgody' }
          : { name: '—', kind: 'obecnie nic nie jest zapisywane', provider: 'Meta Platforms Ireland Limited (planowane)', purpose: 'Kategoria zarezerwowana na przyszłość (narzędzia reklamowe Meta). Nie jest dziś stosowana i nie można jej włączyć.', lifetime: '—' },
        ],
      },
    ],
  },
  de: {
    // Arbeitsuebersetzung (nicht von der Kanzlei geprueft) - PL ist die Referenzfassung.
    caption: 'Auf der Website verwendete Cookies und Einträge im Browserspeicher',
    cols: ['Name', 'Anbieter', 'Zweck', 'Lebensdauer'],
    scroll: 'Tabelle der Cookies und des Browserspeichers (horizontal scrollbar)',
    groups: [
      {
        title: 'Notwendig (ohne Einwilligung)',
        rows: [
          { name: 'ir_consent', kind: 'lokaler Speicher (localStorage)', provider: OWN.de, purpose: 'Speichert Ihre Auswahl im Einwilligungsbanner (welche Kategorien aktiviert wurden).', lifetime: '12 Monate ab der Auswahl, danach fragen wir erneut' },
          { name: 'ir_launcher_hints', kind: 'Sitzungsspeicher (sessionStorage)', provider: OWN.de, purpose: 'Merkt sich, ob das Chatfenster bereits einen Hinweis angezeigt hat. Ohne personenbezogene Daten.', lifetime: 'bis zum Schließen des Browser-Tabs' },
        ],
      },
      {
        title: 'Analyse (nur nach Einwilligung)',
        rows: [
          { name: '_ga', kind: 'Cookie', provider: GOOGLE, purpose: 'Google Analytics 4: unterscheidet Nutzer, um Besuche zu zählen und zu verstehen, wie die Website genutzt wird.', lifetime: '2 Jahre (Standardeinstellung von Google)' },
          { name: '_ga_<Kennung>', kind: 'Cookie', provider: GOOGLE, purpose: 'Google Analytics 4: speichert den Sitzungsstatus des Besuchs.', lifetime: '2 Jahre (Standardeinstellung von Google)' },
        ],
      },
      {
        title: 'Marketing (nur nach Einwilligung)',
        rows: [
          { name: 'ir_attr', kind: 'Sitzungsspeicher (sessionStorage)', provider: OWN.de, purpose: 'Speichert, über welche Kampagne Sie zu uns gekommen sind (UTM-Parameter und eine Kennzeichnung des Besuchs über einen Werbelink auf Facebook; bei Google-Werbung nur die Information, dass der Besuch darüber erfolgte, ohne den Wert der Kennung), um dies Ihrer abgesendeten Anfrage beizufügen und die Wirksamkeit der Kampagnen zu messen. Die Angaben verbleiben in den Systemen von Invest Rent. Außerdem werden die Adresse unserer Einstiegsseite und eine allgemeine Kategorie Ihrer Herkunft (z. B. Google, Facebook, direkter Aufruf) gespeichert, um unsere Marketingmaßnahmen zu bewerten.', lifetime: 'bis zum Schließen des Browser-Tabs; wird bei Widerruf der Einwilligung sofort gelöscht' },
        ],
      },
      {
        title: 'Google-Maps-Karte (nur nach Klick auf „Karte laden“)',
        rows: [
          { name: 'mapGoogleConsent', kind: 'lokaler Speicher (localStorage)', provider: OWN.de, purpose: 'Speichert Ihre Auswahl zur Google-Maps-Karte, damit die Karte bei weiteren Besuchen ohne erneutes Anklicken geladen wird. Wird nur in Ihrem Browser gespeichert, ohne Cookies und ohne Übertragung an unseren Server.', lifetime: '12 Monate ab der Auswahl; wird gelöscht über den Link „Google-Karte deaktivieren / Einwilligung widerrufen“ oder durch Löschen der Websitedaten im Browser' },
        ],
      },
      {
        title: ADS_AVAILABLE ? 'Werbung — Meta (nur mit Einwilligung)' : 'Werbung (geplant, derzeit nicht vorhanden)',
        rows: [
          ADS_AVAILABLE
          ? { name: '_fbp, _fbc', kind: 'Cookie', provider: 'Meta Platforms Ireland Limited', purpose: 'Meta-Pixel (wird erst nach Ihrer Einwilligung „' + (GOOGLE_ADS_CONSENT_ENABLED ? 'Werbung' : 'Werbung (Meta)') + '“ geladen): erkennt Ihren Browser und den Klick auf die Werbung, um die Wirksamkeit von Werbung auf Facebook und Instagram zu messen. Die Daten werden an Meta Platforms Ireland Limited übermittelt (eigenständiger Verantwortlicher).', lifetime: 'bis zu 90 Tagen (Meta-Einstellung); wird bei Widerruf Ihrer Einwilligung sofort gelöscht' }
          : { name: '—', kind: 'derzeit wird nichts gespeichert', provider: 'Meta Platforms Ireland Limited (geplant)', purpose: 'Für die Zukunft vorgesehene Kategorie (Werbetools von Meta). Wird derzeit nicht eingesetzt und kann nicht aktiviert werden.', lifetime: '—' },
        ],
      },
    ],
  },
}

// Kolory jak w LegalShell/globals.css (--navy, --blue, --light); tabela dziedziczy rozmiar i kolor tekstu polityki.
const wrap: CSSProperties = { overflowX: 'auto', WebkitOverflowScrolling: 'touch', maxWidth: '100%', border: '1px solid #e2e8f0', borderRadius: 8, marginBottom: 20 }
const table: CSSProperties = { position: 'relative', width: '100%', minWidth: 720, borderCollapse: 'collapse', fontSize: 13.5, lineHeight: 1.55 }
const cell: CSSProperties = { padding: '10px 12px', textAlign: 'left', verticalAlign: 'top', borderTop: '1px solid #e2e8f0' }
const headCell: CSSProperties = { ...cell, borderTop: 'none', background: '#0d2a5c', color: '#fff', fontWeight: 700, whiteSpace: 'nowrap' }
const groupCell: CSSProperties = { ...cell, background: '#f8fafc', color: '#0d2a5c', fontWeight: 700 }
const nameCell: CSSProperties = { ...cell, fontWeight: 600, color: '#0d2a5c', minWidth: 170 }
const kindStyle: CSSProperties = { display: 'block', fontWeight: 400, fontSize: 12, color: '#64748b' }
const code: CSSProperties = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' }

// Reklamowe z Google Ads (flaga NEXT_PUBLIC_GOOGLE_ADS_CONSENT, v5 zgody): wiersze Google + (gdy Meta wlaczona) wiersz Meta z konfiguracji powyzej.
// Wiersze ir_gclid / ir_gclid_type (lib/gclid.ts, sessionStorage; zapis tylko po zgodzie Reklamowe + GCLID_DISCLOSURE; kasowane w consentStore.ts po wycofaniu zgody) - przegląd Prawnika E9 pkt 2 (18.11.2026).
const GOOGLE_ADS_GROUP: Record<Locale, { title: string; rows: Row[]; clickIdRows: Row[] }> = {
  pl: {
    title: 'Reklamowe — Google Ads i Meta (tylko po zgodzie)',
    rows: [{ name: '_gcl_aw, _gcl_au, _gcl_ls', kind: 'cookie / localStorage', provider: GOOGLE, purpose: 'Pliki cookie i wpis w pamięci przeglądarki (localStorage: _gcl_ls) Google powiązane z reklamami (ustawiane przez Google Analytics dopiero po zgodzie „Reklamowe”): zapisują identyfikator kliknięcia reklamy Google i rozpoznają przeglądarkę, aby mierzyć skuteczność reklam Google. Dane trafiają do Google (odrębny administrator).', lifetime: '90 dni (ustawienie Google); usuwane po wycofaniu zgody' }],
    clickIdRows: [
      { name: 'ir_gclid', kind: 'pamięć sesji (sessionStorage)', provider: OWN.pl, purpose: 'Zapamiętuje identyfikator kliknięcia z reklamy Google (gclid, gbraid lub wbraid), aby dołączyć go do zgłoszenia wysłanego formularzem. Zapisywany tylko po zgodzie „Reklamowe”.', lifetime: 'do zamknięcia karty przeglądarki; usuwany po wycofaniu zgody „Reklamowe”' },
      { name: 'ir_gclid_type', kind: 'pamięć sesji (sessionStorage)', provider: OWN.pl, purpose: 'Zapamiętuje rodzaj identyfikatora kliknięcia (gclid, gbraid lub wbraid). Zapisywany tylko po zgodzie „Reklamowe”.', lifetime: 'do zamknięcia karty przeglądarki; usuwany po wycofaniu zgody „Reklamowe”' },
    ],
  },
  de: {
    title: 'Werbung — Google Ads und Meta (nur mit Einwilligung)',
    rows: [{ name: '_gcl_aw, _gcl_au, _gcl_ls', kind: 'Cookie / localStorage', provider: GOOGLE, purpose: 'Werbebezogene Google-Cookies und ein Eintrag im Browserspeicher (localStorage: _gcl_ls) (von Google Analytics erst nach Ihrer Einwilligung „Werbung“ gesetzt): speichern die Kennung des Google-Werbeklicks und erkennen den Browser, um die Wirksamkeit der Google-Werbung zu messen. Die Daten werden an Google übermittelt (eigenständiger Verantwortlicher).', lifetime: '90 Tage (Standardeinstellung von Google); werden nach Widerruf der Einwilligung gelöscht' }],
    clickIdRows: [
      { name: 'ir_gclid', kind: 'Sitzungsspeicher (sessionStorage)', provider: OWN.de, purpose: 'Speichert die Klick-Kennung aus einer Google-Anzeige (gclid, gbraid oder wbraid), um sie der über das Formular gesendeten Anfrage beizufügen. Wird nur nach Einwilligung „Werbung“ gespeichert.', lifetime: 'bis zum Schließen des Browser-Tabs; wird bei Widerruf der Einwilligung „Werbung“ gelöscht' },
      { name: 'ir_gclid_type', kind: 'Sitzungsspeicher (sessionStorage)', provider: OWN.de, purpose: 'Speichert die Art der Klick-Kennung (gclid, gbraid oder wbraid). Wird nur nach Einwilligung „Werbung“ gespeichert.', lifetime: 'bis zum Schließen des Browser-Tabs; wird bei Widerruf der Einwilligung „Werbung“ gelöscht' },
    ],
  },
}

export default function CookieTable({ locale }: { locale: Locale }) {
  const base = TEXT[locale]
  const last = base.groups[base.groups.length - 1]
  const t = GOOGLE_ADS_CONSENT_ENABLED
    ? { ...base, groups: [...base.groups.slice(0, -1), { title: GOOGLE_ADS_GROUP[locale].title, rows: [...GOOGLE_ADS_GROUP[locale].rows, ...(GCLID_DISCLOSURE_ENABLED ? GOOGLE_ADS_GROUP[locale].clickIdRows : []), ...(META_PIXEL_ENABLED ? [last.rows[0]] : [])] }] }
    : base
  return (
    <div style={wrap} role="region" aria-label={t.scroll} tabIndex={0}>
      <table style={table}>
        <caption style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{t.caption}</caption>
        <thead>
          <tr>
            {t.cols.map(c => <th key={c} scope="col" style={headCell}>{c}</th>)}
          </tr>
        </thead>
        {t.groups.map(g => (
          <tbody key={g.title}>
            <tr><th scope="rowgroup" colSpan={4} style={groupCell}>{g.title}</th></tr>
            {g.rows.map(r => (
              <tr key={g.title + r.name}>
                <th scope="row" style={nameCell}><span style={r.name === '—' ? undefined : code}>{r.name}</span><span style={kindStyle}>{r.kind}</span></th>
                <td style={cell}>{r.provider}</td>
                <td style={cell}>{r.purpose}</td>
                <td style={cell}>{r.lifetime}</td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  )
}
