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
import { PDFDocument, StandardFonts } from 'pdf-lib'
import { wrapText, personenZeilen } from '../src/pdfText.js'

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

console.log(fehler ? `\n${fehler} Fehler\n` : '\nAlles in Ordnung\n')
process.exit(fehler ? 1 : 0)
