// ── Planbilder für ein Protokoll ────────────────────────────────────────────
//
// Eine Stelle, die alles erzeugt, was der Ausdruck an Plan braucht:
//   · je Maßnahme mit Stelle einen Ausschnitt (klein, neben der Maßnahme)
//   · je Plan und Seite ein Blatt mit allen Pins (Übersicht am Ende)
//
// Geladen wird nur, wenn es überhaupt etwas zu zeigen gibt. Ein Protokoll
// ohne Mangelbezug schickt keine einzige Anfrage.
import { useCallback, useEffect, useRef, useState } from 'react'
import { planBildUrl } from './planHelfer'
import { ausschnittErzeugen, uebersichtErzeugen, PIN_FARBE } from './planAusschnitt'
import { blaetterAus, stelleAus, markerText } from './protokollPlan'

const leer = { blaetter: [], ausschnitte: new Map(), busy: false }

export default function useProtokollPlanbilder(projectId, actionItems, token, aktiv = true) {
  const [stand, setStand] = useState(leer)
  const busyRef = useRef(false)

  // Nur die Angaben, auf die es ankommt – sonst rechnet der Effekt bei jedem
  // Tastendruck in einer Maßnahme neu.
  const schluessel = JSON.stringify((actionItems || []).map(a => [
    a.id, a.no, a.defectId || '', a.planId || '', a.planSeite || '',
    a.position ? `${a.position.x},${a.position.y}` : '', a.description || '',
  ]))

  useEffect(() => {
    const bezug = (actionItems || []).some(a => a.defectId || (a.planId && a.position))
    if (!aktiv || !projectId || !bezug) { busyRef.current = false; setStand(leer); return }

    let abgebrochen = false
    busyRef.current = true
    setStand(s => ({ ...s, busy: true }))

    ;(async () => {
      try {
        const kopf = token ? { Authorization: `Bearer ${token}` } : {}
        const hole = async (pfad) => {
          const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/${pfad}`, { headers: kopf })
          return res.ok ? await res.json() : []
        }
        const [plaene, defects] = await Promise.all([hole('plans'), hole('defects')])
        const maengel = new Map((defects || []).map(d => [d.id, d]))
        if (abgebrochen) return

        // ── Ausschnitte je Maßnahme ─────────────────────────────────────────
        const ausschnitte = new Map()
        for (const item of actionItems || []) {
          const stelle = stelleAus(item, maengel)
          if (!stelle) continue
          const plan = (plaene || []).find(p => p.id === stelle.planId)
          const url  = planBildUrl(projectId, plan, stelle.planSeite, token)
          if (!url) continue
          try {
            const bild = await ausschnittErzeugen(url, stelle.position, {
              nummer: markerText(item, maengel),
              farbe: PIN_FARBE[stelle.status || item.status] || PIN_FARBE.offen,
              zoom: 'mittel', breite: 520,
            })
            if (bild) ausschnitte.set(item.id, bild)
          } catch (e) { console.warn('Ausschnitt fehlgeschlagen:', e) }
          if (abgebrochen) return
        }

        // ── Übersichtsblätter ───────────────────────────────────────────────
        const blaetter = []
        for (const blatt of blaetterAus(actionItems || [], maengel, plaene || [])) {
          const plan = (plaene || []).find(p => p.id === blatt.planId)
          const url  = planBildUrl(projectId, plan, blatt.seite, token)
          if (!url) continue
          try {
            const bild = await uebersichtErzeugen(url, blatt.pins.map(p => ({
              position: p.position, nummer: p.nummer,
              farbe: PIN_FARBE[p.status] || PIN_FARBE.offen,
            })))
            if (bild) blaetter.push({ ...blatt, bild })
          } catch (e) { console.warn('Planübersicht fehlgeschlagen:', e) }
          if (abgebrochen) return
        }

        if (!abgebrochen) setStand({ blaetter, ausschnitte, busy: false })
      } catch (e) {
        // Der Ausdruck darf an fehlenden Planbildern nicht scheitern.
        console.warn('Planbilder fehlgeschlagen:', e)
        if (!abgebrochen) setStand(leer)
      } finally {
        if (!abgebrochen) busyRef.current = false
      }
    })()

    return () => { abgebrochen = true; busyRef.current = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, token, schluessel, aktiv])

  /** Für das PDF: warten, bis die Bilder im DOM stehen (höchstens 20 s).
      Bewusst stabil (useCallback ohne Abhängigkeiten), damit der Druckaufruf
      nicht bei jedem Tastendruck neu gebaut wird. */
  const warten = useCallback(async (grenzeMs = 20000) => {
    const bis = Date.now() + grenzeMs
    while (busyRef.current && Date.now() < bis) {
      await new Promise(r => setTimeout(r, 100))
    }
  }, [])

  return { ...stand, warten }
}
