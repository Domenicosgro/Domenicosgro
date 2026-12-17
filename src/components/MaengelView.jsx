import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { ArrowLeft, Plus, Camera, Trash2, Pencil, X, Loader, AlertCircle, Mail,
         ArrowRight, MapPin, AlertOctagon, Printer, FileText, HardDrive,
         Table2 } from 'lucide-react'
import { formatDate, uid } from '../utils'
import { savePhoto, loadPhotoUrl, removePhoto } from '../photoUtils'
import PlanPin, { PlanPinAnsicht } from './PlanPin'
import { vorschauErzeugen } from '../planVorschau'
import { planBildUrl } from '../planHelfer'
import { printMaengelliste } from '../maengelliste'
import { ausschnittErzeugen, PIN_FARBE } from '../planAusschnitt'
import PlanAusAblage from './PlanAusAblage'
import PlaeneHochladen from './PlaeneHochladen'
import MangelanzeigeModal from './MangelanzeigeModal'
import brand from '../brand'

const isServer = typeof window !== 'undefined' && !!window.__SERVER_MODE__
const authHeaders = () => {
  const t = typeof localStorage !== 'undefined' ? localStorage.getItem('kp_session_token') : null
  return t ? { Authorization: `Bearer ${t}` } : {}
}

// Der Server nennt den Dateinamen im Content-Disposition. Ihn hier noch einmal
// zu bauen hiesse, zwei Fassungen zu pflegen, die auseinanderlaufen.
function dateinameAus(kopfzeile) {
  if (!kopfzeile) return ''
  const m = String(kopfzeile).match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i)
  if (!m) return ''
  try { return decodeURIComponent(m[1]) } catch { return m[1] }
}

const STATUS = {
  offen:      { label: 'Offen',       badge: 'bg-red-100 text-red-700 border-red-300' },
  in_arbeit:  { label: 'In Arbeit',   badge: 'bg-yellow-100 text-yellow-700 border-yellow-300' },
  behoben:    { label: 'Behoben',     badge: 'bg-blue-100 text-blue-700 border-blue-300' },
  abgenommen: { label: 'Abgenommen',  badge: 'bg-green-100 text-green-700 border-green-300' },
}
const STATUS_ORDER = ['offen', 'in_arbeit', 'behoben', 'abgenommen']
const PRIO = {
  hoch: { label: 'Hoch', color: 'text-red-600' }, mittel: { label: 'Mittel', color: 'text-yellow-600' }, niedrig: { label: 'Niedrig', color: 'text-gray-400' },
}

function Thumb({ photoId, onRemove, size = 'w-16 h-16' }) {
  const [url, setUrl] = useState(null)
  useEffect(() => { loadPhotoUrl(photoId).then(setUrl) }, [photoId])
  return (
    <div className={`relative ${size} flex-shrink-0 bg-gray-100 border border-gray-200 overflow-hidden group`}>
      {url ? <img src={url} alt="" className="w-full h-full object-cover cursor-pointer" onClick={() => window.open(url, '_blank')} />
           : <Loader size={12} className="animate-spin text-gray-300 absolute inset-0 m-auto" />}
      {onRemove && (
        <button onClick={onRemove} className="absolute top-0 right-0 bg-black/50 text-white p-0.5 opacity-0 group-hover:opacity-100 no-print">
          <X size={10} />
        </button>
      )}
    </div>
  )
}

// ── Mängelliste als Dokument ────────────────────────────────────────────────
// Das Erzeugnis für die Abnahme (Abschnitt 10.6 des Konzeptpapiers). Die
// Entscheidungen, die der Mensch treffen muss, stehen hier und nicht im
// Erzeugnis: welche Mängel, wie gegliedert, mit oder ohne Fotos.
function ListeDialog({ defects, plaene, projectId, projectName, token,
                       logoDataUrl, clientLogoDataUrl, onClose }) {
  const [umfang,     setUmfang]     = useState('alle')      // alle | offen | vorbehalten
  const [gliederung, setGliederung] = useState('firma')     // firma | plan
  const [abnahme,    setAbnahme]    = useState('')
  const [mitFotos,   setMitFotos]   = useState(true)
  const [mitPlan,    setMitPlan]    = useState(true)
  const [mitAussch,  setMitAussch]  = useState(true)      // Ausschnitt je Mangel
  const [zoom,       setZoom]       = useState('mittel')  // eng | mittel | weit
  const [mitUnter,   setMitUnter]   = useState(true)
  // Sechs Spalten brauchen Platz – quer ist die Vorgabe.
  const [quer,       setQuer]       = useState(true)
  const [busy,       setBusy]       = useState(false)
  const [fehler,     setFehler]     = useState(null)

  const auswahl = useMemo(() => {
    if (umfang === 'offen')       return defects.filter(d => d.status === 'offen' || d.status === 'in_arbeit')
    if (umfang === 'vorbehalten') return defects.filter(d => d.status !== 'abgenommen')
    return defects
  }, [defects, umfang])

  const drucken = async () => {
    setBusy(true); setFehler(null)
    try {
      // Fotos vorher laden: im Druckfenster gibt es keinen Zugriff auf den
      // Anhangspeicher, dort muss eine Daten-URL stehen.
      const fotoUrls = new Map()
      if (mitFotos) {
        for (const d of auswahl) {
          for (const foto of (d.photos || [])) {
            if (fotoUrls.has(foto.id)) continue
            const url = await loadPhotoUrl(foto.id)
            if (url) fotoUrls.set(foto.id, url)
          }
        }
      }
      // Planausschnitte: je Mangel ein Fenster um den Pin. Das Blatt mit
      // zwanzig Pins beantwortet „wo genau?" nicht.
      const ausschnitte = new Map()
      if (mitAussch) {
        for (const d of auswahl) {
          if (!d.position || !d.planId) continue
          const plan = plaene.find(p => p.id === d.planId)
          const url  = planBildUrl(projectId, plan, d.planSeite || 1, token)
          if (!url) continue
          try {
            const bild = await ausschnittErzeugen(url, d.position, {
              nummer: d.no, farbe: PIN_FARBE[d.status] || PIN_FARBE.offen, zoom,
            })
            if (bild) ausschnitte.set(d.id, bild)
          } catch (e) {
            // Ein Plan ohne Seitenbild darf die Liste nicht verhindern.
            console.warn('Ausschnitt fehlgeschlagen:', e)
          }
        }
      }

      const ok = printMaengelliste(auswahl, {
        projektName: projectName, abnahmeDatum: abnahme, gliederung,
        fotos: mitFotos, planUebersicht: mitPlan, unterschriften: mitUnter, quer,
        logoDataUrl, clientLogoDataUrl, fotoUrls, plaene, ausschnitte,
        planBildUrl: (planId, seite) =>
          planBildUrl(projectId, plaene.find(p => p.id === planId), seite, token),
      })
      if (!ok) setFehler('Das Druckfenster wurde vom Browser blockiert. Bitte Pop-ups für diese Seite erlauben.')
      else onClose()
    } catch (e) {
      setFehler(e.message || 'Die Liste konnte nicht erzeugt werden.')
    } finally { setBusy(false) }
  }

  // Excel ist das Arbeitsblatt, nicht die Anlage zur Abnahme: Es geht an die
  // Firma, wird ausgefuellt und kommt zurueck. Deshalb braucht es weder Fotos
  // noch Plaene - und deshalb geht es ohne Druckfenster direkt in den Download.
  //
  // Erzeugt wird auf dem Server (server/maengelExcel.js): Die Mappe traegt
  // Logos, eine Formel, bedingte Formatierung und ein Drucklayout. Geschickt
  // werden nur die Kennungen der Maengel, die hier gerade in der Auswahl
  // stehen - die Inhalte holt der Server aus seiner eigenen Datenbank.
  const excel = async () => {
    setFehler(null); setBusy(true)
    try {
      const res = await fetch(`/api/projects/${projectId}/maengelliste.xlsx`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: auswahl.map(d => d.id),
          gliederung,
          // Nur als Rueckfalltür: Hat das Projekt ein eigenes Logo, nimmt der
          // Server dieses. Das globale liegt im Browser und kennt er nicht.
          bueroLogo: logoDataUrl || '',
        }),
      })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        throw new Error(d.error || `Die Mappe konnte nicht erzeugt werden (Fehler ${res.status}).`)
      }
      const blob = await res.blob()
      const name = dateinameAus(res.headers.get('Content-Disposition')) ||
                   `Maengelliste_${(projectName || 'Projekt').replace(/[^\w.-]+/g, '_')}.xlsx`
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url; a.download = name
      document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 60000)
      onClose()
    } catch (e) {
      setFehler(e.message || 'Die Mappe konnte nicht erzeugt werden.')
    } finally { setBusy(false) }
  }

  const verortet = auswahl.filter(d => d.position).length

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="bg-white w-full max-w-lg border border-gray-200 shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <FileText size={16} className="text-brand-600" /> Mängelliste erzeugen
          </h3>
          <button className="btn-ghost p-1" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Welche Mängel</label>
            <div className="grid grid-cols-3 gap-1">
              {[['alle', 'Alle'], ['vorbehalten', 'Nicht abgenommen'], ['offen', 'Nur offene']].map(([v, l]) => (
                <button key={v} onClick={() => setUmfang(v)}
                  className={`text-xs px-2 py-2 border ${umfang === v
                    ? 'bg-brand-600 text-white border-brand-600'
                    : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'}`}>{l}</button>
              ))}
            </div>
            <p className="text-xs text-gray-400 mt-1">{auswahl.length} von {defects.length} Mängeln</p>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Gliederung</label>
            <div className="grid grid-cols-2 gap-1">
              {[['firma', 'Nach Firma'], ['plan', 'Nach Plan']].map(([v, l]) => (
                <button key={v} onClick={() => setGliederung(v)}
                  className={`text-xs px-2 py-2 border ${gliederung === v
                    ? 'bg-brand-600 text-white border-brand-600'
                    : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'}`}>{l}</button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Abnahmedatum (optional)</label>
            <input type="date" className="input" value={abnahme} onChange={e => setAbnahme(e.target.value)} />
            <p className="text-xs text-gray-400 mt-1">
              Gesetzt, erscheint die Liste als „Anlage zur Abnahme vom …".
            </p>
          </div>

          <div className="space-y-1.5">
            {[[quer,     setQuer,     'Querformat (empfohlen, die Tabelle hat sechs Spalten)'],
              [mitFotos, setMitFotos, 'Fotos mitdrucken'],
              [mitPlan,  setMitPlan,  `Planübersicht mit Pins (${verortet} verortet)`],
              [mitAussch, setMitAussch, `Planausschnitt je Mangel (${verortet} verortet)`],
              [mitUnter, setMitUnter, 'Unterschriftenzeilen']].map(([wert, setzen, label], i) => (
              <label key={i} className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={wert} onChange={e => setzen(e.target.checked)} />
                {label}
              </label>
            ))}
          </div>

          {mitAussch && verortet > 0 && (
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Ausschnitt</label>
              <div className="grid grid-cols-3 gap-1">
                {[['eng', 'Eng'], ['mittel', 'Mittel'], ['weit', 'Weit']].map(([v, l]) => (
                  <button key={v} onClick={() => setZoom(v)}
                    className={`text-xs px-2 py-2 border ${zoom === v
                      ? 'bg-brand-600 text-white border-brand-600'
                      : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'}`}>{l}</button>
                ))}
              </div>
              <p className="text-xs text-gray-400 mt-1">
                Ein Riss in der Bodenplatte braucht einen anderen Ausschnitt als eine Brandschottung im Schacht.
              </p>
            </div>
          )}

          {fehler && (
            <div className="text-sm text-red-700 flex items-start gap-2">
              <AlertCircle size={14} className="flex-shrink-0 mt-0.5" /> {fehler}
            </div>
          )}

          <p className="text-xs text-gray-400">
            Die Spalte „Zur Abnahme" wird aus dem Zustand abgeleitet; die Bewertung der Mängel
            bleibt dem Abnahmeprotokoll vorbehalten.
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 px-5 py-4 border-t border-gray-200">
          <button className="btn-secondary flex items-center gap-1.5" onClick={excel}
                  disabled={busy || auswahl.length === 0}
                  title="Tabelle zum Abhaken – ohne Fotos und Pläne, dafür sortierbar und filterbar">
            <Table2 size={14} /> Als Excel
          </button>
          <div className="flex gap-2">
          <button className="btn-secondary" onClick={onClose}>Abbrechen</button>
          <button className="btn-primary flex items-center gap-1.5" onClick={drucken} disabled={busy || auswahl.length === 0}>
            {busy ? <Loader size={14} className="animate-spin" /> : <Printer size={14} />} Drucken / PDF
          </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function DefectForm({ defect, contacts, onSave, onCancel,
                     projectId, plaene = [], andereMaengel = [], token, onAufbereiten }) {
  const [form, setForm] = useState({
    title:       defect?.title       || '',
    description: defect?.description || '',
    location:    defect?.location    || '',
    responsible: defect?.responsible || '',
    dueDate:     defect?.dueDate     || '',
    priority:    defect?.priority    || 'mittel',
    status:      defect?.status      || 'offen',
  })
  // Verortung auf dem Plan: eine Einheit, damit Plan, Seite und Stelle nie
  // auseinanderlaufen (null = nicht verortet).
  const [ort, setOrt] = useState(
    defect?.position ? { planId: defect.planId, planSeite: defect.planSeite || 1,
                         planTitel: defect.planTitel || '', position: defect.position } : null)
  const [planOffen, setPlanOffen] = useState(!!defect?.position)
  const [photos,    setPhotos]    = useState(defect?.photos || [])
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef(null)
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))

  const addPhotos = async (files) => {
    setUploading(true)
    try {
      for (const file of Array.from(files || [])) {
        const p = await savePhoto(file)
        setPhotos(prev => [...prev, p])
      }
    } finally { setUploading(false) }
  }

  return (
    <div className="card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm text-gray-900">{defect ? `Mangel Nr. ${defect.no ?? ''} bearbeiten` : 'Neuer Mangel'}</h3>
        <button className="btn-ghost p-1" onClick={onCancel}><X size={15} /></button>
      </div>

      <input className="input" placeholder="Mangel-Bezeichnung *" value={form.title} onChange={set('title')} autoFocus />
      <textarea className="input resize-y" rows={2} placeholder="Beschreibung des Mangels" value={form.description} onChange={set('description')} />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Ort / Bauteil</label>
          <input className="input" placeholder="z. B. EG, Achse B3, Fensteranschluss" value={form.location} onChange={set('location')} />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Verantwortliche Firma / Person</label>
          <select className="select w-full" value={form.responsible} onChange={set('responsible')}>
            <option value="">– auswählen –</option>
            {contacts.map(c => (
              <option key={c.id || c.name} value={c.name ? (c.company ? `${c.name} (${c.company})` : c.name) : c.company}>
                {c.name}{c.company ? ` (${c.company})` : ''}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Frist zur Behebung</label>
          <input type="date" className="input" value={form.dueDate} onChange={set('dueDate')} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Priorität</label>
            <select className="select w-full" value={form.priority} onChange={set('priority')}>
              {Object.entries(PRIO).map(([v, p]) => <option key={v} value={v}>{p.label}</option>)}
            </select>
          </div>
          {defect && (
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Status</label>
              <select className="select w-full" value={form.status} onChange={set('status')}>
                {Object.entries(STATUS).map(([v, s]) => <option key={v} value={v}>{s.label}</option>)}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Auf dem Plan verorten */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <label className="block text-xs font-medium text-gray-500">Stelle im Plan</label>
          <button className="btn btn-ghost px-2 py-1 text-xs" onClick={() => setPlanOffen(v => !v)}>
            <MapPin size={12} /> {planOffen ? 'zuklappen' : (ort ? 'Pin ändern' : 'Auf Plan verorten')}
            {!planOffen && !ort && plaene.length > 1 && (
              <span className="opacity-60"> ({plaene.length} Pläne)</span>
            )}
          </button>
        </div>
        {!planOffen && ort && (
          <p className="text-xs text-gray-500 mt-1">
            {ort.planTitel || 'Plan'}{ort.planSeite > 1 ? `, Seite ${ort.planSeite}` : ''} – verortet
          </p>
        )}
        {planOffen && (
          <div className="mt-2">
            <PlanPin
              projectId={projectId} plaene={plaene} wert={ort} andere={andereMaengel}
              token={token} onChange={setOrt} aufbereiten={onAufbereiten} hoehe="h-[50vh]" />
          </div>
        )}
      </div>

      {/* Fotos */}
      <div>
        <label className="block text-xs font-medium text-gray-500 mb-1">Foto-Dokumentation</label>
        <div className="flex gap-2 flex-wrap items-center">
          {photos.map((p, i) => (
            <Thumb key={p.id} photoId={p.id}
              onRemove={() => { removePhoto(p.id); setPhotos(prev => prev.filter((_, j) => j !== i)) }} />
          ))}
          <input ref={fileRef} type="file" accept="image/*" capture="environment" multiple className="hidden"
            onChange={e => { addPhotos(e.target.files); e.target.value = '' }} />
          <button className="w-16 h-16 border-2 border-dashed border-gray-300 text-gray-400 hover:border-brand-400 hover:text-brand-500 flex flex-col items-center justify-center gap-0.5"
            onClick={() => fileRef.current?.click()} disabled={uploading}>
            {uploading ? <Loader size={14} className="animate-spin" /> : <Camera size={14} />}
            <span className="text-[9px]">Foto</span>
          </button>
        </div>
      </div>

      <div className="flex gap-2 justify-end pt-1">
        <button className="btn-secondary" onClick={onCancel}>Abbrechen</button>
        <button className="btn-primary" disabled={!form.title.trim()} onClick={() => onSave({
          ...form, photos,
          planId:    ort?.planId    || null,
          planSeite: ort?.planSeite || null,
          planTitel: ort?.planTitel || '',
          position:  ort?.position  || null,
        })}>Speichern</button>
      </div>
    </div>
  )
}

export default function MaengelView({ project, protocols = [], serverUser, bueroLogo = '', onBack, onAddToProtocol }) {
  const [defects, setDefects] = useState([])
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState(null)
  const [editing, setEditing] = useState(null)     // defect | 'new' | null
  const [filter,  setFilter]  = useState('alle')
  const [protoPick, setProtoPick] = useState(null) // defect-id für Protokoll-Auswahl
  const [planZeigen, setPlanZeigen] = useState(null) // defect-id: Planausschnitt offen
  const [listeOffen, setListeOffen] = useState(false) // Dialog „Mängelliste erzeugen"
  const [ablageOffen, setAblageOffen] = useState(false) // Plan aus der Projektablage holen
  const [hochladenOffen, setHochladenOffen] = useState(false) // mehrere Plaene hochladen
  const [anzeige, setAnzeige] = useState(null)   // Mangel, der angezeigt werden soll
  const lsKey = `kp_defects_${project.id}`

  const contacts = project.contacts || []
  const todayISO = new Date().toISOString().slice(0, 10)
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('kp_session_token') : null

  // Pläne des Projekts – für die Verortung der Mängel. Nur im Server-Modus;
  // lokal gibt es keine Plandateien.
  const [plaene, setPlaene] = useState([])
  const ladePlaene = useCallback(async () => {
    if (!isServer) return
    try {
      const res = await fetch(`/api/projects/${project.id}/plans`, { headers: authHeaders() })
      if (res.ok) setPlaene(await res.json())
    } catch { /* ohne Pläne geht alles andere weiter */ }
  }, [project.id])
  useEffect(() => { ladePlaene() }, [ladePlaene])

  // Ein PDF-Plan, der noch nie aufbereitet wurde (z. B. vor dieser Fassung
  // hochgeladen): Seiten jetzt in Bilder wandeln. Läuft nur am Rechner – das
  // Handy benutzt die fertigen Bilder (src/planVorschau.js).
  const aufbereiten = useCallback(async (plan) => {
    await vorschauErzeugen(project.id, plan, null, { token })
    await ladePlaene()
  }, [project.id, token, ladePlaene])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      if (isServer) {
        const res = await fetch(`/api/projects/${project.id}/defects`, { headers: authHeaders() })
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Fehler ${res.status}`)
        setDefects(await res.json())
      } else {
        setDefects(JSON.parse(localStorage.getItem(lsKey) || '[]'))
      }
    } catch (e) { setError(`Laden fehlgeschlagen: ${e.message}`) }
    finally { setLoading(false) }
  }, [project.id])

  useEffect(() => { load() }, [load])

  const persistLocal = (next) => { localStorage.setItem(lsKey, JSON.stringify(next)); setDefects(next) }
  const nextNo = () => defects.reduce((m, d) => Math.max(m, d.no || 0), 0) + 1

  const save = async (form) => {
    setError(null)
    try {
      if (editing !== 'new' && editing) {
        if (isServer) {
          const { _version, _updatedAt, ...data } = editing
          const res = await fetch(`/api/projects/${project.id}/defects/${editing.id}`, {
            method: 'PATCH', headers: { 'Content-Type': 'application/json', ...authHeaders() },
            body: JSON.stringify({ data: { ...data, ...form }, version: _version }),
          })
          if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Fehler ${res.status}`)
        } else {
          persistLocal(defects.map(d => d.id === editing.id ? { ...d, ...form, updatedAt: new Date().toISOString() } : d))
        }
      } else {
        const payload = { ...form, no: nextNo() }
        if (isServer) {
          const res = await fetch(`/api/projects/${project.id}/defects`, {
            method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders() },
            body: JSON.stringify(payload),
          })
          if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Fehler ${res.status}`)
        } else {
          persistLocal([{ ...payload, id: uid(), createdAt: new Date().toISOString() }, ...defects])
        }
      }
      setEditing(null)
      if (isServer) load()
    } catch (e) { setError(`Speichern fehlgeschlagen: ${e.message}`) }
  }

  // Von Hand gesetzter Zustand: die Herkunft wird auf „hand" gesetzt. Sonst
  // stünde am Mangel weiter „aus Maßnahme", obwohl ihn jemand selbst geändert
  // hat (Spiegelung: server/maengel.js).
  const vonHand = (next) => ({
    status: next, statusQuelle: 'hand',
    statusAm: new Date().toISOString(),
    statusDurch: serverUser?.display_name || serverUser?.username || '',
  })

  const cycleStatus = async (defect) => {
    const next = STATUS_ORDER[(STATUS_ORDER.indexOf(defect.status) + 1) % STATUS_ORDER.length]
    if (isServer) {
      const { _version, _updatedAt, ...data } = defect
      setDefects(prev => prev.map(d => d.id === defect.id ? { ...d, ...vonHand(next), _version: (_version || 0) + 1 } : d))
      try {
        const res = await fetch(`/api/projects/${project.id}/defects/${defect.id}`, {
          method: 'PATCH', headers: { 'Content-Type': 'application/json', ...authHeaders() },
          body: JSON.stringify({ data: { ...data, ...vonHand(next) }, version: _version }),
        })
        if (!res.ok) load()
      } catch { load() }
    } else {
      persistLocal(defects.map(d => d.id === defect.id ? { ...d, ...vonHand(next) } : d))
    }
  }

  const remove = async (defect) => {
    if (!window.confirm(`Mangel „${defect.title}" wirklich löschen?`)) return
    try {
      for (const p of (defect.photos || [])) removePhoto(p.id)
      if (isServer) {
        const res = await fetch(`/api/projects/${project.id}/defects/${defect.id}`, { method: 'DELETE', headers: authHeaders() })
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Fehler ${res.status}`)
        load()
      } else {
        persistLocal(defects.filter(d => d.id !== defect.id))
      }
    } catch (e) { setError(`Löschen fehlgeschlagen: ${e.message}`) }
  }

  const filtered = filter === 'alle' ? defects : defects.filter(d => d.status === filter)
  const sorted   = [...filtered].sort((a, b) => (a.no || 0) - (b.no || 0))
  const openCnt  = defects.filter(d => d.status === 'offen' || d.status === 'in_arbeit').length

  return (
    <div className="app-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="flex items-end gap-3">
          <button className="btn-secondary no-print" onClick={onBack}><ArrowLeft size={16} /> Dashboard</button>
          <div>
            <h1 className="text-2xl font-bold text-night flex items-center gap-2">
              <AlertOctagon size={22} className="text-brand-600" /> Mangelverfolgung
            </h1>
            <p className="text-sm text-gray-500 mt-0.5">
              {project.name} · {defects.length} M{defects.length === 1 ? 'angel' : 'ängel'}
              {openCnt > 0 && <span className="badge-yellow ml-2">{openCnt} offen</span>}
            </p>
          </div>
        </div>
        {!editing && (
          <div className="flex items-center gap-2 no-print">
            {/* EIN Weg zum Plan: Er liegt in der Projektablage. Hochladen ist
                die Ausnahme und steht deshalb im Fenster, nicht hier – zwei
                gleichwertige Knöpfe lassen den Benutzer wählen, wo es nichts
                zu wählen gibt. */}
            <button className="btn-secondary flex items-center gap-1.5" onClick={() => setAblageOffen(true)}
                    title="Pläne aus dem Projektordner auf der NAS als Grundlage für die Verortung – mehrere auf einmal">
              <HardDrive size={15} /> Pläne wählen
              {plaene.length > 0 && <span className="text-xs opacity-60">{plaene.length}</span>}
            </button>
            <button className="btn-secondary flex items-center gap-1.5" onClick={() => setListeOffen(true)}
                    title="Mängelliste als Dokument – Anlage zur Abnahme">
              <FileText size={15} /> Mängelliste
            </button>
            <button className="btn-primary" onClick={() => setEditing('new')}><Plus size={15} /> Mangel erfassen</button>
          </div>
        )}
      </div>

      {error && (
        <p className="text-sm text-red-700 bg-red-50 border border-red-200 px-4 py-2 flex items-center gap-2">
          <AlertCircle size={14} /> {error}
          <button className="ml-auto text-red-400" onClick={() => setError(null)}><X size={13} /></button>
        </p>
      )}

      {/* Statusfilter */}
      <div className="flex gap-1.5 flex-wrap no-print">
        {[['alle', 'Alle'], ...Object.entries(STATUS).map(([v, s]) => [v, s.label])].map(([v, l]) => (
          <button key={v} onClick={() => setFilter(v)}
            className={`text-xs px-3 py-1.5 border transition-colors ${filter === v ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-gray-200 text-gray-500 hover:border-gray-300'}`}>
            {l}{v !== 'alle' && <span className="ml-1 opacity-60">{defects.filter(d => d.status === v).length}</span>}
          </button>
        ))}
      </div>

      {ablageOffen && (
        <PlanAusAblage projectId={project.id} token={token} vorhandene={plaene}
          onFertig={(neue, glatt) => { ladePlaene(); if (glatt) setAblageOffen(false) }}
          onHochladen={() => { setAblageOffen(false); setHochladenOffen(true) }}
          onClose={() => setAblageOffen(false)} />
      )}

      {anzeige && (
        <MangelanzeigeModal
          projectId={project.id} projektName={project.name} mangel={anzeige}
          plaene={plaene} contacts={contacts} token={token} marke={brand.appShort}
          onClose={() => setAnzeige(null)}
          onGesendet={() => load()} />
      )}

      {hochladenOffen && (
        <PlaeneHochladen projectId={project.id} token={token}
          onFertig={() => ladePlaene()}
          onClose={() => setHochladenOffen(false)} />
      )}

      {listeOffen && (
        <ListeDialog
          defects={defects}
          plaene={plaene}
          projectId={project.id}
          projectName={project.name || ''}
          token={token}
          logoDataUrl={project.logo || bueroLogo || ''}
          clientLogoDataUrl={project.clientLogo || ''}
          onClose={() => setListeOffen(false)} />
      )}

      {editing && (
        <DefectForm
          defect={editing === 'new' ? null : editing}
          contacts={contacts} onSave={save} onCancel={() => setEditing(null)}
          projectId={project.id} plaene={plaene} token={token}
          onAufbereiten={isServer ? aufbereiten : null}
          andereMaengel={defects.filter(d => editing === 'new' || d.id !== editing?.id)} />
      )}

      {loading ? (
        <div className="card p-10 text-center text-gray-400"><Loader size={20} className="animate-spin mx-auto" /></div>
      ) : sorted.length === 0 && !editing ? (
        <div className="card p-12 text-center text-gray-400">
          <AlertOctagon size={36} className="mx-auto text-gray-300 mb-3" />
          <p className="text-sm font-medium text-gray-500">
            {filter === 'alle' ? 'Keine Mängel erfasst.' : `Keine Mängel mit Status „${STATUS[filter]?.label}".`}
          </p>
          <p className="text-xs mt-1">Mängel mit Foto direkt von der Baustelle erfassen – auch mobil.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {sorted.map(d => {
            const st  = STATUS[d.status] || STATUS.offen
            const pr  = PRIO[d.priority] || PRIO.mittel
            const ovr = d.dueDate && (d.status === 'offen' || d.status === 'in_arbeit') && d.dueDate < todayISO
            return (
              <div key={d.id} className={`card p-4 border-l-4 ${ovr ? 'border-l-red-500' : d.status === 'abgenommen' ? 'border-l-green-400' : 'border-l-amber-400'}`}>
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-night">
                      <span className="text-gray-400 mr-1.5">Nr. {d.no}</span>{d.title}
                    </p>
                    <div className="flex items-center gap-2 mt-1.5 flex-wrap text-xs">
                      <button onClick={() => cycleStatus(d)} title="Status wechseln"
                        className={`px-2 py-0.5 border ${st.badge} cursor-pointer`}>{st.label}</button>
                      {d.statusQuelle === 'massnahme' && (
                        <span className="text-gray-400 flex items-center gap-0.5"
                              title={`Aus der Maßnahme übernommen${d.statusAm ? ` am ${formatDate(d.statusAm.slice(0, 10))}` : ''}`}>
                          <ArrowRight size={11} /> aus Maßnahme
                        </span>
                      )}
                      <span className={`font-medium ${pr.color}`}>{pr.label}</span>
                      {d.location && <span className="text-gray-500 flex items-center gap-0.5"><MapPin size={11} /> {d.location}</span>}
                      {d.position && (
                        <button className="text-brand-600 hover:text-brand-700 flex items-center gap-0.5 no-print"
                                title="Stelle im Plan zeigen"
                                onClick={() => setPlanZeigen(planZeigen === d.id ? null : d.id)}>
                          <MapPin size={11} /> {d.planTitel || 'im Plan'}{d.planSeite > 1 ? `, S. ${d.planSeite}` : ''}
                        </button>
                      )}
                      {d.responsible && <span className="text-gray-500">{d.responsible}</span>}
                      {d.dueDate && (
                        <span className={ovr ? 'text-red-600 font-semibold' : 'text-gray-500'}>
                          Frist: {formatDate(d.dueDate)}{ovr && ' ⚠'}
                        </span>
                      )}
                    </div>
                    {d.description && <p className="text-sm text-gray-600 mt-2 whitespace-pre-wrap">{d.description}</p>}
                    {(d.photos || []).length > 0 && (
                      <div className="flex gap-2 flex-wrap mt-2">
                        {d.photos.map(p => <Thumb key={p.id} photoId={p.id} />)}
                      </div>
                    )}
                    {planZeigen === d.id && d.position && (
                      <div className="mt-2 max-w-xl">
                        <PlanPinAnsicht
                          projectId={project.id} token={token} wert={d}
                          plan={plaene.find(pl => pl.id === d.planId)} hoehe="max-h-80" />
                      </div>
                    )}
                    {protoPick === d.id && (
                      <select autoFocus defaultValue="" onBlur={() => setProtoPick(null)}
                        onChange={e => {
                          if (e.target.value && onAddToProtocol) onAddToProtocol(e.target.value, d)
                          setProtoPick(null)
                        }}
                        className="select text-xs mt-2 max-w-xs">
                        <option value="" disabled>Protokoll auswählen…</option>
                        {protocols.map(p => (
                          <option key={p.id} value={p.id}>{p.date ? formatDate(p.date) : 'Ohne Datum'} – {p.meetingType || 'Protokoll'}</option>
                        ))}
                      </select>
                    )}
                  </div>
                  <div className="flex gap-1 flex-shrink-0 no-print">
                    {onAddToProtocol && protocols.length > 0 && (
                      <button className="btn-ghost p-1.5 text-gray-400 hover:text-brand-600" title="Als Protokoll-Aufgabe übernehmen"
                        onClick={() => setProtoPick(protoPick === d.id ? null : d.id)}><ArrowRight size={14} /></button>
                    )}
                    <button className="btn-ghost p-1.5 text-gray-400 hover:text-green-600" title="Mängelanzeige per E-Mail"
                      onClick={() => setAnzeige(d)}><Mail size={14} /></button>
                    <button className="btn-ghost p-1.5 text-gray-400 hover:text-brand-600" title="Bearbeiten" onClick={() => setEditing(d)}><Pencil size={14} /></button>
                    <button className="btn-ghost p-1.5 text-gray-400 hover:text-red-600" title="Löschen" onClick={() => remove(d)}><Trash2 size={14} /></button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
