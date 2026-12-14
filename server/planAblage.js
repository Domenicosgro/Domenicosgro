'use strict'
// ─────────────────────────────────────────────────────────────────────────────
// Pläne aus der Projektablage
//
// Der Plan für die Mangelverfolgung liegt meistens längst im Projektordner auf
// der NAS. Ihn ein zweites Mal hochzuladen ist Arbeit ohne Gegenwert, und die
// zweite Kopie altert anders als die erste.
//
// **Kopie, nicht Verweis.** Beim Auswählen holt der Server die Datei EINMAL in
// den Planspeicher und merkt sich, woher sie kam. Das ist die wichtigste
// Entscheidung in dieser Datei, und sie hat einen harten Grund:
//
//   Ein Mangel-Pin wird als ANTEIL der Planfläche gespeichert (0…1), nicht in
//   Millimetern. Tauscht jemand in der Ablage den Plan gegen den nächsten
//   Stand mit anderem Zuschnitt, sitzen sämtliche Pins woanders — und niemand
//   merkt es. Siehe den Hinweis in `planVorschau.js`: Das ist kein Fehler, den
//   eine Anwendung erkennen kann.
//
//   Bei der Abnahme ist der Pin ein Beweismittel. Er muss auf dem Blatt
//   bleiben, auf dem er gesetzt wurde, auch in zwei Jahren.
//
// Weil die Herkunft bekannt ist, lässt sich aber feststellen, OB die Datei in
// der Ablage inzwischen eine andere ist (`standVergleich`). Daraus wird dann
// ein Angebot statt einer stillen Falle: „Als neuen Planstand übernehmen"
// legt einen NEUEN Plan an (`vorgaengerId`), der alte wird als abgelöst
// gekennzeichnet und behält seine Mängel auf seinem Blatt.
// ─────────────────────────────────────────────────────────────────────────────

const path   = require('path')
const fs     = require('fs')
const crypto = require('crypto')

// Was als Plan taugt. DWG und DXF sind bewusst nicht dabei: Daraus lässt sich
// ohne Zeichenprogramm kein Bild machen, und ohne Bild kein Pin.
const PLAN_ENDUNG = /\.(pdf|png|jpe?g|webp|gif|bmp|tiff?)$/i
const MAX_BYTES   = 200 * 1024 * 1024   // wie beim Hochladen

const MIME = {
  pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  webp: 'image/webp', gif: 'image/gif', bmp: 'image/bmp', tif: 'image/tiff', tiff: 'image/tiff',
}

const istPlanDatei = (name) => PLAN_ENDUNG.test(String(name || ''))

const mimeAus = (name) => MIME[String(name || '').split('.').pop().toLowerCase()] || 'application/octet-stream'

/**
 * Liegt der Pfad im Projektordner, und ist es überhaupt eine Plandatei?
 *
 * Rein und ohne Express, damit prüfbar: Der Ausbruch aus dem Projektordner
 * ist die Stelle, an der ein Dateidienst gefährlich wird.
 *
 * @returns {{ok:true, root:string, pfad:string}|{ok:false, fehler:string}}
 */
function pfadPruefen(fsPath, pfad) {
  const root = String(fsPath || '').replace(/\/+$/, '')
  if (!root || !root.startsWith('/')) {
    return { ok: false, fehler: 'Kein Projektordner hinterlegt. Pfad (z. B. /projekte/1234_Beispiel) in der Dateiablage konfigurieren.' }
  }
  const p = String(pfad || '')
  if (!p) return { ok: false, fehler: 'Keine Datei angegeben.' }
  if (p.includes('..') || p.includes('\\') || p.includes('\0')) {
    return { ok: false, fehler: 'Pfad außerhalb des Projektordners.' }
  }
  if (!p.startsWith(root + '/')) {
    return { ok: false, fehler: 'Pfad außerhalb des Projektordners.' }
  }
  if (!istPlanDatei(p)) {
    return { ok: false, fehler: 'Nur PDF oder Bild. Aus einer DWG lässt sich ohne Zeichenprogramm kein Plan zum Pinnen machen.' }
  }
  return { ok: true, root, pfad: p }
}

/**
 * Steht in der Ablage noch dieselbe Datei?
 *
 *   'gleich'    Größe und Zeitstempel unverändert
 *   'neuer'     die Datei in der Ablage ist jünger
 *   'geaendert' sie ist anders, aber nicht jünger (zurückgespielte Fassung)
 *   'fehlt'     in der Ablage nicht mehr da (verschoben, umbenannt, gelöscht)
 *   'unbekannt' Plan ohne Herkunft, oder Herkunft ohne Maße (Altdaten)
 */
function standVergleich(herkunft, datei) {
  if (!herkunft || !herkunft.pfad) return 'unbekannt'
  if (!datei) return 'fehlt'
  const hg = Number(herkunft.groesse)
  const hm = Number(herkunft.mtime)
  if (!Number.isFinite(hg) || !Number.isFinite(hm)) return 'unbekannt'
  const g = Number(datei.size)
  const m = Number(datei.mtime)
  if (g === hg && m === hm) return 'gleich'
  return Number.isFinite(m) && m > hm ? 'neuer' : 'geaendert'
}

/** Die Datei aus der Ablage holen; wirft mit einem lesbaren Satz. */
async function dateiHolen(fileStation, pfad) {
  const antwort = await fileStation.downloadFile(pfad)
  const puffer  = Buffer.from(await antwort.arrayBuffer())
  if (!puffer.length) throw new Error('Die Datei in der Ablage ist leer.')
  if (puffer.length > MAX_BYTES) throw new Error('Die Datei ist größer als 200 MB.')
  return puffer
}

/** Den Eintrag der Datei im Ordner suchen (für Größe und Zeitstempel). */
async function eintragSuchen(fileStation, pfad) {
  const ordner = pfad.slice(0, pfad.lastIndexOf('/')) || '/'
  const name   = pfad.slice(pfad.lastIndexOf('/') + 1)
  const dateien = await fileStation.listFolder(ordner)
  return dateien.find(d => !d.isdir && d.name === name) || null
}

function registerPlanAblage(app, deps) {
  const {
    db, fileStation, requireAuth, writeLimiter, getAccessibleProject,
    logEvent, plansDir, planDisplayName,
  } = deps

  const nichtEingerichtet = (res) => {
    if (fileStation.isConfigured()) return false
    res.status(400).json({ error: 'Dateiablage nicht konfiguriert – SYNOLOGY_FS_USER/SYNOLOGY_FS_PASS in der docker-compose.yml setzen.' })
    return true
  }

  // ── Plan aus der Ablage anlegen ──────────────────────────────────────────
  app.post('/api/projects/:id/plans/aus-ablage', requireAuth, writeLimiter, async (req, res) => {
    try {
      const project = getAccessibleProject(req, res)
      if (!project) return
      if (nichtEingerichtet(res)) return

      const geprueft = pfadPruefen(project.fsPath, req.body?.pfad)
      if (!geprueft.ok) return res.status(400).json({ error: geprueft.fehler })

      const eintrag = await eintragSuchen(fileStation, geprueft.pfad)
      if (!eintrag) return res.status(404).json({ error: 'Die Datei steht nicht (mehr) in der Ablage.' })

      const puffer   = await dateiHolen(fileStation, geprueft.pfad)
      const id       = crypto.randomBytes(12).toString('base64url')
      const now      = new Date().toISOString()
      const dateiname = geprueft.pfad.split('/').pop()
      const existing = db.bimPlans.list().filter(p => p.projectId === req.params.id)
      const maxOrder = existing.reduce((m, p) => Math.max(m, p.order ?? 0), 0)

      fs.writeFileSync(path.join(plansDir, id), puffer)

      const plan = {
        id,
        projectId:   req.params.id,
        // Ohne eigenen Titel der Dateiname ohne Endung: „EG_Grundriss" ist als
        // Titel brauchbar, „Neuer Plan" wäre eine Lüge mit Ansage.
        title:       (req.body?.title || '').trim() || dateiname.replace(/\.[^.]+$/, ''),
        description: (req.body?.description || '').trim(),
        planType:    req.body?.planType || 'grundriss',
        order:       maxOrder + 1,
        filename:    dateiname,
        size:        puffer.length,
        mimeType:    mimeAus(dateiname),
        hasFile:     true,
        vorschauSeiten: [], seiten: 0,
        uploadedAt:  now,
        uploadedBy:  planDisplayName(req.user),
        createdBy:   planDisplayName(req.user),
        createdAt:   now,
        updatedAt:   now,
        vorgaengerId: req.body?.vorgaengerId || null,
        abgeloestVon: null,
        abgeloestAm:  null,
        // Die Herkunft ist im Streitfall mehr wert als die Datei selbst.
        herkunft: {
          pfad:       geprueft.pfad,
          dateiname,
          groesse:    eintrag.size ?? puffer.length,
          mtime:      eintrag.mtime ?? null,
          geholtAm:   now,
          geholtVon:  planDisplayName(req.user),
          pruefsumme: crypto.createHash('sha256').update(puffer).digest('hex').slice(0, 16),
        },
      }
      db.bimPlans.create(plan, req.user)
      logEvent('PLAN_AUS_ABLAGE', req, `project=${req.params.id} id=${id} pfad=${geprueft.pfad} size=${puffer.length}`)
      res.status(201).json(plan)
    } catch (e) {
      res.status(502).json({ error: e.message })
    }
  })

  // ── Steht in der Ablage noch dieselbe Datei? ─────────────────────────────
  app.get('/api/projects/:id/plans/:planId/ablage-stand', requireAuth, async (req, res) => {
    try {
      const project = getAccessibleProject(req, res)
      if (!project) return
      const plan = db.bimPlans.get(req.params.planId)
      if (!plan || plan.projectId !== req.params.id) return res.status(404).json({ error: 'Plan nicht gefunden.' })
      if (!plan.herkunft?.pfad) return res.json({ stand: 'unbekannt' })
      if (!fileStation.isConfigured()) return res.json({ stand: 'unbekannt' })

      // Der Pfad wird auch hier geprüft: Ein Projektordner kann umgezogen
      // sein, und dann darf die alte Herkunft nicht mehr gelesen werden.
      const geprueft = pfadPruefen(project.fsPath, plan.herkunft.pfad)
      if (!geprueft.ok) return res.json({ stand: 'unbekannt', hinweis: geprueft.fehler })

      const eintrag = await eintragSuchen(fileStation, plan.herkunft.pfad).catch(() => null)
      res.json({
        stand:    standVergleich(plan.herkunft, eintrag),
        herkunft: plan.herkunft,
        aktuell:  eintrag ? { groesse: eintrag.size, mtime: eintrag.mtime } : null,
      })
    } catch (e) {
      // Eine nicht erreichbare NAS darf die Planliste nicht lahmlegen.
      res.json({ stand: 'unbekannt', hinweis: e.message })
    }
  })

  // ── Neuen Planstand übernehmen ───────────────────────────────────────────
  //
  // Bewusst ein NEUER Plan statt einer ersetzten Datei: Die Mängel des alten
  // Standes bleiben auf dem Blatt, auf dem sie gesetzt wurden.
  app.post('/api/projects/:id/plans/:planId/ablage-stand', requireAuth, writeLimiter, async (req, res) => {
    try {
      const project = getAccessibleProject(req, res)
      if (!project) return
      if (nichtEingerichtet(res)) return
      const alt = db.bimPlans.get(req.params.planId)
      if (!alt || alt.projectId !== req.params.id) return res.status(404).json({ error: 'Plan nicht gefunden.' })
      if (!alt.herkunft?.pfad) return res.status(400).json({ error: 'Dieser Plan stammt nicht aus der Projektablage.' })
      if (alt.abgeloestVon) return res.status(409).json({ error: 'Dieser Plan ist bereits abgelöst.' })

      const geprueft = pfadPruefen(project.fsPath, alt.herkunft.pfad)
      if (!geprueft.ok) return res.status(400).json({ error: geprueft.fehler })

      const eintrag = await eintragSuchen(fileStation, geprueft.pfad)
      if (!eintrag) return res.status(404).json({ error: 'Die Datei steht nicht (mehr) in der Ablage.' })

      const puffer    = await dateiHolen(fileStation, geprueft.pfad)
      const id        = crypto.randomBytes(12).toString('base64url')
      const now       = new Date().toISOString()
      const dateiname = geprueft.pfad.split('/').pop()
      fs.writeFileSync(path.join(plansDir, id), puffer)

      const neu = {
        ...alt,
        id,
        filename:   dateiname,
        size:       puffer.length,
        mimeType:   mimeAus(dateiname),
        hasFile:    true,
        vorschauSeiten: [], seiten: 0,
        order:      (alt.order ?? 0) + 0.5,   // direkt hinter den alten Stand
        uploadedAt: now,
        uploadedBy: planDisplayName(req.user),
        createdAt:  now,
        updatedAt:  now,
        vorgaengerId: alt.id,
        abgeloestVon: null,
        abgeloestAm:  null,
        herkunft: {
          pfad:       geprueft.pfad,
          dateiname,
          groesse:    eintrag.size ?? puffer.length,
          mtime:      eintrag.mtime ?? null,
          geholtAm:   now,
          geholtVon:  planDisplayName(req.user),
          pruefsumme: crypto.createHash('sha256').update(puffer).digest('hex').slice(0, 16),
        },
      }
      delete neu._version
      delete neu._updatedAt
      db.bimPlans.create(neu, req.user)

      const { _version, _updatedAt, ...altData } = alt
      db.bimPlans.update(alt.id, {
        ...altData, abgeloestVon: id, abgeloestAm: now, updatedAt: now,
      }, _version, req.user)

      logEvent('PLAN_NEUER_STAND', req, `project=${req.params.id} alt=${alt.id} neu=${id} pfad=${geprueft.pfad}`)
      res.status(201).json(neu)
    } catch (e) {
      res.status(502).json({ error: e.message })
    }
  })
}

module.exports = { registerPlanAblage, pfadPruefen, standVergleich, istPlanDatei, mimeAus, MAX_BYTES }
