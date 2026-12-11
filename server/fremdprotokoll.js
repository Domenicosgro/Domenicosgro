'use strict'
// ─────────────────────────────────────────────────────────────────────────────
// Ein fremdes Protokoll einlesen
//
// Der Browser hat die Datei schon gelesen und daraus Zeilen mit Spalten
// gemacht (src/fremdLesen.js, src/fremdProtokollText.js). Hier wird daraus
// eine Liste von Punkten, die als Fremdabschnitt ins laufende Protokoll
// eingehängt werden kann.
//
// ── Die eine Regel, die alles andere bestimmt ───────────────────────────────
//
// **Nummern und Fristen kommen aus dem Dokument, nicht aus dem Modell.**
//
// Ein fremdes Protokoll ist die Aussage eines Dritten. Wenn darin „Pkt. 4.2,
// Frist 15.01." steht, muss genau das herauskommen. Deshalb bekommt das
// Modell die Nummern vorgegeben, die der Browser aus der Geometrie gelesen
// hat, und jede zurückgegebene Nummer wird dagegen geprüft. Was nicht im
// Dokument stand, fällt weg. Eine erfundene fremde Frist im eigenen Protokoll
// wäre schlimmer als gar keine.
//
// Das Modell macht hier nur das, was Geometrie nicht kann: zuordnen, was
// Thema, was Ergebnis und was eine Maßnahme ist.
//
// Die Datei selbst verlässt den Browser nie. Hierher kommt nur der Text, und
// der geht an die KI-Rechner im Haus (server/ki.js), nicht nach draußen.
// ─────────────────────────────────────────────────────────────────────────────

const ki = require('./ki')
const { jsonAus, kurz, fristAus } = require('./kiText')

// Ein Abschnitt, der auf einmal an das Modell geht. Zeilenweise geschnitten,
// nie mitten in einer Zeile: Eine halbe Tabellenzeile ergibt einen halben
// Punkt.
const ZEICHEN_JE_ABSCHNITT = 6000
const MAX_ABSCHNITTE       = 8
const MAX_PUNKTE           = 120

/**
 * Den Text in Abschnitte schneiden, immer an Zeilengrenzen.
 */
function abschnitte(text, maxZeichen = ZEICHEN_JE_ABSCHNITT, maxAbschnitte = MAX_ABSCHNITTE) {
  const zeilen = String(text ?? '').split('\n')
  const raus = []
  let jetzt = []
  let laenge = 0
  // Ein Abschnitt, in dem nur Leerzeilen stehen, ist keiner: Er wuerde eine
  // Anfrage an die Farm kosten und nichts ergeben.
  const schliessen = () => {
    if (jetzt.length && jetzt.join('').trim()) raus.push(jetzt.join('\n'))
    jetzt = []; laenge = 0
  }

  for (const z of zeilen) {
    if (laenge + z.length > maxZeichen && jetzt.length) schliessen()
    jetzt.push(z)
    laenge += z.length + 1
  }
  schliessen()
  return { teile: raus.slice(0, maxAbschnitte), gekuerzt: raus.length > maxAbschnitte }
}

/**
 * Die Punkte aus einer Modellantwort - geprueft gegen das Dokument.
 *
 * `erlaubteNummern`: die Nummern, die der Browser im Dokument gefunden hat.
 * Ist die Menge leer (ein Protokoll ganz ohne Nummerierung), wird die Nummer
 * des Modells uebernommen, aber nur wenn sie wie eine Nummer aussieht.
 */
function punkteAus(text, erlaubteNummern = null, jetzt = new Date()) {
  const j = jsonAus(text)
  const liste = Array.isArray(j) ? j
              : Array.isArray(j?.punkte) ? j.punkte
              : (j && (j.thema || j.nummer)) ? [j]
              : []

  const erlaubt = erlaubteNummern instanceof Set ? erlaubteNummern
                : Array.isArray(erlaubteNummern) ? new Set(erlaubteNummern)
                : null

  const raus = []
  for (const p of liste) {
    const thema = kurz(p?.thema, 180)
    const text2 = kurz(p?.text ?? p?.inhalt, 2000)
    if (!thema && !text2) continue

    let nummer = kurz(p?.nummer, 20)
    if (nummer && erlaubt && erlaubt.size && !erlaubt.has(nummer)) {
      // Das Modell hat eine Nummer erfunden oder umgeschrieben. Lieber ohne
      // Nummer uebernehmen, als eine falsche ins eigene Protokoll holen.
      nummer = ''
    }
    if (nummer && !/^[0-9]+(?:\.[0-9]+)*$/.test(nummer)) nummer = ''

    raus.push({
      nummer,
      thema:      thema || text2.slice(0, 60),
      text:       text2,
      zustaendig: kurz(p?.zustaendig, 120),
      frist:      fristAus(p?.frist, jetzt),
      // "massnahme" nur als Hinweis fuer den Pruefschritt: Ob daraus eine
      // eigene Massnahme wird, entscheidet der Mensch.
      massnahme:  String(p?.art ?? '').toLowerCase() === 'massnahme'
                  || p?.massnahme === true,
    })
    if (raus.length >= MAX_PUNKTE) break
  }
  return raus
}

const SYSTEM = `Du liest ein Besprechungsprotokoll eines ANDEREN Büros und gibst seine Punkte strukturiert zurück.

Der Text kommt aus einem PDF; Spalten sind durch Tabulatoren getrennt.

Regeln:
- Gib wieder, was dasteht. Nichts ergänzen, nichts zusammenfassen, nichts bewerten.
- "nummer": NUR eine Nummer, die im Text steht. Erfinde keine und ändere keine. Steht keine da, lass das Feld leer.
- "frist": nur als Datum JJJJ-MM-TT, wenn im Text ein Datum steht. Sonst leer.
- "zustaendig": nur ein Name oder Kürzel, das im Text steht. Sonst leer.
- "art": "massnahme", wenn jemand etwas tun soll; sonst "feststellung".
- Kopfzeilen, Verteiler, Seitenzahlen und Fußzeilen sind keine Punkte.
- Deutsch.

Antworte AUSSCHLIESSLICH mit JSON in dieser Form, ohne Text davor oder danach:
{"punkte":[{"nummer":"","thema":"","text":"","zustaendig":"","frist":"","art":"feststellung"}]}`

function auftrag({ text, kopf, teil, von, nummern }) {
  const kopfzeilen = [
    kopf?.bezeichnung ? `Protokoll: ${kurz(kopf.bezeichnung, 120)}` : null,
    kopf?.verfasser   ? `Verfasser: ${kurz(kopf.verfasser, 80)}`   : null,
    von > 1           ? `Abschnitt ${teil} von ${von}.`             : null,
    nummern?.length   ? `Im Dokument gefundene Punktnummern: ${nummern.slice(0, 80).join(', ')}`
                      : null,
  ].filter(Boolean).join('\n')

  return (kopfzeilen ? kopfzeilen + '\n\n' : '') + 'Protokolltext:\n' + text
}

async function abschnittFragen(nachricht, maxTokens = 2000) {
  const teile = []
  let abschluss = null
  let fehler = null
  for await (const e of ki.unterhalten({
    nachrichten: [{ role: 'user', content: nachricht }],
    system: SYSTEM, anwendung: 'protokolle', maxTokens, temperature: 0.1,
  })) {
    if (e.art === 'text')        teile.push(e.nutzlast)
    else if (e.art === 'fertig') abschluss = e.nutzlast
    else if (e.art === 'fehler') fehler = String(e.nutzlast)
  }
  return { text: teile.join(''), abschluss, fehler }
}

function registerFremdprotokoll(app, { db, requireAuth, writeLimiter, canAccessProject, logEvent }) {

  app.post('/api/fremdprotokoll/lesen', requireAuth, writeLimiter, async (req, res) => {
    const t0 = Date.now()
    try {
      if (!ki.eingerichtet()) {
        return res.status(503).json({ error: 'Die Verbindung zur KI ist nicht eingerichtet (' + ki.warumNicht() + ')' })
      }

      const text = String(req.body?.text || '')
      if (text.trim().length < 40) {
        return res.status(400).json({ error: 'In der Datei steht zu wenig Text, um daraus Punkte zu machen.' })
      }
      if (text.length > 2_000_000) {
        return res.status(413).json({ error: 'Das Protokoll ist zu groß.' })
      }

      if (req.body?.projektId) {
        const projekt = db.projects.get(String(req.body.projektId))
        if (!projekt) return res.status(404).json({ error: 'Projekt nicht gefunden.' })
        if (!canAccessProject(projekt, req.user)) {
          return res.status(403).json({ error: 'Kein Zugriff auf dieses Projekt.' })
        }
      }

      // Die Nummern, die der Browser aus der Geometrie gelesen hat. Sie sind
      // der Maßstab, an dem die Antwort des Modells gemessen wird.
      const nummern = Array.isArray(req.body?.nummern)
        ? req.body.nummern.map(n => kurz(n, 20)).filter(Boolean).slice(0, 300)
        : []
      const erlaubt = new Set(nummern)
      const kopf = req.body?.kopf && typeof req.body.kopf === 'object' ? req.body.kopf : {}

      const { teile, gekuerzt } = abschnitte(text)
      const alle = []
      let modell = null
      let fehler = null

      // Nacheinander, nicht gleichzeitig: Je Anfrage wird auf der Farm eine
      // Karte belegt, auch eine, an der jemand sitzt.
      for (let i = 0; i < teile.length; i++) {
        const { text: antwort, abschluss, fehler: f } = await abschnittFragen(
          auftrag({ text: teile[i], kopf, teil: i + 1, von: teile.length, nummern }))
        if (f) { fehler = f; break }
        if (abschluss?.modell) modell = abschluss.modell
        alle.push(...punkteAus(antwort, erlaubt))
      }

      if (!alle.length) {
        return res.status(502).json({ error: fehler || 'Aus dem Protokoll ließen sich keine Punkte ableiten.' })
      }

      // Dieselbe Nummer zweimal (ein Punkt, der ueber einen Abschnittsschnitt
      // lief) ist einer.
      const gesehen = new Set()
      const punkte = alle.filter(p => {
        const k = (p.nummer || p.thema).toLowerCase()
        if (gesehen.has(k)) return false
        gesehen.add(k); return true
      })

      if (typeof logEvent === 'function') {
        logEvent('FREMDPROTOKOLL', req, `zeichen=${text.length} abschnitte=${teile.length} punkte=${punkte.length}`)
      }
      res.json({
        punkte, gekuerzt, abschnitte: teile.length, modell,
        dauerS: Math.round((Date.now() - t0) / 100) / 10,
        hinweis: fehler || null,
      })
    } catch (e) {
      console.error('[fremdprotokoll] gescheitert:', e?.message || e)
      res.status(500).json({ error: 'Das Protokoll konnte nicht ausgewertet werden.' })
    }
  })
}

module.exports = {
  registerFremdprotokoll,
  // nur fuer die Pruefungen
  abschnitte, punkteAus,
}
