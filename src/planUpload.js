// ── Pläne hochladen ─────────────────────────────────────────────────────────
//
// Der Weg ist dreistufig und war bisher in `BimPlansPanel` eingebaut: Plan
// anlegen (Metadaten), Datei senden, Seiten in Bilder wandeln. Hier liegt er
// einmal, damit auch mehrere Dateien auf einen Schlag gehen.
//
// Die Seitenbilder entstehen im Browser (`planVorschau.js`), nicht auf dem
// Server. Ohne sie lässt sich auf dem Plan kein Mangel verorten.
import { vorschauErzeugen } from './planVorschau.js'

const kopf = (token) => (token ? { Authorization: `Bearer ${token}` } : {})

const istPdf = (datei) => (datei.type || '').includes('pdf') || /\.pdf$/i.test(datei.name)

/** Titel aus dem Dateinamen: Endung weg, Unterstriche zu Leerzeichen. */
export function titelAusDateiname(name) {
  return String(name || '').replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim() || 'Plan'
}

/**
 * Plan anlegen, Datei senden, Seiten aufbereiten.
 *
 * @param {(stand: {phase: 'anlegen'|'upload'|'vorschau', prozent?: number, text?: string}) => void} onStand
 * @returns {Promise<object>} der angelegte Plan
 */
export async function planHochladen(projectId, datei, { token, meta = {}, onStand } = {}) {
  const melde = (stand) => { try { onStand?.(stand) } catch {} }

  melde({ phase: 'anlegen', text: 'Plan wird angelegt…' })
  const res = await fetch(`/api/projects/${projectId}/plans`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...kopf(token) },
    body: JSON.stringify({
      title:       (meta.title || '').trim() || titelAusDateiname(datei.name),
      planType:    meta.planType || 'grundriss',
      description: (meta.description || '').trim(),
    }),
  })
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Fehler ${res.status}`)
  const plan = await res.json()

  await dateiSenden(projectId, plan.id, datei, {
    token, onProzent: (p) => melde({ phase: 'upload', prozent: p }),
  })

  // Schlägt die Aufbereitung fehl, ist der Plan trotzdem da – nur das Pinnen
  // geht noch nicht. Das darf den Rest eines Stapels nicht aufhalten.
  if (istPdf(datei)) {
    try {
      melde({ phase: 'vorschau', text: 'wird für Pins aufbereitet…' })
      await vorschauErzeugen(projectId,
        { id: plan.id, hasFile: true, mimeType: 'application/pdf', filename: datei.name },
        datei,
        { token, onFortschritt: (n, g) => melde({ phase: 'vorschau', text: `Seite ${n} von ${g}…` }) })
    } catch (e) {
      console.warn('Vorschau fehlgeschlagen:', e)
      return { ...plan, vorschauFehler: e.message }
    }
  }
  return plan
}

/** Nur die Datei zu einem vorhandenen Plan senden (XHR wegen Fortschritt). */
export function dateiSenden(projectId, planId, datei, { token, onProzent } = {}) {
  return new Promise((auf, ab) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `/api/projects/${projectId}/plans/${planId}/file`)
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)
    xhr.setRequestHeader('Content-Type', 'application/octet-stream')
    xhr.setRequestHeader('X-Filename', datei.name)
    xhr.setRequestHeader('X-Mimetype', datei.type || 'application/pdf')
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProzent?.(Math.round(e.loaded / e.total * 100))
    }
    xhr.onload  = () => (xhr.status < 300 ? auf() : ab(new Error(xhr.responseText || `Fehler ${xhr.status}`)))
    xhr.onerror = () => ab(new Error('Netzwerkfehler beim Upload'))
    xhr.send(datei)
  })
}

const PLAN_ENDUNG = /\.(pdf|png|jpe?g|webp|gif|bmp|tiff?)$/i

/** Trennt eine Dateiauswahl in brauchbare Pläne und den Rest. */
export function dateienSichten(liste) {
  const alle = Array.from(liste || [])
  return {
    plaene:    alle.filter(d => PLAN_ENDUNG.test(d.name)),
    verworfen: alle.filter(d => !PLAN_ENDUNG.test(d.name)),
  }
}
