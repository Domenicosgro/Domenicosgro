// ── Mehrere Zuständige, jeder mit eigener Frist ──────────────────────────────
//
// Eine Maßnahme gehört oft nicht einer Person allein, und die Beteiligten
// haben selten denselben Termin: „Brandschutznachweise – Meier bis 20.12.,
// Schulz bis 15.01."
//
// Gespeichert wird das als Liste:
//
//   zustaendige: [{ name, frist, erledigtAm }]
//
// **Die alten Felder `responsible` und `deadline` bleiben und werden
// mitgeschrieben.** Das ist die wichtigste Entscheidung hier. Sie stehen im
// Ausdruck, im PDF, im Word-Export, in der E-Mail an den Zuständigen, im
// Maßnahmen-Dashboard, in der Freimeldung durch die Firma, in der Volltext-
// suche und im Kontext des KI-Assistenten -- an rund zwanzig Stellen. Würde
// die Liste sie ersetzen, müsste jede davon gleichzeitig umgebaut werden, und
// jede alte Maßnahme müsste umziehen. So bleibt alles lesbar, was vorher
// lesbar war, und wer es genauer braucht, liest die Liste.
//
//   responsible  = die Namen, mit „ · " verbunden (wie bisher bei Notizen)
//   deadline     = die maßgebliche Frist (siehe unten)
//
// **Alte Daten ziehen nicht um.** Fehlt die Liste, wird sie beim Lesen aus
// `responsible` und `deadline` hergeleitet: jeder Name bekommt die gemeinsame
// Frist. Eine Maßnahme mit einem Zuständigen verhält sich damit genau wie
// vorher.

export const TRENNER = ' · '

/** Die Namen aus einem „A · B"-Text. */
export const namenAusText = (wert) =>
  String(wert || '').split('·').map(s => s.trim()).filter(Boolean)

/** Namen zu einem Text verbinden. */
export const namenZuText = (liste) => liste.join(TRENNER)

const sauber = (wert) => String(wert ?? '').trim()

/**
 * Die Zuständigen einer Maßnahme oder eines Notizpunktes.
 *
 * Liegt die Liste vor, gilt sie. Sonst wird sie aus den alten Feldern
 * hergeleitet -- so braucht kein Altbestand eine Umstellung.
 */
export function zustaendigeAus(item) {
  const liste = Array.isArray(item?.zustaendige) ? item.zustaendige : null
  if (liste && liste.length) {
    return liste
      .map(z => ({
        name:       sauber(z?.name),
        frist:      sauber(z?.frist),
        erledigtAm: sauber(z?.erledigtAm),
      }))
      .filter(z => z.name)
  }
  const frist = sauber(item?.deadline)
  return namenAusText(item?.responsible).map(name => ({ name, frist, erledigtAm: '' }))
}

/** Sind alle Zuständigen abgehakt? Bei leerer Liste: nein. */
export const alleErledigt = (liste) =>
  liste.length > 0 && liste.every(z => z.erledigtAm)

/**
 * Die maßgebliche Frist: die früheste der noch offenen.
 *
 * Darauf beruht „überfällig". Die späteste zu nehmen wäre falsch -- dann wäre
 * eine Maßnahme nicht überfällig, obwohl einer der Beteiligten längst über
 * der Zeit ist. Sind alle abgehakt, steht die späteste da; sie sagt dann,
 * bis wann das Ganze fällig war, und nichts hängt mehr daran.
 */
export function massgeblicheFrist(liste) {
  const mitFrist = liste.filter(z => z.frist)
  if (!mitFrist.length) return ''
  const offen = mitFrist.filter(z => !z.erledigtAm)
  if (offen.length) return offen.map(z => z.frist).sort()[0]
  return mitFrist.map(z => z.frist).sort().slice(-1)[0]
}

/**
 * Aus einer geänderten Liste die Änderung am Datensatz.
 *
 * Immer alle drei Felder zusammen -- eine Liste ohne die mitgeschriebenen
 * alten Felder wäre für den Ausdruck, die E-Mail und die Freimeldung
 * unsichtbar.
 */
export function spiegel(liste) {
  const sauberListe = (liste || [])
    .map(z => ({ name: sauber(z?.name), frist: sauber(z?.frist), erledigtAm: sauber(z?.erledigtAm) }))
    .filter(z => z.name)
  return {
    zustaendige: sauberListe,
    responsible: namenZuText(sauberListe.map(z => z.name)),
    deadline:    massgeblicheFrist(sauberListe),
  }
}

/** Die Namen einer Maßnahme. */
export const namenVon = (item) => zustaendigeAus(item).map(z => z.name)

/** Ist diese Person zuständig? Groß- und Kleinschreibung zählt nicht. */
export function trifftName(item, name) {
  const gesucht = sauber(name).toLowerCase()
  if (!gesucht) return false
  return namenVon(item).some(n => n.toLowerCase() === gesucht)
}

/** Der Eintrag dieser Person, oder null. */
export function eintragFuer(item, name) {
  const gesucht = sauber(name).toLowerCase()
  return zustaendigeAus(item).find(z => z.name.toLowerCase() === gesucht) || null
}

/**
 * Die Frist DIESER Person.
 *
 * Die E-Mail an einen Zuständigen und seine Freimeldeseite müssen seinen
 * eigenen Termin nennen, nicht den frühesten der Maßnahme -- sonst mahnt man
 * jemanden zu einem Datum, das ein anderer zu halten hat.
 */
export function fristFuer(item, name) {
  const e = eintragFuer(item, name)
  return e ? e.frist : sauber(item?.deadline)
}

/** Steht für diese Person noch etwas aus? */
export function offenFuer(item, name) {
  const e = eintragFuer(item, name)
  return !!e && !e.erledigtAm
}

/**
 * Überfällig?
 *
 * Nicht, wenn die Maßnahme erledigt ist, und auch nicht, wenn jeder
 * Zuständige abgehakt ist -- genau dafür gibt es den Haken je Person.
 */
export function istUeberfaellig(item, heute = new Date().toISOString().slice(0, 10)) {
  if (!item || item.status === 'erledigt') return false
  const liste = zustaendigeAus(item)
  if (alleErledigt(liste)) return false
  const frist = massgeblicheFrist(liste) || sauber(item.deadline)
  return !!frist && frist < heute
}

/** Überfällig für diese eine Person? */
export function istUeberfaelligFuer(item, name, heute = new Date().toISOString().slice(0, 10)) {
  if (!item || item.status === 'erledigt') return false
  const e = eintragFuer(item, name)
  if (!e || e.erledigtAm) return false
  return !!e.frist && e.frist < heute
}

/**
 * Für Ausdruck und PDF: je Zuständigem eine Zeile, die Spalten laufen
 * nebeneinander.
 *
 *   Zuständig          Frist
 *   Meier              20.12.2026
 *   Schulz             15.01.2027
 *
 * Nur eine Person ohne eigene Frist? Dann bleibt alles wie vorher: ein Name,
 * ein Datum.
 */
export function zeilenFuerDruck(item, formatDatum = (d) => d) {
  const liste = zustaendigeAus(item)
  if (!liste.length) return []
  const verschieden = new Set(liste.map(z => z.frist)).size > 1
  return liste.map(z => ({
    name:  z.name,
    // Steht bei allen dasselbe Datum, gehört es einmal in die Zeile und nicht
    // dreimal untereinander.
    frist: verschieden || liste.length === 1 ? (z.frist ? formatDatum(z.frist) : '') : '',
    erledigt: !!z.erledigtAm,
  }))
}

/** Die Frist für die Spalte, wenn alle dieselbe haben. */
export function gemeinsameFrist(item, formatDatum = (d) => d) {
  const liste = zustaendigeAus(item)
  const fristen = new Set(liste.map(z => z.frist))
  if (liste.length > 1 && fristen.size === 1) {
    const f = [...fristen][0]
    return f ? formatDatum(f) : ''
  }
  return ''
}

/**
 * Die Fristangabe für eine Zeile im Fließtext (Protokoll-PDF, Aufgabenliste
 * am Punkt).
 *
 * Haben mehrere Zuständige verschiedene Termine, genügt ein Datum nicht --
 * dort stünde dann die früheste Frist, und die anderen wären verschwiegen.
 */
export function fristAngabe(item, formatDatum = (d) => d) {
  const liste = zustaendigeAus(item)
  const eine = gemeinsameFrist(item, formatDatum)
  if (eine) return `Frist: ${eine}`
  const mitFrist = liste.filter(z => z.frist)
  if (liste.length > 1 && mitFrist.length) {
    return 'Fristen: ' + mitFrist
      .map(z => `${z.name} ${formatDatum(z.frist)}${z.erledigtAm ? ' \u2713' : ''}`)
      .join(' · ')
  }
  const eigen = liste.length === 1 ? liste[0].frist : ''
  const d = eigen || String(item?.deadline || '')
  return d ? `Frist: ${formatDatum(d)}` : null
}
