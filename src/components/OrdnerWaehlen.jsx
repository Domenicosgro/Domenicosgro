// ── Projektordner auf der NAS wählen ────────────────────────────────────────
//
// Der Pfad musste bisher von Hand getippt werden, und das ging regelmäßig
// schief: In DSM erzeugt man mit zwei Klicks einen Freigabe-Link
// (https://gofile.me/…) und hält ihn für die Verknüpfung. Das Tool spricht
// aber mit der File Station und braucht den Pfad, nicht den Link.
//
// Hier wird deshalb geblättert statt getippt: Freigaben, Unterordner, fertig.
import React, { useState, useEffect, useCallback } from 'react'
import { pfadProblem } from '../utils'
import { X, Folder, ChevronRight, Loader, AlertCircle, HardDrive, Check, CornerLeftUp } from 'lucide-react'

const authHeaders = () => {
  const t = typeof localStorage !== 'undefined' ? localStorage.getItem('kp_session_token') : null
  return t ? { Authorization: `Bearer ${t}` } : {}
}

export default function OrdnerWaehlen({ projectId, start = '', onWaehlen, onClose }) {
  const [pfad,    setPfad]    = useState(null)
  const [eltern,  setEltern]  = useState(null)
  const [ordner,  setOrdner]  = useState([])
  const [dateien, setDateien] = useState(0)
  const [laedt,   setLaedt]   = useState(true)
  const [fehler,  setFehler]  = useState(null)

  const laden = useCallback(async (ziel) => {
    setLaedt(true); setFehler(null)
    try {
      const q   = ziel ? `?path=${encodeURIComponent(ziel)}` : ''
      const res = await fetch(`/api/projects/${projectId}/ablage-browse${q}`, { headers: authHeaders() })
      const d   = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(d.error || `Fehler ${res.status}`)
      setPfad(d.path); setEltern(d.parent); setOrdner(d.ordner || []); setDateien(d.dateien || 0)
    } catch (e) {
      setFehler(e.message); setOrdner([])
    } finally { setLaedt(false) }
  }, [projectId])

  // Beim Öffnen dort anfangen, wo der Pfad schon hinzeigt – sonst bei den
  // Freigaben. Ein falscher Pfad darf das Fenster nicht blockieren, deshalb
  // nur als Startpunkt.
  useEffect(() => { laden(pfadProblem(start) ? '' : start) }, [laden, start])

  const krumen = []
  if (pfad) {
    let lauf = ''
    for (const teil of pfad.split('/').filter(Boolean)) {
      lauf += '/' + teil
      krumen.push({ label: teil, path: lauf })
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4 no-print"
         onClick={onClose}>
      <div className="bg-white w-full max-w-xl border border-gray-200 shadow-2xl flex flex-col max-h-[80vh]"
           onClick={e => e.stopPropagation()}>

        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <HardDrive size={16} className="text-brand-600" /> Projektordner wählen
          </h3>
          <button className="btn-ghost p-1" onClick={onClose}><X size={16} /></button>
        </div>

        {fehler && (
          <p className="mx-5 mt-3 text-sm text-red-700 bg-red-50 border border-red-200 px-3 py-2 flex items-start gap-2">
            <AlertCircle size={14} className="flex-shrink-0 mt-0.5" /> {fehler}
          </p>
        )}

        <div className="flex items-center gap-1 px-5 py-2.5 mt-3 border-y border-gray-100 bg-gray-50/60 text-sm overflow-x-auto">
          <button className={`flex-shrink-0 flex items-center gap-1 ${pfad ? 'text-brand-600 hover:underline' : 'font-medium text-gray-800'}`}
                  onClick={() => laden('')}>
            <HardDrive size={13} /> Freigaben
          </button>
          {krumen.map((k, i) => (
            <React.Fragment key={k.path}>
              <ChevronRight size={13} className="text-gray-300 flex-shrink-0" />
              <button className={`flex-shrink-0 ${i === krumen.length - 1 ? 'font-medium text-gray-800' : 'text-brand-600 hover:underline'}`}
                      onClick={() => laden(k.path)}>{k.label}</button>
            </React.Fragment>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto min-h-[160px]">
          {laedt ? (
            <div className="p-10 text-center text-gray-400"><Loader size={20} className="animate-spin mx-auto" /></div>
          ) : (
            <div className="divide-y divide-gray-50">
              {eltern !== null && pfad && (
                <button className="w-full flex items-center gap-3 px-5 py-2 text-sm text-gray-500 hover:bg-gray-50"
                        onClick={() => laden(eltern)}>
                  <CornerLeftUp size={16} className="flex-shrink-0" /> eine Ebene höher
                </button>
              )}
              {ordner.length === 0 ? (
                <p className="p-8 text-center text-sm text-gray-400">
                  {pfad ? 'Keine Unterordner.' : 'Keine Freigaben sichtbar. Das Dienstkonto sieht nur, wofür es berechtigt ist.'}
                </p>
              ) : ordner.map(o => (
                <div key={o.path} className="flex items-center gap-3 px-5 py-2 hover:bg-gray-50 transition-colors">
                  <Folder size={16} className="text-amber-400 flex-shrink-0" />
                  <button className="flex-1 text-left text-sm font-medium text-gray-800 hover:text-brand-700 truncate"
                          onClick={() => laden(o.path)}>{o.name}</button>
                  <button className="btn-ghost text-xs px-2 py-1 text-brand-600 hover:bg-brand-50 flex-shrink-0"
                          title={`Diesen Ordner verknüpfen: ${o.path}`}
                          onClick={() => onWaehlen?.(o.path)}>
                    übernehmen
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-gray-200">
          <span className="text-xs text-gray-400 truncate">
            {pfad ? `${pfad}${dateien ? ` · ${dateien} Datei${dateien === 1 ? '' : 'en'} darin` : ''}` : 'Freigabe öffnen oder übernehmen'}
          </span>
          <div className="flex gap-2 flex-shrink-0">
            <button className="btn-secondary" onClick={onClose}>Abbrechen</button>
            {/* Den offenen Ordner selbst nehmen – nicht jeder Projektordner hat
                Unterordner, und dann gäbe es sonst nichts zum Anklicken. */}
            <button className="btn-primary disabled:opacity-40 disabled:cursor-not-allowed"
                    disabled={!pfad} onClick={() => pfad && onWaehlen?.(pfad)}>
              <Check size={14} /> Diesen Ordner nehmen
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
