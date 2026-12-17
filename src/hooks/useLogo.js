import { useState } from 'react'
// Vorgabe-Logo des Betreibers als data:-Adresse. Nur die taugt fuer die
// PDF-Erzeugung: pdf-lib bettet ein Bild aus base64 ein, eine gewoehnliche
// Adresse koennte es nicht lesen. Erzeugt mit  npm run logo:einbetten.
import vorgabeLogo from '../assets/logoBuero.js'

// v2 statt v1: Mit dem Wechsel auf die neue Marke lag in jedem Browser noch
// das alte Buero-Logo. Ein neuer Schluessel laesst alle einmal bei der Vorgabe
// anfangen, statt dass jeder von Hand aufraeumen muss. Wer ein eigenes Logo
// hinterlegt hatte, legt es einmal neu an.
export const LOGO_KEY   = 'bb_logo_v2'
export const LOGO_LEER  = '__kein_logo__'   // bewusst kein Logo, nicht "nie gesetzt"
const isElectron = typeof window !== 'undefined' && !!window.electronAPI

/**
 * Das Logo, das in Dokumenten steht.
 *
 * Nichts hinterlegt  -> Vorgabe des Betreibers (Komplizen, siehe brand.js)
 * eigenes Logo       -> dieses
 * ausdruecklich leer -> gar keins
 *
 * Als eigene Funktion, damit die Regel pruefbar ist, ohne Browser und ohne
 * React: scripts/pruefe-logo.mjs ruft genau diese auf.
 */
export function logoAus(gespeichert) {
  if (gespeichert === LOGO_LEER) return ''
  return gespeichert || vorgabeLogo
}

function loadLogo() {
  try { return logoAus(localStorage.getItem(LOGO_KEY) || '') } catch { return vorgabeLogo }
}

export function useLogo() {
  const [logoDataUrl, setLogoDataUrl] = useState(loadLogo)
  const [saveError,   setSaveError]   = useState(null)

  const updateLogo = (dataUrl) => {
    setLogoDataUrl(dataUrl)
    try {
      localStorage.setItem(LOGO_KEY, dataUrl)
      setSaveError(null)
    } catch (err) {
      const isQuota = err instanceof DOMException && err.name === 'QuotaExceededError'
      setSaveError(isQuota
        ? 'Speicher voll – Logo konnte nicht gespeichert werden.'
        : 'Logo konnte nicht gespeichert werden.'
      )
    }
  }

  // Entfernen heisst "gar kein Logo", nicht "zurueck zur Vorgabe" - sonst
  // kaeme das Logo nach dem Entfernen wieder und niemand verstuende, warum.
  const clearLogo = () => {
    setLogoDataUrl('')
    try { localStorage.setItem(LOGO_KEY, LOGO_LEER); setSaveError(null) } catch {}
  }

  const clearSaveError = () => setSaveError(null)

  return { logoDataUrl, updateLogo, clearLogo, saveError, clearSaveError }
}
