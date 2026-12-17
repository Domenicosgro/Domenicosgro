/**
 * Prueft das Buero-Logo: die eingebettete Vorgabe, die Regel dahinter und
 * dass daraus wirklich ein PDF wird.
 *
 * Hintergrund: Bis zum 17.12.2026 lag das Buero-Logo ausschliesslich im
 * localStorage jedes einzelnen Browsers - und es gab keine Oberflaeche, es zu
 * aendern. Wer dort das alte GHBA-Logo stehen hatte, bekam es in jedem Projekt
 * ohne eigenes Logo gedruckt, ohne Moeglichkeit, das abzustellen.
 *
 *   npm run pruefe:logo
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { PDFDocument } from 'pdf-lib'
import { logoAus, LOGO_KEY, LOGO_LEER } from '../src/hooks/useLogo.js'
import { logoBueroVorgabe } from '../src/assets/logoBuero.js'

const hier = dirname(fileURLToPath(import.meta.url))
const wurzel = join(hier, '..')

let gruen = 0, rot = 0
const pruefe = (name, ok, hinweis = '') => {
  if (ok) { gruen++; console.log('  ok   ' + name) }
  else    { rot++;   console.log('  FEHL ' + name + (hinweis ? ' – ' + hinweis : '')) }
}
const titel = (t) => console.log('\n' + t)

// ── Die Vorgabe stimmt mit der Bilddatei ueberein ────────────────────────
//
// Das Modul ist erzeugt. Wer das PNG austauscht und npm run logo:einbetten
// vergisst, merkt es sonst erst, wenn ein Protokoll das alte Logo traegt.
titel('Vorgabe und Bilddatei')
{
  const png = readFileSync(join(wurzel, 'src', 'assets', 'logo-buero.png'))
  const erwartet = 'data:image/png;base64,' + png.toString('base64')
  pruefe('logoBuero.js ist aus logo-buero.png erzeugt', logoBueroVorgabe === erwartet,
         'npm run logo:einbetten laufen lassen')
  pruefe('die Quelle ist ein PNG', png.slice(0, 8).toString('hex') === '89504e470d0a1a0a')
}

// ── Es ist das Komplizen-Logo, nicht das alte ────────────────────────────
titel('Es ist das richtige Logo')
{
  const bytes = Buffer.from(logoBueroVorgabe.split(',')[1], 'base64')
  const breite = bytes.readUInt32BE(16), hoehe = bytes.readUInt32BE(20)
  pruefe('brauchbare Groesse fuer einen Briefkopf', breite >= 800 && breite <= 2400,
         `${breite}x${hoehe}`)
  pruefe('Querformat wie der Schriftzug', breite > hoehe * 1.5, `${breite}x${hoehe}`)
  // Farbtyp 6 = RGBA: der Hintergrund ist durchsichtig und nicht weiss.
  pruefe('durchsichtiger Hintergrund', bytes[25] === 6, 'PNG-Farbtyp ' + bytes[25])
  pruefe('sprengt keine Datenbank', logoBueroVorgabe.length < 150 * 1024,
         Math.round(logoBueroVorgabe.length / 1024) + ' KB')
}

// ── Die Regel ────────────────────────────────────────────────────────────
titel('Welches Logo gilt')
{
  pruefe('nichts hinterlegt → Vorgabe', logoAus('') === logoBueroVorgabe)
  pruefe('eigenes Logo gilt',           logoAus('data:image/png;base64,AAAA') === 'data:image/png;base64,AAAA')
  pruefe('ausdruecklich leer → keins',  logoAus(LOGO_LEER) === '')
  // Die Gegenprobe: "leer" darf nicht als "nichts hinterlegt" durchgehen,
  // sonst kaeme das Logo nach dem Entfernen wieder.
  pruefe('"leer" ist nicht dasselbe wie "nichts"', logoAus(LOGO_LEER) !== logoAus(''))
}

// ── Der Schluessel ───────────────────────────────────────────────────────
//
// Beim Markenwechsel lag in jedem Browser noch das alte Logo unter v1. Nur ein
// neuer Schluessel laesst alle einmal bei der Vorgabe anfangen.
titel('Der alte Stand kommt nicht zurueck')
{
  pruefe('der Schluessel ist v2', LOGO_KEY === 'bb_logo_v2', LOGO_KEY)
  const quelle = readFileSync(join(wurzel, 'src', 'hooks', 'useLogo.js'), 'utf8')
  pruefe('v1 wird nirgends mehr gelesen', !quelle.includes('bb_logo_v1'))
}

// ── Und es wird wirklich ein PDF daraus ──────────────────────────────────
//
// Der eigentliche Zweck der data:-Adresse. Eine gewoehnliche Adresse wuerde
// hier scheitern, und zwar erst beim Erzeugen eines Protokolls.
titel('pdf-lib bettet die Vorgabe ein')
{
  let eingebettet = null, fehler = ''
  try {
    const pdf = await PDFDocument.create()
    eingebettet = await pdf.embedPng(logoBueroVorgabe.split(',')[1])
    const seite = pdf.addPage([595, 842])
    seite.drawImage(eingebettet, { x: 40, y: 760, width: 150, height: 150 * eingebettet.height / eingebettet.width })
    const bytes = await pdf.save()
    pruefe('ein Protokoll mit Vorgabe-Logo entsteht', bytes.length > 1000,
           bytes.length + ' Bytes')
  } catch (e) { fehler = e.message }
  pruefe('kein Fehler beim Einbetten', !fehler, fehler)
  pruefe('das Bild hat Masse', !!eingebettet && eingebettet.width > 0)
}

console.log(`\n${gruen} gruen, ${rot} rot`)
process.exit(rot ? 1 : 0)
