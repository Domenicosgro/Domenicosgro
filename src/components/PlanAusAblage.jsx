// ── Pläne aus der Projektablage wählen ──────────────────────────────────────
//
// Die Pläne für die Mangelverfolgung liegen längst im Projektordner auf der
// NAS. Deshalb ist DIESES Fenster der Weg zum Plan, und Hochladen nur noch
// die Ausnahme (unten links) – für das Foto einer Handskizze oder für ein
// Projekt, dessen Ordner noch nicht verknüpft ist.
//
// Gewählt werden MEHRERE Pläne auf einmal, auch über Ordner hinweg: Die
// Auswahl bleibt beim Blättern stehen. Geholt wird danach einer nach dem
// anderen – das Aufbereiten der Seiten rechnet im Browser, parallel wäre
// nicht schneller, nur unbedienbar.
//
// Warum Kopie und nicht Verweis, steht in `server/planAblage.js`: Der Pin
// ist bei der Abnahme ein Beweismittel und muss auf dem Blatt bleiben, auf
// dem er gesetzt wurde.
import React, { useState, useEffect, useCallback } from 'react'
import { X, Folder, FileText, Image as ImageIcon, ChevronRight, Loader,
         AlertCircle, HardDrive, Check, Upload, Trash2 } from 'lucide-react'
import { formatDate } from '../utils'
import { vorschauErzeugen } from '../planVorschau'
import { schonImTool } from '../planHelfer'
import { titelAusDateiname } from '../planUpload'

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

export default function PlanAusAblage({ projectId, token, vorhandene = [], onFertig, onClose, onHochladen }) {
  const [pfad,    setPfad]    = useState(null)
  const [wurzel,  setWurzel]  = useState('')
  const [dateien, setDateien] = useState([])
  const [laedt,   setLaedt]   = useState(true)
  const [fehler,  setFehler]  = useState(null)
  const [wahl,    setWahl]    = useState([])        // [{ name, path, size, mtime, titel, art }]
  const [holt,    setHolt]    = useState(null)      // Text während des Holens
  const [bericht, setBericht] = useState(null)      // was am Ende schiefging

  const kopf = token ? { Authorization: `Bearer ${token}` } : {}
  const bekannt = schonImTool(vorhandene)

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

  const umschalten = (f) => {
    setWahl(w => w.some(x => x.path === f.path)
      ? w.filter(x => x.path !== f.path)
      : [...w, { ...f, titel: titelAusDateiname(f.name), art: 'grundriss' }])
  }
  const aendern = (path, feld, wert) =>
    setWahl(w => w.map(x => x.path === path ? { ...x, [feld]: wert } : x))

  const einenHolen = async (eintrag, nr, gesamt) => {
    setHolt(`Plan ${nr} von ${gesamt}: wird aus der Ablage geholt…`)
    const res = await fetch(`/api/projects/${projectId}/plans/aus-ablage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...kopf },
      body: JSON.stringify({ pfad: eintrag.path, title: eintrag.titel.trim() || eintrag.name, planType: eintrag.art }),
    })
    const plan = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(plan.error || `Fehler ${res.status}`)

    if ((plan.mimeType || '').includes('pdf')) {
      try {
        await vorschauErzeugen(projectId, plan, null, {
          token,
          onFortschritt: (n, g) => setHolt(`Plan ${nr} von ${gesamt}: Seite ${n} von ${g} aufbereitet…`),
        })
      } catch (e) {
        // Der Plan ist da, nur noch nicht pinnbar. Das ist ein Hinweis,
        // kein Abbruch – nachholen geht in der Planverwaltung.
        console.warn('Vorschau fehlgeschlagen:', e)
        return { plan, warnung: `${eintrag.name}: geholt, aber nicht aufbereitet – darauf lässt sich noch nicht pinnen.` }
      }
    }
    return { plan }
  }

  const uebernehmen = async () => {
    if (!wahl.length) return
    setFehler(null); setBericht(null)
    const fertig = [], probleme = []
    for (let i = 0; i < wahl.length; i++) {
      try {
        const { plan, warnung } = await einenHolen(wahl[i], i + 1, wahl.length)
        fertig.push(plan)
        if (warnung) probleme.push(warnung)
      } catch (e) {
        // Weitermachen: Dass der dritte Plan klemmt, ist kein Grund, die
        // anderen drei noch einmal holen zu lassen.
        probleme.push(`${wahl[i].name}: ${e.message}`)
      }
    }
    setHolt(null)
    // Lief alles glatt, schließt das Fenster. Gab es Probleme, bleibt es
    // offen und zeigt sie – sonst verschwindet die Meldung mit dem Fenster.
    if (probleme.length) {
      setBericht({ fertig: fertig.length, probleme })
      setWahl([])
      onFertig?.(fertig, false)
    } else {
      onFertig?.(fertig, true)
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
      <div className="bg-white w-full max-w-2xl border border-gray-200 shadow-2xl flex flex-col max-h-[88vh]"
           onClick={e => e.stopPropagation()}>

        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <HardDrive size={16} className="text-brand-600" /> Pläne aus der Projektablage
          </h3>
          <button className="btn-ghost p-1" onClick={onClose} disabled={!!holt}><X size={16} /></button>
        </div>

        <p className="px-5 pt-3 text-xs text-gray-500">
          Mehrere Pläne auswählen – auch aus verschiedenen Ordnern, die Auswahl bleibt
          beim Blättern stehen. Jeder Plan wird einmal ins Tool geholt und bleibt dann so,
          wie er heute ist. Mängel-Pins sitzen auf dem Blatt, auf dem sie gesetzt wurden.
        </p>

        {fehler && (
          <p className="mx-5 mt-3 text-sm text-red-700 bg-red-50 border border-red-200 px-3 py-2 flex items-center gap-2">
            <AlertCircle size={14} className="flex-shrink-0" /> {fehler}
          </p>
        )}

        {bericht && (
          <div className="mx-5 mt-3 text-sm text-amber-800 bg-amber-50 border border-amber-200 px-3 py-2">
            <p className="font-medium flex items-center gap-2">
              <AlertCircle size={14} className="flex-shrink-0" />
              {bericht.fertig} von {bericht.fertig + bericht.probleme.length} Plänen übernommen
            </p>
            <ul className="mt-1 ml-5 list-disc text-xs space-y-0.5">
              {bericht.probleme.map((p, i) => <li key={i}>{p}</li>)}
            </ul>
          </div>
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

        <div className="flex-1 overflow-y-auto min-h-[160px]">
          {laedt ? (
            <div className="p-10 text-center text-gray-400"><Loader size={20} className="animate-spin mx-auto" /></div>
          ) : sortiert.length === 0 ? (
            <p className="p-8 text-center text-sm text-gray-400">Ordner ist leer.</p>
          ) : (
            <div className="divide-y divide-gray-50">
              {sortiert.map(f => {
                const planbar = !f.isdir && istPlanDatei(f.name)
                const drin    = !f.isdir && bekannt.has(f.path)
                const dran    = wahl.some(x => x.path === f.path)
                return (
                  <div key={f.path}
                       className={`flex items-center gap-3 px-5 py-2 transition-colors ${
                         dran ? 'bg-brand-50' : drin ? 'bg-gray-50/60' : planbar || f.isdir ? 'hover:bg-gray-50' : 'opacity-40'}`}>
                    {f.isdir
                      ? <Folder size={16} className="text-amber-400 flex-shrink-0" />
                      : /\.pdf$/i.test(f.name)
                        ? <FileText size={16} className="text-gray-400 flex-shrink-0" />
                        : <ImageIcon size={16} className="text-gray-400 flex-shrink-0" />}

                    {f.isdir ? (
                      <button className="flex-1 text-left text-sm font-medium text-gray-800 hover:text-brand-700 truncate"
                              onClick={() => laden(f.path)} disabled={!!holt}>{f.name}</button>
                    ) : drin ? (
                      <span className="flex-1 text-sm text-gray-500 truncate"
                            title="Dieser Plan ist schon im Tool. Liegt hier eine neuere Fassung, meldet sich das Tool am Plan selbst.">
                        {f.name} <span className="text-xs text-gray-400">· schon im Tool</span>
                      </span>
                    ) : planbar ? (
                      <button className="flex-1 text-left text-sm text-gray-700 hover:text-brand-700 truncate"
                              onClick={() => umschalten(f)} disabled={!!holt}>{f.name}</button>
                    ) : (
                      <span className="flex-1 text-sm text-gray-500 truncate" title="Kein Plan zum Pinnen – nur PDF oder Bild">
                        {f.name}
                      </span>
                    )}

                    <span className="text-xs text-gray-400 flex-shrink-0 hidden sm:inline">{datum(f.mtime)}</span>
                    {!f.isdir && <span className="text-xs text-gray-400 flex-shrink-0 w-16 text-right">{bytes(f.size)}</span>}
                    <span className="w-4 flex-shrink-0">
                      {dran && <Check size={14} className="text-brand-600" />}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Die Auswahl: Titel und Art je Plan, bevor es losgeht */}
        {wahl.length > 0 && (
          <div className="border-t border-gray-200 bg-gray-50/60">
            <p className="px-5 pt-3 pb-1 text-xs font-medium text-gray-600">
              {wahl.length} {wahl.length === 1 ? 'Plan' : 'Pläne'} gewählt
            </p>
            <div className="max-h-44 overflow-y-auto px-5 pb-3 space-y-2">
              {wahl.map(e => (
                <div key={e.path} className="flex gap-2 items-center">
                  <input className="input text-sm flex-1" placeholder="Titel des Plans"
                         value={e.titel} onChange={ev => aendern(e.path, 'titel', ev.target.value)}
                         disabled={!!holt} />
                  <select className="input text-sm w-32" value={e.art}
                          onChange={ev => aendern(e.path, 'art', ev.target.value)} disabled={!!holt}>
                    {PLAN_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                  <button className="btn-ghost p-1 text-gray-400 hover:text-red-600"
                          onClick={() => umschalten(e)} disabled={!!holt} title="Aus der Auswahl nehmen">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-gray-200">
          {/* Hochladen ist die Ausnahme, nicht der Normalfall: Handskizze,
              Foto, oder ein Projekt ohne verknüpften Ordner. */}
          {onHochladen ? (
            <button className="text-xs text-gray-500 hover:text-brand-700 flex items-center gap-1.5 flex-shrink-0 text-left"
                    onClick={onHochladen} disabled={!!holt}>
              <Upload size={13} className="flex-shrink-0" /> Nicht in der Ablage? Vom Rechner hochladen
            </button>
          ) : <span />}
          <div className="flex items-center gap-3">
            {holt && <span className="text-xs text-gray-500 hidden sm:inline">{holt}</span>}
            <button className="btn-secondary" onClick={onClose} disabled={!!holt}>Abbrechen</button>
            {/* .btn-primary hat keine eigene Darstellung fuer „deaktiviert" –
                hier ist das der Anfangszustand, also muss man es sehen. */}
            <button className="btn-primary disabled:opacity-40 disabled:cursor-not-allowed"
                    onClick={uebernehmen} disabled={!wahl.length || !!holt}>
              {holt ? <><Loader size={14} className="animate-spin" /> Bitte warten…</>
                    : <><Check size={14} /> {wahl.length > 1 ? `${wahl.length} Pläne übernehmen` : 'Plan übernehmen'}</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
