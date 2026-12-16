// ── Die App aufs Handy holen ─────────────────────────────────────────────────
//
// Die Schritte stehen hier als Daten, nicht in der Oberfläche: dieselbe Folge
// treibt die bewegte Darstellung im Tool UND den Ausdruck fürs schwarze Brett.
// Zwei Fassungen desselben Weges, die auseinanderlaufen, wären schlimmer als
// gar keine Anleitung.
//
// Warum zwei Wege: iPhone und Android installieren eine Web-App an völlig
// verschiedenen Stellen. Auf dem iPhone geht es nur über Safari – Chrome und
// Firefox führen dort ins Leere oder legen bloß ein Lesezeichen an.

/** Was vorher da sein muss. Ohne das erste scheitert alles Weitere. */
export const VORAUSSETZUNGEN = [
  {
    titel: 'Verbindung ins Büronetz',
    text: 'Im Büro reicht das WLAN. Von der Baustelle aus braucht das Handy eine VPN-Verbindung – '
        + 'ohne sie lädt die Seite nicht. Wer noch keinen VPN-Zugang hat, bekommt ihn von der IT.',
  },
  {
    titel: 'Ein Zugang zum Tool',
    text: 'Dieselben Anmeldedaten wie am Rechner. Ein eigenes Konto fürs Handy gibt es nicht.',
  },
]

export const SYSTEME = [
  { id: 'ios',     label: 'iPhone',  browser: 'Safari' },
  { id: 'android', label: 'Android', browser: 'Chrome' },
]

const GEMEINSAM = [
  {
    bild: 'qr',
    titel: 'QR-Code scannen',
    text: 'Die Kamera des Handys auf den QR-Code halten und auf den Hinweis tippen, der oben erscheint. '
        + 'Wer lieber tippt: die Adresse unter dem Code von Hand eingeben.',
  },
  {
    bild: 'anmelden',
    titel: 'Anmelden',
    text: 'Die Seite öffnet sich im Browser. Einmal anmelden – danach bleibt man angemeldet.',
  },
]

const ABSCHLUSS = {
  bild: 'startseite',
  titel: 'Fertig: eigenes Symbol',
  text: 'Die App liegt jetzt zwischen den anderen auf dem Home-Bildschirm und startet im Vollbild, '
      + 'ohne Adresszeile. Von da an ist sie eine App wie jede andere.',
}

/** Die Schrittfolge für ein System – gemeinsamer Anfang, eigener Mittelteil. */
export function schritteFuer(system) {
  const eigen = system === 'ios'
    ? [
        {
          bild: 'teilen',
          titel: 'Teilen-Symbol antippen',
          text: 'Unten in der Mitte der Safari-Leiste: das Quadrat mit dem Pfeil nach oben. '
              + 'Wichtig: Auf dem iPhone geht es nur mit Safari, nicht mit Chrome.',
        },
        {
          bild: 'menue',
          titel: '„Zum Home-Bildschirm“ wählen',
          text: 'In der Liste nach unten blättern, bis der Eintrag kommt. Danach oben rechts auf „Hinzufügen“. '
              + 'Der Name lässt sich vorher kürzen.',
        },
      ]
    : [
        {
          bild: 'teilen',
          titel: 'Menü öffnen',
          text: 'Oben rechts in Chrome die drei Punkte antippen.',
        },
        {
          bild: 'menue',
          titel: '„App installieren“ wählen',
          text: 'Je nach Fassung heißt der Eintrag „App installieren“ oder „Zum Startbildschirm hinzufügen“. '
              + 'Danach auf „Installieren“.',
        },
      ]
  return [...GEMEINSAM, ...eigen, ABSCHLUSS]
}

/** Was nach dem ersten Start zu tun ist – einmal, im Büro, nicht in der Halle. */
export const ERSTE_SCHRITTE = [
  {
    titel: 'Projekt wählen',
    text: 'Die Liste zeigt die Projekte, auf die man Zugriff hat. Das zuletzt gewählte steht beim '
        + 'nächsten Start gleich wieder da.',
  },
  {
    titel: 'Pläne mitnehmen',
    text: 'In der Mangelverfolgung einmal auf „Pläne mitnehmen“. Danach lässt sich auch ohne Empfang '
        + 'auf dem Plan verorten. Das gehört ins Büro-WLAN, nicht in die Halle.',
  },
  {
    titel: 'Losarbeiten',
    text: 'Tagesbericht schreiben, Mängel erfassen, fotografieren. Ohne Netz wird alles im Gerät '
        + 'gespeichert und geht später von selbst raus.',
  },
]

/** Die drei Fragen, die erfahrungsgemäß kommen. */
export const WENN_ES_KLEMMT = [
  {
    frage: 'Die Seite lädt nicht',
    antwort: 'Fast immer die Verbindung: im Büro ins WLAN, draußen das VPN einschalten. '
           + 'Über das Mobilfunknetz allein ist das Tool nicht erreichbar.',
  },
  {
    frage: 'Es gibt kein „App installieren“',
    antwort: 'Dann ist es der falsche Browser. Auf dem iPhone muss es Safari sein, auf Android Chrome. '
           + 'Im privaten Fenster geht es ebenfalls nicht.',
  },
  {
    frage: 'Die App zeigt alte Stände',
    antwort: 'Steht oben „Abschrift vom Gerät“, kommt gerade keine Verbindung zustande und die App zeigt '
           + 'den letzten bekannten Stand. Sobald wieder Netz da ist, verschwindet die Zeile von selbst.',
  },
]

const schutz = (s = '') => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Ein Blatt für die Bautafel oder zum Mitgeben – A4, ohne Bewegung. */
export function buildHandyAnleitungHtml({ url, qrDataUrl, appName = 'Baustelle', betreiber = '' }) {
  const spalte = (system) => {
    const s = SYSTEME.find(x => x.id === system)
    const schritte = schritteFuer(system)
    return `
      <div class="spalte">
        <h3>${schutz(s.label)} <span class="browser">(${schutz(s.browser)})</span></h3>
        <ol>
          ${schritte.map(x => `<li><strong>${schutz(x.titel)}</strong><br>${schutz(x.text)}</li>`).join('')}
        </ol>
      </div>`
  }

  return `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8">
<title>${schutz(appName)} aufs Handy</title>
<style>
  @page { size: A4 portrait; margin: 14mm; }
  body { font-family: "Segoe UI", Arial, sans-serif; font-size: 9.5pt; color: #1f2937; line-height: 1.45; }
  h1 { font-size: 16pt; margin: 0 0 1mm; color: #000040; }
  h2 { font-size: 11pt; margin: 6mm 0 2mm; color: #000040; border-bottom: 1px solid #d1d5db; padding-bottom: 1mm; }
  h3 { font-size: 10pt; margin: 0 0 2mm; color: #000040; }
  .browser { font-weight: normal; color: #6b7280; }
  .kopf { display: flex; gap: 8mm; align-items: flex-start; }
  .kopf img { width: 32mm; height: 32mm; }
  .adresse { font-family: Consolas, monospace; font-size: 9pt; word-break: break-all; }
  .zwei { display: flex; gap: 8mm; }
  .spalte { flex: 1; }
  ol { margin: 0; padding-left: 5mm; }
  ol li { margin-bottom: 2mm; }
  ul { margin: 0; padding-left: 5mm; }
  ul li { margin-bottom: 1.5mm; }
  .hinweis { background: #fffbeb; border: 1px solid #fde68a; padding: 2.5mm 3mm; margin: 3mm 0; }
  .fuss { margin-top: 6mm; border-top: 1px solid #d1d5db; padding-top: 2mm; font-size: 8pt; color: #6b7280; }
</style></head><body>

<div class="kopf">
  <div style="flex:1">
    <h1>${schutz(appName)} aufs Handy</h1>
    <p style="margin:0 0 2mm">Einmal einrichten, danach liegt die App wie jede andere auf dem Home-Bildschirm.</p>
    <p class="adresse">${schutz(url)}</p>
    <div class="hinweis">
      <strong>Vorher:</strong> Im Büro genügt das WLAN. Von der Baustelle aus muss das <strong>VPN</strong>
      eingeschaltet sein, sonst lädt die Seite nicht. Anmeldedaten sind dieselben wie am Rechner.
    </div>
  </div>
  ${qrDataUrl ? `<img src="${qrDataUrl}" alt="QR-Code">` : ''}
</div>

<h2>Installieren</h2>
<div class="zwei">${spalte('ios')}${spalte('android')}</div>

<h2>Nach dem ersten Start</h2>
<ul>${ERSTE_SCHRITTE.map(x => `<li><strong>${schutz(x.titel)}:</strong> ${schutz(x.text)}</li>`).join('')}</ul>

<h2>Wenn etwas klemmt</h2>
<ul>${WENN_ES_KLEMMT.map(x => `<li><strong>${schutz(x.frage)}:</strong> ${schutz(x.antwort)}</li>`).join('')}</ul>

<div class="fuss">${schutz(betreiber)}${betreiber ? ' · ' : ''}Stand: ${new Date().toLocaleDateString('de-DE')}</div>
</body></html>`
}

/** Öffnet das Blatt im Druckfenster des Browsers („Als PDF speichern“ geht dort auch). */
export function druckeHandyAnleitung(optionen) {
  const html = buildHandyAnleitungHtml(optionen)
  const w = window.open('', '_blank')
  if (!w) return false
  w.document.write(html)
  w.document.close()
  // Der QR-Code ist ein Bild: erst drucken, wenn er da ist, sonst bleibt ein
  // leerer Rahmen auf dem Blatt.
  const los = () => { try { w.focus(); w.print() } catch {} }
  if (w.document.images.length === 0) setTimeout(los, 150)
  else w.addEventListener('load', () => setTimeout(los, 250))
  return true
}
