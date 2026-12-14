// ── Planausschnitt je Mangel ────────────────────────────────────────────────
//
// Ein Blatt mit zwanzig Pins beantwortet die Frage „wo genau?" nicht. Dafür
// braucht es den Ausschnitt um die eine Stelle.
//
// Zugeschnitten wird im Browser aus dem Seitenbild, das ohnehin für das
// Pinnen erzeugt wurde (src/planVorschau.js). Der Server kennt keine Bilder
// von PDF-Seiten, und soll auch keine rechnen müssen.
//
// Das Ergebnis ist ein JPEG als data:-URL. Es wandert damit in das Druck-HTML
// und von dort in das PDF und in den Mailanhang – ohne zweite Anfrage und
// ohne Anmeldung, was beim serverseitigen Rendern (Chrome ohne Sitzung) sonst
// die Bilder leer ließe.

// Farben wie in der Mängelliste (.ok/.halb/.rot), damit Ausschnitt, Übersicht
// und Tabelle dieselbe Sprache sprechen.
export const PIN_FARBE = {
  offen:      '#b91c1c',
  in_arbeit:  '#b45309',
  behoben:    '#1d4ed8',
  abgenommen: '#15803d',
}

/** Wie weit um den Pin herum? Anteil der Blattbreite. */
export const ZOOM = { eng: 0.12, mittel: 0.25, weit: 0.45 }

/** Seitenverhältnis des Ausschnitts – fest, damit alle gleich aussehen. */
const VERHAELTNIS = 4 / 3

/**
 * Das Fenster im Quellbild. Rein rechnerisch, ohne Canvas – damit prüfbar.
 *
 * Am Blattrand wird das Fenster VERSCHOBEN, nicht beschnitten: Ein halber
 * Ausschnitt mit dem Pin am Bildrand ist unbrauchbar, man sieht nicht, wo
 * oben ist. Passt das Fenster gar nicht aufs Blatt, wird es kleiner.
 *
 * @param {{x:number,y:number}} position Anteil 0…1 des Blattes
 * @returns {{sx:number,sy:number,sw:number,sh:number,pinX:number,pinY:number}}
 *          Pixel im Quellbild; pinX/pinY ist die Pin-Lage IM Ausschnitt (0…1).
 */
export function ausschnittFenster(position, breite, hoehe, zoom = 'mittel') {
  const anteil = ZOOM[zoom] || (typeof zoom === 'number' ? zoom : ZOOM.mittel)

  let sw = Math.min(breite, Math.max(1, Math.round(breite * anteil)))
  let sh = Math.round(sw / VERHAELTNIS)
  if (sh > hoehe) { sh = hoehe; sw = Math.min(breite, Math.round(sh * VERHAELTNIS)) }

  const mx = Math.min(Math.max(Number(position?.x) || 0, 0), 1) * breite
  const my = Math.min(Math.max(Number(position?.y) || 0, 0), 1) * hoehe

  const sx = Math.round(Math.min(Math.max(mx - sw / 2, 0), breite - sw))
  const sy = Math.round(Math.min(Math.max(my - sh / 2, 0), hoehe  - sh))

  return { sx, sy, sw, sh, pinX: (mx - sx) / sw, pinY: (my - sy) / sh }
}

/**
 * Marker zeichnen: eine Pille mit der Beschriftung, Nadelspitze auf die
 * Stelle. Pille statt Kreis, weil die Marker die MANGELnummer tragen
 * („M12") und ein fester Kreis sie abschneiden würde.
 */
function markerZeichnen(ctx, x, y, text, farbe) {
  const beschriftung = text == null ? '' : String(text)
  const r  = Math.max(10, Math.round(ctx.canvas.width * 0.022))
  const px = Math.round(r * 1.15)

  ctx.save()
  ctx.font = `bold ${px}px system-ui, sans-serif`
  const breite = beschriftung ? ctx.measureText(beschriftung).width : 0
  const w = Math.max(r * 2, breite + r * 1.2)
  const h = r * 2
  const mx = x                 // Mitte der Pille
  const my = y - r * 1.75

  ctx.beginPath()              // Nadelspitze auf die Stelle
  ctx.moveTo(x, y)
  ctx.lineTo(x - r * 0.5, my + h / 2 - r * 0.2)
  ctx.lineTo(x + r * 0.5, my + h / 2 - r * 0.2)
  ctx.closePath()
  ctx.fillStyle = farbe
  ctx.fill()

  const links = mx - w / 2, oben = my - h / 2, rad = h / 2
  ctx.beginPath()
  ctx.moveTo(links + rad, oben)
  ctx.lineTo(links + w - rad, oben)
  ctx.arc(links + w - rad, oben + rad, rad, -Math.PI / 2, Math.PI / 2)
  ctx.lineTo(links + rad, oben + h)
  ctx.arc(links + rad, oben + rad, rad, Math.PI / 2, -Math.PI / 2)
  ctx.closePath()
  ctx.fillStyle = farbe
  ctx.fill()
  ctx.lineWidth = Math.max(1.5, r * 0.16)
  ctx.strokeStyle = '#fff'
  ctx.stroke()

  if (beschriftung) {
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(beschriftung, mx, my)
  }
  ctx.restore()
}

/** Bild laden. Gleiche Herkunft, deshalb ohne crossOrigin. */
export function bildLaden(url) {
  return new Promise((auf, ab) => {
    const img = new Image()
    img.onload  = () => auf(img)
    img.onerror = () => ab(new Error('Planbild nicht ladbar'))
    img.src = url
  })
}

/**
 * Ausschnitt als data:-URL (JPEG).
 *
 * @param {string} bildUrl    Seitenbild des Plans
 * @param {{x,y}} position    Pin-Lage, Anteil des Blattes
 * @param {object} opts       nummer, farbe, zoom, breite (Zielbreite in px)
 */
export async function ausschnittErzeugen(bildUrl, position, opts = {}) {
  const { nummer = null, farbe = '#DC2626', zoom = 'mittel', breite = 640, guete = 0.72 } = opts
  if (!bildUrl || !position) return null

  const img = await bildLaden(bildUrl)
  const w = img.naturalWidth || img.width
  const h = img.naturalHeight || img.height
  if (!w || !h) return null

  const f = ausschnittFenster(position, w, h, zoom)

  // Nie über die eigene Auflösung hinaus vergrößern: aus einem 150-dpi-Bild
  // wird durch Skalieren kein Detail mehr, nur eine größere Datei.
  const ziel = Math.min(breite, Math.max(320, f.sw))
  const c = document.createElement('canvas')
  c.width  = Math.round(ziel)
  c.height = Math.round(ziel / VERHAELTNIS)

  const ctx = c.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.drawImage(img, f.sx, f.sy, f.sw, f.sh, 0, 0, c.width, c.height)
  markerZeichnen(ctx, f.pinX * c.width, f.pinY * c.height, nummer, farbe)

  return c.toDataURL('image/jpeg', guete)
}

/**
 * Ganzes Blatt mit allen Pins als data:-URL – die Übersicht.
 *
 * @param {Array<{position:{x,y}, nummer:any, farbe?:string}>} pins
 */
export async function uebersichtErzeugen(bildUrl, pins = [], opts = {}) {
  const { breite = 1400, guete = 0.78 } = opts
  if (!bildUrl) return null

  const img = await bildLaden(bildUrl)
  const w = img.naturalWidth || img.width
  const h = img.naturalHeight || img.height
  if (!w || !h) return null

  const ziel = Math.min(breite, w)
  const c = document.createElement('canvas')
  c.width  = Math.round(ziel)
  c.height = Math.round(ziel * h / w)

  const ctx = c.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.drawImage(img, 0, 0, c.width, c.height)
  for (const p of pins) {
    if (!p?.position) continue
    markerZeichnen(ctx, p.position.x * c.width, p.position.y * c.height, p.nummer, p.farbe || '#DC2626')
  }
  return c.toDataURL('image/jpeg', guete)
}
