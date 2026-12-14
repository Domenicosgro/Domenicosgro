// ── Excel-Mappen schreiben, ohne Bibliothek ─────────────────────────────────
//
// Eine .xlsx-Datei ist ein ZIP mit ein paar XML-Dateien. Das von Hand zu
// schreiben ist überschaubar und spart eine Abhängigkeit, die im Browser
// mitgeladen und auf der NAS mitgebaut werden müsste. Gebraucht wird hier
// eine Liste mit Kopfzeile, Spaltenbreiten, Filter und ein paar Zahlen und
// Daten – nicht Formeln, Diagramme oder Bilder.
//
// Gespeichert wird OHNE Komprimierung („store"). Eine Mängelliste hat ein
// paar hundert Zeilen; das wiegt nichts, und es erspart uns das Deflate im
// Browser. Die Prüfsumme (CRC-32) verlangt das ZIP-Format trotzdem.

// ── ZIP ─────────────────────────────────────────────────────────────────────
const CRC = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

export function crc32(bytes) {
  let c = 0xFFFFFFFF
  for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8)
  return (c ^ 0xFFFFFFFF) >>> 0
}

const roh = (text) => new TextEncoder().encode(text)

/** Datum und Uhrzeit im MS-DOS-Format, das ZIP-Einträge tragen. */
function dosZeit(d = new Date()) {
  const zeit = ((d.getHours() & 31) << 11) | ((d.getMinutes() & 63) << 5) | ((d.getSeconds() / 2) & 31)
  const datum = (((d.getFullYear() - 1980) & 127) << 9) | (((d.getMonth() + 1) & 15) << 5) | (d.getDate() & 31)
  return { zeit, datum }
}

/**
 * Baut ein ZIP aus [{ name, daten: Uint8Array }].
 * Nur „store", keine Ordnereinträge – mehr braucht eine xlsx nicht.
 */
export function zipBauen(dateien, zeitpunkt = new Date()) {
  const { zeit, datum } = dosZeit(zeitpunkt)
  const teile = []
  const verzeichnis = []
  let versatz = 0

  for (const { name, daten } of dateien) {
    const nameBytes = roh(name)
    const pruef = crc32(daten)

    const kopf = new DataView(new ArrayBuffer(30))
    kopf.setUint32(0, 0x04034b50, true)   // Signatur
    kopf.setUint16(4, 20, true)           // benötigte Fassung
    kopf.setUint16(6, 0, true)            // Merkmale
    kopf.setUint16(8, 0, true)            // Verfahren: store
    kopf.setUint16(10, zeit, true)
    kopf.setUint16(12, datum, true)
    kopf.setUint32(14, pruef, true)
    kopf.setUint32(18, daten.length, true)
    kopf.setUint32(22, daten.length, true)
    kopf.setUint16(26, nameBytes.length, true)
    kopf.setUint16(28, 0, true)

    teile.push(new Uint8Array(kopf.buffer), nameBytes, daten)

    const eintrag = new DataView(new ArrayBuffer(46))
    eintrag.setUint32(0, 0x02014b50, true)
    eintrag.setUint16(4, 20, true)
    eintrag.setUint16(6, 20, true)
    eintrag.setUint16(8, 0, true)
    eintrag.setUint16(10, 0, true)
    eintrag.setUint16(12, zeit, true)
    eintrag.setUint16(14, datum, true)
    eintrag.setUint32(16, pruef, true)
    eintrag.setUint32(20, daten.length, true)
    eintrag.setUint32(24, daten.length, true)
    eintrag.setUint16(28, nameBytes.length, true)
    eintrag.setUint32(42, versatz, true)
    verzeichnis.push(new Uint8Array(eintrag.buffer), nameBytes)

    versatz += 30 + nameBytes.length + daten.length
  }

  const verzLaenge = verzeichnis.reduce((s, t) => s + t.length, 0)
  const ende = new DataView(new ArrayBuffer(22))
  ende.setUint32(0, 0x06054b50, true)
  ende.setUint16(8,  dateien.length, true)
  ende.setUint16(10, dateien.length, true)
  ende.setUint32(12, verzLaenge, true)
  ende.setUint32(16, versatz, true)

  const alles = [...teile, ...verzeichnis, new Uint8Array(ende.buffer)]
  const gesamt = new Uint8Array(alles.reduce((s, t) => s + t.length, 0))
  let o = 0
  for (const t of alles) { gesamt.set(t, o); o += t.length }
  return gesamt
}

// ── XML ─────────────────────────────────────────────────────────────────────
/**
 * Entschärft Text für XML. Steuerzeichen fliegen raus: Excel öffnet eine
 * Mappe mit einem rohen 0x0B nicht, sondern meldet sie als beschädigt – und
 * solche Zeichen kommen aus kopierten Texten öfter, als man denkt.
 */
export function xmlText(wert) {
  return String(wert ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}

/** Spaltenname: 1 → A, 27 → AA. */
export function spaltenName(n) {
  let s = ''
  while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = (n - r - 1) / 26 }
  return s
}

/** Excel zählt Tage seit dem 30.12.1899 (mit dem bekannten 1900-Schaltjahrfehler). */
export function excelDatum(wert) {
  const d = wert instanceof Date ? wert : new Date(String(wert).length <= 10 ? `${wert}T12:00:00` : wert)
  if (isNaN(d)) return null
  const tage = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(1899, 11, 30)) / 86400000)
  return tage > 0 ? tage : null
}

// Formatvorlagen: 0 normal, 1 Kopfzeile, 2 Datum, 3 umbrechender Text.
const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="2"><font><sz val="10"/><name val="Calibri"/></font><font><b/><sz val="10"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEFEFEF"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FF999999"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="4">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Standard" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`

const STIL = { normal: 0, kopf: 1, datum: 2, umbruch: 3 }

function zelle(bezug, wert, stil) {
  if (wert == null || wert === '') return `<c r="${bezug}" s="${stil}"/>`
  if (typeof wert === 'number' && isFinite(wert)) return `<c r="${bezug}" s="${stil}"><v>${wert}</v></c>`
  // Zeichenkette direkt in der Zelle statt über eine gemeinsame Tabelle:
  // Eine Mängelliste hat kaum Wiederholungen, und so bleibt die Datei eine
  // Datei weniger und der Aufbau durchschaubar.
  return `<c r="${bezug}" s="${stil}" t="inlineStr"><is><t xml:space="preserve">${xmlText(wert)}</t></is></c>`
}

/**
 * Baut eine Mappe mit EINEM Blatt.
 *
 * @param {object} blatt
 *   name:     Name des Registers
 *   spalten:  [{ titel, breite, art?: 'text'|'zahl'|'datum'|'lang' }]
 *   zeilen:   [[wert, …]] in der Reihenfolge der Spalten
 * @returns {Uint8Array} die fertige .xlsx
 */
export function mappeBauen(blatt, zeitpunkt = new Date()) {
  const spalten = blatt.spalten || []
  const zeilen  = blatt.zeilen  || []
  // Excel verbietet in Blattnamen : \ / ? * [ ] und mehr als 31 Zeichen.
  const name = (blatt.name || 'Tabelle1').replace(/[:\\/?*[\]]/g, ' ').slice(0, 31) || 'Tabelle1'

  const breiten = spalten.map((sp, i) =>
    `<col min="${i + 1}" max="${i + 1}" width="${sp.breite || 14}" customWidth="1"/>`).join('')

  const kopfZeile = `<row r="1" ht="26" customHeight="1">${
    spalten.map((sp, i) => zelle(`${spaltenName(i + 1)}1`, sp.titel || '', STIL.kopf)).join('')}</row>`

  const datenZeilen = zeilen.map((zl, zi) => {
    const r = zi + 2
    const zellen = spalten.map((sp, si) => {
      const bezug = `${spaltenName(si + 1)}${r}`
      const wert  = zl[si]
      if (sp.art === 'datum') {
        const tage = wert ? excelDatum(wert) : null
        // Was kein Datum ist, wird als Text geschrieben statt verworfen:
        // lieber „nach Abstimmung" in der Zelle als eine leere Frist.
        return tage ? zelle(bezug, tage, STIL.datum) : zelle(bezug, wert, STIL.normal)
      }
      if (sp.art === 'zahl') {
        const z = typeof wert === 'number' ? wert : Number(String(wert ?? '').replace(',', '.'))
        return isFinite(z) && String(wert ?? '') !== '' ? zelle(bezug, z, STIL.normal) : zelle(bezug, wert, STIL.normal)
      }
      return zelle(bezug, wert, sp.art === 'lang' ? STIL.umbruch : STIL.normal)
    }).join('')
    return `<row r="${r}">${zellen}</row>`
  }).join('')

  const letzte = spaltenName(Math.max(spalten.length, 1))
  const bereich = `A1:${letzte}${zeilen.length + 1}`

  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="13"/>
<cols>${breiten}</cols>
<sheetData>${kopfZeile}${datenZeilen}</sheetData>
<autoFilter ref="${bereich}"/>
<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>
<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
</worksheet>`

  const workbook = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets><sheet name="${xmlText(name)}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`

  const dateien = [
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`],
    ['xl/workbook.xml', workbook],
    ['xl/styles.xml', STYLES],
    ['xl/worksheets/sheet1.xml', sheet],
  ]

  return zipBauen(dateien.map(([name, inhalt]) => ({ name, daten: roh(inhalt) })), zeitpunkt)
}

/** Die Mappe im Browser herunterladen. */
export function mappeHerunterladen(bytes, dateiname) {
  const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement('a')
  a.href = url
  a.download = dateiname
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
