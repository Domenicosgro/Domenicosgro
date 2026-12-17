// ── Mängelliste als Excel-Mappe ─────────────────────────────────────────────
//
// Das PDF ist die Anlage zur Abnahme: unveränderlich, mit Fotos und Plänen.
// Die Mappe hier ist das Arbeitsblatt. Sie geht an die Firma, wird dort
// ausgefüllt und kommt zurück. Deshalb trägt sie am Ende zwei LEERE Spalten
// („Rückmeldung der Firma", „behoben am"), und deshalb stehen Fristen und
// Daten als echte Datumswerte in der Zelle: sonst kann niemand danach
// sortieren oder filtern.
//
// Fotos bleiben draußen. Eine Mappe mit zweihundert eingebetteten Bildern
// bringt Excel ins Stolpern, und die Bilder stehen im PDF.
//
// Warum auf dem Server und nicht im Browser: Die Mappe braucht Logos,
// bedingte Formatierung, eine Formel und ein Drucklayout. Das von Hand als
// OOXML zu schreiben ist die eine Sache, es in jedem Excel ohne
// Reparaturhinweis zu öffnen die andere. Deshalb exceljs, und deshalb hier.
//
// Gegenstück im Browser: src/components/MaengelView.jsx ruft die Route
// POST /api/projects/:id/maengelliste.xlsx mit den Kennungen der Mängel auf,
// die gerade in der Liste stehen. So bekommt die Mappe genau das, was der
// Bearbeiter vor sich sieht, und der Server behält die Daten.
'use strict'
const ExcelJS = require('exceljs')

// Komplizen-CI. Liegt hier und nicht verstreut, damit ein anderes Büro genau
// eine Stelle ändern muss.
const C = {
  night:    'FF000040',  // Text, Tabellenkopf, Trennlinie
  light:    'FFFBFFE6',  // Schrift im Tabellenkopf
  concrete: 'FFF0F0F0',  // Zebrastreifen
  grau:     'FF6E6E6E',  // Labels, Untertitel, Legende, Fußzeile
  hellgrau: 'FFD9D9D9',  // Linie unter jeder Datenzeile
  rot:      'FFC00000',  // „vorbehalten"
}

const KOPF = 9            // Zeile der Tabellenüberschriften
const ERSTE = 10          // erste Datenzeile
const RESERVE = 500       // Zeilen, die Formeln und Formate mit abdecken,
const LETZTE_RES = ERSTE + RESERVE - 1   // damit nachgetragene Zeilen mitzählen

// Arial, weil sich Yellix nicht in eine xlsx einbetten lässt.
const schrift = (o = {}) => ({ name: 'Arial', size: 10, color: { argb: C.night }, ...o })

const SPALTEN = [
  { titel: 'Nr.',                   feld: 'nr',           breite: 6,  art: 'zahl'  },
  { titel: 'Mangel',                feld: 'titel',        breite: 34, art: 'lang'  },
  { titel: 'Beschreibung',          feld: 'beschreibung', breite: 44, art: 'lang'  },
  { titel: 'Ort / Bauteil',         feld: 'ort',          breite: 20, art: 'text'  },
  { titel: 'Plan',                  feld: 'plan',         breite: 30, art: 'text'  },
  { titel: 'Seite',                 feld: 'planSeite',    breite: 6,  art: 'zahl'  },
  { titel: 'Zuständig',             feld: 'zustaendig',   breite: 26, art: 'text'  },
  { titel: 'Priorität',             feld: 'prioritaet',   breite: 10, art: 'text'  },
  { titel: 'Frist',                 feld: 'frist',        breite: 12, art: 'datum' },
  { titel: 'Zustand',               feld: 'zustand',      breite: 12, art: 'text'  },
  { titel: 'Zur Abnahme',           feld: 'zurAbnahme',   breite: 22, art: 'text'  },
  { titel: 'Erfasst am',            feld: 'erfasstAm',    breite: 12, art: 'datum' },
  { titel: 'Angezeigt am',          feld: 'angezeigtAm',  breite: 12, art: 'datum' },
  // Die beiden letzten sind für die Firma gedacht und bleiben leer.
  { titel: 'Rückmeldung der Firma', feld: 'rueckmeldung', breite: 40, art: 'lang'  },
  { titel: 'behoben am',            feld: 'behobenAm',    breite: 12, art: 'datum' },
]

const LEGENDE =
  'Die Spalte „Zur Abnahme" ist aus dem Zustand abgeleitet: abgenommen = abgenommen, ' +
  'behoben = behoben und noch nicht abgenommen, offen und in Arbeit = vorbehalten. ' +
  'Die Bewertung der Mängel bleibt dem Abnahmeprotokoll vorbehalten.'

const ZUSTAND_TEXT = {
  offen: 'Offen', in_arbeit: 'In Arbeit', behoben: 'Behoben', abgenommen: 'Abgenommen',
}
const PRIO_TEXT = { hoch: 'Hoch', mittel: 'Mittel', niedrig: 'Niedrig' }

// „Zur Abnahme" wird abgeleitet, nicht gepflegt. Die Bewertung, was davon ein
// wesentlicher Mangel ist, steht bewusst nicht im Programm.
function zurAbnahme(zustand) {
  if (zustand === 'abgenommen') return 'abgenommen'
  if (zustand === 'behoben')    return 'behoben'
  return 'vorbehalten'
}

// ── Projektname zerlegen ────────────────────────────────────────────────────
//
// Die Projekte heißen „427 VIZ Bundeswehrapotheke MKPK": Nummer, Kürzel,
// Bezeichnung. Drei eigene Felder dafür anzulegen hieße, sie in über
// hundert Projekten nachzupflegen. Deshalb wird zerlegt - und wenn der Name
// dem Muster nicht folgt, steht er vollständig als Bezeichnung da, statt
// dass geraten wird.
function projektTeile(name = '') {
  const ganz = String(name || '').trim()
  const m = ganz.match(/^(\d{2,6})\s+([A-ZÄÖÜ][A-ZÄÖÜ0-9-]{1,8})\s+(.+)$/)
  if (m) return { nummer: m[1], kuerzel: m[2], bezeichnung: m[3].trim(), ganz }
  const nurNummer = ganz.match(/^(\d{2,6})\s+(.+)$/)
  if (nurNummer) return { nummer: nurNummer[1], kuerzel: '', bezeichnung: nurNummer[2].trim(), ganz }
  return { nummer: '', kuerzel: '', bezeichnung: ganz, ganz }
}

// ── Bildmaße ────────────────────────────────────────────────────────────────
//
// Nur um das Seitenverhältnis zu halten. Eine eigene Abhängigkeit dafür wäre
// zu viel: Hochgeladen wird, was ein Browser erzeugt, also PNG oder JPEG.
function bildMasse(buf) {
  if (!buf || buf.length < 24) return null
  // PNG: Signatur, dann IHDR mit Breite und Höhe als 32-Bit
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { breite: buf.readUInt32BE(16), hoehe: buf.readUInt32BE(20) }
  }
  // JPEG: Marker durchgehen bis zu einem SOF (0xC0..0xCF, ohne C4/C8/CC)
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue }
      const marker = buf[i + 1]
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue }
      const laenge = buf.readUInt16BE(i + 2)
      if (laenge < 2) return null
      const istSof = marker >= 0xc0 && marker <= 0xcf &&
                     marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc
      if (istSof) return { hoehe: buf.readUInt16BE(i + 5), breite: buf.readUInt16BE(i + 7) }
      i += 2 + laenge
    }
  }
  return null
}

// Ein Logo kommt als data-URL aus den Projektdaten oder aus den
// Browser-Einstellungen. Was weder PNG noch JPEG ist, wird weggelassen -
// ein verzerrtes oder kaputtes Bild im Kopf ist schlimmer als keines.
function logoAus(dataUrl) {
  if (typeof dataUrl !== 'string') return null
  const m = dataUrl.match(/^data:image\/(png|jpe?g);base64,([A-Za-z0-9+/=\s]+)$/i)
  if (!m) return null
  let buf
  try { buf = Buffer.from(m[2].replace(/\s+/g, ''), 'base64') } catch { return null }
  const masse = bildMasse(buf)
  if (!masse || !masse.breite || !masse.hoehe) return null
  const art = m[1].toLowerCase() === 'png' ? 'png' : 'jpeg'
  return { buffer: buf, art, ...masse }
}

// ── Eine Zeile aus einem Mangel ─────────────────────────────────────────────
function zeileAus(mangel) {
  const m = mangel || {}
  return {
    nr:           Number.isFinite(m.no) ? m.no : (m.no ? Number(m.no) : null),
    titel:        m.title || '',
    beschreibung: m.description || '',
    ort:          m.location || '',
    plan:         m.planTitel || '',
    planSeite:    m.planId ? (m.planSeite || 1) : null,
    zustaendig:   m.responsible || '',
    prioritaet:   PRIO_TEXT[m.priority] || '',
    frist:        alsDatum(m.dueDate),
    zustand:      ZUSTAND_TEXT[m.status] || m.status || '',
    zurAbnahme:   zurAbnahme(m.status),
    erfasstAm:    alsDatum(m.createdAt),
    angezeigtAm:  alsDatum(m.angezeigtAm),
    rueckmeldung: null,
    behobenAm:    null,
  }
}

// Ein echtes Date, damit Excel sortieren und filtern kann. Mittags, damit
// keine Zeitzone das Datum über Nacht verschiebt.
function alsDatum(wert) {
  if (!wert) return null
  const s = String(wert).slice(0, 10)
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0)
  return Number.isNaN(d.getTime()) ? null : d
}

// ── Sortierung ──────────────────────────────────────────────────────────────
//
// Gruppenüberschriften gibt es bewusst NICHT: Eine Zwischenzeile zerschießt
// Filter und Sortierung, und beides ist der Grund, warum jemand eine Tabelle
// haben will. Gegliedert wird über die Reihenfolge.
function sortieren(maengel, gliederung) {
  const hinten = '\uffff'
  return [...maengel].sort((a, b) => {
    if (gliederung === 'firma') {
      const v = (a.responsible || hinten).localeCompare(b.responsible || hinten, 'de')
      if (v) return v
    }
    if (gliederung === 'plan') {
      const v = (a.planTitel || hinten).localeCompare(b.planTitel || hinten, 'de')
      if (v) return v
      const s = (a.planSeite || 1) - (b.planSeite || 1)
      if (s) return s
    }
    return (a.no ?? 0) - (b.no ?? 0)
  })
}

// ── Dateiname ───────────────────────────────────────────────────────────────
function dateiname(projektName = '', stand = new Date()) {
  const t = projektTeile(projektName)
  const roh = [t.nummer, t.kuerzel, t.bezeichnung].filter(Boolean).join('_') || 'Projekt'
  const sauber = roh
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
    .replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue')
    .replace(/ß/g, 'ss')
    .replace(/\s+/g, '_')
    .replace(/[^\w.-]/g, '')
    .replace(/_{2,}/g, '_')
    .replace(/^_|_$/g, '') || 'Projekt'
  const d = `${String(stand.getDate()).padStart(2, '0')}.` +
            `${String(stand.getMonth() + 1).padStart(2, '0')}.${stand.getFullYear()}`
  return `Maengelliste_${sauber}_${d}.xlsx`
}

// ── Die Mappe ───────────────────────────────────────────────────────────────
/**
 * @param {object} o
 * @param {string} o.projektName   z. B. „427 VIZ Bundeswehrapotheke MKPK"
 * @param {Array}  o.maengel       Mängel, wie sie in der Datenbank stehen
 * @param {string} o.gliederung    'nummer' | 'firma' | 'plan'
 * @param {string} o.bueroLogo     data-URL, Büro-/Eigenlogo
 * @param {string} o.agLogo        data-URL, Auftraggeber-Logo (optional)
 * @param {Date}   o.stand
 * @returns {Promise<Buffer>}
 */
async function maengelMappe(o = {}) {
  const {
    projektName = '', maengel = [], gliederung = 'nummer',
    bueroLogo = '', agLogo = '', stand = new Date(),
  } = o

  const teile = projektTeile(projektName)
  const wb = new ExcelJS.Workbook()
  wb.creator = 'Protokolltool'
  wb.created = stand

  const ws = wb.addWorksheet('Mängelliste', {
    views: [{ state: 'frozen', ySplit: KOPF, showGridLines: false }],
    pageSetup: {
      paperSize: 9, orientation: 'landscape',
      fitToPage: true, fitToWidth: 1, fitToHeight: 0,
      margins: { left: 0.5, right: 0.5, top: 0.6, bottom: 0.7, header: 0.3, footer: 0.3 },
      printTitlesRow: `${KOPF}:${KOPF}`,
    },
  })
  ws.headerFooter.oddFooter =
    `&L&"Arial"&8&K6E6E6E${teile.ganz} – Mängelliste&R&"Arial"&8&K6E6E6ESeite &P von &N`
  ws.columns = SPALTEN.map(s => ({ key: s.feld, width: s.breite }))

  // Kopf
  ws.getRow(1).height = 34
  const titel = ws.getCell('A1')
  titel.value = 'Mängelliste'
  titel.font = schrift({ size: 18, bold: true })
  titel.alignment = { vertical: 'bottom' }
  const unter = ws.getCell('A2')
  unter.value = 'Stand der Mängelverfolgung'
  unter.font = schrift({ size: 9, color: { argb: C.grau } })

  // Logos nebeneinander, in Spalte D verankert. Die Breite kommt aus den
  // echten Bildmaßen, sonst steht das Logo gestaucht im Kopf.
  let x = 10
  for (const [dataUrl, hoehe, y] of [[bueroLogo, 40, 6], [agLogo, 38, 7]]) {
    const logo = logoAus(dataUrl)
    if (!logo) continue
    const breite = Math.max(1, Math.round(logo.breite * hoehe / logo.hoehe))
    const id = wb.addImage({ buffer: logo.buffer, extension: logo.art })
    ws.addImage(id, {
      tl: { nativeCol: 3, nativeColOff: x * 9525, nativeRow: 0, nativeRowOff: y * 9525 },
      ext: { width: breite, height: hoehe },
      editAs: 'oneCell',
    })
    x += breite + 15
  }

  // Projektblock. Die Zählung ist eine Formel über den Reservebereich, damit
  // sie mitzählt, wenn jemand in Excel eine Zeile nachträgt.
  const B = (sp) => `$${sp}$${ERSTE}:$${sp}$${LETZTE_RES}`
  const zaehlung =
    `COUNTA(${B('A')})&" · offen "&COUNTIF(${B('J')},"Offen")` +
    `&" · behoben "&COUNTIF(${B('J')},"Behoben")` +
    `&" · abgenommen "&COUNTIF(${B('K')},"abgenommen")`
  const bloecke = [
    [4, 'PROJEKT', teile.ganz || '–', null],
    [5, 'STAND',   stand,            'DD.MM.YYYY'],
    [6, 'MÄNGEL',  { formula: zaehlung }, null],
  ]
  for (const [r, label, wert, format] of bloecke) {
    ws.mergeCells(`A${r}:B${r}`)
    const l = ws.getCell(`A${r}`)
    l.value = label
    l.font = schrift({ size: 8, color: { argb: C.grau } })
    l.alignment = { vertical: 'middle' }
    const c = ws.getCell(`C${r}`)
    c.value = wert
    c.font = schrift()
    c.alignment = { horizontal: 'left', vertical: 'middle' }
    if (format) c.numFmt = format
    ws.getRow(r).height = 16
  }

  // Legende mit der Trennlinie darunter
  ws.mergeCells(`A7:${spaltenBuchstabe(SPALTEN.length)}7`)
  const leg = ws.getCell('A7')
  leg.value = LEGENDE
  leg.font = schrift({ size: 8, color: { argb: C.grau } })
  leg.alignment = { wrapText: true, vertical: 'top' }
  ws.getRow(7).height = 24
  for (let i = 1; i <= SPALTEN.length; i++) {
    ws.getRow(7).getCell(i).border = { bottom: { style: 'medium', color: { argb: C.night } } }
  }
  ws.getRow(8).height = 8

  // Tabellenkopf
  const kopf = ws.getRow(KOPF)
  kopf.values = SPALTEN.map(s => s.titel)
  kopf.height = 26
  kopf.eachCell(c => {
    c.font = schrift({ size: 9, bold: true, color: { argb: C.light } })
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.night } }
    c.alignment = { vertical: 'middle', wrapText: true }
  })

  // Daten
  const sortiert = sortieren(maengel, gliederung)
  sortiert.forEach((mangel, i) => {
    const zeile = ws.getRow(ERSTE + i)
    const daten = zeileAus(mangel)
    SPALTEN.forEach((s, j) => {
      const c = zeile.getCell(j + 1)
      c.value = daten[s.feld] ?? null
      c.font = schrift({ size: 9 })
      c.alignment = {
        vertical: 'top', wrapText: true,
        ...(s.art === 'zahl' ? { horizontal: 'center' } : {}),
      }
      c.border = { bottom: { style: 'thin', color: { argb: C.hellgrau } } }
      if (i % 2 === 1) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C.concrete } }
    })
  })

  // Datumsformat auch auf die leeren Reservezeilen, damit ein in Excel
  // nachgetragenes Datum gleich richtig steht.
  SPALTEN.forEach((s, j) => {
    if (s.art !== 'datum') return
    const sp = spaltenBuchstabe(j + 1)
    for (let r = ERSTE; r <= LETZTE_RES; r++) ws.getCell(`${sp}${r}`).numFmt = 'DD.MM.YYYY'
  })

  // „vorbehalten" sticht hervor, der Rest nicht. Das ist die Spalte, auf die
  // bei der Begehung jeder zuerst schaut.
  ws.addConditionalFormatting({
    ref: `K${ERSTE}:K${LETZTE_RES}`,
    rules: [{
      type: 'cellIs', operator: 'equal', formulae: ['"vorbehalten"'], priority: 1,
      style: { font: { bold: true, color: { argb: C.rot } } },
    }],
  })

  const letzteZeile = ERSTE + Math.max(sortiert.length, 1) - 1
  ws.autoFilter = `A${KOPF}:${spaltenBuchstabe(SPALTEN.length)}${letzteZeile}`

  const out = await wb.xlsx.writeBuffer()
  return Buffer.from(out)
}

function spaltenBuchstabe(n) {
  let s = ''
  while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = (n - r - 1) / 26 }
  return s
}

module.exports = {
  maengelMappe, dateiname, zeileAus, zurAbnahme, projektTeile,
  sortieren, bildMasse, logoAus, alsDatum, spaltenBuchstabe,
  SPALTEN, LEGENDE, C, KOPF, ERSTE, RESERVE, LETZTE_RES,
}
