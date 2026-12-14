// ── Plan aus der Projektablage wählen ───────────────────────────────────────
//
// Der Plan für die Mangelverfolgung liegt meistens längst im Projektordner auf
// der NAS. Dieses Fenster blättert darin und holt ihn EINMAL ins Tool – warum
// Kopie und nicht Verweis, steht in `server/planAblage.js`.
//
// Nach dem Holen werden die Seiten gleich in Bilder umgesetzt
// (`vorschauErzeugen`), sonst lässt sich auf dem Plan kein Mangel verorten.
// Schlägt das fehl, ist der Plan trotzdem da; nachholen geht später.
import React, { useState, useEffect, useCallback } from 'react'
import { X, Folder, FileText, Image as ImageIcon, ChevronRight, Loader,
         AlertCircle, HardDrive, Check } from 'lucide-react'
import { formatDate } from '../utils'
import { vorschauErzeugen } from '../planVorschau'

const PLAN_TYPES = [
  { value: 'grundriss', label: 'Grundriss' },
  { value: 'schnitt',   label: 'Schnitt' },
  { value: 'ansicht',   label: 'Ansicht' },
  { value: 'lageplan',  label: 'Lageplan' },
  { value: 'sonstige',  label: 'Sonstige' },
]

const PLAN_ENDUNG = /\.(pdf|png|jpe?g|webp|gif|bmp|tiff?)$/i
export const istPlanDatei = (name) => PLAN_ENDUNG.test(String(name || ''))

const bytes = (b) => !b ? '–'
  : b < 1024 * 1024 ? `${(b / 1024).toFixed(0)} KB`
  : `${(b / (1024 * 1024)).toFixed(1)} MB`

const datum = (mtime) => mtime ? formatDate(new Date(mtime * 1000).toISOString().slice(0, 10)) : ''

export default function PlanAusAblage({ projectId, token, onFertig, onClose }) {
  const [pfad,    setPfad]    = useState(null)
  const [wurzel,  setWurzel]  = useState('')
  const [dateien, setDateien] = useState([])
  const [laedt,   setLaedt]   = useState(true)
  const [fehler,  setFehler]  = useState(null)
  const [gewaehlt, setGewaehlt] = useState(null)     // { name, path, size, mtime }
  const [titel,   setTitel]   = useState('')
  const [art,     setArt]     = useState('grundriss')
  const [holt,    setHolt]    = useState(null)       // Text während des Holens

  const kopf = token ? { Authorization: `Bearer ${token}` } : {}

  const laden = useCallback(async (ziel) => {
    setLaedt(true); setFehler(null)
    try {
      const q   = ziel ? `?path=${encodeURIComponent(ziel)}` : ''
      const res = await fetch(`/api/projects/${projectId}/files${q}`, { headers: kopf })
      const d   = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(d.error || `Fehler ${res.status}`)
      setWurzel(d.root); setPfad(d.path); setDateien(d.files || [])
    } catch (e) {
      setFehler(e.message); setDateien([])
    } finally { setLaedt(false) }
  }, [projectId, token])

  useEffect(() => { laden(null) }, [laden])

  const waehlen = (f) => {
    setGewaehlt(f)
    setTitel(f.name.replace(/\.[^.]+$/, ''))
  }

  const uebernehmen = async () => {
    if (!gewaehlt) return
    setHolt('Plan wird aus der Ablage geholt…'); setFehler(null)
    try {
      const res = await fetch(`/api/projects/${projectId}/plans/aus-ablage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...kopf },
        body: JSON.stringify({ pfad: gewaehlt.path, title: titel.trim(), planType: art }),
      })
      const plan = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(plan.error || `Fehler ${res.status}`)

      if ((plan.mimeType || '').includes('pdf')) {
        try {
          setHolt('Plan wird für Pins aufbereitet…')
          await vorschauErzeugen(projectId, plan, null, {
            token, onFortschritt: (n, g) => setHolt(`Seite ${n} von ${g} aufbereitet…`),
          })
        } catch (e) {
          console.warn('Vorschau fehlgeschlagen:', e)
        }
      }
      onFertig?.(plan)
    } catch (e) {
      setFehler(e.message); setHolt(null)
    }
  }

  // Brotkrumen aus dem Pfad – die Wurzel heißt nach ihrem Ordner, nicht „/".
  const krumen = []
  if (wurzel && pfad) {
    krumen.push({ label: wurzel.split('/').filter(Boolean).pop() || 'Projektordner', path: wurzel })
    if (pfad !== wurzel) {
      let lauf = wurzel
      for (const teil of pfad.slice(wurzel.length).split('/').filter(Boolean)) {
        lauf += '/' + teil
        krumen.push({ label: teil, path: lauf })
      }
    }
  }

  const sortiert = [...dateien].sort((a, b) =>
    (b.isdir ? 1 : 0) - (a.isdir ? 1 : 0) || a.name.localeCompare(b.name, 'de'))

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4 no-print"
         onClick={() => !holt && onClose?.()}>
      <div className="bg-white w-full max-w-2xl border border-gray-200 shadow-2xl flex flex-col max-h-[85vh]"
           onClick={e => e.stopPropagation()}>

        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <HardDrive size={16} className="text-brand-600" /> Plan aus der Projektablage
          </h3>
          <button className="btn-ghost p-1" onClick={onClose} disabled={!!holt}><X size={16} /></button>
        </div>

        <p className="px-5 pt-3 text-xs text-gray-500">
          Der Plan wird einmal ins Tool geholt und bleibt dann so, wie er heute ist.
          Mängel-Pins sitzen auf dem Blatt, auf dem sie gesetzt wurden – auch wenn in
          der Ablage später eine neue Fassung liegt. Darauf weist das Tool dann hin.
        </p>

        {fehler && (
          <p className="mx-5 mt-3 text-sm text-red-700 bg-red-50 border border-red-200 px-3 py-2 flex items-center gap-2">
            <AlertCircle size={14} className="flex-shrink-0" /> {fehler}
          </p>
        )}

        {/* Brotkrumen */}
        {krumen.length > 0 && (
          <div className="flex items-center gap-1 px-5 py-2.5 mt-3 border-y border-gray-100 bg-gray-50/60 text-sm overflow-x-auto">
            {krumen.map((k, i) => (
              <React.Fragment key={k.path}>
                {i > 0 && <ChevronRight size={13} className="text-gray-300 flex-shrink-0" />}
                <button className={`flex-shrink-0 ${i === krumen.length - 1 ? 'font-medium text-gray-800' : 'text-brand-600 hover:underline'}`}
                        onClick={() => laden(k.path)} disabled={!!holt}>
                  {i === 0 ? <span className="flex items-center gap-1"><Folder size={13} /> {k.label}</span> : k.label}
                </button>
              </React.Fragment>
            ))}
          </div>
        )}

        <div className="flex-1 overflow-y-auto min-h-[180px]">
          {laedt ? (
            <div className="p-10 text-center text-gray-400"><Loader size={20} className="animate-spin mx-auto" /></div>
          ) : sortiert.length === 0 ? (
            <p className="p-8 text-center text-sm text-gray-400">Ordner ist leer.</p>
          ) : (
            <div className="divide-y divide-gray-50">
              {sortiert.map(f => {
                const planbar = !f.isdir && istPlanDatei(f.name)
                const dran    = gewaehlt?.path === f.path
                return (
                  <div key={f.path}
                       className={`flex items-center gap-3 px-5 py-2 transition-colors ${
                         dran ? 'bg-brand-50' : planbar || f.isdir ? 'hover:bg-gray-50' : 'opacity-40'}`}>
                    {f.isdir
                      ? <Folder size={16} className="text-amber-400 flex-shrink-0" />
                      : /\.pdf$/i.test(f.name)
                        ? <FileText size={16} className="text-gray-400 flex-shrink-0" />
                        : <ImageIcon size={16} className="text-gray-400 flex-shrink-0" />}

                    {f.isdir ? (
                      <button className="flex-1 text-left text-sm font-medium text-gray-800 hover:text-brand-700 truncate"
                              onClick={() => laden(f.path)} disabled={!!holt}>{f.name}</button>
                    ) : planbar ? (
                      <button className="flex-1 text-left text-sm text-gray-700 hover:text-brand-700 truncate"
                              onClick={() => waehlen(f)} disabled={!!holt}>{f.name}</button>
                    ) : (
                      <span className="flex-1 text-sm text-gray-500 truncate" title="Kein Plan zum Pinnen – nur PDF oder Bild">
                        {f.name}
                      </span>
                    )}

                    <span className="text-xs text-gray-400 flex-shrink-0 hidden sm:inline">{datum(f.mtime)}</span>
                    {!f.isdir && <span className="text-xs text-gray-400 flex-shrink-0 w-16 text-right">{bytes(f.size)}</span>}
                    {dran && <Check size={14} className="text-brand-600 flex-shrink-0" />}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Gewählte Datei: Titel und Art, bevor es losgeht */}
        {gewaehlt && (
          <div className="px-5 py-3 border-t border-gray-200 bg-gray-50/60 space-y-2">
            <p className="text-xs text-gray-500 truncate">
              <span className="font-medium text-gray-700">{gewaehlt.name}</span>
              {' · '}{bytes(gewaehlt.size)}{gewaehlt.mtime ? ` · Stand ${datum(gewaehlt.mtime)}` : ''}
            </p>
            <div className="flex gap-2">
              <input className="input text-sm flex-1" placeholder="Titel des Plans"
                     value={titel} onChange={e => setTitel(e.target.value)} disabled={!!holt} />
              <select className="input text-sm w-36" value={art}
                      onChange={e => setArt(e.target.value)} disabled={!!holt}>
                {PLAN_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-gray-200">
          <span className="text-xs text-gray-400">{holt || 'PDF oder Bild wählen'}</span>
          <div className="flex gap-2">
            <button className="btn-secondary" onClick={onClose} disabled={!!holt}>Abbrechen</button>
            {/* .btn-primary hat keine eigene Darstellung fuer „deaktiviert" –
                hier ist das der Anfangszustand, also muss man es sehen. */}
            <button className="btn-primary disabled:opacity-40 disabled:cursor-not-allowed"
                    onClick={uebernehmen} disabled={!gewaehlt || !!holt}>
              {holt ? <><Loader size={14} className="animate-spin" /> Bitte warten…</>
                    : <><Check size={14} /> Plan übernehmen</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
