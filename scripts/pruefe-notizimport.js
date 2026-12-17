// ── Prüfung: Mitschrift und fremdes Protokoll in eine Notiz einlesen ────────
//
//   node scripts/pruefe-notizimport.js
//
// Geprüft wird vor allem, was NICHT passieren darf:
//   - vorhandener Inhalt wird nie überschrieben
//   - ein fremdes Protokoll wird nie als eigene Feststellung dargestellt
//   - Text aus dem Dokument landet nie als HTML in der Notiz
//   - Aufgabennummern laufen weiter, statt bei 1 wieder anzufangen

import { readFileSync } from 'fs'
import { createRequire } from 'module'
import { fileURLToPath } from 'url'
import path from 'path'
import {
  escapeHtml, datumDeutsch, punkteNormalisieren, herkunftHtml,
  absatzHtml, aufgabeAus, notizErgaenzen, vorauswahl,
} from '../src/notizImport.js'

let gruen = 0, rot = 0
const ok = (bed, text) => {
  if (bed) { gruen++ }
  else { rot++; console.log('  NICHT ERFUELLT: ' + text) }
}

const notiz = (zusatz = {}) => ({
  id: 'n1', content: '', actionItems: [], ...zusatz,
})

console.log('\n── Form der Punkte ──')
{
  const mit = punkteNormalisieren([
    { thema: 'Fassade', besprochen: 'Der Farbton wurde gezeigt.', ergebnis: 'Freigegeben.', art: 'feststellung' },
    { thema: 'Muster', besprochen: '', ergebnis: '', art: 'massnahme', zustaendig: 'P. Meier', frist: '2026-12-20' },
    { thema: '', besprochen: '', ergebnis: '', art: 'feststellung' },
  ], 'mitschrift')
  ok(mit.length === 2, 'ein Punkt ohne Thema und ohne Text faellt weg')
  ok(mit[0].text === 'Der Farbton wurde gezeigt. Freigegeben.',
     'besprochen und ergebnis werden ein Absatz')
  ok(mit[1].art === 'massnahme' && mit[1].zustaendig === 'P. Meier' && mit[1].frist === '2026-12-20',
     'Zustaendiger und Frist bleiben erhalten')

  const fremd = punkteNormalisieren([
    { nummer: '4.2', thema: 'Lüftungszentrale', text: 'Standort geklärt.', art: 'feststellung' },
  ], 'fremdprotokoll')
  ok(fremd[0].nummer === '4.2', 'die fremde Nummer bleibt stehen')
  ok(fremd[0].text === 'Standort geklärt.', 'der Text des fremden Punktes kommt aus "text"')

  // Die beiden Routen benennen die Massnahme verschieden. Beim Durchlauf im
  // Browser fiel auf, dass eine Massnahme aus dem fremden Protokoll als
  // Fliesstext vorgeschlagen wurde, weil nur `art` gelesen wurde.
  const fremdM = punkteNormalisieren([
    { nummer: '4.3', thema: 'Brandschotts', text: 'Nachweise vorlegen.', massnahme: true },
  ], 'fremdprotokoll')
  ok(fremdM[0].art === 'massnahme',
     'das Feld "massnahme" des fremden Protokolls wird als Massnahme erkannt')
  ok(vorauswahl(fremdM).get(0) === 'aufgabe',
     'und sie ist dann als Aufgabe vorgeschlagen, nicht als Fliesstext')

  // Eine unbekannte Art darf nie stillschweigend zur Maßnahme werden.
  const art = punkteNormalisieren([{ thema: 'X', besprochen: 'y', art: 'irgendwas' }], 'mitschrift')
  ok(art[0].art === 'feststellung', 'eine unbekannte Art wird Feststellung, nicht Massnahme')
}

console.log('\n── Datum ──')
{
  ok(datumDeutsch('2026-12-20') === '20.12.2026', 'JJJJ-MM-TT wird TT.MM.JJJJ')
  ok(datumDeutsch('nächste Woche') === 'nächste Woche', 'was kein Datum ist, bleibt unveraendert')
  ok(datumDeutsch('') === '', 'leer bleibt leer')
}

console.log('\n── Herkunft ──')
{
  const f = herkunftHtml({
    quelle: 'fremdprotokoll',
    kopf: { bezeichnung: 'Protokoll der TGA-Besprechung', nummer: '12', datum: '2026-12-02', verfasser: 'A. Meyer' },
    heute: '2026-12-17',
  })
  ok(f.includes('keine eigene Feststellung'),
     'beim fremden Protokoll steht, dass es keine eigene Feststellung ist')
  ok(f.includes('Protokoll der TGA-Besprechung') && f.includes('Nr. 12') && f.includes('02.12.2026'),
     'Bezeichnung, Nummer und Datum stehen in der Herkunft')
  ok(f.includes('A. Meyer'), 'der Verfasser steht in der Herkunft')
  ok(f.includes('17.12.2026'), 'das Datum des Einlesens steht dabei')

  const m = herkunftHtml({ quelle: 'mitschrift', dateiName: 'Besprechung.vtt', heute: '2026-12-17' })
  ok(m.includes('Mitschrift'), 'bei der Mitschrift steht, woher sie kommt')
  ok(m.includes('Besprechung.vtt'), 'der Dateiname steht dabei')
  ok(!m.includes('keine eigene Feststellung'),
     'der Satz ueber den Dritten steht NICHT bei der eigenen Mitschrift')

  // Die Kopfzeile eines echten Dokuments enthaelt die Nummer oft schon in der
  // Bezeichnung. Beim Durchlauf stand da "... Nr. 12, Nr. 12 vom 02.12.2026".
  const zeile = (kopf) => herkunftHtml({ quelle: 'fremdprotokoll', kopf, heute: '2026-12-17' })
    .match(/<strong>(.*?)<\/strong>/)[1]
  ok(zeile({ bezeichnung: 'Protokoll der TGA-Besprechung Nr. 12', nummer: '12', datum: '2026-12-02' })
     === 'Aus: Protokoll der TGA-Besprechung Nr. 12 vom 02.12.2026',
     'eine Nummer, die schon in der Bezeichnung steht, kommt nicht doppelt')
  ok(zeile({ bezeichnung: 'Protokoll der TGA-Besprechung', nummer: '12', datum: '2026-12-02' })
     === 'Aus: Protokoll der TGA-Besprechung, Nr. 12 vom 02.12.2026',
     'sonst steht die Nummer hinter einem Komma')
  ok(zeile({ bezeichnung: 'Protokoll der TGA-Besprechung', datum: '2026-12-02' })
     === 'Aus: Protokoll der TGA-Besprechung vom 02.12.2026',
     'ohne Nummer steht das Datum ohne Komma dahinter')
  ok(zeile({ bezeichnung: 'Protokoll 2026', nummer: '2', datum: '' }) === 'Aus: Protokoll 2026, Nr. 2',
     'eine Ziffer mitten in einer Jahreszahl gilt nicht als dieselbe Nummer')

  // Ohne Kopfdaten darf nichts erfunden werden.
  const leer = herkunftHtml({ quelle: 'fremdprotokoll', kopf: {}, heute: '2026-12-17' })
  ok(leer.includes('Protokoll eines anderen Büros') && !leer.includes('Nr. '),
     'ohne Nummer steht keine erfundene Nummer da')
}

console.log('\n── Nichts wird zu HTML ──')
{
  ok(escapeHtml('<b>x</b> & "y"') === '&lt;b&gt;x&lt;/b&gt; &amp; &quot;y&quot;',
     'spitze Klammern, Kaufmanns-Und und Anfuehrungszeichen werden entschaerft')

  const a = absatzHtml({ nummer: '', thema: '<script>alert(1)</script>', text: 'a & b', zustaendig: '', frist: '' })
  ok(!a.includes('<script'), 'ein Skript aus dem Dokument landet nicht als Skript in der Notiz')
  ok(a.includes('&lt;script&gt;'), 'es steht stattdessen als Text da')
  ok(a.includes('a &amp; b'), 'das Kaufmanns-Und im Text wird entschaerft')

  const h = herkunftHtml({ quelle: 'fremdprotokoll', kopf: { bezeichnung: '<i>Büro</i>' }, heute: '2026-12-17' })
  ok(!h.includes('<i>'), 'auch die Kopfdaten werden entschaerft')
}

console.log('\n── Absatz ──')
{
  const a = absatzHtml({ nummer: '4.2', thema: 'Lüftung', text: 'Standort geklärt.', zustaendig: 'Meier', frist: '2026-12-20' })
  ok(a.startsWith('<p>') && a.endsWith('</p>'), 'ein Punkt ist ein Absatz')
  ok(a.includes('<strong>4.2 Lüftung</strong>'), 'Nummer und Thema stehen fett voran')
  ok(a.includes('Zuständig: Meier') && a.includes('Frist: 20.12.2026'),
     'Zustaendiger und Frist stehen dabei, das Datum deutsch')

  const ohne = absatzHtml({ nummer: '', thema: 'Nur Thema', text: '', zustaendig: '', frist: '' })
  ok(!ohne.includes('<br>'), 'ohne Text und Zusatz entsteht keine leere Zeile')
}

console.log('\n── Aufgabe ──')
{
  const t = aufgabeAus({ thema: 'Muster', text: 'Muster vorlegen.', zustaendig: 'P. Meier', frist: '2026-12-20' }, 3)
  ok(t.no === 3, 'die Nummer wird uebernommen')
  ok(t.topic === 'Muster' && t.description === 'Muster vorlegen.', 'Thema und Text werden Stichwort und Beschreibung')
  ok(t.responsible === 'P. Meier' && t.deadline === '2026-12-20', 'Zustaendiger und Frist stehen in der Aufgabe')
  ok(t.status === 'offen', 'eine eingelesene Aufgabe ist offen')
  ok(t.protocolRef === null, 'sie haengt an keinem Protokoll')
  ok(typeof t.id === 'string' && t.id.length > 0, 'sie hat eine eigene Kennung')

  const leer = aufgabeAus({ thema: 'Nur Thema', text: '' }, 1)
  ok(leer.description === 'Nur Thema', 'ohne Text traegt das Thema die Beschreibung')
}

console.log('\n── Vorauswahl ──')
{
  const punkte = punkteNormalisieren([
    { thema: 'A', besprochen: 'x', art: 'feststellung' },
    { thema: 'B', besprochen: 'y', art: 'massnahme' },
  ], 'mitschrift')
  const v = vorauswahl(punkte)
  ok(v.get(0) === 'inhalt', 'eine Feststellung geht in den Inhalt')
  ok(v.get(1) === 'aufgabe', 'eine Massnahme wird eine Aufgabe')
}

console.log('\n── Übernehmen ──')
{
  const punkte = punkteNormalisieren([
    { thema: 'Fassade', besprochen: 'Farbton gezeigt.', art: 'feststellung' },
    { thema: 'Muster', besprochen: 'Muster vorlegen.', art: 'massnahme', zustaendig: 'Meier', frist: '2026-12-20' },
    { thema: 'Geplauder', besprochen: 'Kaffee.', art: 'feststellung' },
  ], 'mitschrift')

  const n = notiz({
    content: '<p>Vorhandener Text.</p>',
    actionItems: [{ id: 'a1', no: 1, topic: 'Alt', description: 'Alte Aufgabe' },
                  { id: 'a2', no: 2, topic: 'Alt 2', description: 'Noch eine' }],
  })
  const ziele = new Map([[0, 'inhalt'], [1, 'aufgabe'], [2, 'nichts']])
  const patch = notizErgaenzen({ note: n, punkte, ziele, quelle: 'mitschrift', dateiName: 'B.vtt', heute: '2026-12-17' })

  ok(patch !== null, 'es kommt eine Aenderung zurueck')
  ok(patch.content.startsWith('<p>Vorhandener Text.</p>'),
     'der vorhandene Inhalt steht unveraendert am Anfang')
  ok(patch.content.includes('Fassade'), 'die gewaehlte Feststellung steht im Inhalt')
  ok(!patch.content.includes('Geplauder'), 'was weggelassen wurde, steht nirgends')
  ok(!patch.content.includes('Muster vorlegen'), 'die Massnahme steht nicht doppelt im Inhalt')
  ok(patch.actionItems.length === 3, 'die alten Aufgaben bleiben, eine kommt dazu')
  ok(patch.actionItems[2].no === 3, 'die neue Aufgabe zaehlt weiter, statt bei 1 anzufangen')
  ok(patch.actionItems[0].id === 'a1' && patch.actionItems[1].id === 'a2',
     'die alten Aufgaben bleiben unveraendert')
  ok(patch.zahlInhalt === 1 && patch.zahlAufgaben === 1, 'die Zaehlung stimmt')

  // Die Herkunft steht auch dann da, wenn nur Aufgaben uebernommen werden.
  const nurAufgabe = notizErgaenzen({
    note: notiz(), punkte, ziele: new Map([[1, 'aufgabe']]),
    quelle: 'fremdprotokoll', kopf: { bezeichnung: 'TGA-Protokoll', nummer: '12' }, heute: '2026-12-17',
  })
  ok(nurAufgabe.content.includes('keine eigene Feststellung'),
     'auch wenn nur Aufgaben kommen, steht die Herkunft in der Notiz')
  ok(nurAufgabe.zahlInhalt === 0 && nurAufgabe.zahlAufgaben === 1, 'nur die Aufgabe wird gezaehlt')

  // Nichts gewaehlt -> nichts aendern.
  ok(notizErgaenzen({ note: n, punkte, ziele: new Map([[0, 'nichts']]), quelle: 'mitschrift' }) === null,
     'ohne Auswahl wird nichts geaendert')
  ok(notizErgaenzen({ note: n, punkte: [], ziele: new Map(), quelle: 'mitschrift' }) === null,
     'ohne Punkte wird nichts geaendert')

  // Leere Notiz: kein fuehrender Leerraum.
  const leer = notizErgaenzen({ note: notiz(), punkte, ziele: new Map([[0, 'inhalt']]),
                                quelle: 'mitschrift', heute: '2026-12-17' })
  ok(leer.content.startsWith('<p>'), 'in eine leere Notiz kommt kein fuehrender Leerraum')

  // Zweimal einlesen haengt zweimal an, ohne das erste zu verlieren.
  const zweimal = notizErgaenzen({
    note: { ...n, content: patch.content, actionItems: patch.actionItems },
    punkte, ziele: new Map([[2, 'inhalt']]), quelle: 'mitschrift', heute: '2026-12-18',
  })
  ok(zweimal.content.includes('Fassade') && zweimal.content.includes('Geplauder'),
     'beim zweiten Einlesen bleibt das erste stehen')
  ok((zweimal.content.match(/Aus der Mitschrift/g) || []).length === 2,
     'jedes Einlesen bekommt seine eigene Herkunftszeile')
}

console.log('\n── Oberfläche und Handbuch ──')
{
  const quelle = readFileSync(new URL('../src/components/NotizImportModal.jsx', import.meta.url), 'utf8')
  ok(quelle.includes("'/api/termine/mitschrift'"), 'die Mitschrift geht an die vorhandene Route')
  ok(quelle.includes("'/api/fremdprotokoll/lesen'"), 'das fremde Protokoll geht an die vorhandene Route')
  ok(quelle.includes('Scan'), 'ein eingescanntes PDF wird gemeldet')
  ok(/docx\?\$\/i/.test(quelle) || quelle.includes('Word-Dateien'), 'Word wird abgefangen und erklaert')

  const liste = readFileSync(new URL('../src/components/NotesList.jsx', import.meta.url), 'utf8')
  ok(liste.includes('NotizImportModal'), 'der Dialog ist in der Notiz verdrahtet')
  ok(liste.includes('notizErgaenzen'), 'die Uebernahme laeuft ueber die geprueften Funktionen')
  ok(liste.includes('Einlesen'), 'der Knopf heisst "Einlesen"')

  const handbuch = readFileSync(new URL('../server/handbuch.md', import.meta.url), 'utf8')
  ok(handbuch.includes('Eine Mitschrift in die Notiz einlesen'),
     'das Handbuch kennt den Abschnitt (sonst sagt der KI-Assistent, es gehe nicht)')
  ok(/Einlesen/.test(handbuch), 'die Knopfbeschriftung steht im Handbuch')
}

console.log('\n── Der Assistent findet den richtigen Abschnitt ──')
{
  // Dass der Abschnitt im Handbuch steht, heisst nicht, dass der Assistent ihn
  // zur richtigen Frage holt. Gefunden hat das hier etwas: Die erste Fassung
  // der Ueberschrift hiess „In die Notiz einlesen: Mitschrift oder fremdes
  // Protokoll" -- und gewann damit die Frage „Wie binde ich ein fremdes
  // Protokoll ein?" gegen das Kapitel ueber das Protokoll. Wer fragt, wie er
  // ein fremdes Protokoll einbindet, meint das Protokoll und nicht die Notiz.
  const require2 = createRequire(import.meta.url)
  const wurzel = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
  const kontext = require2(path.join(wurzel, 'server', 'kontext.js'))
  const leer = { projects: { list: () => [] }, protocols: { list: () => [] },
                 notes: { list: () => [] }, actionItems: { list: () => [] },
                 notebookEntries: { list: () => [] } }
  const alle = kontext._handbuch()
  const holt = (frage) => {
    const system = kontext.bauen({ db: leer, frage, darfProjekt: () => true }).system || ''
    const teil = system.split('# Aus dem Nutzerhandbuch')[1] || ''
    return alle
      .filter(x => x.text && teil.includes(x.text.slice(0, 60)))
      .map(x => ({ titel: x.titel, pos: teil.indexOf(x.text.slice(0, 60)) }))
      .sort((a, b) => a.pos - b.pos)
      .map(x => x.titel)
  }
  const erster = (frage, titel) => {
    const got = holt(frage)
    ok(got[0] === titel, `„${frage}" soll „${titel}" holen, bekommen: ${got.join(' | ') || 'nichts'}`)
  }

  erster('Wie lese ich eine Mitschrift in eine Notiz ein?', 'Eine Mitschrift in die Notiz einlesen')
  erster('Kann ich ein fremdes Protokoll in eine Notiz einlesen?', 'Eine Mitschrift in die Notiz einlesen')
  // Und die beiden, die der neue Abschnitt NICHT wegnehmen darf:
  erster('Wie binde ich ein fremdes Protokoll ein?', 'Ein fremdes Protokoll einbinden')
  erster('Wie kommt das Teams-Transkript ins Protokoll?',
         'Mitschrift einlesen: aus dem Teams-Transkript werden Punkte')

  // Und der Abschnitt darf nicht so lang werden, dass er beim Einsetzen
  // uebersprungen wird (BUDGET_HANDBUCH, siehe pruefe-lernen.js).
  const meiner = alle.find(x => x.titel === 'Eine Mitschrift in die Notiz einlesen')
  ok(!!meiner, 'der Abschnitt wird beim Zerlegen gefunden')
  ok(meiner && `### ${meiner.titel}\n${meiner.text}`.length <= kontext.BUDGET_HANDBUCH,
     'der Abschnitt passt ins Budget des Assistenten')
}

console.log(`\n${gruen} gruen, ${rot} rot\n`)
process.exit(rot ? 1 : 0)
