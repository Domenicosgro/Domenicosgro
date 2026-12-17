// Prüft: mehrere Zuständige mit je eigener Frist.
//
// Der Kern ist der Spiegel. Die Liste `zustaendige` ist die Wahrheit, aber
// `responsible` und `deadline` werden mitgeschrieben, weil rund zwanzig
// Stellen sie lesen: Ausdruck, PDF, Word, E-Mail, Freimeldung, Suche, der
// Kontext des KI-Assistenten. Laufen die drei Felder auseinander, zeigt die
// Oberfläche etwas anderes als der Ausdruck, und das fällt erst beim Kunden
// auf. Deshalb prüft diese Reihe vor allem, dass sie zusammenbleiben.
//
//   node scripts/pruefe-zustaendige.js

import {
  TRENNER, namenAusText, namenZuText, zustaendigeAus, alleErledigt,
  massgeblicheFrist, spiegel, namenVon, trifftName, eintragFuer, fristFuer,
  offenFuer, istUeberfaellig, istUeberfaelligFuer, zeilenFuerDruck,
  gemeinsameFrist, fristAngabe,
} from '../src/zustaendige.js'
import { emptyActionItem, emptyNoteTask } from '../src/utils.js'
import fs from 'node:fs'

let gruen = 0, rot = 0
const ok = (name, bedingung, zusatz = '') => {
  if (bedingung) { gruen++; return }
  rot++
  console.log(`  ROT  ${name}${zusatz ? ' — ' + zusatz : ''}`)
}
const gleich = (name, ist, soll) =>
  ok(name, JSON.stringify(ist) === JSON.stringify(soll), `ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`)

const HEUTE = '2026-12-17'

// ── 1. Die alten Felder bleiben lesbar ──────────────────────────────────────
console.log('\n1. Der Spiegel auf responsible und deadline')
{
  const p = spiegel([
    { name: 'P. Meier (Rohbau GmbH)', frist: '2026-12-20' },
    { name: 'S. Schulz', frist: '2027-01-15' },
  ])
  gleich('responsible trägt beide Namen', p.responsible, 'P. Meier (Rohbau GmbH) · S. Schulz')
  gleich('deadline ist die früheste', p.deadline, '2026-12-20')
  ok('die Liste bleibt erhalten', p.zustaendige.length === 2)
  ok('der Trenner ist derselbe wie bei Notizen', TRENNER === ' · ')

  // Die späteste zu nehmen wäre falsch: dann wäre die Maßnahme nicht
  // überfällig, obwohl Meier längst über der Zeit ist.
  gleich('nicht die späteste', p.deadline === '2027-01-15' ? 'spaeteste' : 'frueheste', 'frueheste')
}
{
  const p = spiegel([{ name: '  A. Weber  ', frist: ' 2026-12-20 ', erledigtAm: '' }])
  gleich('Leerzeichen fallen weg', p.responsible, 'A. Weber')
  gleich('auch beim Datum', p.zustaendige[0].frist, '2026-12-20')
}
{
  const p = spiegel([{ name: '', frist: '2026-12-20' }, { name: 'B. Kurz' }])
  gleich('namenlose Einträge fallen heraus', p.responsible, 'B. Kurz')
  ok('und auch aus der Liste', p.zustaendige.length === 1)
}
{
  const p = spiegel([])
  gleich('leere Liste: responsible leer', p.responsible, '')
  gleich('leere Liste: deadline leer', p.deadline, '')
}

// ── 2. Altbestand zieht nicht um ────────────────────────────────────────────
console.log('\n2. Alte Maßnahmen ohne Liste')
{
  const alt = { responsible: 'P. Meier', deadline: '2026-12-20', status: 'offen' }
  const liste = zustaendigeAus(alt)
  ok('ein Zuständiger wird hergeleitet', liste.length === 1)
  gleich('mit seinem Namen', liste[0].name, 'P. Meier')
  gleich('und der gemeinsamen Frist', liste[0].frist, '2026-12-20')
  gleich('nicht abgehakt', liste[0].erledigtAm, '')
}
{
  // Notizpunkte tragen seit jeher mehrere Namen in einem Text.
  const alt = { responsible: 'P. Meier · S. Schulz · A. Weber', deadline: '2026-12-20' }
  const liste = zustaendigeAus(alt)
  gleich('drei Namen aus dem Text', liste.map(z => z.name),
    ['P. Meier', 'S. Schulz', 'A. Weber'])
  ok('alle erben dieselbe Frist', liste.every(z => z.frist === '2026-12-20'))
}
{
  const leer = { responsible: '', deadline: '' }
  gleich('ohne Namen keine Zuständigen', zustaendigeAus(leer), [])
  gleich('auch ohne das Feld', zustaendigeAus({}), [])
  gleich('und bei null', zustaendigeAus(null), [])
}
{
  // Eine leere Liste darf die alten Felder nicht verdecken.
  const gemischt = { zustaendige: [], responsible: 'P. Meier', deadline: '2026-12-20' }
  gleich('leere Liste fällt auf die alten Felder zurück',
    zustaendigeAus(gemischt).map(z => z.name), ['P. Meier'])
}

// ── 3. Die maßgebliche Frist ────────────────────────────────────────────────
console.log('\n3. Die maßgebliche Frist')
{
  const liste = [
    { name: 'A', frist: '2027-01-15', erledigtAm: '' },
    { name: 'B', frist: '2026-12-20', erledigtAm: '' },
  ]
  gleich('die früheste der offenen', massgeblicheFrist(liste), '2026-12-20')
}
{
  const liste = [
    { name: 'A', frist: '2027-01-15', erledigtAm: '' },
    { name: 'B', frist: '2026-12-20', erledigtAm: '2026-12-18' },
  ]
  gleich('ein Abgehakter zählt nicht mehr mit', massgeblicheFrist(liste), '2027-01-15')
}
{
  const liste = [
    { name: 'A', frist: '2027-01-15', erledigtAm: '2027-01-10' },
    { name: 'B', frist: '2026-12-20', erledigtAm: '2026-12-18' },
  ]
  gleich('alle abgehakt: die späteste', massgeblicheFrist(liste), '2027-01-15')
  ok('alleErledigt erkennt das', alleErledigt(liste))
}
{
  gleich('ohne Fristen leer', massgeblicheFrist([{ name: 'A', frist: '', erledigtAm: '' }]), '')
  ok('leere Liste ist nicht "alle erledigt"', alleErledigt([]) === false)
}
{
  // Nur einer hat eine Frist.
  const liste = [{ name: 'A', frist: '', erledigtAm: '' }, { name: 'B', frist: '2026-12-20', erledigtAm: '' }]
  gleich('die einzige vorhandene Frist', massgeblicheFrist(liste), '2026-12-20')
}

// ── 4. Überfällig ───────────────────────────────────────────────────────────
console.log('\n4. Überfällig')
{
  const a = {
    status: 'offen',
    zustaendige: [{ name: 'A', frist: '2026-12-10', erledigtAm: '' },
                  { name: 'B', frist: '2027-01-15', erledigtAm: '' }],
    responsible: 'A · B', deadline: '2026-12-10',
  }
  ok('überfällig, sobald einer über der Zeit ist', istUeberfaellig(a, HEUTE))
  ok('für A überfällig', istUeberfaelligFuer(a, 'A', HEUTE))
  ok('für B nicht', !istUeberfaelligFuer(a, 'B', HEUTE))
}
{
  // DER Fall, für den es den Haken je Person gibt.
  const a = {
    status: 'offen',
    zustaendige: [{ name: 'A', frist: '2026-12-10', erledigtAm: '2026-12-09' },
                  { name: 'B', frist: '2027-01-15', erledigtAm: '' }],
    responsible: 'A · B', deadline: '2027-01-15',
  }
  ok('nicht mehr überfällig, wenn A geliefert hat', !istUeberfaellig(a, HEUTE))
  ok('und für A selbst auch nicht', !istUeberfaelligFuer(a, 'A', HEUTE))
}
{
  const a = {
    status: 'offen',
    zustaendige: [{ name: 'A', frist: '2026-12-10', erledigtAm: '2026-12-09' },
                  { name: 'B', frist: '2026-12-11', erledigtAm: '2026-12-12' }],
  }
  ok('alle abgehakt: nie überfällig', !istUeberfaellig(a, HEUTE))
}
{
  const a = { status: 'erledigt', responsible: 'A', deadline: '2026-01-01' }
  ok('erledigte Maßnahme ist nie überfällig', !istUeberfaellig(a, HEUTE))
}
{
  const a = { status: 'offen', responsible: 'A', deadline: '' }
  ok('ohne Frist nicht überfällig', !istUeberfaellig(a, HEUTE))
  const b = { status: 'offen', responsible: 'A', deadline: '2026-12-10' }
  ok('Altbestand bleibt überfällig', istUeberfaellig(b, HEUTE))
  const c = { status: 'offen', responsible: 'A', deadline: HEUTE }
  ok('heute fällig ist noch nicht überfällig', !istUeberfaellig(c, HEUTE))
}
ok('null bricht nicht', istUeberfaellig(null, HEUTE) === false)

// ── 5. Eine Person herausgreifen ────────────────────────────────────────────
console.log('\n5. Eine Person herausgreifen')
{
  const a = {
    zustaendige: [{ name: 'P. Meier', frist: '2026-12-20', erledigtAm: '' },
                  { name: 'S. Schulz', frist: '2027-01-15', erledigtAm: '2027-01-02' }],
    responsible: 'P. Meier · S. Schulz', deadline: '2026-12-20',
  }
  ok('Meier ist zuständig', trifftName(a, 'P. Meier'))
  ok('Schulz auch', trifftName(a, 'S. Schulz'))
  ok('Groß- und Kleinschreibung zählt nicht', trifftName(a, 'p. meier'))
  ok('Leerzeichen auch nicht', trifftName(a, '  P. Meier '))
  ok('ein Fremder nicht', !trifftName(a, 'A. Weber'))
  ok('ein leerer Name trifft nie', !trifftName(a, ''))
  // Wäre hier auf den ganzen Text verglichen worden, fände man keinen von
  // beiden -- und die Freimeldeseite bliebe leer.
  ok('nicht der ganze Feldinhalt', !trifftName(a, 'P. Meier · S. Schulz'))

  gleich('Meier hat seine eigene Frist', fristFuer(a, 'P. Meier'), '2026-12-20')
  gleich('Schulz seine', fristFuer(a, 'S. Schulz'), '2027-01-15')
  ok('für Meier steht noch etwas aus', offenFuer(a, 'P. Meier'))
  ok('für Schulz nicht mehr', !offenFuer(a, 'S. Schulz'))
  ok('ein Fremder hat nichts offen', !offenFuer(a, 'A. Weber'))
  ok('eintragFuer liefert null für Fremde', eintragFuer(a, 'A. Weber') === null)
}
{
  // Altbestand: ein Name, die gemeinsame Frist.
  const alt = { responsible: 'P. Meier', deadline: '2026-12-20' }
  gleich('auch ohne Liste die richtige Frist', fristFuer(alt, 'P. Meier'), '2026-12-20')
  ok('und offen', offenFuer(alt, 'P. Meier'))
  gleich('ein Fremder bekommt die Frist der Maßnahme', fristFuer(alt, 'X'), '2026-12-20')
}
{
  gleich('Namen zerlegen', namenAusText('A · B ·  C '), ['A', 'B', 'C'])
  gleich('leerer Text ergibt nichts', namenAusText(''), [])
  gleich('Namen verbinden', namenZuText(['A', 'B']), 'A · B')
  gleich('hin und zurück', namenAusText(namenZuText(['P. Meier', 'S. Schulz'])),
    ['P. Meier', 'S. Schulz'])
}

// ── 6. Ausdruck: Namen und Fristen laufen nebeneinander ─────────────────────
console.log('\n6. Ausdruck')
const de = (d) => d.split('-').reverse().join('.')
{
  const a = {
    zustaendige: [{ name: 'P. Meier', frist: '2026-12-20', erledigtAm: '' },
                  { name: 'S. Schulz', frist: '2027-01-15', erledigtAm: '2027-01-02' }],
  }
  const z = zeilenFuerDruck(a, de)
  gleich('je Person eine Zeile', z.map(x => x.name), ['P. Meier', 'S. Schulz'])
  gleich('mit der eigenen Frist', z.map(x => x.frist), ['20.12.2026', '15.01.2027'])
  ok('der Abgehakte ist markiert', z[1].erledigt === true && z[0].erledigt === false)
  gleich('keine gemeinsame Frist', gemeinsameFrist(a, de), '')
}
{
  // Dieselbe Frist gehört einmal in die Spalte, nicht dreimal untereinander.
  const a = {
    zustaendige: [{ name: 'A', frist: '2026-12-20', erledigtAm: '' },
                  { name: 'B', frist: '2026-12-20', erledigtAm: '' }],
  }
  const z = zeilenFuerDruck(a, de)
  gleich('bei gleicher Frist bleibt die Spalte leer', z.map(x => x.frist), ['', ''])
  gleich('und steht einmal oben', gemeinsameFrist(a, de), '20.12.2026')
}
{
  // Eine Person: genau wie vorher, ein Name und ein Datum.
  const a = { responsible: 'P. Meier', deadline: '2026-12-20' }
  const z = zeilenFuerDruck(a, de)
  gleich('eine Zeile', z.length, 1)
  gleich('mit Datum in ihrer Zeile', z[0].frist, '20.12.2026')
  gleich('und keine gemeinsame Angabe', gemeinsameFrist(a, de), '')
}
{
  gleich('ohne Zuständige keine Zeilen', zeilenFuerDruck({}, de), [])
}

// ── 6b. Die Fristangabe im Fließtext ────────────────────────────────────────
console.log('\n6b. Fristangabe im Protokoll-PDF')
{
  const verschieden = {
    zustaendige: [{ name: 'P. Meier', frist: '2026-12-20', erledigtAm: '' },
                  { name: 'S. Schulz', frist: '2027-01-15', erledigtAm: '2026-12-17' }],
    deadline: '2026-12-20',
  }
  gleich('beide Termine werden genannt', fristAngabe(verschieden, de),
    'Fristen: P. Meier 20.12.2026 · S. Schulz 15.01.2027 \u2713')

  const gleiche = {
    zustaendige: [{ name: 'A', frist: '2026-12-20', erledigtAm: '' },
                  { name: 'B', frist: '2026-12-20', erledigtAm: '' }],
    deadline: '2026-12-20',
  }
  gleich('bei gleichem Termin steht er einmal', fristAngabe(gleiche, de), 'Frist: 20.12.2026')

  gleich('eine Person wie bisher',
    fristAngabe({ responsible: 'C. Lang', deadline: '2026-12-31' }, de), 'Frist: 31.12.2026')
  ok('ohne Frist steht nichts da', fristAngabe({ responsible: 'C. Lang' }, de) === null)
  ok('und auch bei einem leeren Datensatz nicht', fristAngabe({}, de) === null)

  // Nur einer von zweien hat einen Termin: dann ist seiner die Angabe.
  const halb = {
    zustaendige: [{ name: 'A', frist: '', erledigtAm: '' },
                  { name: 'B', frist: '2027-01-15', erledigtAm: '' }],
    deadline: '2027-01-15',
  }
  gleich('der einzige Termin mit Namen', fristAngabe(halb, de), 'Fristen: B 15.01.2027')
}

// ── 7. Die Modelle führen das Feld ──────────────────────────────────────────
console.log('\n7. Die Datenmodelle')
{
  const m = emptyActionItem()
  ok('Maßnahme hat die Liste', Array.isArray(m.zustaendige) && m.zustaendige.length === 0)
  ok('und weiterhin responsible', 'responsible' in m)
  ok('und weiterhin deadline', 'deadline' in m)
  const n = emptyNoteTask()
  ok('Notizpunkt hat die Liste', Array.isArray(n.zustaendige) && n.zustaendige.length === 0)
  ok('und weiterhin responsible', 'responsible' in n)
  ok('und weiterhin deadline', 'deadline' in n)
  // Zwei Aufrufe dürfen sich keine Liste teilen -- sonst landet ein Zuständiger
  // in allen neuen Maßnahmen.
  const a1 = emptyActionItem(), a2 = emptyActionItem()
  a1.zustaendige.push({ name: 'X', frist: '', erledigtAm: '' })
  ok('jede neue Maßnahme bekommt ihre eigene Liste', a2.zustaendige.length === 0)
}

// ── 8. Server und Oberfläche sagen dasselbe ─────────────────────────────────
console.log('\n8. Server und Oberfläche')
{
  const serverTxt = fs.readFileSync(new URL('../server/index.js', import.meta.url), 'utf8')
  ok('matchResponsible vergleicht je Name',
    /function matchResponsible[\s\S]{0,400}split\('\\u00b7'\)/.test(serverTxt))
  ok('die Freimeldeseite nennt die eigene Frist',
    serverTxt.includes('deadline:    fristFuerPerson(a, responsible)'))
  ok('wer abgehakt hat, meldet nicht noch einmal frei',
    serverTxt.includes('if (schonAbgehakt(a, responsible)) continue'))

  // Gegenprobe gegen die Serverfassung: dieselben Fälle, dieselbe Antwort.
  const alsServer = (txt, ziel) => {
    const gesucht = (ziel || '').trim().toLowerCase()
    if (!gesucht) return false
    return String(txt || '').split('\u00b7').map(n => n.trim().toLowerCase())
      .filter(Boolean).includes(gesucht)
  }
  const a = { responsible: 'P. Meier · S. Schulz' }
  ok('beide Fassungen finden Meier',
    alsServer(a.responsible, 'P. Meier') === trifftName(a, 'P. Meier'))
  ok('beide Fassungen finden Schulz',
    alsServer(a.responsible, 'S. Schulz') === trifftName(a, 'S. Schulz'))
  ok('beide lehnen einen Fremden ab',
    alsServer(a.responsible, 'A. Weber') === trifftName(a, 'A. Weber'))
  ok('beide lehnen den ganzen Text ab',
    alsServer(a.responsible, 'P. Meier · S. Schulz') === trifftName(a, 'P. Meier · S. Schulz'))

  const kontextTxt = fs.readFileSync(new URL('../server/kontext.js', import.meta.url), 'utf8')
  ok('der Assistent kennt verschiedene Fristen', kontextTxt.includes('function fristenSatz'))
  const ppdf = fs.readFileSync(new URL('../src/protocolPdf.js', import.meta.url), 'utf8')
  ok('das Protokoll-PDF nimmt die Fristangabe aus dem Modell',
    ppdf.includes("import { fristAngabe } from './zustaendige'") && ppdf.includes('fristAngabe(a, formatDate)'))
  ok('und hat keine eigene zweite Fassung davon', !/function fristAngabe/.test(ppdf))
  ok('und nennt sie je Person', kontextTxt.includes('Fristen '))
}
{
  const feld = fs.readFileSync(new URL('../src/components/ZustaendigeFeld.jsx', import.meta.url), 'utf8')
  ok('der Haken erscheint erst ab zwei Personen', feld.includes('const mehrere = liste.length > 1'))
  ok('die erste Person erbt eine vorhandene Frist',
    feld.includes("liste.length === 0 ? String(item?.deadline || '').trim() : ''"))
  ok('im Ausdruck stehen keine Eingabefelder', feld.includes("className=\"hidden print:block text-xs\""))
  ok('und die Bedienfassung ist dort versteckt', feld.includes('flex flex-col gap-1 print:hidden'))
  ok('ein Name wird nicht zweimal aufgenommen',
    feld.includes('liste.some(z => z.name.toLowerCase() === n.toLowerCase())'))
}
{
  const ai = fs.readFileSync(new URL('../src/components/ActionItems.jsx', import.meta.url), 'utf8')
  ok('die Maßnahmen nutzen das neue Feld', ai.includes('<ZustaendigeFeld'))
  ok('und schreiben alle drei Felder zusammen', ai.includes('const patch = (id, felder) =>'))
  const nt = fs.readFileSync(new URL('../src/components/NoteTasks.jsx', import.meta.url), 'utf8')
  ok('die Notizpunkte auch', nt.includes('<ZustaendigeFeld'))
  ok('PersonenFeld ist dort abgelöst', !nt.includes('<PersonenFeld'))
  const md = fs.readFileSync(new URL('../src/components/MassnahmenDashboard.jsx', import.meta.url), 'utf8')
  ok('das Dashboard gruppiert je Person', md.includes('const paare = []'))
  ok('und filtert je Person', md.includes('!trifftName(item, filterResponsible)'))
}

// ── 9. Das Handbuch sagt es auch ────────────────────────────────────────────
console.log('\n9. Handbuch')
{
  const hb = fs.readFileSync(new URL('../server/handbuch.md', import.meta.url), 'utf8')
  ok('es gibt einen Abschnitt dazu', hb.includes('### Mehrere Zuständige mit eigenen Fristen'))
  ok('der Haken je Person steht drin', /Haken[\s\S]{0,400}abgehakt|abhaken/.test(hb))
  ok('und dass die früheste Frist zählt', hb.includes('früheste'))
}

console.log(`\n${gruen} gruen, ${rot} rot`)
if (rot > 0) process.exit(1)
console.log('Alles in Ordnung.')
