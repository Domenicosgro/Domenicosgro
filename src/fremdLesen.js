// ── Ein fremdes Protokoll aus einer Datei lesen ──────────────────────────────
//
// Holt den Text samt Koordinaten aus einem PDF und reicht ihn an
// `fremdProtokollText.js` weiter, das daraus wieder Zeilen und Spalten macht.
//
// **Das Lesen passiert im Browser.** pdfjs liegt ohnehin im Projekt (es
// erzeugt die Planvorschauen) und wird hier genauso nachgeladen: erst wenn
// jemand wirklich eine Datei einliest, nicht beim Start. Die Datei selbst geht
// nirgends hin; an die KI gehen später nur die fertigen Zeilen.

import { zeilenAus, zeilenText, istScan, kopfdatenAus, punkteAusZeilen } from './fremdProtokollText'

// So viele Seiten werden gelesen. Ein Besprechungsprotokoll hat selten mehr;
// ein versehentlich gewähltes Planwerk mit 200 Seiten soll den Browser nicht
// beschäftigen.
const MAX_SEITEN = 40

let pdfjsP = null
async function pdfjs() {
  if (!pdfjsP) {
    pdfjsP = (async () => {
      const lib = await import('pdfjs-dist')
      // Ohne eigenen Worker rechnet pdfjs im Hauptfaden und die Oberfläche
      // steht still (dieselbe Begründung wie in planVorschau.js).
      const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
      lib.GlobalWorkerOptions.workerSrc = worker.default
      return lib
    })()
  }
  return pdfjsP
}

/**
 * Text einer PDF-Datei, Seite für Seite, als Zeilen mit Spalten.
 *
 * Ergebnis: { zeilen, text, seiten, zeichen, scan }
 * `scan` ist true, wenn in der Datei praktisch kein Text steht – dann ist es
 * ein eingescanntes Blatt, und ohne Texterkennung ist daraus nichts zu holen.
 */
export async function pdfLesen(datei, { max = MAX_SEITEN } = {}) {
  const daten = datei instanceof ArrayBuffer ? datei : await datei.arrayBuffer()
  const lib   = await pdfjs()
  // Eine Kopie: pdfjs übernimmt den Puffer, der Aufrufer behält seine Daten.
  const doc   = await lib.getDocument({ data: new Uint8Array(daten.slice(0)) }).promise

  const seiten = Math.min(doc.numPages, max)
  const alle   = []
  let zeichen  = 0

  for (let n = 1; n <= seiten; n++) {
    const page = await doc.getPage(n)
    const inhalt = await page.getTextContent()
    const stuecke = (inhalt.items ?? [])
      .filter(i => typeof i.str === 'string' && i.str.trim())
      .map(i => ({
        text:   i.str,
        // transform: [a, b, c, d, e, f] – e und f sind x und y.
        x:      Array.isArray(i.transform) ? i.transform[4] : 0,
        y:      Array.isArray(i.transform) ? i.transform[5] : 0,
        breite: typeof i.width === 'number' ? i.width : undefined,
      }))
    for (const s of stuecke) zeichen += s.text.trim().length
    // Je Seite einzeln zusammensetzen: Über Seitengrenzen hinweg wäre die
    // Höhe kein Hinweis mehr darauf, was in eine Zeile gehört.
    alle.push(...zeilenAus(stuecke))
  }

  const text = zeilenText(alle)
  return {
    zeilen:  alle,
    text,
    seiten:  doc.numPages,
    zeichen,
    scan:    istScan({ zeichen, seiten }),
  }
}

/**
 * Eingefügter oder eingetippter Text – derselbe Weg ab der Zeilenstufe.
 *
 * Tabulatoren und mehrfache Leerzeichen gelten als Spaltengrenze; so sieht
 * Text aus, der aus einem Word-Protokoll oder einer Tabelle kopiert wurde.
 */
export function textLesen(roh) {
  const zeilen = String(roh ?? '').split(/\r?\n/)
    .map(z => ({
      y: 0,
      spalten: z.split(/\t| {3,}/).map(s => s.trim()).filter(Boolean),
    }))
    .filter(z => z.spalten.length > 0)
  const text = zeilenText(zeilen)
  return { zeilen, text, seiten: 1, zeichen: text.replace(/\s/g, '').length, scan: false }
}

/** Was sich ohne KI schon sagen lässt: Kopfdaten und nummerierte Punkte. */
export function vorbefund(gelesen) {
  return {
    kopf:   kopfdatenAus(gelesen?.text ?? ''),
    punkte: punkteAusZeilen(gelesen?.zeilen ?? []),
  }
}
