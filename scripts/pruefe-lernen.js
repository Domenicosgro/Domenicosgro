#!/usr/bin/env node
/**
 * Die mitgelieferten Anleitungen in der Lernumgebung.
 *
 * Der Kern dieser Prüfung ist nicht die Darstellung, sondern die
 * Übereinstimmung mit dem KI-Assistenten.
 *
 * Der Assistent beantwortet Bedienfragen aus server/handbuch.md. Sagt eine
 * Anleitung etwas anderes als der Assistent, ist eines von beidem falsch, und
 * niemand weiß welches – der Benutzer bekommt zwei Antworten und traut keiner.
 * Deshalb hängt jede Anleitung an zwei Leinen:
 *
 *   handbuch: Die Abschnitte, auf denen sie beruht. Jeder muss im Handbuch
 *             wirklich stehen, und zwar so, wie der Assistent es zerlegt
 *             (nach ## und ### – derselbe Schnitt wie in server/kontext.js).
 *   knoepfe:  Die Knopfbeschriftungen, die im Text vorkommen. Jede muss im
 *             Handbuch UND im Quelltext der Oberfläche stehen. Wird ein Knopf
 *             umbenannt, fällt diese Prüfung um, statt dass Anleitung,
 *             Handbuch und Programm still auseinanderlaufen.
 *
 * Dazu die Lernumgebung selbst: Jede Anleitung braucht eine Darstellung, und
 * das Handbuch muss sie kennen – sonst sagt der Assistent „Schulungsvideos",
 * während in der Lernumgebung fünf Anleitungen stehen.
 */
const fs = require('fs')
const path = require('path')
const { pathToFileURL } = require('url')

const wurzel = path.join(__dirname, '..')
const lies = (...p) => fs.readFileSync(path.join(wurzel, ...p), 'utf8')

let gruen = 0, rot = 0
const pruefe = (name, bedingung, zusatz = '') => {
  if (bedingung) { gruen++; console.log(`  ok   ${name}`) }
  else { rot++; console.log(`  FEHL ${name}${zusatz ? ` – ${zusatz}` : ''}`) }
}
const gleich = (name, ist, soll) =>
  pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), `ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`)

/**
 * Das Handbuch so zerlegen, wie der Assistent es tut (server/kontext.js):
 * ## und ### beginnen einen Abschnitt, alles darunter gehört dazu.
 */
function handbuchAbschnitte(roh) {
  const abschnitte = []
  let titel = 'Einleitung', zeilen = []
  const schliessen = () => {
    const text = zeilen.join('\n').trim()
    if (text) abschnitte.push({ titel, text })
  }
  for (const zeile of roh.split(/\r?\n/)) {
    const k = zeile.match(/^(#{2,3})\s+(.*)$/)
    if (k) { schliessen(); titel = k[2].trim(); zeilen = []; continue }
    zeilen.push(zeile)
  }
  schliessen()
  return abschnitte
}

/** Anführungszeichen, Bindestriche und Leerraum angleichen, damit „Pläne
 *  wählen" auch dann gefunden wird, wenn es im Handbuch über zwei Zeilen
 *  umbrochen ist oder in anderen Anführungszeichen steht. */
const flach = (s) => String(s)
  .replace(/[„“”"‚‘’']/g, '"')
  .replace(/[–—]/g, '-')
  .replace(/\s+/g, ' ')
  .toLowerCase()

;(async () => {
  const anl = await import(pathToFileURL(path.join(wurzel, 'src', 'anleitungen.js')).href)
  const lern = await import(pathToFileURL(path.join(wurzel, 'src', 'lernInhalte.js')).href)
  const { ANLEITUNGEN, anleitung, buildAnleitungHtml } = anl
  const { MITGELIEFERT, istMitgeliefert, lernListe } = lern

  const alle = Object.values(ANLEITUNGEN)
  const handbuchRoh = lies('server', 'handbuch.md')
  const handbuchFlach = flach(handbuchRoh)
  const abschnitte = handbuchAbschnitte(handbuchRoh)
  const titelMenge = new Set(abschnitte.map(a => a.titel))

  const spieler = lies('src', 'components', 'AnleitungSpieler.jsx')
  // Alles, was in der Oberfläche steht – dort müssen die Knopfnamen stehen,
  // sonst beschreibt die Anleitung einen Knopf, den es nicht gibt.
  //
  // Die Anleitungen selbst bleiben draußen: Der Spieler zeichnet die Knöpfe
  // nach, und ein Schema, das sich selbst bestätigt, prüft gar nichts.
  const eigene = new Set(['AnleitungSpieler.jsx', 'HandyAnleitung.jsx'])
  const jsxAus = (...ordner) => {
    const p = path.join(wurzel, ...ordner)
    try {
      return fs.readdirSync(p)
        .filter(f => f.endsWith('.jsx') && !eigene.has(f))
        .map(f => fs.readFileSync(path.join(p, f), 'utf8'))
        .join('\n')
    } catch { return '' }
  }
  const quelltext = flach(jsxAus('src', 'components') + '\n' + jsxAus('src', 'baustelle'))

  // ── Die Anleitungen selbst ──────────────────────────────────────────────
  console.log('\nDie Anleitungen')
  gleich('vier Anleitungen mit Programmfenster', alle.length, 4)
  pruefe('jede hat Kennung, Titel, Kategorie und Dauer',
    alle.every(a => a.id && a.titel && a.kategorie && a.dauer))
  pruefe('jede Kennung traegt die Vorsilbe anleitung:',
    alle.every(a => istMitgeliefert(a.id)))
  gleich('keine Kennung doppelt', new Set(alle.map(a => a.id)).size, alle.length)
  pruefe('jede hat Einleitung, Schritte, Gut-zu-wissen und Klemmt',
    alle.every(a => a.einleitung && a.schritte.length >= 4 && a.danach.length && a.klemmt.length))
  pruefe('jeder Schritt hat Titel, Text und ein Bild',
    alle.every(a => a.schritte.every(s => s.titel && s.text && s.bild)))
  pruefe('nur die beiden bekannten Kategorien',
    alle.every(a => ['Baustelle', 'Protokolle'].includes(a.kategorie)),
    alle.map(a => a.kategorie).join(', '))
  pruefe('anleitung() findet jede', alle.every(a => anleitung(a.id) === a))
  gleich('anleitung() erfindet nichts', anleitung('anleitung:gibtsnicht'), null)

  // ── Jede Anleitung hat eine Darstellung ─────────────────────────────────
  //
  // Ein Schritt ohne Schirm waere eine leere Flaeche neben dem Text. Die
  // Schirme stehen als Schluessel im Spieler; hier wird nachgesehen, dass es
  // zu jedem `bild` einen gibt.
  console.log('\nDarstellung')
  const bilder = [...new Set(alle.flatMap(a => a.schritte.map(s => s.bild)))]
  for (const b of bilder) {
    pruefe(`Schirm vorhanden: ${b}`, new RegExp(`^\\s{2}${b}:\\s*\\(\\)`, 'm').test(spieler))
  }
  pruefe('kein Schirm doppelt vergeben',
    bilder.length === alle.flatMap(a => a.schritte.map(s => s.bild)).length,
    'ein Bild wird von zwei Schritten benutzt')

  // ── Die Verbindung zum Assistenten ──────────────────────────────────────
  //
  // Das ist der eigentliche Zweck dieser Pruefung.
  console.log('\nÜbereinstimmung mit dem Handbuch (und damit dem Assistenten)')
  pruefe('das Handbuch ist zerlegbar', abschnitte.length > 50, `${abschnitte.length} Abschnitte`)

  for (const a of alle) {
    pruefe(`${a.id}: nennt Handbuchabschnitte`, a.handbuch?.length > 0)
    for (const t of a.handbuch || []) {
      pruefe(`  Abschnitt gibt es: „${t}"`, titelMenge.has(t))
    }
  }

  for (const a of alle) {
    for (const k of a.knoepfe || []) {
      // Im Text der Anleitung - sonst ist die Angabe tote Deko.
      const imText = flach(JSON.stringify(a.schritte) + JSON.stringify(a.klemmt) + JSON.stringify(a.danach))
      pruefe(`  „${k}" kommt in ${a.id} vor`, imText.includes(flach(k)))
      // Im Handbuch - sonst antwortet der Assistent mit einem anderen Namen.
      pruefe(`  „${k}" steht im Handbuch`, handbuchFlach.includes(flach(k)))
      // In der Oberflaeche - sonst heisst der Knopf in Wahrheit anders.
      pruefe(`  „${k}" steht im Quelltext`, quelltext.includes(flach(k)))
    }
  }

  // ── Das Handbuch kennt die Lernumgebung ─────────────────────────────────
  //
  // Fragt jemand den Assistenten „was steht in der Lernumgebung?", kommt die
  // Antwort aus diesem einen Abschnitt. Steht dort nur „Schulungsvideos",
  // verschweigt er die Anleitungen.
  console.log('\nDas Handbuch kennt die Lernumgebung')
  const lernAbschnitt = abschnitte.find(x => x.titel === 'Learning-Plattform')
  pruefe('Abschnitt „Learning-Plattform" vorhanden', !!lernAbschnitt)
  if (lernAbschnitt) {
    const t = flach(lernAbschnitt.text)
    for (const m of MITGELIEFERT) {
      pruefe(`  nennt „${m.titel}"`, t.includes(flach(m.titel)))
    }
    pruefe('  sagt, dass Anleitungen mitgeliefert sind',
      t.includes('mitgeliefert') || t.includes('gehoeren zum programm') || t.includes('gehören zum programm'))
    pruefe('  nennt „Hinweis verschicken"', t.includes(flach('Hinweis verschicken')))
  }

  // ── Der Assistent findet die Abschnitte auch wirklich ───────────────────
  //
  // Dass ein Abschnitt im Handbuch steht, heißt noch nicht, dass der Assistent
  // ihn zu einer Frage holt. Hier wird mit derselben Suche gefragt, die der
  // Assistent benutzt, und nachgesehen, welcher Abschnitt herauskommt.
  //
  // Gefunden hat das etwas: Auf „Wie schicke ich einen Hinweis auf ein neues
  // Thema in der Lernumgebung?" gewann „Neues Protokoll anlegen" – mit dem
  // einzigen Wort „neues". Ein Artikelwort in der Überschrift qualifizierte
  // einen Abschnitt allein und wog dabei doppelt. Siehe FUELLWOERTER in
  // server/kontext.js.
  console.log('\nDer Assistent findet die Abschnitte')
  const kontext = require(path.join(wurzel, 'server', 'kontext.js'))
  const leer = { projects: { list: () => [] }, protocols: { list: () => [] },
                 notes: { list: () => [] }, actionItems: { list: () => [] },
                 notebookEntries: { list: () => [] } }
  const alleAbschnitte = kontext._handbuch()
  const holt = (frage) => {
    const system = kontext.bauen({ db: leer, frage, darfProjekt: () => true }).system || ''
    const teil = system.split('# Aus dem Nutzerhandbuch')[1] || ''
    // In der Reihenfolge, in der sie im Kontext stehen – der erste ist der,
    // den die Bewertung vorn sieht.
    return alleAbschnitte
      .filter(x => x.text && teil.includes(x.text.slice(0, 60)))
      .map(x => ({ titel: x.titel, pos: teil.indexOf(x.text.slice(0, 60)) }))
      .sort((a, b) => a.pos - b.pos)
      .map(x => x.titel)
  }
  const findet = (frage, titel) =>
    pruefe(`„${frage}" → ${titel}`, holt(frage).includes(titel), `bekommen: ${holt(frage).join(' | ') || 'nichts'}`)

  // Ein Abschnitt, der länger ist als das Budget, wird beim Einsetzen
  // übersprungen – er kann noch so gut passen und kommt trotzdem nie mit.
  // Genau das war bei „Ein fremdes Protokoll einbinden" (4302 Zeichen) der
  // Fall: Es gewann die Bewertung mit Abstand und fiel danach still heraus,
  // der Assistent sagte „weiß ich nicht". Deshalb sind die beiden langen
  // Kapitel in Abschnitte geteilt.
  const zuLang = alleAbschnitte.filter(x => `### ${x.titel}\n${x.text}`.length > kontext.BUDGET_HANDBUCH)
  pruefe('kein Abschnitt ist länger als das Budget', zuLang.length === 0,
    zuLang.map(x => `${x.titel} (${x.text.length})`).join(', '))

  findet('Welche Anleitungen gibt es in der Lernumgebung?', 'Learning-Plattform')
  findet('Wie schicke ich einen Hinweis auf ein neues Thema in der Lernumgebung?', 'Learning-Plattform')
  findet('Wie hole ich einen Plan aus der Projektablage?', 'Einen Plan aus der Projektablage holen')
  // Excel und PDF sind zwei verschiedene Erzeugnisse. Lange zog die
  // Uebersicht der Anleitungen beide Fragen auf sich, weil ihre Tabelle die
  // Fachwoerter aller Themen wiederholte.
  findet('Wie erzeuge ich eine Excel-Liste der Mängel?', 'Die Mängelliste als Excel-Mappe erzeugen')
  findet('Woher kommt das Logo im Protokoll?', 'Woher das Logo im Dokument kommt')
  findet('Wie ändere ich das Büro-Logo?', 'Woher das Logo im Dokument kommt')
  findet('Zählt die Mängelliste mit, wenn ich in Excel eine Zeile nachtrage?',
         'Die Mängelliste als Excel-Mappe erzeugen')
  findet('Warum steht vorbehalten rot?', 'Die Mängelliste als Excel-Mappe erzeugen')
  findet('Wie erzeuge ich die Mängelliste als PDF?', 'Die Mängelliste als PDF erzeugen (Anlage zur Abnahme)')
  findet('Wie schicke ich eine Mängelanzeige an die Firma?',
         'Mängel: Pläne, Ausschnitte und die Anzeige an die Firma')
  findet('Wie binde ich ein fremdes Protokoll ein?', 'Ein fremdes Protokoll einbinden')
  findet('Was ist eine Protokollkette?', 'Was ist eine Protokollkette?')
  // Die Gegenprobe zur Abdeckungsregel: Zwei getroffene Wörter stehen vor
  // einem einzelnen in der Überschrift – aber die Überschriftensuche selbst
  // bleibt, wer nur „neues" tippt, bekommt weiter die Anlege-Abschnitte.
  pruefe('die Lernumgebung steht vorn, nicht das Anlegen',
    holt('Wie schicke ich einen Hinweis auf ein neues Thema in der Lernumgebung?')[0]
      === 'Learning-Plattform')
  pruefe('„neues" allein holt weiter die Anlege-Abschnitte',
    holt('neues').some(t => t.startsWith('Neues ')), holt('neues').join(' | '))
  pruefe('die üblichen Anlege-Fragen gehen weiter',
    holt('Wie kann ich ein neues Projekt anlegen?').includes('Neues Projekt anlegen')
    && holt('Wie erstelle ich ein Protokoll?').includes('Neues Protokoll anlegen oder erstellen'))

  // ── Die Liste in der Lernumgebung ───────────────────────────────────────
  console.log('\nDie Liste in der Lernumgebung')
  const liste = lernListe([{ id: 'v1', title: 'Ein Video', category: 'Allgemein', hasFile: true }])
  gleich('Anleitungen stehen oben', liste.slice(0, MITGELIEFERT.length).every(x => x.mitgeliefert), true)
  gleich('das Video steht darunter', liste[liste.length - 1].id, 'v1')
  gleich('fuenf Anleitungen insgesamt', MITGELIEFERT.length, 5)
  pruefe('„Die App aufs Handy holen" steht zuerst', MITGELIEFERT[0].id === 'anleitung:handy')
  pruefe('jede Anleitung mit Fenster steht in der Liste',
    alle.every(a => MITGELIEFERT.some(m => m.id === a.id)))
  pruefe('jeder Eintrag hat Titel, Kategorie und Beschreibung',
    liste.every(x => x.title && x.category !== undefined && x.description !== undefined
                     || !x.mitgeliefert))
  gleich('eine Kennung kollidiert nicht mit einem Video',
    liste.filter(x => x.id === 'v1').length, 1)

  // ── Das Blatt zum Ausdrucken ────────────────────────────────────────────
  //
  // Dieselben Schritte wie am Bildschirm. Eine zweite Fassung, die mit der
  // Zeit abweicht, waere schlimmer als gar kein Blatt.
  console.log('\nDas Blatt zum Ausdrucken')
  for (const a of alle) {
    const html = buildAnleitungHtml(a, { betreiber: 'Komplizen' })
    pruefe(`${a.id}: alle Schritte auf dem Blatt`,
      a.schritte.every(s => html.includes(s.titel.replace(/&/g, '&amp;'))))
    pruefe(`${a.id}: Klemmt-Teil auf dem Blatt`,
      a.klemmt.every(k => html.includes(k.frage.replace(/&/g, '&amp;'))))
  }
  const html = buildAnleitungHtml(alle[0], { betreiber: 'Komplizen' })
  pruefe('A4 hochkant', html.includes('size: A4 portrait'))
  pruefe('Betreiber im Fuss', html.includes('Komplizen'))
  gleich('ohne Anleitung kein Blatt', buildAnleitungHtml(null), '')

  // Spitze Klammern aus einem Titel duerfen kein Markup werden.
  const boese = buildAnleitungHtml({
    ...alle[0], titel: '<script>x</script>', einleitung: 'a & b',
  })
  pruefe('Titel wird entschaerft', boese.includes('&lt;script&gt;') && !boese.includes('<script>x'))
  pruefe('Kaufmanns-Und wird entschaerft', boese.includes('a &amp; b'))

  console.log(`\n${gruen} gruen, ${rot} rot`)
  process.exit(rot ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
