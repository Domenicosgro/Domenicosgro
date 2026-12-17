/**
 * Erzeugt src/assets/logoBuero.js aus src/assets/logo-buero.png.
 *
 * Warum ein erzeugtes Modul und kein Import?
 * Die Vorgabe muss eine data:-Adresse sein, denn die PDF-Erzeugung braucht die
 * Bytes: pdf-lib bettet ein Bild nur aus base64 ein, eine gewoehnliche Adresse
 * koennte es nicht lesen. Vite 5 kennt `?inline` fuer Bilder noch nicht, und
 * `assetsInlineLimit` hochzusetzen wuerde auch alles andere einbetten.
 *
 * Nach einem Wechsel des Logos:  npm run logo:einbetten
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const hier  = dirname(fileURLToPath(import.meta.url))
const quelle = join(hier, '..', 'src', 'assets', 'logo-buero.png')
const ziel   = join(hier, '..', 'src', 'assets', 'logoBuero.js')

const bytes = readFileSync(quelle)
if (bytes.slice(0, 8).toString('hex') !== '89504e470d0a1a0a') {
  console.error('Das ist kein PNG:', quelle)
  process.exit(1)
}

const inhalt = `/**
 * Vorgabe-Logo des Betreibers als data:-Adresse.
 *
 * ERZEUGT - nicht von Hand aendern. Neu erzeugen mit:  npm run logo:einbetten
 * Quelle: src/assets/logo-buero.png (${bytes.length} Bytes)
 */
export const logoBueroVorgabe = 'data:image/png;base64,${bytes.toString('base64')}'

export default logoBueroVorgabe
`
writeFileSync(ziel, inhalt)
console.log('geschrieben:', ziel, Math.round(inhalt.length / 1024), 'KB')
