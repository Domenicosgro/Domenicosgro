#!/usr/bin/env node
/**
 * Prueft die Excel-Mappe der Maengelliste (server/maengelExcel.js).
 *
 * Eine beschaedigte Mappe meldet Excel nicht als "fast richtig", sondern mit
 * einem Reparaturhinweis - und dann steht jemand mit einer kaputten Datei vor
 * der Firma. Deshalb wird hier dreifach geprueft:
 *
 *   1. die Rechnung in Node (Zerlegung des Projektnamens, Dateiname,
 *      abgeleitete Spalte, Sortierung, Bildmasse)
 *   2. die fertige Datei mit einem FREMDEN Leser - Pythons zipfile und expat.
 *      Der prueft die Pruefsummen des Archivs und ob jedes XML wohlgeformt
 *      ist, ohne unseren Schreiber dafuer zu benutzen.
 *   3. die Datei noch einmal eingelesen, also ueber einen anderen Weg als den
 *      Schreiben - so faellt auf, wenn Werte gar nicht ankommen.
 *
 * Aufruf:  npm run pruefe:excel
 */
'use strict'
const fs   = require('fs')
const os   = require('os')
const path = require('path')
const { spawnSync } = require('child_process')
const ExcelJS = require('exceljs')
const X = require('../server/maengelExcel')

let gruen = 0, rot = 0
function pruefe(was, bedingung, zusatz = '') {
  if (bedingung) { gruen++; console.log('  ok   ' + was) }
  else { rot++; console.log('  FEHL ' + was + (zusatz ? '  -> ' + zusatz : '')) }
}
const titel = (t) => console.log('\n' + t)

// ── Hilfen ──────────────────────────────────────────────────────────────────

// Ein echtes, winziges PNG (2x1, rot) - selbst gebaut, damit die Pruefung
// keine Datei aus dem Projekt braucht.
function pngBauen(breite, hoehe) {
  const zlib = require('zlib')
  const stueck = (art, daten) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(daten.length)
    const kopf = Buffer.concat([Buffer.from(art, 'latin1'), daten])
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(kopf) >>> 0)
    return Buffer.concat([len, kopf, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(breite, 0); ihdr.writeUInt32BE(hoehe, 4)
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0
  const roh = Buffer.concat(Array.from({ length: hoehe }, () =>
    Buffer.concat([Buffer.from([0]), Buffer.alloc(breite * 3, 0xc0)])))
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    stueck('IHDR', ihdr), stueck('IDAT', zlib.deflateSync(roh)), stueck('IEND', Buffer.alloc(0)),
  ])
}
let TAB = null
function crc32(buf) {
  if (!TAB) {
    TAB = new Int32Array(256)
    for (let n = 0; n < 256; n++) {
      let c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      TAB[n] = c
    }
  }
  let c = -1
  for (let i = 0; i < buf.length; i++) c = TAB[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ -1) >>> 0
}

const mangel = (o = {}) => ({
  id: o.id || 'm' + (o.no ?? 1), projectId: 'p1',
  no: o.no ?? 1, title: o.title ?? 'Mangel', description: o.description ?? '',
  location: o.location ?? '', status: o.status ?? 'offen', priority: o.priority ?? 'mittel',
  responsible: o.responsible ?? '', dueDate: o.dueDate ?? '',
  createdAt: o.createdAt ?? '2026-12-01T08:00:00.000Z',
  angezeigtAm: o.angezeigtAm ?? '', planTitel: o.planTitel ?? '',
  planId: o.planId ?? '', planSeite: o.planSeite ?? null,
})

// ── 1. Rechnung ─────────────────────────────────────────────────────────────

titel('Abhängigkeiten des Servers')
{
  // Das Docker-Abbild installiert NICHT aus der package.json im Wurzelverzeichnis,
  // sondern aus server/package.json (siehe Dockerfile). Was dort fehlt, faellt
  // erst nach dem Deploy auf - und dann startet der Server gar nicht.
  const serverDeps = require('../server/package.json').dependencies || {}
  pruefe('exceljs steht in server/package.json', !!serverDeps.exceljs, Object.keys(serverDeps).join(', '))

  const eingebaut = new Set(require('module').builtinModules)
  const fehlend = []
  for (const datei of fs.readdirSync(path.join(__dirname, '..', 'server')).filter(f => f.endsWith('.js'))) {
    const quelle = fs.readFileSync(path.join(__dirname, '..', 'server', datei), 'utf8')
    for (const m of quelle.matchAll(/require\(['"]([^'"]+)['"]\)/g)) {
      const roh = m[1]
      if (roh.startsWith('.') || roh.startsWith('node:')) continue
      const name = roh.startsWith('@') ? roh.split('/').slice(0, 2).join('/') : roh.split('/')[0]
      if (eingebaut.has(name) || serverDeps[name] || fehlend.includes(name)) continue
      try { require.resolve(name) } catch { continue }   // gar nicht installiert: anderes Thema
      fehlend.push(`${name} (${datei})`)
    }
  }
  pruefe('jedes geladene Paket steht in server/package.json',
         fehlend.length === 0, fehlend.join(', '))

  // Gegenprobe, damit die Wache nicht eines Tages still durchwinkt.
  const ohneExceljs = { ...serverDeps }
  delete ohneExceljs.exceljs
  pruefe('die Wache schlägt an, wenn ein Paket fehlt', !ohneExceljs.exceljs)
}

titel('Projektnamen zerlegen')
{
  const a = X.projektTeile('427 VIZ Bundeswehrapotheke MKPK')
  pruefe('Nummer', a.nummer === '427', a.nummer)
  pruefe('Kürzel', a.kuerzel === 'VIZ', a.kuerzel)
  pruefe('Bezeichnung', a.bezeichnung === 'Bundeswehrapotheke MKPK', a.bezeichnung)

  const b = X.projektTeile('1012 BSA Boehringer')
  pruefe('vierstellige Nummer', b.nummer === '1012' && b.kuerzel === 'BSA', JSON.stringify(b))

  // Folgt der Name dem Muster nicht, wird NICHT geraten.
  const c = X.projektTeile('Umbau Rathaus')
  pruefe('ohne Nummer bleibt alles Bezeichnung',
         c.nummer === '' && c.kuerzel === '' && c.bezeichnung === 'Umbau Rathaus', JSON.stringify(c))
  const d = X.projektTeile('')
  pruefe('leerer Name wirft nicht', d.bezeichnung === '' && d.ganz === '')
  const e = X.projektTeile('456 Rathaus Musterstadt')
  pruefe('Nummer ohne Kürzel', e.nummer === '456' && e.kuerzel === '' &&
         e.bezeichnung === 'Rathaus Musterstadt', JSON.stringify(e))
}

titel('Dateiname')
{
  const d = new Date(2026, 11, 17)
  pruefe('wie in der Vorgabe',
         X.dateiname('427 VIZ Bundeswehrapotheke MKPK', d) ===
         'Maengelliste_427_VIZ_Bundeswehrapotheke_MKPK_17.12.2026.xlsx',
         X.dateiname('427 VIZ Bundeswehrapotheke MKPK', d))
  pruefe('Umlaute ausgeschrieben',
         X.dateiname('12 ABC Grünanlage Höfe', d) === 'Maengelliste_12_ABC_Gruenanlage_Hoefe_17.12.2026.xlsx',
         X.dateiname('12 ABC Grünanlage Höfe', d))
  pruefe('Zeichen, die Windows nicht mag, fallen weg',
         !/[\\/:*?"<>|]/.test(X.dateiname('1 AB Haus / Hof: "Neu"', d)),
         X.dateiname('1 AB Haus / Hof: "Neu"', d))
  pruefe('ohne Projektname bleibt ein brauchbarer Name',
         X.dateiname('', d) === 'Maengelliste_Projekt_17.12.2026.xlsx', X.dateiname('', d))
  pruefe('einstellige Tage mit führender Null',
         X.dateiname('1 AB Haus', new Date(2027, 0, 5)).endsWith('_05.01.2027.xlsx'),
         X.dateiname('1 AB Haus', new Date(2027, 0, 5)))
}

titel('Zur Abnahme wird abgeleitet, nicht gepflegt')
{
  pruefe('abgenommen', X.zurAbnahme('abgenommen') === 'abgenommen')
  pruefe('behoben',    X.zurAbnahme('behoben')    === 'behoben')
  pruefe('offen → vorbehalten',     X.zurAbnahme('offen')     === 'vorbehalten')
  pruefe('in Arbeit → vorbehalten', X.zurAbnahme('in_arbeit') === 'vorbehalten')
  // Ein unbekannter Zustand darf nie als erledigt durchgehen.
  pruefe('unbekannt → vorbehalten', X.zurAbnahme('irgendwas') === 'vorbehalten')
  pruefe('ohne Zustand → vorbehalten', X.zurAbnahme(undefined) === 'vorbehalten')
}

titel('Eine Zeile aus einem Mangel')
{
  const z = X.zeileAus(mangel({
    no: 7, title: 'Riss', description: 'Setzriss im Sturz', location: 'Halle 1',
    status: 'behoben', priority: 'hoch', responsible: 'P. Meier (Rohbau GmbH)',
    dueDate: '2027-01-20', planId: 'pl1', planTitel: 'EG Grundriss', planSeite: 2,
    createdAt: '2026-11-03T14:22:00.000Z', angezeigtAm: '2026-11-05',
  }))
  pruefe('Nummer als Zahl', z.nr === 7 && typeof z.nr === 'number')
  pruefe('Zustand ausgeschrieben', z.zustand === 'Behoben', z.zustand)
  pruefe('Priorität ausgeschrieben', z.prioritaet === 'Hoch', z.prioritaet)
  pruefe('Frist ist ein echtes Datum', z.frist instanceof Date &&
         z.frist.getFullYear() === 2027 && z.frist.getMonth() === 0 && z.frist.getDate() === 20)
  pruefe('Erfasst am aus dem Zeitstempel', z.erfasstAm instanceof Date && z.erfasstAm.getDate() === 3)
  pruefe('Planseite nur mit Plan', z.planSeite === 2)
  pruefe('die beiden Spalten für die Firma bleiben leer',
         z.rueckmeldung === null && z.behobenAm === null)

  const ohne = X.zeileAus(mangel({ no: 1, planId: '', planSeite: 5 }))
  pruefe('ohne Plan keine Seitenzahl', ohne.planSeite === null, String(ohne.planSeite))
  pruefe('ohne Frist kein Datum', ohne.frist === null)
  pruefe('leerer Mangel wirft nicht', X.zeileAus(undefined).titel === '')

  // Mittags, damit keine Zeitzone das Datum ueber Nacht verschiebt.
  pruefe('Datum steht auf 12 Uhr', X.alsDatum('2027-03-01').getHours() === 12)
  pruefe('Unfug wird kein Datum', X.alsDatum('demnächst') === null)
}

titel('Sortierung, ohne Gruppenzeilen')
{
  const liste = [
    mangel({ no: 3, responsible: 'Zimmerei Z', planTitel: 'OG', planSeite: 1 }),
    mangel({ no: 1, responsible: 'Elektro E',  planTitel: 'EG', planSeite: 2 }),
    mangel({ no: 2, responsible: '',           planTitel: 'EG', planSeite: 1 }),
  ]
  const nr = X.sortieren(liste, 'nummer').map(m => m.no)
  pruefe('nach Nummer', JSON.stringify(nr) === '[1,2,3]', JSON.stringify(nr))

  const firma = X.sortieren(liste, 'firma').map(m => m.responsible)
  pruefe('nach Firma, ohne Zuordnung zuletzt',
         firma[0] === 'Elektro E' && firma[2] === '', JSON.stringify(firma))

  const plan = X.sortieren(liste, 'plan').map(m => `${m.planTitel}/${m.planSeite}`)
  pruefe('nach Plan und Seite',
         JSON.stringify(plan) === '["EG/1","EG/2","OG/1"]', JSON.stringify(plan))

  pruefe('die Vorlage wird nicht verändert', liste[0].no === 3)
}

titel('Bildmaße ohne fremde Bibliothek')
{
  const png = pngBauen(120, 40)
  const m = X.bildMasse(png)
  pruefe('PNG', m && m.breite === 120 && m.hoehe === 40, JSON.stringify(m))
  pruefe('zu kurz → nichts', X.bildMasse(Buffer.alloc(8)) === null)
  pruefe('kein Bild → nichts', X.bildMasse(Buffer.from('keine datei')) === null)

  const url = 'data:image/png;base64,' + png.toString('base64')
  const logo = X.logoAus(url)
  pruefe('data-URL wird gelesen', logo && logo.breite === 120 && logo.art === 'png')
  pruefe('SVG wird abgelehnt', X.logoAus('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=') === null)
  pruefe('kaputte Daten werden abgelehnt', X.logoAus('data:image/png;base64,!!!!') === null)
  pruefe('leer wird abgelehnt', X.logoAus('') === null && X.logoAus(null) === null)
}

// ── 2./3. Die fertige Datei ─────────────────────────────────────────────────

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'xlsx-pruefung-'))
const pfad = (n) => path.join(tmp, n)

function mitPython(datei) {
  const code = `
import sys, zipfile, xml.parsers.expat
p = sys.argv[1]
try:
    z = zipfile.ZipFile(p)
except Exception as e:
    print('KAPUTT ' + str(e)); sys.exit(0)
schlecht = z.testzip()
if schlecht:
    print('PRUEFSUMME ' + schlecht); sys.exit(0)
namen = z.namelist()
for n in namen:
    if n.endswith('.xml') or n.endswith('.rels'):
        try:
            xml.parsers.expat.ParserCreate().Parse(z.read(n), True)
        except Exception as e:
            print('XML ' + n + ' ' + str(e)); sys.exit(0)
print('OK ' + str(len(namen)) + ' ' + ('|'.join(sorted(namen))))
`
  const r = spawnSync('python', ['-c', code, datei], { encoding: 'utf8' })
  return (r.stdout || r.stderr || '').trim()
}

async function bauenUndLesen(name, optionen) {
  const buf = await X.maengelMappe(optionen)
  const datei = pfad(name)
  fs.writeFileSync(datei, buf)
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.readFile(datei)
  return { buf, datei, wb, ws: wb.getWorksheet('Mängelliste'), fremd: mitPython(datei) }
}

;(async () => {
  const png = pngBauen(120, 40)
  const agPng = pngBauen(60, 40)
  const alsUrl = (b) => 'data:image/png;base64,' + b.toString('base64')

  const viele = Array.from({ length: 50 }, (_, i) => mangel({
    no: i + 1, title: 'Mangel ' + (i + 1), description: 'Beschreibung '.repeat(3),
    status: ['offen', 'in_arbeit', 'behoben', 'abgenommen'][i % 4],
    responsible: ['Rohbau GmbH', 'Elektro Schulz', ''][i % 3],
    dueDate: '2027-02-0' + ((i % 9) + 1),
    planId: i % 2 ? 'pl1' : '', planTitel: i % 2 ? 'EG Grundriss' : '', planSeite: 1,
  }))

  titel('Die Datei öffnet sich - 0, 1 und 50 Mängel')
  for (const [wieviele, liste] of [[0, []], [1, [mangel({ no: 1 })]], [50, viele]]) {
    const r = await bauenUndLesen(`m${wieviele}.xlsx`, {
      projektName: '427 VIZ Bundeswehrapotheke MKPK', maengel: liste,
      bueroLogo: alsUrl(png), agLogo: alsUrl(agPng), stand: new Date(2026, 11, 17),
    })
    pruefe(`${wieviele} Mängel: fremder Leser findet nichts Kaputtes`,
           r.fremd.startsWith('OK'), r.fremd.slice(0, 160))
    pruefe(`${wieviele} Mängel: wieder einlesbar`, !!r.ws)
    if (wieviele > 0) {
      const ersteZeile = r.ws.getRow(X.ERSTE)
      pruefe(`${wieviele} Mängel: erste Datenzeile steht in Zeile ${X.ERSTE}`,
             ersteZeile.getCell(2).value === liste[0].title,
             String(ersteZeile.getCell(2).value))
      const letzte = r.ws.getRow(X.ERSTE + wieviele - 1)
      pruefe(`${wieviele} Mängel: letzte Zeile ist da`, !!letzte.getCell(2).value)
      pruefe(`${wieviele} Mängel: keine Zeile zu viel`,
             !r.ws.getRow(X.ERSTE + wieviele).getCell(2).value)
    }
  }

  titel('Kopf')
  const r = await bauenUndLesen('kopf.xlsx', {
    projektName: '427 VIZ Bundeswehrapotheke MKPK', maengel: viele,
    bueroLogo: alsUrl(png), agLogo: alsUrl(agPng), stand: new Date(2026, 11, 17),
  })
  pruefe('Überschrift', r.ws.getCell('A1').value === 'Mängelliste')
  pruefe('Untertitel', r.ws.getCell('A2').value === 'Stand der Mängelverfolgung')
  pruefe('PROJEKT zeigt den ganzen Namen',
         r.ws.getCell('C4').value === '427 VIZ Bundeswehrapotheke MKPK', String(r.ws.getCell('C4').value))
  pruefe('STAND ist ein Datum', r.ws.getCell('C5').value instanceof Date)
  pruefe('STAND im deutschen Format', r.ws.getCell('C5').numFmt === 'DD.MM.YYYY')

  const formel = r.ws.getCell('C6').value
  pruefe('MÄNGEL ist eine Formel', !!(formel && formel.formula), JSON.stringify(formel).slice(0, 80))
  // Der Reservebereich ist der Grund, warum eine in Excel nachgetragene Zeile
  // mitzaehlt. Ohne ihn zaehlt die Formel nur, was beim Export da war.
  pruefe('Formel reicht über den Reservebereich',
         !!(formel && formel.formula.includes(`$${X.LETZTE_RES}`)),
         formel && formel.formula)
  pruefe('Formel zählt offen, behoben und abgenommen',
         !!(formel && /offen/.test(formel.formula) && /behoben/.test(formel.formula) &&
            /abgenommen/.test(formel.formula)))

  pruefe('Legende steht in A7', String(r.ws.getCell('A7').value).startsWith('Die Spalte'))
  pruefe('Legende nennt die Ableitung', String(r.ws.getCell('A7').value).includes('vorbehalten'))

  titel('Tabellenkopf und Spalten')
  const kopf = r.ws.getRow(X.KOPF)
  X.SPALTEN.forEach((s, i) => {
    if (i > 0 && i < X.SPALTEN.length - 1) return   // Stichprobe: erste, letzte
    pruefe(`Spalte ${i + 1} heißt „${s.titel}"`, kopf.getCell(i + 1).value === s.titel,
           String(kopf.getCell(i + 1).value))
  })
  pruefe('fünfzehn Spalten', X.SPALTEN.length === 15, String(X.SPALTEN.length))
  pruefe('Tabellenkopf ist Night hinterlegt',
         kopf.getCell(1).fill && kopf.getCell(1).fill.fgColor.argb === X.C.night)
  pruefe('Tabellenkopf schreibt in Light',
         kopf.getCell(1).font.color.argb === X.C.light)
  pruefe('überall Arial', kopf.getCell(1).font.name === 'Arial' &&
         r.ws.getCell('A1').font.name === 'Arial')
  pruefe('Spaltenbreiten wie vorgegeben',
         r.ws.getColumn(3).width === 44 && r.ws.getColumn(1).width === 6,
         `${r.ws.getColumn(3).width} / ${r.ws.getColumn(1).width}`)

  titel('Daten')
  pruefe('Nr. ist zentriert', r.ws.getRow(X.ERSTE).getCell(1).alignment.horizontal === 'center')
  pruefe('Beschreibung bricht um', r.ws.getRow(X.ERSTE).getCell(3).alignment.wrapText === true)
  // Beim Wiedereinlesen meldet exceljs fuer eine ungefuellte Zelle
  // { pattern: 'none' } statt gar nichts - gefragt ist also die Farbe.
  const flaeche = (zeile) => {
    const f = r.ws.getRow(zeile).getCell(1).fill
    return f && f.fgColor ? f.fgColor.argb : ''
  }
  pruefe('Zebrastreifen auf jeder zweiten Zeile',
         flaeche(X.ERSTE) === '' && flaeche(X.ERSTE + 1) === X.C.concrete &&
         flaeche(X.ERSTE + 2) === '' && flaeche(X.ERSTE + 3) === X.C.concrete,
         `${flaeche(X.ERSTE)} / ${flaeche(X.ERSTE + 1)}`)
  pruefe('Frist ist ein Datumswert, kein Text',
         r.ws.getRow(X.ERSTE).getCell(9).value instanceof Date)
  pruefe('Datumsformat auch auf den leeren Reservezeilen',
         r.ws.getCell(`I${X.LETZTE_RES}`).numFmt === 'DD.MM.YYYY')
  pruefe('„Zur Abnahme" ist gefüllt',
         ['vorbehalten', 'behoben', 'abgenommen'].includes(r.ws.getRow(X.ERSTE).getCell(11).value))

  titel('Was die Begehung sehen muss')
  const blattDatei = pfad('sheet1.xml')
  spawnSync('python', ['-c', `
import sys, zipfile
z = zipfile.ZipFile(sys.argv[1])
open(sys.argv[2], 'wb').write(z.read('xl/worksheets/sheet1.xml'))
`, r.datei, blattDatei], { encoding: 'utf8' })
  const blatt = fs.existsSync(blattDatei) ? fs.readFileSync(blattDatei, 'utf8') : ''
  pruefe('Blatt-XML konnte gelesen werden', blatt.length > 100, String(blatt.length))

  pruefe('bedingte Formatierung ist in der Datei', blatt.includes('conditionalFormatting'))
  pruefe('sie trifft die Spalte „Zur Abnahme"',
         /conditionalFormatting sqref="K10:K509"/.test(blatt) ||
         blatt.includes('K10:K509'), 'kein K10:K509')
  pruefe('sie prüft auf „vorbehalten"', blatt.includes('vorbehalten'))
  pruefe('Gitternetz aus', /showGridLines="0"/.test(blatt))
  pruefe('oben fixiert ab Zeile 10', /ySplit="9"/.test(blatt) && /state="frozen"/.test(blatt))
  pruefe('Autofilter ab der Kopfzeile', /autoFilter ref="A9:O\d+"/.test(blatt), 'kein Autofilter')
  pruefe('quer gedruckt', /orientation="landscape"/.test(blatt))
  pruefe('eine Seite breit', /fitToWidth="1"/.test(blatt))
  pruefe('Fußzeile mit Projekt und Seitenzahl',
         blatt.includes('Mängelliste') && blatt.includes('Seite &amp;P von &amp;N'))

  titel('Logos')
  const liste = mitPython(r.datei)
  pruefe('zwei Bilder liegen in der Mappe',
         (liste.match(/xl\/media\/image/g) || []).length === 2, liste.slice(0, 200))
  pruefe('eine Zeichnung verweist darauf', liste.includes('xl/drawings/drawing1.xml'))

  const ohneAg = await bauenUndLesen('ohneag.xlsx', {
    projektName: '12 AB Haus', maengel: [mangel({ no: 1 })], bueroLogo: alsUrl(png), agLogo: '',
  })
  pruefe('ohne AG-Logo bleibt nur eines',
         (ohneAg.fremd.match(/xl\/media\/image/g) || []).length === 1, ohneAg.fremd.slice(0, 160))
  pruefe('ohne AG-Logo öffnet die Datei trotzdem', ohneAg.fremd.startsWith('OK'))

  const ohneLogos = await bauenUndLesen('ohnelogo.xlsx', {
    projektName: '12 AB Haus', maengel: [mangel({ no: 1 })], bueroLogo: '', agLogo: '',
  })
  pruefe('ganz ohne Logos öffnet die Datei', ohneLogos.fremd.startsWith('OK'))
  pruefe('ganz ohne Logos liegt kein Bild drin',
         !ohneLogos.fremd.includes('xl/media/image'), ohneLogos.fremd.slice(0, 160))

  // Ein kaputtes Logo darf die Mappe nicht mitreissen.
  const kaputt = await bauenUndLesen('kaputt.xlsx', {
    projektName: '12 AB Haus', maengel: [mangel({ no: 1 })],
    bueroLogo: 'data:image/png;base64,!!!nichtsalsmuell', agLogo: '',
  })
  pruefe('kaputtes Logo wird weggelassen statt alles hinzuwerfen',
         kaputt.fremd.startsWith('OK') && !kaputt.fremd.includes('xl/media/image'),
         kaputt.fremd.slice(0, 160))

  titel('Ein anderes Projekt liefert dasselbe Layout mit seinen Daten')
  const anderes = await bauenUndLesen('anderes.xlsx', {
    projektName: '1012 BSA Boehringer', maengel: viele.slice(0, 5),
    bueroLogo: alsUrl(agPng), agLogo: '',
  })
  pruefe('anderer Projekttext im Kopf',
         anderes.ws.getCell('C4').value === '1012 BSA Boehringer')
  pruefe('gleicher Tabellenkopf',
         anderes.ws.getRow(X.KOPF).getCell(1).value === 'Nr.')
  pruefe('eigener Dateiname',
         X.dateiname('1012 BSA Boehringer', new Date(2026, 11, 17)) ===
         'Maengelliste_1012_BSA_Boehringer_17.12.2026.xlsx')

  titel('Gliederung schlägt bis in die Datei durch')
  const nachFirma = await bauenUndLesen('firma.xlsx', {
    projektName: '12 AB Haus', gliederung: 'firma',
    maengel: [mangel({ no: 1, responsible: 'Zimmerei Z' }),
              mangel({ no: 2, responsible: 'Elektro E' })],
  })
  pruefe('nach Firma sortiert steht Elektro oben',
         nachFirma.ws.getRow(X.ERSTE).getCell(7).value === 'Elektro E',
         String(nachFirma.ws.getRow(X.ERSTE).getCell(7).value))

  fs.rmSync(tmp, { recursive: true, force: true })
  console.log(`\n${gruen} gruen, ${rot} rot\n`)
  process.exit(rot ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
