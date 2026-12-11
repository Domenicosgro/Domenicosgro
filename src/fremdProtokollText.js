// ── Aus einem fremden Protokoll wieder Zeilen und Punkte machen ──────────────
//
// Ein Besprechungsprotokoll ist fast immer eine Tabelle: Nummer, Thema, Text,
// Zuständig, Termin. In einem PDF gibt es diese Tabelle aber nicht mehr, dort
// liegen nur Textstücke mit Koordinaten herum. Wer sie einfach hintereinander
// hängt, bekommt Buchstabensalat über die Spalten hinweg: „4.2 Lüftung Meyer
// 15.01. 4.3 Brandschotts Schulz offen".
//
// Deshalb wird hier aus den Koordinaten zurückgerechnet, **bevor** die KI
// etwas zu sehen bekommt. Gleiche Höhe ist eine Zeile, der Abstand zwischen
// den Stücken trennt die Spalten. Das ist stumpfe Geometrie und erfindet
// nichts — und genau darauf kommt es an: **Punktnummern und Termine eines
// fremden Protokolls müssen aus dem Dokument kommen, nicht aus einem Modell.**
//
// Bewusst ohne jeden Import, damit sich das Ganze mit echten Beispielen in
// einer Prüfung durchrechnen lässt (`npm run pruefe:fremdprotokoll`). Das
// Lesen der PDF-Datei selbst steht in `src/fremdLesen.js`.

// Zwei Stücke gehören in dieselbe Zeile, wenn ihre Grundlinien näher
// beieinanderliegen als das hier. Großzügig, weil hoch- und tiefgestellte
// Zeichen und verschiedene Schriftgrößen in einer Zeile vorkommen.
const ZEILEN_TOLERANZ = 3.5

// Ab diesem Abstand (in Punkt) zwischen zwei Stücken ist es ein Spaltensprung
// und kein Wortzwischenraum. Ein Leerzeichen ist je nach Schriftgröße 2 bis 5
// Punkt breit; darunter zu trennen zerschneidet Sätze.
const SPALTEN_ABSTAND = 11

/**
 * Textstücke einer Seite zu Zeilen zusammensetzen.
 *
 * `stuecke`: [{ text, x, y }] wie sie aus pdfjs kommen.
 * Ergebnis:  [{ y, spalten: ['4.2', 'Lüftungszentrale', 'Meyer', '15.01.'] }]
 */
export function zeilenAus(stuecke = []) {
  const brauchbar = (stuecke ?? [])
    .filter(s => s && typeof s.text === 'string' && s.text.trim())
    .map(s => ({ text: s.text, x: Number(s.x) || 0, y: Number(s.y) || 0 }))
  if (!brauchbar.length) return []

  // Von oben nach unten. In einem PDF wächst y nach OBEN, deshalb absteigend.
  brauchbar.sort((a, b) => (b.y - a.y) || (a.x - b.x))

  const zeilen = []
  let aktuell = null
  for (const s of brauchbar) {
    if (!aktuell || Math.abs(aktuell.y - s.y) > ZEILEN_TOLERANZ) {
      aktuell = { y: s.y, stuecke: [] }
      zeilen.push(aktuell)
    }
    aktuell.stuecke.push(s)
  }

  return zeilen.map(z => {
    const sortiert = [...z.stuecke].sort((a, b) => a.x - b.x)
    const spalten = []
    let offen = null
    let endeVorher = null
    for (const s of sortiert) {
      const luecke = endeVorher === null ? 0 : s.x - endeVorher
      if (offen === null || luecke > SPALTEN_ABSTAND) {
        offen = s.text.trim()
        spalten.push(offen)
      } else {
        // Innerhalb einer Spalte: zusammenhängen, Leerzeichen nur wo nötig.
        const trenner = /\s$/.test(spalten[spalten.length - 1]) || /^\s/.test(s.text) ? '' : ' '
        spalten[spalten.length - 1] = (spalten[spalten.length - 1] + trenner + s.text.trim()).trim()
      }
      // Breite schätzen: pdfjs liefert sie nicht immer mit, 0,5 je Zeichen
      // einer 10-Punkt-Schrift ist nah genug für die Lückenfrage.
      endeVorher = s.x + (s.breite ?? s.text.length * 5)
    }
    return { y: z.y, spalten: spalten.filter(Boolean) }
  }).filter(z => z.spalten.length > 0)
}

/** Die Zeilen als Text, Spalten mit Tabulator getrennt. So sieht es die KI. */
export const zeilenText = (zeilen = []) =>
  zeilen.map(z => z.spalten.join('\t')).join('\n')

/**
 * Ist das ein Scan ohne Textebene?
 *
 * Ohne diese Frage liefert das Einlesen bei einem eingescannten Protokoll
 * eine leere oder eine erfundene Liste, und niemand versteht, warum. Lieber
 * sofort sagen, dass in der Datei kein Text steht.
 */
export function istScan({ zeichen = 0, seiten = 1 } = {}) {
  if (seiten <= 0) return true
  // Eine bedruckte Protokollseite hat mehrere hundert Zeichen. Unter 80 je
  // Seite ist da nichts Lesbares drin (eine reine Deckblattseite mit Logo
  // kommt in einem mehrseitigen Dokument über den Schnitt).
  return (zeichen / seiten) < 80
}

// ── Kopfdaten des fremden Protokolls ────────────────────────────────────────

const DATUM_MUSTER = /(\d{1,2})[.\/](\d{1,2})[.\/](\d{2,4})/

/** „12.03.2026" → „2026-03-12"; alles andere → ''. */
export function datumAus(text) {
  const m = DATUM_MUSTER.exec(String(text ?? ''))
  if (!m) return ''
  const tag   = m[1].padStart(2, '0')
  const monat = m[2].padStart(2, '0')
  let jahr    = m[3]
  if (jahr.length === 2) jahr = (Number(jahr) > 70 ? '19' : '20') + jahr
  if (Number(monat) < 1 || Number(monat) > 12) return ''
  if (Number(tag)   < 1 || Number(tag)   > 31) return ''
  return `${jahr}-${monat}-${tag}`
}

/**
 * Was in den ersten Zeilen über das Protokoll selbst steht.
 *
 * Reine Mustererkennung, kein Modell: Diese Angaben stehen auf jedem
 * Protokollkopf, und sie sind die, bei denen ein Fehler am meisten stört.
 * Gefunden wird nur, was dasteht; der Rest bleibt leer und wird im
 * Prüfschritt von Hand ergänzt.
 */
export function kopfdatenAus(text) {
  const zeilen = String(text ?? '').split('\n').slice(0, 25)
  const kopf = { bezeichnung: '', nummer: '', datum: '', verfasser: '' }

  for (const roh of zeilen) {
    const z = roh.replace(/\t/g, ' ').trim()
    if (!z) continue
    if (!kopf.datum) kopf.datum = datumAus(z)

    const nr = /(?:protokoll|besprechung|sitzung)[^\d]{0,14}(?:nr\.?|nummer)?\s*:?\s*(\d{1,4})/i.exec(z)
    if (!kopf.nummer && nr) kopf.nummer = nr[1]

    const verf = /(?:verfasser|protokollf(?:ü|ue)hrer|aufgestellt(?: von)?|erstellt von)\s*:?\s*(.{2,60})/i.exec(z)
    if (!kopf.verfasser && verf) kopf.verfasser = verf[1].trim().replace(/\s{2,}/g, ' ')

    // Die Bezeichnung ist die erste Zeile, die nach Überschrift aussieht.
    if (!kopf.bezeichnung && z.length >= 6 && z.length <= 90
        && /protokoll|besprechung|jour\s*fixe|sitzung|abstimmung/i.test(z)) {
      kopf.bezeichnung = z.replace(/\s{2,}/g, ' ')
    }
  }
  return kopf
}

// ── Punkte erkennen, soweit es ohne Modell geht ─────────────────────────────

// „4.2", „4.2.1", „12", „TOP 3", „3)" am Zeilenanfang.
const NUMMER_MUSTER = /^(?:top\s*)?(\d{1,3}(?:\.\d{1,3}){0,3})[.)]?\s+(.*)$/i

/**
 * Die Zeilen in Punkte zerlegen, wo eine Nummer am Anfang steht.
 *
 * Das ersetzt die KI nicht, es stützt sie: Die **Nummern** stehen damit fest
 * und werden nicht umnummeriert, auch wenn das Modell später den Text
 * umformuliert. Zeilen ohne Nummer gehören zum vorigen Punkt.
 */
export function punkteAusZeilen(zeilen = []) {
  const punkte = []
  for (const z of zeilen) {
    const erste = (z.spalten?.[0] ?? '').trim()
    const rest  = (z.spalten ?? []).slice(1)

    // „15.01.27" sieht aus wie die Nummer 15.01.27. Ein Datum in der ersten
    // Spalte ist aber ein Termin, kein Punkt - sonst entsteht an jeder
    // Terminzeile ein Phantompunkt.
    if (datumAus(erste)) {
      if (punkte.length) {
        const letzter = punkte[punkte.length - 1]
        letzter.spalten = [...letzter.spalten, ...(z.spalten ?? [])]
      }
      continue
    }

    // Nummer in eigener Spalte: „4.2 | Lüftungszentrale | Meyer"
    const alleinNummer = /^(?:top\s*)?(\d{1,3}(?:\.\d{1,3}){0,3})[.)]?$/i.exec(erste)
    if (alleinNummer && rest.length) {
      punkte.push({ nummer: alleinNummer[1], spalten: rest })
      continue
    }

    // Nummer am Anfang derselben Spalte: „4.2 Lüftungszentrale"
    const imText = NUMMER_MUSTER.exec(erste)
    if (imText && imText[2].trim()) {
      punkte.push({ nummer: imText[1], spalten: [imText[2].trim(), ...rest] })
      continue
    }

    // Fortsetzung des vorigen Punktes
    if (punkte.length && (z.spalten ?? []).length) {
      const letzter = punkte[punkte.length - 1]
      letzter.spalten = [...letzter.spalten, ...z.spalten]
    }
  }
  return punkte.map(p => ({ nummer: p.nummer, text: p.spalten.join(' \t ').trim() }))
}
