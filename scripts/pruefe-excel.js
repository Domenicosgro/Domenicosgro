#!/usr/bin/env node
/**
 * Prueft die Excel-Mappe der Maengelliste (src/xlsx.js, src/maengelExcel.js).
 *
 * Die Mappe wird ohne Bibliothek geschrieben: ein ZIP mit ein paar XML-
 * Dateien. Das spart eine Abhaengigkeit, verlagert die Verantwortung aber zu
 * uns. Excel meldet eine Mappe mit einem falschen Byte nicht als "fast
 * richtig", sondern als beschaedigt.
 *
 * Deshalb wird hier ZWEIMAL geprueft:
 *   1. die Rechnung in Node (Spaltennamen, Datumszahlen, Zellenarten)
 *   2. das fertige Paket mit einem FREMDEN Leser - Pythons zipfile und
 *      expat. Der prueft die Pruefsummen des Archivs und ob jedes XML
 *      wohlgeformt ist, ohne unseren eigenen Code dafuer zu benutzen.
 *
 * Aufruf:  npm run pruefe:excel
 */
'use strict'
const path = require('path')
const fs   = require('fs')
const os   = require('os')
const { spawnSync } = require('child_process')
const { pathToFileURL } = require('url')

let gruen = 0, rot = 0
const pruefe = (name, ok, extra = '') => {
  if (ok) { gruen++; console.log('  ok   ' + name) }
  else    { rot++;   console.log('  FEHL ' + name + (extra ? '  -> ' + extra : '')) }
}
const gleich = (name, ist, soll) =>
  pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), `ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`)

const PRUEFER_PY = `
import json, sys, zipfile
from xml.dom import minidom

pfad = sys.argv[1]
erg = {}
with zipfile.ZipFile(pfad) as z:
    erg['kaputt'] = z.testzip()                    # None = alle Pruefsummen stimmen
    erg['dateien'] = sorted(z.namelist())
    for name in z.namelist():
        if name.endswith('.xml') or name.endswith('.rels'):
            try:
                minidom.parseString(z.read(name))  # wirft bei nicht wohlgeformtem XML
            except Exception as e:
                erg.setdefault('xmlfehler', {})[name] = str(e)
    blatt = minidom.parseString(z.read('xl/worksheets/sheet1.xml'))
    zeilen = blatt.getElementsByTagName('row')
    erg['zeilen'] = len(zeilen)

    def zellen(zeile):
        aus = []
        for c in zeile.getElementsByTagName('c'):
            bezug = c.getAttribute('r')
            typ   = c.getAttribute('t')
            stil  = c.getAttribute('s')
            tx = c.getElementsByTagName('t')
            v  = c.getElementsByTagName('v')
            if tx:
                wert = tx[0].firstChild.nodeValue if tx[0].firstChild else ''
            elif v:
                wert = v[0].firstChild.nodeValue if v[0].firstChild else ''
            else:
                wert = None
            aus.append({'r': bezug, 't': typ, 's': stil, 'w': wert})
        return aus

    erg['kopf']  = [z['w'] for z in zellen(zeilen[0])]
    erg['erste'] = zellen(zeilen[1]) if len(zeilen) > 1 else []
    erg['zweite']= zellen(zeilen[2]) if len(zeilen) > 2 else []
    filt = blatt.getElementsByTagName('autoFilter')
    erg['filter'] = filt[0].getAttribute('ref') if filt else None
    mappe = minidom.parseString(z.read('xl/workbook.xml'))
    erg['blattname'] = mappe.getElementsByTagName('sheet')[0].getAttribute('name')
print(json.dumps(erg, ensure_ascii=False))
`

function mitPython(datei) {
  const skript = path.join(os.tmpdir(), `kp-xlsx-pruef-${process.pid}.py`)
  fs.writeFileSync(skript, PRUEFER_PY, 'utf8')
  for (const exe of ['python', 'python3', 'py']) {
    // PYTHONIOENCODING: Auf Windows schreibt Python sonst in der Codepage
    // des Systems, und Umlaute kaemen hier verstuemmelt an - ein Fehler der
    // Pruefung, nicht der Mappe.
    const r = spawnSync(exe, [skript, datei],
      { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } })
    if (r.status === 0) {
      fs.unlinkSync(skript)
      return JSON.parse(r.stdout)
    }
    if (r.stdout || r.stderr) {
      // Python da, aber unzufrieden: das ist ein echter Befund.
      if (!/No such file|not recognized|not found/i.test(r.stderr || '')) {
        fs.unlinkSync(skript)
        throw new Error('Pruefer meldet: ' + (r.stderr || r.stdout).trim().slice(0, 400))
      }
    }
  }
  fs.unlinkSync(skript)
  return null
}

;(async () => {
  const laden = async (datei) =>
    await import(pathToFileURL(path.join(__dirname, '..', 'src', datei)).href)
  const { spaltenName, excelDatum, xmlText, crc32, mappeBauen } = await laden('xlsx.js')
  const { maengelMappe, zeileAus, SPALTEN, dateiname } = await laden('maengelExcel.js')

  // ── Rechnung ──────────────────────────────────────────────────────────────
  console.log('\nSpalten und Daten')
  gleich('erste Spalte', spaltenName(1), 'A')
  gleich('letzte einstellige', spaltenName(26), 'Z')
  gleich('die 27. heisst AA, nicht BA', spaltenName(27), 'AA')
  gleich('und die 53. BA', spaltenName(53), 'BA')
  // Excel zaehlt ab dem 30.12.1899. Zwei bekannte Festpunkte halten die
  // Rechnung fest - ein Fehler hier verschiebt JEDE Frist in der Mappe.
  gleich('1.1.1900 ist Tag 2', excelDatum('1900-01-01'), 2)
  gleich('1.1.2000 ist Tag 36526', excelDatum('2000-01-01'), 36526)
  gleich('14.12.2026', excelDatum('2026-12-14'), 46370)
  pruefe('was kein Datum ist, gibt nichts zurueck', excelDatum('nach Abstimmung') === null)
  pruefe('leer ebenso', excelDatum('') === null)

  console.log('\nText in XML')
  gleich('spitze Klammern und Kaufmanns-Und',
    xmlText('Riss <b> & "gross"'), 'Riss &lt;b&gt; &amp; &quot;gross&quot;')
  pruefe('Steuerzeichen fliegen raus (sonst meldet Excel die Mappe als beschaedigt)',
    xmlText('a\u000Bb\u0000c') === 'abc')
  pruefe('Umbrueche und Tabs bleiben', xmlText('a\nb\tc') === 'a\nb\tc')
  gleich('Pruefsumme eines bekannten Textes',
    crc32(new TextEncoder().encode('123456789')), 0xCBF43926)

  console.log('\nZeilen aus Maengeln')
  const m1 = {
    id: 'd1', no: 1, title: 'Riss in der Bodenplatte', description: 'Achse C/4, quer.',
    location: 'Achse C/4', planId: 'p1', planTitel: 'EG Grundriss', planSeite: 2,
    responsible: 'Peter Meier (Rohbau Meier)', priority: 'hoch', dueDate: '2026-12-20',
    status: 'offen', createdAt: '2026-12-14T09:00:00.000Z', angezeigtAm: '2026-12-15T10:00:00.000Z',
  }
  const z1 = zeileAus(m1)
  gleich('so viele Werte wie Spalten', z1.length, SPALTEN.length)
  gleich('Zustand und Abnahmespalte', [z1[9], z1[10]], ['Offen', 'vorbehalten'])
  gleich('Datumsfelder als reines Datum', [z1[8], z1[11], z1[12]],
    ['2026-12-20', '2026-12-14', '2026-12-15'])
  gleich('die beiden letzten Spalten bleiben fuer die Firma leer',
    [z1[13], z1[14]], ['', ''])
  gleich('ein Mangel ohne Plan hat keine Seitenzahl', zeileAus({ no: 2 })[5], '')
  pruefe('behobener Mangel: Abnahme bleibt offen',
    zeileAus({ no: 3, status: 'behoben' })[10] === 'behoben, Abnahme offen')
  pruefe('abgenommener Mangel', zeileAus({ no: 4, status: 'abgenommen' })[10] === 'abgenommen')
  pruefe('kaputter Eintrag wirft nicht', Array.isArray(zeileAus(null)))

  console.log('\nDateiname')
  pruefe('Projekt und Datum stehen drin',
    dateiname('Halle Nord', new Date(2026, 11, 14)) === 'Maengelliste_Halle Nord_14.12.2026.xlsx')
  pruefe('verbotene Zeichen werden ersetzt',
    !/[/\\:*?"<>|]/.test(dateiname('A/B:C*D', new Date(2026, 11, 14))))

  // ── Das fertige Paket, mit fremdem Leser ──────────────────────────────────
  console.log('\nDas fertige Paket')
  const maengel = [
    m1,
    { id: 'd2', no: 2, title: 'Fuge "unverschlossen" & offen', description: 'Zeile 1\nZeile 2',
      responsible: 'Ahrens', status: 'behoben', dueDate: 'nach Abstimmung' },
    { id: 'd3', no: 3, title: 'Steuerzeichen \u000B drin', status: 'abgenommen' },
  ]
  const bytes = maengelMappe(maengel, { projektName: 'Halle & Co', gliederung: 'nummer' })
  pruefe('die Mappe hat Inhalt', bytes.length > 1500, String(bytes.length))
  pruefe('sie faengt an wie ein ZIP', bytes[0] === 0x50 && bytes[1] === 0x4B)

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kp-xlsx-'))
  const datei = path.join(tmp, 'pruef.xlsx')
  fs.writeFileSync(datei, Buffer.from(bytes))

  let p = null
  try { p = mitPython(datei) } catch (e) { rot++; console.log('  FEHL fremder Leser: ' + e.message) }

  if (!p) {
    console.log('  --   kein Python gefunden: die Paketpruefung wurde uebersprungen')
  } else {
    pruefe('das Archiv ist unversehrt (fremde Pruefsummenpruefung)', p.kaputt === null, String(p.kaputt))
    pruefe('kein XML ist kaputt', !p.xmlfehler, JSON.stringify(p.xmlfehler))
    gleich('alle Teile sind drin', p.dateien, [
      '[Content_Types].xml', '_rels/.rels', 'xl/_rels/workbook.xml.rels',
      'xl/styles.xml', 'xl/workbook.xml', 'xl/worksheets/sheet1.xml',
    ])
    gleich('Kopfzeile plus drei Maengel', p.zeilen, 4)
    gleich('die Kopfzeile stimmt', p.kopf.slice(0, 3), ['Nr.', 'Mangel', 'Beschreibung'])
    gleich('und endet mit den Spalten fuer die Firma',
      p.kopf.slice(-2), ['Rückmeldung der Firma', 'behoben am'])

    const a = Object.fromEntries(p.erste.map(c => [c.r, c]))
    pruefe('die Nummer steht als ZAHL in der Zelle', a.A2.t === '' && a.A2.w === '1',
      JSON.stringify(a.A2))
    pruefe('der Text als Zeichenkette', a.B2.t === 'inlineStr' && a.B2.w === 'Riss in der Bodenplatte')
    pruefe('die Frist als Datumszahl mit Datumsformat',
      a.I2.w === String(excelDatum('2026-12-20')) && a.I2.s === '2',
      JSON.stringify(a.I2))
    pruefe('die Seitenzahl als Zahl', a.F2.w === '2' && a.F2.t === '')
    pruefe('die beiden Firmenspalten sind leer', a.N2.w === null && a.O2.w === null,
      JSON.stringify([a.N2, a.O2]))

    const b = Object.fromEntries(p.zweite.map(c => [c.r, c]))
    pruefe('Anfuehrungszeichen und Und-Zeichen kommen heil an',
      b.B3.w === 'Fuge "unverschlossen" & offen', b.B3.w)
    pruefe('ein Umbruch im Text bleibt erhalten', (b.C3.w || '').includes('\n'))
    // Der Grund, warum eine Frist, die kein Datum ist, nicht verworfen wird:
    // In der Zelle soll stehen, was vereinbart wurde.
    pruefe('„nach Abstimmung" bleibt als Text in der Frist-Spalte',
      b.I3.t === 'inlineStr' && b.I3.w === 'nach Abstimmung', JSON.stringify(b.I3))

    gleich('der Filter umfasst alle Zeilen', p.filter, 'A1:O4')
    pruefe('der Blattname traegt das Projekt', /Halle/.test(p.blattname), p.blattname)
  }

  // Blattnamen: Excel verbietet ein paar Zeichen und mehr als 31 Zeichen.
  const lang = mappeBauen({ name: 'Mängel Neubau/Halle [Nord] 2026 ganz lang', spalten: [{ titel: 'A' }], zeilen: [] })
  fs.writeFileSync(path.join(tmp, 'lang.xlsx'), Buffer.from(lang))
  let p2 = null
  try { p2 = mitPython(path.join(tmp, 'lang.xlsx')) } catch (e) { rot++; console.log('  FEHL ' + e.message) }
  if (p2) {
    pruefe('Blattname wird gekuerzt', p2.blattname.length <= 31, p2.blattname)
    pruefe('und verbotene Zeichen sind weg', !/[:\\/?*[\]]/.test(p2.blattname), p2.blattname)
    pruefe('eine Mappe ohne Zeilen ist trotzdem gueltig', p2.kaputt === null && !p2.xmlfehler)
  }

  try { fs.rmSync(tmp, { recursive: true, force: true }) } catch {}
  console.log(`\n${gruen} gruen, ${rot} rot`)
  process.exit(rot ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
