/**
 * Prüft das Einlesen eines fremden Protokolls (src/fremdProtokollText.js).
 *
 * Der Teil, auf den es ankommt: **Punktnummern und Termine eines fremden
 * Protokolls müssen aus dem Dokument kommen, nicht aus einem Modell.** Hier
 * wird deshalb die stumpfe Geometrie geprüft, die vor der KI läuft: Aus
 * Textstücken mit Koordinaten wieder Zeilen und Spalten machen, Nummern
 * erkennen, Fortsetzungszeilen anhängen, und einen Scan als solchen erkennen.
 *
 * Aufruf:  npm run pruefe:fremdprotokoll
 */
import { createRequire } from 'module'
import { zeilenAus, zeilenText, istScan, datumAus, kopfdatenAus, punkteAusZeilen }
  from '../src/fremdProtokollText.js'
import { fremdRolle, fremdKontext, fremdAusgeblendet, sichtbareItems, fremdZiele,
         fremdAnhaengen, renumberItems, fremdReiheTitel } from '../src/utils.js'

// Die Serverseite ist CommonJS.
const { punkteAus, abschnitte } = createRequire(import.meta.url)('../server/fremdprotokoll.js')

let fehler = 0
const pruefe = (name, ok, extra = '') => {
  console.log((ok ? '  ok   ' : '  FEHL ') + name + (ok ? '' : '  -> ' + extra))
  if (!ok) fehler++
}

// Ein Stück, wie pdfjs es liefert.
const s = (text, x, y) => ({ text, x, y })

// ── Zeilen und Spalten ──────────────────────────────────────────────────────
console.log('\nZeilen und Spalten aus Koordinaten')
{
  // Eine Tabellenzeile: Nummer | Thema | Zuständig | Termin
  const zeilen = zeilenAus([
    s('4.2', 56, 700), s('Lüftungszentrale', 95, 700), s('Meyer', 400, 700), s('15.01.2027', 470, 700),
    s('4.3', 56, 684), s('Brandschotts', 95, 684), s('Schulz', 400, 684),
  ])
  pruefe('zwei Zeilen', zeilen.length === 2, String(zeilen.length))
  pruefe('vier Spalten in der ersten', zeilen[0].spalten.length === 4,
         JSON.stringify(zeilen[0].spalten))
  pruefe('Nummer steht allein', zeilen[0].spalten[0] === '4.2', zeilen[0].spalten[0])
  pruefe('Termin bleibt heil', zeilen[0].spalten[3] === '15.01.2027')

  // Wörter einer Spalte, die pdfjs einzeln liefert, gehören zusammen
  const eine = zeilenAus([
    s('Die', 95, 700), s('Lüftung', 112, 700), s('ist', 148, 700), s('fertig.', 160, 700),
  ])
  pruefe('Wörter einer Spalte bleiben ein Satz',
         eine[0].spalten.length === 1 && eine[0].spalten[0] === 'Die Lüftung ist fertig.',
         JSON.stringify(eine[0].spalten))

  // Leichte Höhenunterschiede (hochgestellt, andere Schriftgröße) trennen nicht
  const schief = zeilenAus([s('4.2', 56, 700), s('Thema', 95, 701.8)])
  pruefe('kleine Höhenunterschiede trennen nicht', schief.length === 1, String(schief.length))

  // Von oben nach unten, auch wenn die Stücke durcheinander kommen
  const reihenfolge = zeilenAus([s('unten', 56, 600), s('oben', 56, 700), s('mitte', 56, 650)])
  pruefe('Reihenfolge von oben nach unten',
         reihenfolge.map(z => z.spalten[0]).join(',') === 'oben,mitte,unten',
         JSON.stringify(reihenfolge.map(z => z.spalten[0])))

  pruefe('nichts hinein, nichts heraus', zeilenAus([]).length === 0)
  pruefe('Murks ergibt nichts', zeilenAus([{ text: '   ' }, null]).length === 0)
  pruefe('Spaltentext mit Tabulator', zeilenText(zeilen).split('\n')[0].includes('\t'))
}

// ── Punkte ──────────────────────────────────────────────────────────────────
console.log('\nPunkte erkennen')
{
  const zeilen = zeilenAus([
    s('4.2', 56, 700), s('Lüftungszentrale', 95, 700), s('Meyer', 400, 700),
    s('Der Standort wurde geändert.', 95, 686),
    s('4.3', 56, 668), s('Brandschotts', 95, 668),
    s('5', 56, 650), s('Termine', 95, 650),
  ])
  const punkte = punkteAusZeilen(zeilen)
  pruefe('drei Punkte', punkte.length === 3, JSON.stringify(punkte.map(p => p.nummer)))
  pruefe('Nummern aus dem Dokument', punkte.map(p => p.nummer).join(',') === '4.2,4.3,5',
         JSON.stringify(punkte.map(p => p.nummer)))
  pruefe('Fortsetzungszeile hängt am Punkt davor',
         punkte[0].text.includes('Standort wurde geändert'), punkte[0].text)
  pruefe('und erzeugt keinen eigenen Punkt', !punkte.some(p => /^Der Standort/.test(p.nummer || '')))

  const imText = punkteAusZeilen(zeilenAus([s('4.2 Lüftungszentrale', 56, 700)]))
  pruefe('Nummer am Satzanfang wird abgetrennt',
         imText[0]?.nummer === '4.2' && imText[0]?.text === 'Lüftungszentrale',
         JSON.stringify(imText))

  const top = punkteAusZeilen(zeilenAus([s('TOP 3', 56, 700), s('Sonstiges', 95, 700)]))
  pruefe('„TOP 3" wird als Nummer 3 gelesen', top[0]?.nummer === '3', JSON.stringify(top))

  const tief = punkteAusZeilen(zeilenAus([s('4.2.1', 56, 700), s('Unterpunkt', 95, 700)]))
  pruefe('mehrstufige Nummern bleiben', tief[0]?.nummer === '4.2.1', JSON.stringify(tief))

  const ohne = punkteAusZeilen(zeilenAus([s('Einleitung ohne Nummer', 56, 700)]))
  pruefe('Text vor dem ersten Punkt erzeugt keinen Punkt', ohne.length === 0, JSON.stringify(ohne))

  // Ein Datum am Zeilenanfang ist keine Punktnummer
  const datum = punkteAusZeilen(zeilenAus([s('15.01.2027', 56, 700), s('Dichtheitsprüfung', 95, 700)]))
  pruefe('ein Datum wird nicht zur Punktnummer',
         !datum.some(p => p.nummer === '15.01.2027'), JSON.stringify(datum))
  // Mit zweistelligem Jahr sieht ein Datum wie eine mehrstufige Nummer aus.
  const kurzDatum = punkteAusZeilen(zeilenAus([
    s('4.2', 56, 700), s('Lüftung', 95, 700),
    s('15.01.27', 56, 686), s('Dichtheitsprüfung', 95, 686),
  ]))
  pruefe('auch „15.01.27" wird nicht zur Punktnummer',
         kurzDatum.length === 1 && kurzDatum[0].nummer === '4.2',
         JSON.stringify(kurzDatum))
  pruefe('die Terminzeile hängt am Punkt davor',
         kurzDatum[0].text.includes('Dichtheitsprüfung'), kurzDatum[0].text)
}

// ── Scan erkennen ───────────────────────────────────────────────────────────
console.log('\nScan erkennen')
{
  pruefe('leeres PDF ist ein Scan', istScan({ zeichen: 0, seiten: 3 }))
  pruefe('ein paar Krümel sind ein Scan', istScan({ zeichen: 40, seiten: 2 }))
  pruefe('eine beschriebene Seite nicht', !istScan({ zeichen: 2400, seiten: 1 }))
  pruefe('vier beschriebene Seiten nicht', !istScan({ zeichen: 9000, seiten: 4 }))
  pruefe('ohne Seiten gilt es als Scan', istScan({ zeichen: 500, seiten: 0 }))
}

// ── Datum ───────────────────────────────────────────────────────────────────
console.log('\nDatum')
{
  pruefe('12.03.2026', datumAus('vom 12.03.2026') === '2026-03-12', datumAus('vom 12.03.2026'))
  pruefe('einstellig', datumAus('2.3.2026') === '2026-03-02', datumAus('2.3.2026'))
  pruefe('zweistelliges Jahr', datumAus('02.03.26') === '2026-03-02', datumAus('02.03.26'))
  pruefe('mit Schrägstrich', datumAus('12/03/2026') === '2026-03-12')
  pruefe('13. Monat ist kein Datum', datumAus('12.13.2026') === '')
  pruefe('kein Datum ergibt nichts', datumAus('Baubesprechung') === '')
  pruefe('nichts ergibt nichts', datumAus(null) === '')
}

// ── Kopfdaten ───────────────────────────────────────────────────────────────
console.log('\nKopfdaten')
{
  const kopf = kopfdatenAus([
    'Ingenieurbüro Meyer GmbH',
    'Protokoll der TGA-Besprechung Nr. 12',
    'Datum: 02.12.2026',
    'Verfasser: Dipl.-Ing. A. Meyer',
    '',
    '4.2\tLüftungszentrale',
  ].join('\n'))
  pruefe('Nummer gefunden', kopf.nummer === '12', kopf.nummer)
  pruefe('Datum gefunden', kopf.datum === '2026-12-02', kopf.datum)
  pruefe('Verfasser gefunden', kopf.verfasser === 'Dipl.-Ing. A. Meyer', kopf.verfasser)
  pruefe('Bezeichnung gefunden', /TGA-Besprechung/.test(kopf.bezeichnung), kopf.bezeichnung)

  const leer = kopfdatenAus('Nur irgendein Text ohne alles.')
  pruefe('was nicht dasteht, bleibt leer',
         !leer.nummer && !leer.datum && !leer.verfasser, JSON.stringify(leer))
  pruefe('nichts stürzt nicht ab', typeof kopfdatenAus(null).datum === 'string')
}

// ── Was die KI zurückgibt, wird gegen das Dokument geprüft ─────────────────
//
// Der Kern der ganzen Funktion: Ein fremdes Protokoll ist die Aussage eines
// Dritten. Steht darin „Pkt. 4.2, Frist 15.01.", muss genau das herauskommen.
// Eine erfundene fremde Nummer oder Frist im eigenen Protokoll wäre schlimmer
// als gar keine.
console.log('\nAntwort des Modells gegen das Dokument prüfen')
{
  const imDokument = ['4.2', '4.3', '5']

  const gut = punkteAus(JSON.stringify({ punkte: [
    { nummer: '4.2', thema: 'Lüftungszentrale', text: 'Standort geändert.',
      zustaendig: 'Meyer', frist: '2027-01-15', art: 'massnahme' },
  ] }), imDokument, new Date('2026-12-11T12:00:00Z'))
  pruefe('eine Nummer aus dem Dokument bleibt', gut[0]?.nummer === '4.2', JSON.stringify(gut))
  pruefe('Frist bleibt', gut[0]?.frist === '2027-01-15')
  pruefe('Maßnahme erkannt', gut[0]?.massnahme === true)

  const erfunden = punkteAus(JSON.stringify({ punkte: [
    { nummer: '9.9', thema: 'Erfundener Punkt', text: 'steht so nicht da' },
  ] }), imDokument)
  pruefe('eine erfundene Nummer wird verworfen', erfunden[0]?.nummer === '',
         JSON.stringify(erfunden))
  pruefe('der Punkt selbst bleibt aber erhalten', erfunden.length === 1)

  const umgeschrieben = punkteAus(JSON.stringify({ punkte: [
    { nummer: '1', thema: 'Umnummeriert', text: 'war 4.2' },
  ] }), imDokument)
  pruefe('eine umgeschriebene Nummer wird verworfen', umgeschrieben[0]?.nummer === '')

  const ohneListe = punkteAus(JSON.stringify({ punkte: [
    { nummer: '4.2', thema: 'Ohne Vorgabe' },
  ] }), [])
  pruefe('ohne Nummern im Dokument wird die des Modells genommen',
         ohneListe[0]?.nummer === '4.2', JSON.stringify(ohneListe))

  const unsinn = punkteAus(JSON.stringify({ punkte: [
    { nummer: 'TOP A', thema: 'Keine Zahl' },
  ] }), [])
  pruefe('was keine Nummer ist, wird keine', unsinn[0]?.nummer === '')

  const nachsten = punkteAus(JSON.stringify({ punkte: [
    { nummer: '4.3', thema: 'Brandschotts', frist: 'nächste Woche' },
  ] }), imDokument)
  pruefe('„nächste Woche" ist keine Frist', nachsten[0]?.frist === '', nachsten[0]?.frist)

  pruefe('ohne Thema und ohne Text kein Punkt',
         punkteAus(JSON.stringify({ punkte: [{ nummer: '5' }] }), imDokument).length === 0)
  pruefe('Prosa ergibt keine Punkte', punkteAus('Ich habe nichts gefunden.', imDokument).length === 0)
}

// ── Abschnitte ─────────────────────────────────────────────────────────────
console.log('\nAbschnitte')
{
  const text = Array.from({ length: 300 }, (_, i) => `4.${i}\tThema ${i}\tMeyer`).join('\n')
  const { teile, gekuerzt } = abschnitte(text, 500, 8)
  pruefe('wird aufgeteilt', teile.length > 1, String(teile.length))
  pruefe('nie mitten in einer Zeile',
         teile.every(a => a.split('\n').every(z => !z || /^4\.\d+\t/.test(z))),
         JSON.stringify(teile[0].split('\n').slice(0, 2)))
  pruefe('Deckel greift und wird gemeldet', teile.length === 8 && gekuerzt === true)
  pruefe('kurzer Text bleibt ein Abschnitt',
         abschnitte('eine Zeile', 500).teile.length === 1)
  pruefe('leer ergibt nichts', abschnitte('', 500).teile.length === 0)
}

// ── Reihen: Folgeausgaben, Ausblenden, Altbestand ───────────────────────────
console.log('\nReihen, Ausgaben und Ausblenden')
{
  const P = (id, level, extra = {}) => ({ id, level, topic: id, ...extra })
  const reihe   = (id, extra = {}) => P(id, 1, { fremd: { rolle: 'reihe', bezeichnung: id, ...extra } })
  const ausgabe = (id, lvl, extra = {}) => P(id, lvl, { fremd: { rolle: 'ausgabe', ...extra } })
  const fremdPunkt = (id, lvl, nr) => P(id, lvl, { fremdNr: nr })

  // 1  TGA (Reihe)
  // 1.1   Nr. 12            1.2   Nr. 13
  // 1.1.1 [4.2]             1.2.1 [3.1]
  // 2  Eigener Punkt
  const welt = [
    reihe('TGA'),
    ausgabe('nr12', 2), fremdPunkt('p42', 3, '4.2'),
    ausgabe('nr13', 2), fremdPunkt('p31', 3, '3.1'),
    P('eigen', 1),
  ]

  pruefe('Rolle der Reihe', fremdRolle(welt[0]) === 'reihe', String(fremdRolle(welt[0])))
  pruefe('Altdaten ohne Rolle gelten als Ausgabe',
         fremdRolle({ fremd: { bezeichnung: 'alt' } }) === 'ausgabe')
  pruefe('eigener Punkt hat keine Rolle', fremdRolle(welt[5]) === null)

  const k = fremdKontext(welt, 2)
  pruefe('Kontext kennt Reihe und Ausgabe', k.reihe?.id === 'TGA' && k.ausgabe?.id === 'nr12',
         JSON.stringify([k.reihe?.id, k.ausgabe?.id]))
  pruefe('zweite Ausgabe: richtige Zuordnung', fremdKontext(welt, 4).ausgabe?.id === 'nr13',
         fremdKontext(welt, 4).ausgabe?.id)
  pruefe('eigener Punkt hat keinen fremden Kontext',
         !fremdKontext(welt, 5).reihe && !fremdKontext(welt, 5).ausgabe)

  // Ausblenden der Reihe trifft alles darunter, aber nichts daneben
  const reiheAus = [{ ...welt[0], fremd: { ...welt[0].fremd, ausgeblendet: true } }, ...welt.slice(1)]
  pruefe('Reihe ausgeblendet: Behälter weg', fremdAusgeblendet(reiheAus, 0))
  pruefe('Reihe ausgeblendet: Punkt weg', fremdAusgeblendet(reiheAus, 2))
  pruefe('Reihe ausgeblendet: eigener Punkt bleibt', !fremdAusgeblendet(reiheAus, 5))
  pruefe('sichtbareItems lässt nur den eigenen Punkt',
         sichtbareItems(reiheAus).map(i => i.id).join(',') === 'eigen',
         sichtbareItems(reiheAus).map(i => i.id).join(','))

  // Eine EINZELNE Ausgabe ausblenden
  const eineAus = welt.map(i => i.id === 'nr12'
    ? { ...i, fremd: { ...i.fremd, ausgeblendet: true } } : i)
  pruefe('einzelne Ausgabe: nur sie und ihre Punkte weg',
         sichtbareItems(eineAus).map(i => i.id).join(',') === 'TGA,nr13,p31,eigen',
         sichtbareItems(eineAus).map(i => i.id).join(','))

  // Ziele zum Anhängen
  const ziele = fremdZiele(welt)
  pruefe('genau ein Ziel (die Reihe)', ziele.length === 1, JSON.stringify(ziele))
  pruefe('Ziel zählt die Ausgaben', ziele[0]?.ausgaben === 2, String(ziele[0]?.ausgaben))
  pruefe('Ausgabe in einer Reihe ist kein eigenes Ziel',
         !ziele.some(z => z.id === 'nr12' || z.id === 'nr13'))

  const altZiele = fremdZiele([ausgabe('alt', 1, { bezeichnung: 'Statik' }), fremdPunkt('a1', 2, '2')])
  pruefe('Einzelstück ist ein Ziel und als Altbestand erkannt',
         altZiele.length === 1 && altZiele[0].altbestand === true && altZiele[0].name === 'Statik',
         JSON.stringify(altZiele))
}

// ── Einhängen ───────────────────────────────────────────────────────────────
console.log('\nEinhängen einer Ausgabe')
{
  const bau = (id, lvl, extra = {}) => ({ id, level: lvl, topic: id, ...extra })
  const neueReihe   = bau('R', 1, { fremd: { rolle: 'reihe', bezeichnung: 'TGA' } })
  const neueAusgabe = bau('A', 2, { fremd: { rolle: 'ausgabe', nummer: '13' } })
  const neuePunkte  = [bau('N1', 3, { fremdNr: '1.1' }), bau('N2', 3, { fremdNr: '1.2' })]
  const paket = () => ({
    reihe:   { ...neueReihe },
    ausgabe: { ...neueAusgabe },
    punkte:  neuePunkte.map(p => ({ ...p })),
  })

  // 1 · Neue Reihe am Ende
  {
    const vorher = [bau('eigen', 1)]
    const raus   = fremdAnhaengen(vorher, null, paket())
    pruefe('neue Reihe kommt ans Ende',
           raus.map(i => `${i.no}:${i.id}`).join(' ') === '1:eigen 2:R 2.1:A 2.1.1:N1 2.1.2:N2',
           raus.map(i => `${i.no}:${i.id}`).join(' '))
    pruefe('Ebenen 1/2/3',
           raus.slice(1).map(i => i.level).join('') === '1233',
           raus.slice(1).map(i => i.level).join(''))
  }

  // 2 · An eine bestehende Reihe – und zwar VOR den eigenen Punkt danach
  {
    const vorher = [
      bau('R0', 1, { fremd: { rolle: 'reihe', bezeichnung: 'TGA' } }),
      bau('A0', 2, { fremd: { rolle: 'ausgabe', nummer: '12' } }),
      bau('P0', 3, { fremdNr: '4.2' }),
      bau('eigen', 1),
    ]
    const raus = fremdAnhaengen(vorher, 'R0', paket())
    pruefe('Folgeausgabe steht hinter der ersten',
           raus.map(i => `${i.no}:${i.id}`).join(' ')
             === '1:R0 1.1:A0 1.1.1:P0 1.2:A 1.2.1:N1 1.2.2:N2 2:eigen',
           raus.map(i => `${i.no}:${i.id}`).join(' '))
    pruefe('fremde Nummern bleiben erhalten',
           raus.find(i => i.id === 'N1').fremdNr === '1.1' &&
           raus.find(i => i.id === 'P0').fremdNr === '4.2')

    // Ziel ist eine Ausgabe -> gemeint ist ihre Reihe
    const ueberAusgabe = fremdAnhaengen(vorher, 'A0', paket())
    pruefe('eine Ausgabe als Ziel landet in ihrer Reihe',
           ueberAusgabe.map(i => i.id).join(',') === raus.map(i => i.id).join(','),
           ueberAusgabe.map(i => i.id).join(','))
  }

  // 3 · Altbestand: aus dem Einzelstück wird eine Reihe
  {
    const vorher = [
      bau('alt', 1, { fremd: { bezeichnung: 'TGA Nr. 12' } }),   // ohne rolle = Altdaten
      bau('altP1', 2, { fremdNr: '4.2' }),
      bau('altP2', 2, { fremdNr: '4.3' }),
      bau('eigen', 1),
    ]
    const raus = fremdAnhaengen(vorher, 'alt', paket())
    pruefe('Reihe entsteht über dem Einzelstück',
           raus.map(i => `${i.no}:${i.id}`).join(' ')
             === '1:R 1.1:alt 1.1.1:altP1 1.1.2:altP2 1.2:A 1.2.1:N1 1.2.2:N2 2:eigen',
           raus.map(i => `${i.no}:${i.id}`).join(' '))
    pruefe('das Einzelstück bleibt eine Ausgabe',
           fremdRolle(raus.find(i => i.id === 'alt')) === 'ausgabe')
    pruefe('alte Punkte behalten ihre fremde Nummer',
           raus.find(i => i.id === 'altP1').fremdNr === '4.2')
    pruefe('Kontext trägt danach durch',
           fremdKontext(raus, 2).reihe?.id === 'R' && fremdKontext(raus, 2).ausgabe?.id === 'alt')

    // Ausgeblendet bleibt ausgeblendet
    const warAus = vorher.map(i => i.id === 'alt'
      ? { ...i, fremd: { ...i.fremd, ausgeblendet: true } } : i)
    const rausAus = fremdAnhaengen(warAus, 'alt', paket())
    pruefe('ausgeblendetes Einzelstück bleibt ausgeblendet',
           rausAus[0].fremd.ausgeblendet === true && fremdAusgeblendet(rausAus, 2) === true)

    // Ebene 3 fällt beim Einrücken nicht aus der Gliederung
    const mitTief = [
      bau('alt', 1, { fremd: { bezeichnung: 'TGA' } }),
      bau('tiefP', 2, { fremdNr: '4.2' }),
      bau('tiefKind', 3),
    ]
    const rausTief = fremdAnhaengen(mitTief, 'alt', paket())
    pruefe('nichts geht über Ebene 3 hinaus',
           rausTief.every(i => (i.level ?? 1) <= 3),
           JSON.stringify(rausTief.map(i => i.level)))
  }

  // Unbekanntes Ziel: lieber eine neue Reihe als nichts
  {
    const raus = fremdAnhaengen([bau('eigen', 1)], 'gibtsnicht', paket())
    pruefe('unbekanntes Ziel wird neue Reihe',
           raus.map(i => i.id).join(',') === 'eigen,R,A,N1,N2',
           raus.map(i => i.id).join(','))
  }

  // Nummerierung (lag bis Dezember 2026 in ProtocolItems)
  {
    const raus = renumberItems([
      { level: 1 }, { level: 2 }, { level: 3 }, { level: 3 }, { level: 2 }, { level: 1 },
    ])
    pruefe('renumberItems nummeriert wie bisher',
           raus.map(i => i.no).join(' ') === '1 1.1 1.1.1 1.1.2 1.2 2',
           raus.map(i => i.no).join(' '))
  }
}

// ── Name der Reihe ─────────────────────────────────────────────
console.log('\nName der Reihe')
{
  const f = fremdReiheTitel
  pruefe('Nummer am Ende faellt weg', f('Protokoll der TGA-Besprechung Nr. 12') === 'Protokoll der TGA-Besprechung', f('Protokoll der TGA-Besprechung Nr. 12'))
  pruefe('auch ohne Punkt', f('TGA-Besprechung Nr 7') === 'TGA-Besprechung', f('TGA-Besprechung Nr 7'))
  pruefe('auch ausgeschrieben', f('Jour fixe Nummer 3') === 'Jour fixe', f('Jour fixe Nummer 3'))
  pruefe('mit Trennzeichen', f('Planungsrunde \u00b7 Nr. 4') === 'Planungsrunde', f('Planungsrunde \u00b7 Nr. 4'))
  pruefe('ohne Nummer bleibt alles stehen', f('TGA-Besprechung') === 'TGA-Besprechung')
  pruefe('Nummer mitten im Namen bleibt', f('Besprechung Nr. 12 zur Fassade') === 'Besprechung Nr. 12 zur Fassade',
         f('Besprechung Nr. 12 zur Fassade'))
  pruefe('nur eine Nummer ergibt keinen leeren Namen', f('Nr. 12') === 'Nr. 12', f('Nr. 12'))
  pruefe('leer bleibt leer', f('') === '' && f(null) === '')
}

console.log(fehler ? `\n${fehler} Fehler\n` : '\nAlles in Ordnung\n')
process.exit(fehler ? 1 : 0)
