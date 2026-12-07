// ── Das eigene Echo erkennen ─────────────────────────────────────────────────
//
// Jede Änderung geht an den Server, und der ruft sie über SSE an **alle**
// Browser zurück, auch an den, der sie geschickt hat. Dieses Echo muss der
// Absender erkennen und wegwerfen. Tut er es nicht, holt er seinen eigenen
// Stand noch einmal ab und setzt ihn über das, was inzwischen getippt wurde.
//
// Bisher diente dafür `_st`, der Zeitstempel des zuletzt **bestätigten**
// Schreibvorgangs. Der steht aber erst fest, wenn die Antwort des Servers da
// ist, und das Echo ist oft schneller: Der Server sendet es, bevor er
// antwortet. Beim Tippen lief deshalb regelmäßig das hier ab:
//
//   t0  Schreibpause, PATCH mit Stand A geht raus
//   t1  Echo für A trifft ein. `_st` steht noch auf dem Stand davor,
//       der Vergleich geht also daneben
//   t2  der Browser holt die Notiz vom Server und bekommt A
//   t3  inzwischen wurde weitergetippt, lokal steht längst B
//   t4  A ersetzt B
//
// Ergebnis: Die zuletzt getippten Zeichen sind weg, und weil der Wert eines
// Eingabefeldes von außen neu gesetzt wurde, springt der Cursor ans Ende.
// Dazu eine überflüssige Anfrage nach jeder Schreibpause, die sich bei
// längeren Notizen als Hakeln bemerkbar macht.
//
// Zwei Vorkehrungen, und zwar beide, weil jede für sich eine Lücke lässt:
//
//   1. `merkeEigenen` wird aufgerufen, **bevor** geschrieben wird. Damit ist
//      das Echo erkennbar, egal wie schnell es zurückkommt.
//   2. `istAelter` verhindert in jedem Fall, dass ein älterer Stand einen
//      neueren überschreibt. Das gilt auch für Echos, die durch Punkt 1
//      fallen (Neuladen der Seite, zweiter Tab, Server-seitige Änderung).
//
// Wo der Fehler NICHT lag: Der Rich-Text-Editor (`RichTextEditor.jsx`) fängt
// den Fall seit Längerem ab, indem er von außen nichts setzt, solange er den
// Fokus hat. Deshalb trat es vor allem in den einfachen Eingabefeldern auf,
// und der Editor verlor im selben Moment still die letzten Zeichen.

// Schlüssel: "typ:id|updatedAt" → Zeitpunkt des Merkens.
const eigene = new Map()

// So lange gilt ein gemerkter Stand als eigenes Echo. Großzügig, weil ein
// Echo auch einmal Sekunden brauchen darf; ein Zeitstempel wiederholt sich
// nicht, ein alter Eintrag kann also nichts Falsches treffen.
const HALTBAR_MS = 2 * 60 * 1000
const HOECHSTENS = 500

const schluessel = (typ, id, updatedAt) => `${typ}:${id}|${updatedAt}`

function aufraeumen() {
  const grenze = Date.now() - HALTBAR_MS
  for (const [k, zeit] of eigene) {
    if (zeit < grenze) eigene.delete(k)
  }
  // Notbremse, falls sehr viel in kurzer Zeit geschrieben wurde.
  if (eigene.size > HOECHSTENS) {
    const zuviel = eigene.size - HOECHSTENS
    let i = 0
    for (const k of eigene.keys()) {
      if (i++ >= zuviel) break
      eigene.delete(k)
    }
  }
}

/** Vor dem Schreiben aufrufen: „diesen Stand schicke ich gerade selbst". */
export function merkeEigenen(typ, id, updatedAt) {
  if (!id || !updatedAt) return
  eigene.set(schluessel(typ, id, updatedAt), Date.now())
  aufraeumen()
}

/**
 * Im SSE-Empfänger aufrufen: Ist das die eigene Änderung, die zurückkommt?
 * Ein Treffer wird vergessen, das Echo kommt nur einmal.
 */
export function istEigenes(typ, id, updatedAt) {
  if (!id || !updatedAt) return false
  const k = schluessel(typ, id, updatedAt)
  if (!eigene.has(k)) return false
  eigene.delete(k)
  return true
}

/**
 * Ist `fremd` älter als `lokal`? ISO-Zeitstempel lassen sich als Text
 * vergleichen, dafür sind sie gemacht.
 *
 * Fehlt einer von beiden, lautet die Antwort nein: Dann ist nicht
 * entscheidbar, was neuer ist, und der Server hat das letzte Wort.
 */
export function istAelter(fremd, lokal) {
  if (!fremd || !lokal) return false
  return String(fremd) < String(lokal)
}
