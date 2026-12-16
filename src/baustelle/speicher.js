// ── Abschrift auf dem Gerät ──────────────────────────────────────────────────
//
// Die Warteschlange (warteschlange.js) verwahrt, was noch nicht gesendet ist.
// Hier liegt das Gegenstück: eine Abschrift dessen, was der Server zuletzt
// geliefert hat – Projekte, Berichte, Mängel, Planliste und Planseiten.
//
// Warum: Schreiben ging auf der Baustelle auch bisher ohne Netz, Lesen nicht.
// Wer ohne Empfang in die Halle ging, stand vor einer leeren Mängelliste und
// konnte nicht verorten. Jetzt steht dort der letzte bekannte Stand – mit dem
// Zeitpunkt dazu, damit niemand eine Abschrift für die Wahrheit hält.
//
// Warum eine zweite Datenbank und nicht dieselbe: Beim Abmelden muss die
// Abschrift weg, die Warteschlange aber bleiben. Ungesendete Arbeit darf eine
// Abmeldung nie löschen. Zwei Datenbanken machen diesen Unterschied
// unverwechselbar – ein `clear()` auf der falschen Stelle kostet hier nichts
// als eine Abschrift.
//
// Was NICHT hierher gehört: ein Zwischenspeicher im Service Worker. Der kennt
// keine Konten und keine Abmeldung. Deshalb speichert `public/sw.js` nur noch
// die Anwendung selbst; die Daten liegen hier, je Konto und löschbar.

import { seiteBereit, brauchtVorschau } from '../planHelfer.js'

const DB_NAME = 'kp_baustelle_stand_v1'
const STAND   = 'stand'        // Listen vom Server, als JSON
const BILDER  = 'planbilder'   // Planseiten als Blob
const META    = 'meta'         // wem diese Abschrift gehört

// ── Schlüssel und Auskünfte (ohne Browser, deshalb prüfbar) ──────────────────

/** Schlüssel einer Liste. `projectId` fehlt bei der Projektliste selbst. */
export const standSchluessel = (art, projectId = '') => `${art}:${projectId || '-'}`

/** Schlüssel einer Planseite. */
export const bildSchluessel = (projectId, planId, seite = 1) =>
  `${projectId}:${planId}:${Math.max(1, Number(seite) || 1)}`

/**
 * Welche Seiten eines Plans lassen sich überhaupt mitnehmen? Nur die, die im
 * Büro schon zu Bildern aufbereitet sind – das Handy wandelt kein PDF.
 */
export function seitenZumLaden(plan) {
  if (!plan?.hasFile) return []
  // Ein Bildplan ist EINE Seite, auch wenn in den Daten eine andere Zahl
  // steht. Ohne diese Zeile holte das Handy dasselbe Bild vierzigmal.
  if (!brauchtVorschau(plan)) return [1]
  const n = Math.max(1, Math.min(Number(plan.seiten) || 1, 40))
  const raus = []
  for (let s = 1; s <= n; s++) if (seiteBereit(plan, s)) raus.push(s)
  return raus
}

const zwei = (n) => String(n).padStart(2, '0')

/**
 * „Stand von heute, 08:14 Uhr“ – der Satz unter einer Abschrift. Ohne ihn
 * sähe eine zwei Wochen alte Mängelliste aus wie die von heute Morgen.
 */
export function standText(zeit, jetzt = Date.now()) {
  if (!zeit) return ''
  const d = new Date(zeit)
  if (Number.isNaN(d.getTime())) return ''
  const n = new Date(jetzt)
  const tag = (x) => `${x.getFullYear()}-${zwei(x.getMonth() + 1)}-${zwei(x.getDate())}`
  const uhr = `${zwei(d.getHours())}:${zwei(d.getMinutes())} Uhr`
  const gestern = new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1)
  if (tag(d) === tag(n))       return `Stand von heute, ${uhr}`
  if (tag(d) === tag(gestern)) return `Stand von gestern, ${uhr}`
  return `Stand vom ${zwei(d.getDate())}.${zwei(d.getMonth() + 1)}.${d.getFullYear()}`
}

/**
 * Darf auf die Abschrift zurückgefallen werden? Nur wenn gar keine Antwort
 * kam. Eine abgelaufene Sitzung (401) oder ein entzogener Zugang (403) sind
 * Antworten: dann die alten Daten zu zeigen wäre das Gegenteil dessen, was
 * der Server gerade gesagt hat.
 */
export const darfAusSpeicher = (fehler) => !fehler?.status

/** Lesbare Größe für die Zeile „… auf dem Gerät“. */
export function groesseText(bytes = 0) {
  if (!bytes) return '0 MB'
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} kB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

// ── Datenbank ────────────────────────────────────────────────────────────────

const da = () => typeof indexedDB !== 'undefined'

let _db = null
function openDb() {
  if (_db) return Promise.resolve(_db)
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = (e) => {
      const db = e.target.result
      if (!db.objectStoreNames.contains(STAND))  db.createObjectStore(STAND,  { keyPath: 'schluessel' })
      if (!db.objectStoreNames.contains(BILDER)) db.createObjectStore(BILDER, { keyPath: 'schluessel' })
      if (!db.objectStoreNames.contains(META))   db.createObjectStore(META,   { keyPath: 'id' })
    }
    req.onsuccess = (e) => { _db = e.target.result; resolve(_db) }
    req.onerror   = (e) => reject(e.target.error)
  })
}

async function schreibe(store, arbeit) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, 'readwrite')
    arbeit(t.objectStore(store))
    t.oncomplete = () => resolve()
    t.onerror    = (e) => reject(e.target.error)
  })
}

async function lies(store, key) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const req = db.transaction(store, 'readonly').objectStore(store).get(key)
    req.onsuccess = () => resolve(req.result || null)
    req.onerror   = (e) => reject(e.target.error)
  })
}

async function alle(store) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const req = db.transaction(store, 'readonly').objectStore(store).getAll()
    req.onsuccess = () => resolve(req.result || [])
    req.onerror   = (e) => reject(e.target.error)
  })
}

// Ein Fehler im Speicher darf die Oberfläche nie aufhalten: ohne Abschrift
// arbeitet sie wie vorher, nur eben online.
const still = async (fn, standard = null) => {
  if (!da()) return standard
  try { return await fn() } catch { return standard }
}

// ── Listen ───────────────────────────────────────────────────────────────────

export const standSchreiben = (art, projectId, daten) => still(() =>
  schreibe(STAND, (s) => s.put({
    schluessel: standSchluessel(art, projectId), art,
    projectId: projectId || null, daten, zeit: Date.now(),
  })))

export const standLesen = (art, projectId) => still(async () => {
  const satz = await lies(STAND, standSchluessel(art, projectId))
  return satz ? { daten: satz.daten, zeit: satz.zeit } : null
})

/**
 * Erst fragen, dann notfalls die Abschrift. Gibt immer mit, woher die Daten
 * kommen – die Oberfläche sagt es weiter.
 */
export async function frisch(art, projectId, holen) {
  try {
    const daten = await holen()
    standSchreiben(art, projectId, daten)       // nebenher, nicht abwarten
    return { daten, zeit: Date.now(), ausSpeicher: false }
  } catch (e) {
    if (!darfAusSpeicher(e)) throw e
    const alt = await standLesen(art, projectId)
    if (!alt) throw e
    return { daten: alt.daten, zeit: alt.zeit, ausSpeicher: true, fehler: e.message }
  }
}

// ── Planseiten ───────────────────────────────────────────────────────────────

export const planbildSichern = (projectId, planId, seite, blob) => still(() =>
  schreibe(BILDER, (s) => s.put({
    schluessel: bildSchluessel(projectId, planId, seite),
    projectId, planId, seite, blob, bytes: blob?.size || 0, zeit: Date.now(),
  })))

/** Alle mitgenommenen Seiten eines Projekts – für die Anzeige im Plan. */
export const planbilderVon = (projectId) => still(async () => {
  const satz = await alle(BILDER)
  return satz.filter(b => b.projectId === projectId)
}, [])

export const planbilderStand = (projectId) => still(async () => {
  const satz = (await alle(BILDER)).filter(b => b.projectId === projectId)
  return { anzahl: satz.length, bytes: satz.reduce((s, b) => s + (b.bytes || 0), 0) }
}, { anzahl: 0, bytes: 0 })

export const planbilderLoeschen = (projectId) => still(async () => {
  const satz = (await alle(BILDER)).filter(b => b.projectId === projectId)
  await schreibe(BILDER, (s) => satz.forEach(b => s.delete(b.schluessel)))
})

// ── Wem die Abschrift gehört ─────────────────────────────────────────────────

/**
 * Meldet sich ein anderes Konto an diesem Gerät an, ist die Abschrift nicht
 * seine. Baustellenhandys werden geteilt – ohne diese Prüfung stünden nach
 * dem Wechsel die Projekte des Vorgängers im Gerät.
 */
export const nutzerPruefen = (userId) => still(async () => {
  const alt = await lies(META, 'nutzer')
  const gewechselt = !!alt?.userId && !!userId && alt.userId !== userId
  if (gewechselt) await abschriftLoeschen()
  if (userId) await schreibe(META, (s) => s.put({ id: 'nutzer', userId }))
  return gewechselt
}, false)

/** Alles weg: beim Abmelden und beim Wechsel des Kontos. */
export const abschriftLoeschen = () => still(async () => {
  for (const store of [STAND, BILDER, META]) {
    await schreibe(store, (s) => s.clear())
  }
})
