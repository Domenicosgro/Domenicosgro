// ── Mängelanzeige an die Firma ──────────────────────────────────────────────
//
// Statt des alten „mailto" (kein Anhang, kein Nachweis) geht die Anzeige über
// den Versand des Tools: mit dem Planausschnitt, der die Stelle zeigt, und
// mit einem Vermerk am Mangel, wann sie an wen ging. Begründung im Server:
// server/mangelanzeige.js
//
// Ist der Versand nicht eingerichtet, bleibt der alte Weg als Rückfalltür –
// ohne Bilder, aber besser als nichts.
import React, { useState, useEffect } from 'react'
import { X, Mail, Loader, AlertCircle, Check, MapPin, Camera } from 'lucide-react'
import { formatDate } from '../utils'
import { loadPhotoUrl, shrinkDataUrl } from '../photoUtils'
import { planBildUrl } from '../planHelfer'
import { ausschnittErzeugen, PIN_FARBE } from '../planAusschnitt'

const FOTO_ZIEL = 400 * 1024   // je Foto, damit die Mail ankommt

export default function MangelanzeigeModal({ projectId, projektName, mangel, plaene = [],
                                             contacts = [], token, marke = '', onClose, onGesendet }) {
  const kontakt = contacts.find(c => {
    const voll = c.name ? (c.company ? `${c.name} (${c.company})` : c.name) : c.company
    return voll === mangel.responsible
  })

  const [an,       setAn]       = useState(kontakt?.email || '')
  const [kopie,    setKopie]    = useState('')
  const [betreff,  setBetreff]  = useState(`Mängelanzeige Nr. ${mangel.no} – ${projektName || ''}`)
  const [text,     setText]     = useState('')
  const [mitPlan,  setMitPlan]  = useState(true)
  const [mitFotos, setMitFotos] = useState(true)
  const [ausschnitt, setAusschnitt] = useState(null)
  const [fotos,    setFotos]    = useState([])
  const [busy,     setBusy]     = useState(false)
  const [fehler,   setFehler]   = useState(null)
  const [mailto,   setMailto]   = useState(false)   // Rückfalltür anbieten

  const verortet = !!(mangel.position && mangel.planId)

  // Ausschnitt und Fotos vorbereiten – beides muss als Bild in die Mail.
  useEffect(() => {
    let weg = false
    ;(async () => {
      if (verortet) {
        try {
          const plan = plaene.find(p => p.id === mangel.planId)
          const url  = planBildUrl(projectId, plan, mangel.planSeite || 1, token)
          if (url) {
            const bild = await ausschnittErzeugen(url, mangel.position, {
              nummer: mangel.no, farbe: PIN_FARBE[mangel.status] || PIN_FARBE.offen,
              zoom: 'mittel', breite: 700,
            })
            if (!weg) setAusschnitt(bild)
          }
        } catch (e) { console.warn('Ausschnitt fehlgeschlagen:', e) }
      }
      const geladen = []
      for (const f of (mangel.photos || []).slice(0, 6)) {
        try {
          const url = await loadPhotoUrl(f.id)
          if (url) geladen.push(await shrinkDataUrl(url, { targetBytes: FOTO_ZIEL }))
        } catch {}
      }
      if (!weg) setFotos(geladen)
    })()
    return () => { weg = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mangel.id])

  const mailtoOeffnen = () => {
    const zeilen = [
      'Sehr geehrte Damen und Herren,', '',
      text.trim() || `hiermit zeigen wir folgenden Mangel im Projekt ${projektName} an:`, '',
      `Mangel Nr. ${mangel.no}: ${mangel.title}`,
      mangel.location ? `Ort/Bauteil: ${mangel.location}` : '',
      mangel.description ? `Beschreibung: ${mangel.description}` : '',
      mangel.dueDate ? `Frist zur Behebung: ${formatDate(mangel.dueDate)}` : '',
      '', 'Wir bitten um fristgerechte Behebung und Rückmeldung.', '', marke,
    ].filter(z => z !== '')
    window.open(`mailto:${encodeURIComponent(an)}?subject=${encodeURIComponent(betreff)}`
      + `&body=${encodeURIComponent(zeilen.join('\n'))}`, '_blank')
    onClose?.()
  }

  const senden = async () => {
    if (!an.trim()) { setFehler('Bitte einen Empfänger angeben.'); return }
    setBusy(true); setFehler(null)
    try {
      const res = await fetch(`/api/projects/${projectId}/defects/${mangel.id}/anzeige`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({
          to: an.trim(), cc: kopie.trim() || undefined, subject: betreff, text,
          ausschnitt: mitPlan ? ausschnitt : null,
          fotos: mitFotos ? fotos : [],
        }),
      })
      const daten = await res.json().catch(() => ({}))
      if (!res.ok) {
        setMailto(/nicht konfiguriert/i.test(daten.error || ''))
        throw new Error(daten.error || `Fehler ${res.status}`)
      }
      onGesendet?.(daten.anzeige)
      onClose?.()
    } catch (e) {
      setFehler(e.message)
    } finally { setBusy(false) }
  }

  const frueher = Array.isArray(mangel.anzeigen) ? mangel.anzeigen : []

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4 no-print"
         onClick={() => !busy && onClose?.()}>
      <div className="bg-white w-full max-w-xl border border-gray-200 shadow-2xl flex flex-col max-h-[88vh]"
           onClick={e => e.stopPropagation()}>

        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <Mail size={16} className="text-brand-600" /> Mängelanzeige Nr. {mangel.no}
          </h3>
          <button className="btn-ghost p-1" onClick={onClose} disabled={busy}><X size={16} /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {frueher.length > 0 && (
            <p className="text-xs text-gray-500 bg-gray-50 border border-gray-200 px-3 py-2">
              Zuletzt angezeigt am {formatDate((frueher[frueher.length - 1].am || '').slice(0, 10))}
              {' '}an {frueher[frueher.length - 1].an}
              {frueher.length > 1 ? ` · ${frueher.length} Anzeigen insgesamt` : ''}
            </p>
          )}

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">An</label>
            <input className="input" value={an} onChange={e => setAn(e.target.value)}
                   placeholder="firma@example.de" />
            {!kontakt?.email && (
              <p className="text-xs text-amber-700 mt-1 flex items-start gap-1.5">
                <AlertCircle size={12} className="flex-shrink-0 mt-0.5" />
                Für „{mangel.responsible || 'den Zuständigen'}" ist keine Adresse hinterlegt.
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Kopie (optional)</label>
            <input className="input" value={kopie} onChange={e => setKopie(e.target.value)} />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Betreff</label>
            <input className="input" value={betreff} onChange={e => setBetreff(e.target.value)} />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Nachricht (optional)</label>
            <textarea className="input min-h-[70px]" value={text} onChange={e => setText(e.target.value)}
                      placeholder="Steht hier etwas, ersetzt es den Standardsatz." />
          </div>

          <div className="space-y-1.5 pt-1">
            <label className={`flex items-center gap-2 text-sm ${verortet ? 'text-gray-700' : 'text-gray-400'}`}>
              <input type="checkbox" checked={mitPlan && verortet} disabled={!verortet}
                     onChange={e => setMitPlan(e.target.checked)} />
              <MapPin size={13} /> Planausschnitt mitschicken
              {!verortet && <span className="text-xs">– dieser Mangel ist nicht verortet</span>}
            </label>
            <label className={`flex items-center gap-2 text-sm ${fotos.length ? 'text-gray-700' : 'text-gray-400'}`}>
              <input type="checkbox" checked={mitFotos && fotos.length > 0} disabled={!fotos.length}
                     onChange={e => setMitFotos(e.target.checked)} />
              <Camera size={13} /> Fotos mitschicken{fotos.length ? ` (${fotos.length})` : ' – keine vorhanden'}
            </label>
          </div>

          {mitPlan && ausschnitt && (
            <div>
              <p className="text-xs text-gray-400 mb-1">Lage im Plan</p>
              <img src={ausschnitt} alt="Planausschnitt" className="border border-gray-200 max-h-40" />
            </div>
          )}
          {mitPlan && verortet && !ausschnitt && (
            <p className="text-xs text-gray-400 flex items-center gap-1.5">
              <Loader size={11} className="animate-spin" /> Ausschnitt wird erzeugt…
            </p>
          )}

          {fehler && (
            <div className="text-sm text-red-700 flex items-start gap-2">
              <AlertCircle size={14} className="flex-shrink-0 mt-0.5" /> {fehler}
            </div>
          )}
          {mailto && (
            <button className="btn-secondary w-full" onClick={mailtoOeffnen}>
              Stattdessen das Mail-Programm öffnen (ohne Bilder)
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-gray-200">
          <span className="text-xs text-gray-400">
            Die Anzeige wird beim Mangel vermerkt.
          </span>
          <div className="flex gap-2">
            <button className="btn-secondary" onClick={onClose} disabled={busy}>Abbrechen</button>
            <button className="btn-primary flex items-center gap-1.5" onClick={senden} disabled={busy || !an.trim()}>
              {busy ? <Loader size={14} className="animate-spin" /> : <Check size={14} />} Senden
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
