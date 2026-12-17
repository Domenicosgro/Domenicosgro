// ── Mitschriften und fremde Protokolle in eine Notiz einlesen ────────────────
//
// Dieselben zwei Quellen wie beim Protokoll, nur ist das Ziel ein anderes:
// eine Notiz hat keine Punkteliste, sondern einen Inhalt (HTML) und Aufgaben.
// Deshalb entscheidet sich je Punkt, wohin er geht:
//
//   Feststellung  -> ein Absatz im Inhalt
//   Maßnahme      -> eine Aufgabe mit Zuständigem und Frist
//
// Zwei Dinge sind hier Absicht:
//
// 1. **Die Herkunft steht im Text, nicht in einer Verknüpfung.** Eine Notiz
//    wird gedruckt, verschickt und abgeheftet. Wer sie später liest, muss
//    sehen, was eigene Feststellung ist und was die Wiedergabe eines
//    fremden Protokolls -- das ist bei einer Aktennotiz kein Schönheits-
//    unterschied, sondern der Unterschied zwischen "wir haben festgestellt"
//    und "das andere Büro hat protokolliert".
//
// 2. **Angehängt, nie ersetzt.** Was in der Notiz steht, hat jemand
//    geschrieben. Ein Einlesen darf es nicht überschreiben.

import { emptyNoteTask } from './utils.js'

/** Text, der gefahrlos in HTML steht. */
export function escapeHtml(wert) {
  return String(wert ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** JJJJ-MM-TT -> TT.MM.JJJJ. Alles andere bleibt, wie es ist. */
export function datumDeutsch(wert) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(wert || '').trim())
  return m ? `${m[3]}.${m[2]}.${m[1]}` : String(wert || '').trim()
}

/**
 * Die Punkte beider Quellen auf eine Form bringen.
 *
 * Mitschrift:      { thema, besprochen, ergebnis, art, zustaendig, frist }
 * Fremdprotokoll:  { nummer, thema, text, art, zustaendig, frist }
 */
export function punkteNormalisieren(punkte = [], quelle = 'mitschrift') {
  return (Array.isArray(punkte) ? punkte : []).map(p => {
    const text = quelle === 'fremdprotokoll'
      ? String(p?.text || '').trim()
      // Bei der Mitschrift sind "besprochen" und "ergebnis" zwei Felder. Im
      // Fließtext einer Notiz gehören sie in einen Absatz, sonst entstehen
      // zwei Absätze ohne erkennbaren Zusammenhang.
      : [String(p?.besprochen || '').trim(), String(p?.ergebnis || '').trim()]
          .filter(Boolean).join(' ')
    return {
      nummer:     String(p?.nummer || '').trim(),
      thema:      String(p?.thema || '').trim(),
      text,
      zustaendig: String(p?.zustaendig || '').trim(),
      frist:      String(p?.frist || '').trim(),
      // Die beiden Routen benennen das verschieden: die Mitschrift gibt
      // `art`, das fremde Protokoll `massnahme` (server/fremdprotokoll.js).
      // Beides heißt dasselbe, und ein uebersehener Name hiesse: eine
      // Massnahme aus dem fremden Protokoll waere nicht als Aufgabe
      // vorgeschlagen, sondern als Fliesstext.
      art:        (p?.art === 'massnahme' || p?.massnahme === true)
                  ? 'massnahme' : 'feststellung',
    }
  }).filter(p => p.thema || p.text)
}

/**
 * Die Zeile, die sagt, woher das kommt.
 *
 * Bei einem fremden Protokoll steht ausdrücklich dabei, dass es die Wiedergabe
 * eines Dritten ist. Bei einer Mitschrift der eigenen Besprechung wäre dieser
 * Satz falsch -- dort zählt, aus welcher Datei es stammt und wann es jemand
 * geprüft hat.
 */
export function herkunftHtml({ quelle, kopf = {}, dateiName = '', heute = '' } = {}) {
  const tag = datumDeutsch(heute) || datumDeutsch(new Date().toISOString().slice(0, 10))

  if (quelle === 'fremdprotokoll') {
    const bezeichnung = kopf.bezeichnung
      ? escapeHtml(kopf.bezeichnung) : 'Protokoll eines anderen Büros'
    // Steht die Nummer schon in der Bezeichnung ("Protokoll der TGA-Besprechung
    // Nr. 12"), darf sie nicht noch einmal dahinter -- das las sich als
    // "Nr. 12, Nr. 12 vom ...".
    const nummerSchonDrin = kopf.nummer
      && new RegExp(`(^|\\D)${String(kopf.nummer).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\D|$)`)
           .test(String(kopf.bezeichnung || ''))
    const wann = [
      kopf.nummer && !nummerSchonDrin ? `Nr. ${escapeHtml(kopf.nummer)}` : null,
      kopf.datum ? `vom ${escapeHtml(datumDeutsch(kopf.datum))}` : null,
    ].filter(Boolean).join(' ')
    // Komma nur vor der Nummer. Steht da nur noch das Datum, gehoert es
    // ohne Komma an die Bezeichnung: "... Nr. 12 vom 02.12.2026".
    const teile = wann ? bezeichnung + (wann.startsWith('Nr.') ? ', ' : ' ') + wann : bezeichnung
    const verfasser = kopf.verfasser ? ` Verfasser: ${escapeHtml(kopf.verfasser)}.` : ''
    return '<p><strong>Aus: ' + teile + '</strong><br>'
      + '<em>Wiedergabe des Protokolls eines Dritten, keine eigene Feststellung.'
      + verfasser + ' Eingelesen am ' + escapeHtml(tag) + '.</em></p>'
  }

  const woher = dateiName ? ` aus ${escapeHtml(dateiName)}` : ''
  return '<p><strong>Aus der Mitschrift der Besprechung</strong><br>'
    + '<em>Eingelesen' + woher + ' am ' + escapeHtml(tag)
    + ', geprüft und übernommen.</em></p>'
}

/** Ein Punkt als Absatz im Inhalt. */
export function absatzHtml(p) {
  const kopf = [p.nummer, p.thema].filter(Boolean).join(' ')
  const zusatz = [
    p.zustaendig ? `Zuständig: ${p.zustaendig}` : null,
    p.frist ? `Frist: ${datumDeutsch(p.frist)}` : null,
  ].filter(Boolean).join(' · ')

  const zeilen = []
  if (kopf) zeilen.push('<strong>' + escapeHtml(kopf) + '</strong>')
  if (p.text) zeilen.push(escapeHtml(p.text))
  if (zusatz) zeilen.push('<em>' + escapeHtml(zusatz) + '</em>')
  return '<p>' + zeilen.join('<br>') + '</p>'
}

/** Ein Punkt als Aufgabe der Notiz. */
export function aufgabeAus(p, nummer) {
  return {
    ...emptyNoteTask(),
    no: nummer,
    topic: p.thema || '',
    // Ohne Text wäre die Aufgabe leer; dann trägt das Thema die Zeile.
    description: p.text || p.thema || '',
    responsible: p.zustaendig || '',
    deadline: p.frist || '',
  }
}

/**
 * Aus den gewählten Punkten die Änderung an der Notiz.
 *
 * `ziele` ist eine Map Index -> 'inhalt' | 'aufgabe'. Was nicht darin steht,
 * bleibt draußen: Vorauswahl trifft die Oberfläche, nicht diese Stelle.
 *
 * Ergebnis: { content, actionItems, zahlInhalt, zahlAufgaben }
 * Gibt es nichts zu tun, kommt null zurück -- dann wird auch nichts gespeichert.
 */
export function notizErgaenzen({ note, punkte = [], ziele, quelle, kopf = {}, dateiName = '', heute = '' }) {
  const gewaehlt = (punkte || [])
    .map((p, i) => ({ p, ziel: ziele instanceof Map ? ziele.get(i) : ziele?.[i] }))
    .filter(e => e.ziel === 'inhalt' || e.ziel === 'aufgabe')
  if (!gewaehlt.length) return null

  const fuerInhalt  = gewaehlt.filter(e => e.ziel === 'inhalt').map(e => e.p)
  const fuerAufgabe = gewaehlt.filter(e => e.ziel === 'aufgabe').map(e => e.p)

  const vorhanden = String(note?.content || '')
  let content = vorhanden

  // Die Herkunftszeile steht auch dann da, wenn alles zu Aufgaben wird:
  // sonst stünden Aufgaben in der Notiz, deren Quelle niemand mehr kennt.
  const teile = [herkunftHtml({ quelle, kopf, dateiName, heute })]
  for (const p of fuerInhalt) teile.push(absatzHtml(p))
  const neu = teile.join('\n')
  content = vorhanden.trim() ? vorhanden.replace(/\s+$/, '') + '\n' + neu : neu

  const bisher = Array.isArray(note?.actionItems) ? note.actionItems : []
  let naechste = bisher.reduce((m, t) => Math.max(m, t.no || 0), 0)
  const actionItems = [...bisher, ...fuerAufgabe.map(p => aufgabeAus(p, ++naechste))]

  return {
    content,
    actionItems,
    zahlInhalt: fuerInhalt.length,
    zahlAufgaben: fuerAufgabe.length,
  }
}

/** Vorauswahl: Maßnahmen werden Aufgaben, alles andere Inhalt. */
export function vorauswahl(punkte = []) {
  const m = new Map()
  punkte.forEach((p, i) => m.set(i, p.art === 'massnahme' ? 'aufgabe' : 'inhalt'))
  return m
}
