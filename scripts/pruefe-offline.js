#!/usr/bin/env node
/**
 * Die Baustellen-Oberfläche ohne Netz.
 *
 * Geprüft wird die ENTSCHEIDUNG, nicht die Datenbank: Wann darf auf die
 * Abschrift im Gerät zurückgefallen werden, welche Planseiten lassen sich
 * überhaupt mitnehmen, und wie heißt der Zeitpunkt, der unter einer Abschrift
 * steht. IndexedDB selbst gehört in den Browser.
 *
 * Der wichtigste Fall ist der Rückfall auf die Abschrift. Er darf NUR
 * eintreten, wenn gar keine Antwort kam. Eine abgelaufene Sitzung oder ein
 * entzogener Projektzugang sind Antworten – dann die alten Daten zu zeigen
 * wäre das Gegenteil dessen, was der Server gerade gesagt hat.
 */
const path = require('path')
const { pathToFileURL } = require('url')

let gruen = 0, rot = 0
const pruefe = (name, bedingung, zusatz = '') => {
  if (bedingung) { gruen++; console.log(`  ok   ${name}`) }
  else { rot++; console.log(`  FEHL ${name}${zusatz ? ` – ${zusatz}` : ''}`) }
}
const gleich = (name, ist, soll) =>
  pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), `ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`)

;(async () => {
  const laden = async (datei) =>
    await import(pathToFileURL(path.join(__dirname, '..', 'src', datei)).href)

  const {
    standSchluessel, bildSchluessel, seitenZumLaden, standText,
    darfAusSpeicher, groesseText,
  } = await laden('baustelle/speicher.js')

  // ── Wann die Abschrift gilt ────────────────────────────────────────────
  console.log('\nRueckfall auf die Abschrift')
  pruefe('kein Netz: Abschrift gilt', darfAusSpeicher(new Error('Failed to fetch')))
  pruefe('Frist abgelaufen: Abschrift gilt',
    darfAusSpeicher(new Error('Keine Antwort vom Server – kein oder zu schwaches Netz.')))
  // Diese beiden sind der Kern. Eine abgelaufene Sitzung darf nicht dazu
  // fuehren, dass abgemeldet trotzdem Projektdaten auf dem Schirm stehen.
  pruefe('abgelaufene Sitzung (401): KEINE Abschrift',
    !darfAusSpeicher(Object.assign(new Error('Sitzung abgelaufen'), { status: 401 })))
  pruefe('entzogener Zugang (403): KEINE Abschrift',
    !darfAusSpeicher(Object.assign(new Error('Kein Zugriff'), { status: 403 })))
  pruefe('Projekt geloescht (404): KEINE Abschrift',
    !darfAusSpeicher(Object.assign(new Error('nicht gefunden'), { status: 404 })))
  pruefe('Serverfehler (500): KEINE Abschrift',
    !darfAusSpeicher(Object.assign(new Error('kaputt'), { status: 500 })))
  pruefe('gar kein Fehlerobjekt wirft nicht', darfAusSpeicher(null) === true)

  // ── Schluessel ─────────────────────────────────────────────────────────
  console.log('\nSchluessel')
  gleich('Liste eines Projekts', standSchluessel('maengel', 'p1'), 'maengel:p1')
  gleich('Projektliste hat kein Projekt', standSchluessel('projekte', null), 'projekte:-')
  pruefe('zwei Projekte, zwei Schluessel',
    standSchluessel('maengel', 'p1') !== standSchluessel('maengel', 'p2'))
  pruefe('zwei Listen, zwei Schluessel',
    standSchluessel('maengel', 'p1') !== standSchluessel('berichte', 'p1'))
  gleich('Planseite', bildSchluessel('p1', 'plan7', 3), 'p1:plan7:3')
  gleich('Seite 0 gibt es nicht', bildSchluessel('p1', 'plan7', 0), 'p1:plan7:1')
  gleich('ohne Seitenangabe ist Seite 1', bildSchluessel('p1', 'plan7'), 'p1:plan7:1')
  pruefe('zwei Seiten desselben Plans sind zwei Bilder',
    bildSchluessel('p1', 'plan7', 1) !== bildSchluessel('p1', 'plan7', 2))
  // Sonst saehe das zweite Projekt den Plan des ersten.
  pruefe('derselbe Plan in zwei Projekten bleibt getrennt',
    bildSchluessel('p1', 'plan7', 1) !== bildSchluessel('p2', 'plan7', 1))

  // ── Welche Seiten mitgenommen werden koennen ───────────────────────────
  console.log('\nSeiten zum Mitnehmen')
  const bild = { hasFile: true, mimeType: 'image/png', seiten: 1 }
  gleich('ein Bildplan ist selbst die Vorschau', seitenZumLaden(bild), [1])
  const pdf = { hasFile: true, mimeType: 'application/pdf', seiten: 4, vorschauSeiten: [1, 2, 4] }
  gleich('ein PDF: nur die aufbereiteten Seiten', seitenZumLaden(pdf), [1, 2, 4])
  // Das Handy wandelt kein PDF - eine nicht aufbereitete Seite waere ein 404.
  gleich('PDF ohne Vorschau: nichts mitzunehmen',
    seitenZumLaden({ hasFile: true, mimeType: 'application/pdf', seiten: 3 }), [])
  gleich('Plan ohne Datei: nichts mitzunehmen', seitenZumLaden({ hasFile: false }), [])
  gleich('kaputte Eingabe wirft nicht', seitenZumLaden(null), [])
  gleich('Dateiendung zaehlt auch ohne mimeType',
    seitenZumLaden({ hasFile: true, filename: 'EG.pdf', seiten: 2, vorschauSeiten: [2] }), [2])
  // Der Server nimmt hoechstens Seite 40 an.
  gleich('bei 100 Seiten endet es bei 40',
    seitenZumLaden({ hasFile: true, mimeType: 'image/png', seiten: 100 }).length, 1)
  gleich('ein PDF mit 60 aufbereiteten Seiten endet bei 40',
    seitenZumLaden({
      hasFile: true, mimeType: 'application/pdf', seiten: 60,
      vorschauSeiten: Array.from({ length: 60 }, (_, i) => i + 1),
    }).length, 40)

  // ── Der Zeitpunkt unter der Abschrift ──────────────────────────────────
  console.log('\nStand von wann')
  const jetzt = new Date(2026, 11, 16, 14, 30).getTime()
  gleich('heute Morgen',
    standText(new Date(2026, 11, 16, 8, 14).getTime(), jetzt), 'Stand von heute, 08:14 Uhr')
  gleich('gestern Abend',
    standText(new Date(2026, 11, 15, 17, 5).getTime(), jetzt), 'Stand von gestern, 17:05 Uhr')
  gleich('vorige Woche: mit Datum',
    standText(new Date(2026, 11, 9, 9, 0).getTime(), jetzt), 'Stand vom 09.12.2026')
  gleich('kein Zeitpunkt: keine Behauptung', standText(null, jetzt), '')
  gleich('Unsinn: keine Behauptung', standText('vorgestern', jetzt), '')
  // Ueber den Monatswechsel hinweg: der 1. ist nicht "heute", wenn gestern
  // der 30. war.
  gleich('Monatswechsel',
    standText(new Date(2026, 10, 30, 16, 0).getTime(), new Date(2026, 11, 1, 9, 0).getTime()),
    'Stand von gestern, 16:00 Uhr')
  gleich('Jahreswechsel',
    standText(new Date(2025, 11, 31, 16, 0).getTime(), new Date(2026, 0, 1, 9, 0).getTime()),
    'Stand von gestern, 16:00 Uhr')
  // Gleiches Datum, anderes Jahr - sonst hiesse der 16.12.2025 heute "heute".
  gleich('gleicher Tag, anderes Jahr',
    standText(new Date(2025, 11, 16, 8, 0).getTime(), jetzt), 'Stand vom 16.12.2025')

  // ── Was auf dem Geruest lesbar ist ─────────────────────────────────────
  console.log('\nFehlertext fuer die Baustelle')
  const { lesbar } = await laden('baustelle/api.js')
  pruefe('"Failed to fetch" wird zu einem deutschen Satz',
    lesbar(new Error('Failed to fetch')) === 'Server nicht erreichbar \u2013 kein oder zu schwaches Netz.')
  pruefe('auch die Fassung von Safari',
    /Netz/.test(lesbar(new Error('Load failed'))))
  pruefe('auch die von Firefox',
    /Netz/.test(lesbar(new Error('NetworkError when attempting to fetch resource.'))))
  // Eine Meldung des Servers ist eine Auskunft und bleibt stehen.
  gleich('eine echte Auskunft bleibt wie sie ist',
    lesbar(new Error('Diese Planseite ist im B\u00fcro noch nicht aufbereitet.')),
    'Diese Planseite ist im B\u00fcro noch nicht aufbereitet.')
  gleich('ohne Text ein Satz statt leer', lesbar(new Error('')), 'Unbekannter Fehler')
  gleich('kaputte Eingabe wirft nicht', lesbar(null), 'Unbekannter Fehler')

  // ── Groesse ────────────────────────────────────────────────────────────
  console.log('\nGroesse der mitgenommenen Seiten')
  gleich('nichts', groesseText(0), '0 MB')
  gleich('kleine Datei in kB', groesseText(240 * 1024), '240 kB')
  gleich('ab einem MB in MB', groesseText(4.25 * 1024 * 1024), '4.3 MB')
  gleich('ein einzelnes Byte verschwindet nicht', groesseText(400), '1 kB')

  console.log(`\n${gruen} gruen, ${rot} rot`)
  process.exit(rot ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
