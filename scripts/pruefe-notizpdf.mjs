/**
 * Prueft, dass im Notiz-PDF kein Text ueber seine Spalte hinauslaeuft
 * (src/notePdf.js).
 *
 * Hintergrund: Im Ausdruck standen zwei Texte uebereinander. Ursache war ein
 * drawText ohne Umbruch an fester Position - in einem PDF faellt zu langer
 * Text nicht ab und wird auch nicht abgeschnitten, er wird ueber den
 * Nachbarn gemalt. Aufgefallen ist es, seit eine Zustaendigkeit mehrere
 * Personen tragen kann ("A (Firma) · B (Firma)").
 *
 * Geprueft wird deshalb die Eigenschaft, auf die es ankommt: **Jede erzeugte
 * Zeile passt in die Breite, fuer die sie gedacht ist** - gemessen mit
 * derselben Schrift und derselben Groesse wie im Ausdruck.
 *
 * Aufruf:  npm run pruefe:notizpdf
 * Ergebnis: Rueckgabewert 1 bei Fehlern, sonst 0.
 */
import fs from 'node:fs'
import zlib from 'node:zlib'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import { wrapText, personenZeilen, pdfSafe } from '../src/pdfText.js'
import { buildNotePdf } from '../src/notePdf.js'

let fehler = 0
const pruefe = (name, ok, extra = '') => {
  console.log((ok ? '  ok   ' : '  FEHL ') + name + (ok ? '' : '  -> ' + extra))
  if (!ok) fehler++
}

const doc  = await PDFDocument.create()
const font = await doc.embedFont(StandardFonts.Helvetica)

// Masse wie in notePdf.js
const A4_KURZ = 595.28, A4_LANG = 841.89, MARGIN = 40
const SPALTEN = {
  hoch: { wer: A4_KURZ - MARGIN - 150, frist: A4_KURZ - MARGIN - 78 },
  quer: { wer: A4_LANG - MARGIN - 230, frist: A4_LANG - MARGIN - 110 },
}
const WER_W   = { hoch: SPALTEN.hoch.frist - SPALTEN.hoch.wer - 6,
                  quer: SPALTEN.quer.frist - SPALTEN.quer.wer - 6 }
const META_W  = A4_KURZ - MARGIN - (MARGIN + 72)

const passt = (zeilen, breite, groesse) =>
  zeilen.every(z => font.widthOfTextAtSize(z, groesse) <= breite + 0.01)
const breiteste = (zeilen, groesse) =>
  Math.max(0, ...zeilen.map(z => font.widthOfTextAtSize(z, groesse)))

// ── Der Fall aus dem Ausdruck ───────────────────────────────────────────────
console.log('\nDer gemeldete Fall')
{
  const wert = 'Züblin - Projekt (Züblin AG) · H. Schulz (Dipl.-Ingenieur Dr. Bernhard Schulz)'

  for (const format of ['hoch', 'quer']) {
    const z = personenZeilen(wert, font, 8, WER_W[format])
    pruefe(`Zuständig passt in die Spalte (${format}, ${Math.round(WER_W[format])} pt)`,
           passt(z, WER_W[format], 8),
           `breiteste Zeile ${Math.round(breiteste(z, 8))} pt: ${JSON.stringify(z)}`)
  }

  const z = personenZeilen(wert, font, 8, WER_W.hoch)
  pruefe('und wird auf mehrere Zeilen verteilt', z.length > 1, String(z.length))
  pruefe('je Person eine eigene Zeile zuerst',
         z[0].startsWith('Züblin'), JSON.stringify(z))
  pruefe('ungebrochen waere es viel zu breit',
         font.widthOfTextAtSize(wert, 8) > WER_W.hoch * 2,
         String(Math.round(font.widthOfTextAtSize(wert, 8))))
}

// ── Zustaendige allgemein ───────────────────────────────────────────────────
console.log('\nZuständige')
{
  const faelle = [
    ['ein Name', 'Peter Meier'],
    ['zwei Personen', 'Peter Meier (Rohbau GmbH) · Sabine Schulz (Elektro Schulz)'],
    ['fünf Personen', ['Anna Albers (Albers Bau)', 'Bernd Bohn (Bohn Elektro)',
                       'Clara Cordes (Cordes Planung)', 'Dirk Decker (Decker Haustechnik)',
                       'Eva Engel (Engel Statik)'].join(' · ')],
    ['ein sehr langes Wort', 'Bauunternehmung-Mustermann-und-Soehne-Generalunternehmer-GmbH'],
    ['eine lange Adresse', 'vorname.nachname@sehr-lange-firmendomain-beispiel.example.de'],
  ]
  for (const [name, wert] of faelle) {
    for (const format of ['hoch', 'quer']) {
      const z = personenZeilen(wert, font, 8, WER_W[format])
      pruefe(`${name} (${format})`, passt(z, WER_W[format], 8),
             `breiteste ${Math.round(breiteste(z, 8))} pt von ${Math.round(WER_W[format])}: ${JSON.stringify(z)}`)
    }
  }
  pruefe('leer ergibt keine Zeile', personenZeilen('', font, 8, 100).length === 0)
  pruefe('nichts ergibt keine Zeile', personenZeilen(null, font, 8, 100).length === 0)
  pruefe('nur Trennzeichen ergibt keine Zeile', personenZeilen(' · · ', font, 8, 100).length === 0)
}

// ── Metazeilen des Kopfes ───────────────────────────────────────────────────
console.log('\nKopfzeilen (Projekt, Kontakt, E-Mail)')
{
  const faelle = [
    'Neubau Verwaltungsgebäude mit Tiefgarage und Außenanlagen, Bauabschnitt 2',
    'Züblin - Projekt (Züblin AG) · H. Schulz (Dipl.-Ingenieur Dr. Bernhard Schulz)',
    'ein.sehr.langer.name.ohne.leerzeichen@beispiel-einer-langen-domain.example.de',
  ]
  for (const wert of faelle) {
    const z = personenZeilen(wert, font, 9, META_W)
    pruefe(`"${wert.slice(0, 34)}…" passt`, passt(z, META_W, 9),
           `breiteste ${Math.round(breiteste(z, 9))} pt von ${Math.round(META_W)}`)
  }
}

// ── wrapText selbst ─────────────────────────────────────────────────────────
console.log('\nZeilenumbruch')
{
  const lang = 'A'.repeat(400)
  const z = wrapText(lang, font, 9, 100)
  pruefe('ein 400 Zeichen langes Wort wird zerlegt', z.length > 1, String(z.length))
  pruefe('und jedes Stück passt', passt(z, 100, 9),
         `breiteste ${Math.round(breiteste(z, 9))} pt`)
  pruefe('nichts geht dabei verloren', z.join('') === lang)

  const satz = wrapText('Das ist ein ganz normaler Satz mit mehreren Wörtern darin.', font, 9, 120)
  pruefe('normaler Satz bricht an den Wörtern', satz.length > 1 && passt(satz, 120, 9))
  pruefe('Absätze bleiben erhalten',
         wrapText('Eins\n\nZwei', font, 9, 200).filter(z => z === '').length === 1)
  pruefe('leerer Text ergibt nichts Breites', passt(wrapText('', font, 9, 50), 50, 9))
}

// ---------------------------------------------------------------------------
// Das PDF darf nie an einem Zeichen zerbrechen
//
// Die Standardschriften von pdf-lib koennen nur WinAnsi (CP1252). drawText
// wirft bei jedem anderen Zeichen eine Ausnahme - und zwar erst zur Laufzeit,
// mitten im Erzeugen. Aufgefallen ist das am Haken hinter einem Zustaendigen,
// der geliefert hat: Die Notiz liess sich dann gar nicht mehr als PDF
// verschicken. Deshalb geht in notePdf.js jeder gezeichnete Text durch
// pdfSafe().
// ---------------------------------------------------------------------------
{
  console.log('\nZeichen, die WinAnsi nicht kennt')

  pruefe('Haken wird zu [x]', pdfSafe('A. Weber \u2713') === 'A. Weber [x]')
  pruefe('Pfeil wird zu ->', pdfSafe('a \u2192 b') === 'a -> b')
  pruefe('Emoji wird zu ?', pdfSafe('\u{1F600}') === '?')
  pruefe('Umlaute bleiben', pdfSafe('Lüftung, Grüße') === 'Lüftung, Grüße')
  pruefe('Mittelpunkt bleibt', pdfSafe('A \u00b7 B') === 'A \u00b7 B')

  const quelle = fs.readFileSync(new URL('../src/notePdf.js', import.meta.url), 'utf8')
  const ungeschuetzt = quelle.split('\n')
    .filter(z => z.includes('drawText(') && !z.includes('drawText(pdfSafe('))
    .filter(z => !z.trim().startsWith('//'))
  pruefe('jedes drawText in notePdf.js geht durch pdfSafe',
         ungeschuetzt.length === 0, ungeschuetzt.join(' | '))

  // Der eigentliche Beweis: ein Punkt mit abgehaktem Zustaendigen erzeugt
  // wirklich ein PDF. Ohne pdfSafe bricht genau das hier ab.
  const punkte = [
    { id: 't1', no: 1, topic: 'Lüftung', description: 'Revisionsklappen nachweisen.',
      status: 'offen', responsible: 'A. Weber \u00b7 B. Kurz', deadline: '2027-02-01',
      zustaendige: [{ name: 'A. Weber', frist: '2026-12-05', erledigtAm: '2026-12-17' },
                    { name: 'B. Kurz',  frist: '2027-02-01', erledigtAm: '' }] },
    { id: 't2', no: 2, topic: 'Dach', description: 'Attikaanschluss prüfen.',
      status: 'offen', responsible: 'C. Lang', deadline: '2027-03-01', zustaendige: [] },
    { id: 't3', no: 3, topic: 'Fassade', description: 'Musterachse freigeben.',
      status: 'offen', responsible: 'D. Roth \u00b7 E. Frank', deadline: '2027-01-20',
      zustaendige: [{ name: 'D. Roth',  frist: '2027-01-20', erledigtAm: '' },
                    { name: 'E. Frank', frist: '2027-01-20', erledigtAm: '' }] },
  ]
  const notiz = { id: 'n', subject: 'Prüfnotiz', type: 'besprechung', date: '2026-12-17',
                  content: '<p>Text</p>', participants: [], tasks: punkte, actionItems: punkte }

  let b64 = ''
  try {
    b64 = await buildNotePdf(notiz, null, '427 Prüfprojekt', null, null, 'quer')
  } catch (e) {
    b64 = ''
    console.log('    Ausnahme:', e.message)
  }
  pruefe('PDF mit abgehaktem Zuständigen entsteht', b64.length > 0)

  if (b64) {
    const buf = Buffer.from(b64, 'base64')
    const bin = buf.toString('latin1')
    let roh = '', pos = 0
    while (true) {
      const a = bin.indexOf('stream\n', pos); if (a < 0) break
      const e = bin.indexOf('\nendstream', a); if (e < 0) break
      try { roh += zlib.inflateSync(buf.subarray(a + 7, e)).toString('latin1') } catch {}
      pos = e + 5
    }
    const text = [...roh.matchAll(/<([0-9A-Fa-f]+)>\s*Tj/g)]
      .map(m => Buffer.from(m[1], 'hex').toString('latin1'))

    pruefe('abgehakter Zuständiger ist als erledigt gekennzeichnet',
           text.includes('A. Weber [x]'), text.join(' | '))
    pruefe('zweiter Zuständiger steht in eigener Zeile', text.includes('B. Kurz'))
    pruefe('jede eigene Frist steht im PDF',
           text.includes('05.12.2026') && text.includes('01.02.2027'))
    pruefe('ein einzelner Zuständiger behält seine Frist',
           text.includes('C. Lang') && text.includes('01.03.2027'))
    // Gemeinsame Frist: zwei Namen, aber das Datum nur einmal.
    pruefe('gemeinsame Frist steht nur einmal',
           text.filter(t => t === '20.01.2027').length === 1,
           text.filter(t => t === '20.01.2027').length + 'x')
  }
}

console.log(fehler ? `\n${fehler} Fehler\n` : '\nAlles in Ordnung\n')
process.exit(fehler ? 1 : 0)
