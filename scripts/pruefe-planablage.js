/**
 * Prueft, wie ein Plan aus der Projektablage in die Mangelverfolgung kommt
 * (server/planAblage.js).
 *
 * Zwei Dinge sind hier wichtiger als alles andere:
 *
 *   1. **Kein Ausbruch aus dem Projektordner.** Ein Dateidienst, der einen
 *      Pfad aus dem Netz entgegennimmt, ist genau an dieser Stelle gefaehrlich.
 *   2. **Ein neuer Planstand legt einen NEUEN Plan an.** Die Maengel des alten
 *      Standes muessen auf dem Blatt bleiben, auf dem sie gesetzt wurden - ein
 *      Pin ist bei der Abnahme ein Beweismittel.
 *
 * Aufruf:  npm run pruefe:planablage
 * Ergebnis: Rueckgabewert 1 bei Fehlern, sonst 0.
 */
'use strict'
const fs   = require('fs')
const os   = require('os')
const path = require('path')
const http = require('http')
const express = require('express')
const { registerPlanAblage, pfadPruefen, standVergleich, istPlanDatei, mimeAus } = require('../server/planAblage')

let fehler = 0
const pruefe = (name, ok, extra = '') => {
  console.log((ok ? '  ok   ' : '  FEHL ') + name + (ok ? '' : '  -> ' + extra))
  if (!ok) fehler++
}

// ── Auswahl mehrerer Plaene ─────────────────────────────────────────────────
// Die Helfer liegen in src/, damit sie hier pruefbar sind und nicht in der
// Komponente verschwinden.
async function helferPruefen() {
  const { pathToFileURL } = require('url')
  const laden = async (d) => await import(pathToFileURL(path.join(__dirname, '..', 'src', d)).href)
  const { schonImTool } = await laden('planHelfer.js')
  const { titelAusDateiname, dateienSichten } = await laden('planUpload.js')

  console.log('\nAuswahl mehrerer Plaene')
  const plaene = [
    { id: 'a', title: 'EG', herkunft: { pfad: '/projekte/1234_Halle/04_Plaene/EG.pdf' } },
    { id: 'b', title: 'Hochgeladen' },                       // ohne Herkunft
    { id: 'c', title: 'OG', herkunft: {} },                  // Herkunft ohne Pfad
  ]
  const bekannt = schonImTool(plaene)
  pruefe('ein geholter Plan wird an seinem Pfad wiedererkannt',
         bekannt.get('/projekte/1234_Halle/04_Plaene/EG.pdf')?.id === 'a')
  pruefe('ein hochgeladener Plan steht nicht im Wege', bekannt.size === 1, String(bekannt.size))
  // Sonst wuerde eine zufaellig gleich heissende Datei als "schon im Tool"
  // gelten und liesse sich nicht mehr waehlen.
  pruefe('ein anderer Pfad gilt als unbekannt',
         !bekannt.has('/projekte/1234_Halle/04_Plaene/OG.pdf'))
  pruefe('ohne Plaene ist nichts bekannt', schonImTool().size === 0)
  pruefe('kaputte Eintraege werfen nicht', schonImTool([null, undefined, 1]).size === 0)

  // Unterstriche werden zu Leerzeichen: Dateinamen sind fuer Dateisysteme
  // gemacht, der Titel steht spaeter im Protokoll und in der Maengelliste.
  pruefe('Titelvorschlag ohne Endung, Unterstriche zu Leerzeichen',
         titelAusDateiname('EG_Grundriss.pdf') === 'EG Grundriss')
  pruefe('ein Name ganz ohne Rest wird nicht leer', titelAusDateiname('.pdf') === 'Plan')
  pruefe('Punkte im Namen bleiben', titelAusDateiname('EG.2.Fassung.pdf') === 'EG.2.Fassung')
  pruefe('ohne Endung unveraendert', titelAusDateiname('Lageplan') === 'Lageplan')

  const { plaene: ok, verworfen } = dateienSichten([
    { name: 'EG.pdf' }, { name: 'Foto.JPG' }, { name: 'Baubeschreibung.docx' },
  ])
  pruefe('PDF und Bild sind Plaene, die Textdatei nicht',
         ok.length === 2 && verworfen.length === 1, JSON.stringify({ ok: ok.length, verworfen }))
}

// ── Pfadpruefung ────────────────────────────────────────────────────────────
console.log('\nPfadpruefung: raus aus dem Projektordner geht nicht')
{
  const root = '/projekte/1234_Halle'
  const ok   = (p) => pfadPruefen(root, p).ok
  pruefe('Datei im Projektordner', ok(root + '/04_Plaene/EG.pdf'))
  pruefe('Bild ebenso', ok(root + '/EG.PNG'))
  pruefe('tief verschachtelt', ok(root + '/a/b/c/EG.pdf'))

  pruefe('.. wird abgewiesen', !ok(root + '/../../etc/passwd.pdf'))
  pruefe('.. mitten im Pfad', !ok(root + '/plaene/../../geheim.pdf'))
  pruefe('anderer Projektordner', !ok('/projekte/9999_Fremd/EG.pdf'))
  pruefe('Praefix-Trick (1234_Halle2)', !pfadPruefen(root, '/projekte/1234_Halle2/EG.pdf').ok)
  pruefe('der Ordner selbst ist keine Datei', !ok(root))
  pruefe('Backslash wird abgewiesen', !ok(root + '/a\\b.pdf'))
  pruefe('Nullbyte wird abgewiesen', !ok(root + '/a\0.pdf'))
  pruefe('relativer Pfad', !ok('04_Plaene/EG.pdf'))
  pruefe('leer', !ok(''))

  pruefe('DWG ist kein Plan zum Pinnen', !ok(root + '/EG.dwg'))
  pruefe('Word auch nicht', !ok(root + '/Protokoll.docx'))
  pruefe('ohne Projektordner geht gar nichts', !pfadPruefen('', '/x/EG.pdf').ok)
  pruefe('Projektordner ohne fuehrenden Schraegstrich', !pfadPruefen('projekte/x', 'projekte/x/EG.pdf').ok)
  pruefe('Schraegstrich am Ende des Projektordners stoert nicht',
         pfadPruefen(root + '/', root + '/EG.pdf').ok)

  pruefe('Endungen', istPlanDatei('a.pdf') && istPlanDatei('a.JPEG') && !istPlanDatei('a.zip'))
  pruefe('Mime-Typen', mimeAus('a.pdf') === 'application/pdf' && mimeAus('a.PNG') === 'image/png'
         && mimeAus('a.xyz') === 'application/octet-stream')
}

// ── Standvergleich ──────────────────────────────────────────────────────────
console.log('\nSteht in der Ablage noch dieselbe Datei?')
{
  const h = { pfad: '/p/EG.pdf', groesse: 1000, mtime: 1700000000 }
  pruefe('unveraendert', standVergleich(h, { size: 1000, mtime: 1700000000 }) === 'gleich')
  pruefe('juenger = neuer Stand', standVergleich(h, { size: 1200, mtime: 1700009999 }) === 'neuer')
  pruefe('gleiche Zeit, andere Groesse', standVergleich(h, { size: 1200, mtime: 1700000000 }) === 'geaendert')
  pruefe('zurueckgespielte Fassung ist nicht "neuer"',
         standVergleich(h, { size: 900, mtime: 1600000000 }) === 'geaendert')
  pruefe('verschwunden', standVergleich(h, null) === 'fehlt')
  pruefe('Plan ohne Herkunft', standVergleich(null, { size: 1, mtime: 2 }) === 'unbekannt')
  pruefe('Herkunft ohne Masse (Altdaten)',
         standVergleich({ pfad: '/p/EG.pdf' }, { size: 1, mtime: 2 }) === 'unbekannt')
}

// ── Die Routen ──────────────────────────────────────────────────────────────
const tief = (x) => JSON.parse(JSON.stringify(x))
const plansDir = fs.mkdtempSync(path.join(os.tmpdir(), 'planablage-'))

const plaene = new Map()
const db = {
  bimPlans: {
    get:  (id) => (plaene.has(id) ? tief(plaene.get(id)) : null),
    list: () => [...plaene.values()].map(tief),
    create: (daten) => { plaene.set(daten.id, { ...tief(daten), _version: 1 }) },
    update: (id, daten, version) => {
      const p = plaene.get(id)
      if (!p) return { notFound: true }
      if (p._version !== version) return { conflict: true, serverVersion: p._version }
      plaene.set(id, { ...tief(daten), id, _version: version + 1 })
      return { version: version + 1 }
    },
  },
}

// Nachgebildete Ablage. `inhalt` ist, was der Download liefert.
const ablage = {
  eingerichtet: true,
  dateien: new Map(),      // pfad -> { size, mtime, inhalt }
  aufrufe: { list: 0, download: 0 },
}
const fileStation = {
  isConfigured: () => ablage.eingerichtet,
  listFolder: async (ordner) => {
    ablage.aufrufe.list++
    if (ordner === '/kaputt') throw new Error('Ordner nicht gefunden.')
    return [...ablage.dateien.entries()]
      .filter(([p]) => p.slice(0, p.lastIndexOf('/')) === ordner)
      .map(([p, d]) => ({ name: p.split('/').pop(), path: p, isdir: false, size: d.size, mtime: d.mtime }))
  },
  downloadFile: async (pfad) => {
    ablage.aufrufe.download++
    const d = ablage.dateien.get(pfad)
    if (!d) throw new Error('Download fehlgeschlagen.')
    return { arrayBuffer: async () => Buffer.from(d.inhalt) }
  },
}

let projekt = { id: 'p1', name: 'Halle', fsPath: '/projekte/1234_Halle' }
let zugriff = true
const ereignisse = []

const app = express()
app.use(express.json())
registerPlanAblage(app, {
  db, fileStation,
  // req.user ist im echten Server der Benutzername als Zeichenkette, kein
  // Objekt. Die Nachbildung muss das nachmachen, sonst prueft sie an der
  // Wirklichkeit vorbei.
  requireAuth: (req, _res, next) => { req.user = 'pruefer'; next() },
  writeLimiter: (_req, _res, next) => next(),
  getAccessibleProject: (req, res) => {
    if (!zugriff) { res.status(403).json({ error: 'Kein Zugriff.' }); return null }
    return req.params.id === projekt.id ? projekt : (res.status(404).json({ error: 'Nicht gefunden.' }), null)
  },
  logEvent: (art, _req, text) => ereignisse.push(art + ' ' + text),
  plansDir,
  planDisplayName: (u) => (u === 'pruefer' ? 'Pruefer' : String(u || '')),
})

const server = http.createServer(app)

const ruf = (methode, pfad, koerper) => new Promise((auf, ab) => {
  const daten = koerper ? JSON.stringify(koerper) : null
  const req = http.request({
    host: '127.0.0.1', port: server.address().port, path: pfad, method: methode,
    headers: daten ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(daten) } : {},
  }, (res) => {
    let roh = ''
    res.on('data', c => { roh += c })
    res.on('end', () => auf({ status: res.statusCode, body: roh ? JSON.parse(roh) : null }))
  })
  req.on('error', ab)
  if (daten) req.write(daten)
  req.end()
})

const PFAD = '/projekte/1234_Halle/04_Plaene/EG_Grundriss.pdf'

server.listen(0, '127.0.0.1', async () => {
  try {
    ablage.dateien.set(PFAD, { size: 11, mtime: 1700000000, inhalt: '%PDF-1.7 EG' })

    // ── Plan holen ─────────────────────────────────────────────────────────
    console.log('\nPlan aus der Ablage holen')
    const a = await ruf('POST', '/api/projects/p1/plans/aus-ablage', { pfad: PFAD, planType: 'grundriss' })
    pruefe('wird angelegt', a.status === 201, JSON.stringify(a.body))
    const plan = a.body || {}
    pruefe('Titel kommt aus dem Dateinamen', plan.title === 'EG_Grundriss', plan.title)
    pruefe('Datei liegt im Planspeicher',
           fs.existsSync(path.join(plansDir, plan.id))
           && fs.readFileSync(path.join(plansDir, plan.id), 'utf8') === '%PDF-1.7 EG')
    pruefe('Groesse und Mime stimmen', plan.size === 11 && plan.mimeType === 'application/pdf',
           `${plan.size} ${plan.mimeType}`)
    pruefe('hasFile gesetzt', plan.hasFile === true)
    pruefe('Herkunft ist vermerkt',
           plan.herkunft?.pfad === PFAD && plan.herkunft.groesse === 11
           && plan.herkunft.mtime === 1700000000 && !!plan.herkunft.geholtAm,
           JSON.stringify(plan.herkunft))
    pruefe('mit Pruefsumme', /^[0-9a-f]{16}$/.test(plan.herkunft?.pruefsumme || ''), plan.herkunft?.pruefsumme)
    pruefe('wer ihn geholt hat', plan.herkunft?.geholtVon === 'Pruefer')
    pruefe('im Ereignisprotokoll', ereignisse.some(e => e.startsWith('PLAN_AUS_ABLAGE')))

    const eigen = await ruf('POST', '/api/projects/p1/plans/aus-ablage', { pfad: PFAD, title: 'Erdgeschoss' })
    pruefe('eigener Titel gewinnt', eigen.body?.title === 'Erdgeschoss', eigen.body?.title)
    plaene.delete(eigen.body.id)

    // ── Was abgewiesen wird ────────────────────────────────────────────────
    console.log('\nWas abgewiesen wird')
    const raus = await ruf('POST', '/api/projects/p1/plans/aus-ablage', { pfad: '/projekte/9999/EG.pdf' })
    pruefe('fremder Projektordner', raus.status === 400 && /ausserhalb|außerhalb/i.test(raus.body.error),
           JSON.stringify(raus.body))
    const weg = await ruf('POST', '/api/projects/p1/plans/aus-ablage', { pfad: '/projekte/1234_Halle/gibtsnicht.pdf' })
    pruefe('Datei nicht in der Ablage', weg.status === 404, JSON.stringify(weg.body))
    const leer = await ruf('POST', '/api/projects/p1/plans/aus-ablage', {})
    pruefe('ohne Pfad', leer.status === 400)
    zugriff = false
    const fremd = await ruf('POST', '/api/projects/p1/plans/aus-ablage', { pfad: PFAD })
    pruefe('ohne Projektzugriff', fremd.status === 403)
    zugriff = true
    ablage.eingerichtet = false
    const ohneFs = await ruf('POST', '/api/projects/p1/plans/aus-ablage', { pfad: PFAD })
    pruefe('ohne eingerichtete Ablage', ohneFs.status === 400 && /nicht konfiguriert/.test(ohneFs.body.error))
    ablage.eingerichtet = true
    pruefe('nur der eine Plan steht in der Liste', plaene.size === 1, String(plaene.size))

    // ── Stand pruefen ──────────────────────────────────────────────────────
    console.log('\nStand in der Ablage')
    const gleich = await ruf('GET', `/api/projects/p1/plans/${plan.id}/ablage-stand`)
    pruefe('unveraendert', gleich.body?.stand === 'gleich', JSON.stringify(gleich.body))

    ablage.dateien.set(PFAD, { size: 22, mtime: 1700009999, inhalt: '%PDF-1.7 EG Rev B' })
    const neuer = await ruf('GET', `/api/projects/p1/plans/${plan.id}/ablage-stand`)
    pruefe('neue Fassung wird erkannt', neuer.body?.stand === 'neuer', JSON.stringify(neuer.body))
    pruefe('und die aktuellen Masse stehen dabei', neuer.body?.aktuell?.groesse === 22)

    // Ein Plan ohne Herkunft (hochgeladen) meldet nichts
    plaene.set('hoch', { id: 'hoch', projectId: 'p1', title: 'Hochgeladen', _version: 1 })
    const ohne = await ruf('GET', '/api/projects/p1/plans/hoch/ablage-stand')
    pruefe('hochgeladener Plan sagt "unbekannt"', ohne.body?.stand === 'unbekannt')

    // Eine nicht erreichbare NAS darf die Liste nicht lahmlegen
    const alterPfad = plan.herkunft.pfad
    plaene.get(plan.id).herkunft.pfad = '/projekte/1234_Halle/kaputt/EG.pdf'
    ablage.dateien.set('/projekte/1234_Halle/kaputt/EG.pdf', { size: 1, mtime: 1, inhalt: 'x' })
    const kaputt = await ruf('GET', `/api/projects/p1/plans/${plan.id}/ablage-stand`)
    pruefe('NAS-Fehler endet nicht im Fehlerzustand', kaputt.status === 200, String(kaputt.status))
    plaene.get(plan.id).herkunft.pfad = alterPfad

    // ── Neuer Planstand ────────────────────────────────────────────────────
    console.log('\nNeuen Planstand uebernehmen')
    const vorher = plaene.size
    const n = await ruf('POST', `/api/projects/p1/plans/${plan.id}/ablage-stand`)
    pruefe('es entsteht ein NEUER Plan', n.status === 201 && n.body.id !== plan.id, JSON.stringify(n.body?.id))
    pruefe('der alte bleibt stehen', plaene.size === vorher + 1, String(plaene.size))
    pruefe('neue Datei im Planspeicher',
           fs.readFileSync(path.join(plansDir, n.body.id), 'utf8') === '%PDF-1.7 EG Rev B')
    pruefe('alte Datei unangetastet',
           fs.readFileSync(path.join(plansDir, plan.id), 'utf8') === '%PDF-1.7 EG')
    pruefe('Titel und Art werden uebernommen',
           n.body.title === plan.title && n.body.planType === plan.planType)
    pruefe('Vorgaenger ist vermerkt', n.body.vorgaengerId === plan.id)
    pruefe('der alte ist als abgeloest gekennzeichnet',
           plaene.get(plan.id).abgeloestVon === n.body.id && !!plaene.get(plan.id).abgeloestAm,
           JSON.stringify(plaene.get(plan.id).abgeloestVon))
    pruefe('neuer Stand steht direkt hinter dem alten', n.body.order > plan.order,
           `${plan.order} -> ${n.body.order}`)
    pruefe('Herkunft des neuen Standes ist frisch',
           n.body.herkunft.groesse === 22 && n.body.herkunft.mtime === 1700009999)
    pruefe('Vorschauen des neuen Standes sind leer',
           Array.isArray(n.body.vorschauSeiten) && n.body.vorschauSeiten.length === 0)
    pruefe('im Ereignisprotokoll', ereignisse.some(e => e.startsWith('PLAN_NEUER_STAND')))

    const nochmal = await ruf('POST', `/api/projects/p1/plans/${plan.id}/ablage-stand`)
    pruefe('ein abgeloester Plan wird nicht zweimal nachgezogen', nochmal.status === 409,
           String(nochmal.status))
    const hochNeu = await ruf('POST', '/api/projects/p1/plans/hoch/ablage-stand')
    pruefe('ein hochgeladener Plan hat keinen Stand zum Nachziehen', hochNeu.status === 400)

  } catch (e) {
    console.log('\nABBRUCH: ' + e.stack)
    fehler++
  } finally {
    try { await helferPruefen() } catch (e) { console.log('  FEHL Helfer: ' + e.message); fehler++ }
    server.close()
    fs.rmSync(plansDir, { recursive: true, force: true })
    console.log(fehler === 0 ? '\n--- alles gruen' : `\n--- ${fehler} Fehler`)
    process.exit(fehler ? 1 : 0)
  }
})
