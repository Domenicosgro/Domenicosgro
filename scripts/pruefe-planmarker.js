#!/usr/bin/env node
/**
 * Planausschnitt und Marker im Protokoll.
 *
 * Geprüft wird die RECHNUNG, nicht das Malen: Wo liegt das Fenster um den
 * Pin, welche Stelle gilt für eine Maßnahme, und welche Nummer trägt der
 * Marker. Das Zeichnen selbst (Canvas) gehört in den Browser.
 *
 * Der wichtigste Fall ist der eingefrorene Pin: Ein Protokoll ist eine
 * Urkunde. Wird der Mangel später verschoben, muss das Protokoll von damals
 * unverändert bleiben.
 */
const path = require('path')
const { pathToFileURL } = require('url')

let gruen = 0, rot = 0
const pruefe = (name, bedingung, zusatz = '') => {
  if (bedingung) { gruen++; console.log(`  ok   ${name}`) }
  else { rot++; console.log(`  FEHL ${name}${zusatz ? ` – ${zusatz}` : ''}`) }
}
const gleich = (name, ist, soll) =>
  pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), `ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`)

;(async () => {
  const laden = async (datei) =>
    await import(pathToFileURL(path.join(__dirname, '..', 'src', datei)).href)

  const { ausschnittFenster, ZOOM, PIN_FARBE } = await laden('planAusschnitt.js')
  const { stelleAus, blaetterAus, stelleEinfrieren, markerText, mangelNummer } =
    await laden('protokollPlan.js')

  // ── Fenster um den Pin ─────────────────────────────────────────────────
  console.log('\nAusschnitt: das Fenster um den Pin')
  {
    const f = ausschnittFenster({ x: 0.5, y: 0.5 }, 2000, 1500, 'mittel')
    gleich('Breite = Anteil der Blattbreite', f.sw, 500)
    gleich('Seitenverhältnis 4:3', f.sh, 375)
    pruefe('mittig: Pin in der Mitte des Ausschnitts',
      Math.abs(f.pinX - 0.5) < 0.01 && Math.abs(f.pinY - 0.5) < 0.01)
    pruefe('Fenster liegt im Blatt', f.sx >= 0 && f.sy >= 0 && f.sx + f.sw <= 2000 && f.sy + f.sh <= 1500)
  }
  {
    // Am Rand wird VERSCHOBEN, nicht beschnitten: ein halber Ausschnitt mit
    // dem Pin am Bildrand sagt nicht, wo oben ist.
    const f = ausschnittFenster({ x: 0, y: 0 }, 2000, 1500, 'mittel')
    gleich('linke obere Ecke: Fenster rutscht an den Rand', [f.sx, f.sy], [0, 0])
    gleich('… und behält seine Größe', [f.sw, f.sh], [500, 375])
    pruefe('… der Pin sitzt dann am Rand des Ausschnitts',
      Math.abs(f.pinX) < 0.01 && Math.abs(f.pinY) < 0.01)
  }
  {
    const f = ausschnittFenster({ x: 1, y: 1 }, 2000, 1500, 'mittel')
    gleich('rechte untere Ecke: Fenster rutscht an den Rand', [f.sx, f.sy], [1500, 1125])
    pruefe('… Pin am Ende des Ausschnitts',
      Math.abs(f.pinX - 1) < 0.01 && Math.abs(f.pinY - 1) < 0.01)
  }
  {
    const f = ausschnittFenster({ x: 0.5, y: 0.5 }, 300, 200, 'weit')
    pruefe('schmales Blatt: Fenster wird kleiner statt überzustehen',
      f.sw <= 300 && f.sh <= 200 && f.sx >= 0 && f.sy >= 0)
  }
  {
    const eng = ausschnittFenster({ x: 0.5, y: 0.5 }, 2000, 1500, 'eng')
    const weit = ausschnittFenster({ x: 0.5, y: 0.5 }, 2000, 1500, 'weit')
    pruefe('eng ist enger als weit', eng.sw < weit.sw)
    gleich('Zoomstufen', Object.keys(ZOOM), ['eng', 'mittel', 'weit'])
  }
  {
    const f = ausschnittFenster({ x: -5, y: 99 }, 1000, 1000, 'mittel')
    pruefe('unsinnige Lage wird begrenzt, nicht verrechnet',
      f.sx >= 0 && f.sy >= 0 && f.sx + f.sw <= 1000 && f.sy + f.sh <= 1000)
  }

  // ── Welche Stelle gilt? ────────────────────────────────────────────────
  console.log('\nDie Stelle einer Maßnahme')
  const mangel = {
    id: 'm1', no: 7, planId: 'p1', planSeite: 2, planTitel: 'EG neu',
    position: { x: 0.9, y: 0.9 }, status: 'behoben',
  }
  const maengel = new Map([['m1', mangel]])
  {
    // Der Kernfall: im Protokoll eingefroren, im Mangel inzwischen verschoben.
    const item = {
      id: 'a1', no: 3, defectId: 'm1', defectNo: 7,
      planId: 'p1', planSeite: 1, planTitel: 'EG', position: { x: 0.2, y: 0.3 },
    }
    const s = stelleAus(item, maengel)
    gleich('eingefrorene Stelle gewinnt gegen den Mangel',
      [s.position, s.planSeite], [{ x: 0.2, y: 0.3 }, 1])
    gleich('Herkunft wird vermerkt', s.quelle, 'protokoll')
  }
  {
    const s = stelleAus({ id: 'a2', no: 4, defectId: 'm1' }, maengel)
    gleich('Altbestand: Stelle kommt aus dem Mangel', s.position, { x: 0.9, y: 0.9 })
    gleich('… und das steht auch dran', s.quelle, 'mangel')
  }
  pruefe('Maßnahme ohne Mangelbezug hat keine Stelle',
    stelleAus({ id: 'a3', no: 5 }, maengel) === null)
  pruefe('Mangel ohne Pin ergibt keine Stelle',
    stelleAus({ id: 'a4', defectId: 'mx' }, new Map([['mx', { id: 'mx', no: 9 }]])) === null)
  pruefe('kaputte Eingabe wirft nicht', stelleAus(null) === null)

  // ── Beschriftung der Marker ────────────────────────────────────────────
  console.log('\nBeschriftung: die MANGELnummer')
  gleich('eingefrorene Nummer', markerText({ no: 3, defectNo: 7 }, maengel), 'M7')
  gleich('sonst aus dem Mangel', markerText({ no: 3, defectId: 'm1' }, maengel), 'M7')
  gleich('zur Not aus dem Text',
    markerText({ no: 3, defectId: 'weg', description: '[Mangel 12] Riss' }, new Map()), 'M12')
  gleich('ohne jeden Mangelbezug bleibt die Maßnahmennummer',
    markerText({ no: 3, description: 'Eigene Maßnahme' }, new Map()), '3')
  pruefe('keine erfundene Nummer',
    mangelNummer({ no: 3, description: 'Mangel irgendwo' }, new Map()) === null)
  gleich('Mangel 0 ist eine Nummer, nicht „nichts"',
    markerText({ no: 3, defectNo: 0 }, new Map()), 'M0')

  // ── Blätter ────────────────────────────────────────────────────────────
  console.log('\nBlätter: je Plan und Seite eins')
  const plaene = [{ id: 'p1', title: 'EG' }, { id: 'p2', title: 'Attika' }]
  const items = [
    { id: 'a1', no: 1, defectNo: 7, planId: 'p1', planSeite: 1, position: { x: 0.1, y: 0.1 }, description: 'Riss', status: 'offen' },
    { id: 'a2', no: 2, defectNo: 8, planId: 'p1', planSeite: 1, position: { x: 0.2, y: 0.2 }, description: 'Fuge', status: 'behoben' },
    { id: 'a3', no: 3, defectNo: 9, planId: 'p1', planSeite: 2, position: { x: 0.3, y: 0.3 }, description: 'Loch' },
    { id: 'a4', no: 4, defectNo: 10, planId: 'p2', planSeite: 1, position: { x: 0.4, y: 0.4 }, description: 'Blech' },
    { id: 'a5', no: 5, planId: 'weg', position: { x: 0.5, y: 0.5 }, description: 'Plan gelöscht' },
    { id: 'a6', no: 6, description: 'ohne Plan' },
  ]
  const b = blaetterAus(items, maengel, plaene)
  gleich('drei Blätter', b.length, 3)
  gleich('alphabetisch, dann nach Seite',
    b.map(x => `${x.titel}/${x.seite}`), ['Attika/1', 'EG/1', 'EG/2'])
  gleich('zwei Pins auf EG Seite 1', b.find(x => x.titel === 'EG' && x.seite === 1).pins.length, 2)
  gleich('Marker tragen die Mangelnummer',
    b.find(x => x.titel === 'EG' && x.seite === 1).pins.map(p => p.nummer), ['M7', 'M8'])
  gleich('die Maßnahmennummer bleibt daneben erhalten',
    b.find(x => x.titel === 'EG' && x.seite === 1).pins.map(p => p.massnahme), [1, 2])
  pruefe('gelöschter Plan ergibt kein leeres Blatt', !b.some(x => x.planId === 'weg'))
  gleich('Farben für alle Zustände vorhanden',
    Object.keys(PIN_FARBE).sort(), ['abgenommen', 'behoben', 'in_arbeit', 'offen'])
  pruefe('Pin ohne eigenen Zustand gilt als offen',
    b.find(x => x.seite === 2).pins[0].status === 'offen')
  // Im Protokoll zaehlt der Stand der MASSNAHME. Sonst stuende auf dem Blatt
  // „behoben", waehrend die Massnahme im selben Protokoll offen ist.
  gleich('die Farbe folgt der Massnahme, nicht dem Mangel',
    blaetterAus([{ id: 'x', no: 1, status: 'offen', defectId: 'm1' }], maengel,
      [{ id: 'p1', title: 'EG' }])[0].pins[0].status, 'offen')

  // ── Einfrieren ─────────────────────────────────────────────────────────
  console.log('\nEinfrieren beim Übernehmen')
  gleich('Pin und Nummer werden kopiert', stelleEinfrieren(mangel), {
    defectNo: 7, planId: 'p1', planSeite: 2, planTitel: 'EG neu', position: { x: 0.9, y: 0.9 },
  })
  gleich('Mangel ohne Pin friert nichts ein', stelleEinfrieren({ id: 'm9', no: 9 }), {})
  gleich('kaputte Eingabe ebenso', stelleEinfrieren(null), {})

  // ── Die Maengelliste als Dokument ──────────────────────────────────────
  // Hier zaehlt vor allem die Druckregel: Ein Plan gehoert auf EINE Seite.
  // Ohne Hoehenbegrenzung laeuft ein hochformatiger Plan ueber den Seitenfuss
  // hinaus und wird mitten durchgeschnitten.
  console.log('\nMängelliste: Ausschnitt und Seitenumbruch')
  {
    const { buildMaengellistePrintHtml } = await laden('maengelliste.js')
    const bild = 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
    const maengelListe = [
      { id: 'd1', no: 1, title: 'Riss', status: 'offen', responsible: 'Meier',
        planId: 'p1', planSeite: 1, planTitel: 'EG', position: { x: 0.3, y: 0.3 } },
      { id: 'd2', no: 2, title: 'Fuge', status: 'behoben', responsible: 'Meier' },
    ]
    const html = buildMaengellistePrintHtml(maengelListe, {
      projektName: 'Halle', plaene: [{ id: 'p1', title: 'EG' }],
      planBildUrl: () => bild,
      ausschnitte: new Map([['d1', bild]]),
      quer: true,
    })
    pruefe('der Ausschnitt steht in der Zeile', html.includes('class="ausschnitt"'))
    pruefe('und ist beschriftet', html.includes('Lage im Plan'))
    pruefe('ein Mangel ohne Ausschnitt bekommt keinen leeren Rahmen',
      (html.match(/class="ausschnitt"/g) || []).length === 1)
    pruefe('das Planblatt wird nicht geteilt',
      /\.planblatt\s*\{[^}]*page-break-inside:\s*avoid/.test(html))
    pruefe('und faengt auf einer neuen Seite an',
      /\.planblatt\s*\{[^}]*page-break-before:\s*always/.test(html))
    pruefe('die Planhoehe ist auf die Seite begrenzt (quer)',
      /\.planbild img\s*\{[^}]*max-height:\s*160mm/.test(html))

    const hoch = buildMaengellistePrintHtml(maengelListe, {
      plaene: [{ id: 'p1', title: 'EG' }], planBildUrl: () => bild, quer: false,
    })
    pruefe('… und im Hochformat entsprechend hoeher',
      /\.planbild img\s*\{[^}]*max-height:\s*240mm/.test(hoch))
    pruefe('der Rahmen umschliesst das Bild genau (sonst wandern die Pins)',
      /\.planbild\s*\{[^}]*display:\s*inline-block/.test(hoch))
  }

    // ── Welcher Plan ist beim Verorten dran? ────────────────────────────────
  // Die Wahl des Plans ist beim Erfassen eines Mangels der Schritt, der am
  // haeufigsten passiert. Die Reihenfolge der Vorgaben entscheidet, ob man
  // zwanzigmal dasselbe heraussuchen muss.
  const { startPlan } = await import(pathToFileURL(path.join(__dirname, '..', 'src', 'planWahl.js')).href)
  console.log('\nWelcher Plan ist beim Verorten dran?')
  const liste = [{ id: 'eg' }, { id: 'og' }, { id: 'schnitt' }]
  gleich('ohne alles der erste', startPlan(liste, null, null), 'eg')
  gleich('der zuletzt benutzte gewinnt gegen den ersten', startPlan(liste, null, 'og'), 'og')
  // Sonst saehe man den vorhandenen Pin nicht - und wuesste nicht, warum.
  gleich('der Plan des vorhandenen Pins gewinnt gegen alles', startPlan(liste, 'schnitt', 'og'), 'schnitt')
  gleich('ein geloeschter gemerkter Plan faellt zurueck', startPlan(liste, null, 'weg'), 'eg')
  gleich('ein Pin auf einem geloeschten Plan faellt zurueck', startPlan(liste, 'weg', 'og'), 'og')
  gleich('ohne Plaene bleibt es leer', startPlan([], 'eg', 'og'), '')

  // ── Stand der Mangelverfolgung (die Kachel) ─────────────────────────────
  const { maengelStand } = await import(pathToFileURL(path.join(__dirname, '..', 'src', 'maengelStand.js')).href)
  console.log('\nStand der Mangelverfolgung')
  const st = maengelStand([
    { status: 'offen' }, { status: 'offen' }, { status: 'offen' },
    { status: 'in_arbeit' }, { status: 'in_arbeit' },
    { status: 'behoben' }, { status: 'behoben' }, { status: 'behoben' }, { status: 'behoben' },
    { status: 'abgenommen' }, { status: 'abgenommen' }, { status: 'abgenommen' },
  ])
  gleich('zwoelf Maengel, drei Lager', [st.gesamt, st.offen, st.behoben, st.abgenommen], [12, 5, 4, 3])
  // "in Arbeit" ist nicht vom Tisch - auf der Kachel gehoert es zu offen.
  gleich('erledigt sind behoben UND abgenommen', st.prozent, 58)
  // Sonst verschwaende ein unbekannter Zustand Maengel aus der Zaehlung.
  gleich('ein Mangel ohne Zustand zaehlt als offen',
    maengelStand([{}, { status: 'behoben' }]).offen, 1)
  gleich('leere Liste', maengelStand([]), { gesamt: 0, offen: 0, behoben: 0, abgenommen: 0, prozent: 0 })
  gleich('kaputte Eingabe wirft nicht', maengelStand(null).gesamt, 0)
  gleich('alles abgenommen sind 100 Prozent',
    maengelStand([{ status: 'abgenommen' }]).prozent, 100)
  gleich('die drei Lager ergeben immer das Ganze',
    st.offen + st.behoben + st.abgenommen, st.gesamt)

console.log(`\n${gruen} gruen, ${rot} rot`)
  process.exit(rot ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
