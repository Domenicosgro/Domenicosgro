'use strict'
// ─────────────────────────────────────────────────────────────────────────────
// Was jede Auswertung einer Modellantwort braucht.
//
// Die Mitschrift (server/termine.js) und das fremde Protokoll
// (server/fremdprotokoll.js) stellen verschiedene Fragen, aber sie bekommen
// dieselbe Art Antwort: Text, in dem irgendwo JSON steht, mit Feldern, denen
// man nicht trauen darf. Deshalb liegen die drei Prüfungen hier, einmal.
//
// Die Regel dahinter steht in beiden Modulen und gilt hier genauso: **Was
// nicht eindeutig im Material stand, wird verworfen, nicht geraten.** Eine
// erfundene Frist in einem Protokoll ist schlimmer als gar keine.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Das JSON aus einer Modellantwort. Modelle schreiben gern einen Satz davor,
 * einen Zaun drumherum oder beides.
 */
function jsonAus(text) {
  const s = String(text || '')
  const ohneZaun = s.replace(/```[a-z]*\s*/gi, '').replace(/```/g, '')

  const versuche = []
  const a = ohneZaun.indexOf('{'); const b = ohneZaun.lastIndexOf('}')
  if (a !== -1 && b > a) versuche.push({ pos: a, text: ohneZaun.slice(a, b + 1) })
  const c = ohneZaun.indexOf('['); const d = ohneZaun.lastIndexOf(']')
  if (c !== -1 && d > c) versuche.push({ pos: c, text: ohneZaun.slice(c, d + 1) })

  // Nach der Position der OEFFNENDEN Klammer, nicht nach Vorliebe: Bei
  // '[{"thema":"A"}]' steht die geschweifte Klammer zwar auch drin, aber
  // innen. Wer sie zuerst nimmt, bekommt den ersten Punkt heraus und verliert
  // alle anderen -- und zwar still.
  versuche.sort((x, y) => x.pos - y.pos)
  for (const v of versuche) {
    try { return JSON.parse(v.text) } catch { /* der naechste Versuch */ }
  }
  return null
}

/** Ein Feld auf eine Zeile und eine Hoechstlaenge bringen. */
const kurz = (w, max) => String(w ?? '').replace(/\s+/g, ' ').trim().slice(0, max)

/** Ein Datum nur dann, wenn es eines ist und in der Naehe liegt. */
function fristAus(wert, jetzt = new Date()) {
  const s = kurz(wert, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return ''
  const d = new Date(s + 'T12:00:00')
  if (Number.isNaN(d.getTime())) return ''
  const jahr = 365 * 24 * 60 * 60 * 1000
  if (d < new Date(jetzt.getTime() - jahr) || d > new Date(jetzt.getTime() + 3 * jahr)) return ''
  return s
}

module.exports = { jsonAus, kurz, fristAus }
