import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { ArrowLeft, GraduationCap, Plus, Play, Upload, Loader, X, Pencil,
         Trash2, Film, AlertCircle, FolderOpen, ChevronRight, Smartphone,
         Send, Check, Mail } from 'lucide-react'
import { lernListe } from '../lernInhalte'
import { AnleitungInhalt } from './HandyAnleitung'
import AnleitungSpieler from './AnleitungSpieler'
import { anleitung } from '../anleitungen'

const isServer = typeof window !== 'undefined' && !!window.__SERVER_MODE__

function formatBytes(bytes) {
  if (!bytes) return ''
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

const token = () => (typeof localStorage !== 'undefined' ? localStorage.getItem('kp_session_token') : null)
const authHeaders = () => { const t = token(); return t ? { Authorization: `Bearer ${t}` } : {} }

// ── Upload-/Bearbeiten-Modal ────────────────────────────────────────────────
function VideoModal({ video, categories, onClose, onSaved }) {
  const isEdit = !!video
  const [title,       setTitle]       = useState(video?.title       || '')
  const [description, setDescription] = useState(video?.description || '')
  const [category,    setCategory]    = useState(video?.category    || 'Allgemein')
  const [file,        setFile]        = useState(null)
  const [uploading,   setUploading]   = useState(false)
  const [progress,    setProgress]    = useState(0)
  const [error,       setError]       = useState(null)
  const fileRef = useRef(null)

  const save = async () => {
    if (!title.trim()) { setError('Bitte einen Titel angeben.'); return }
    if (!isEdit && !file) { setError('Bitte eine Videodatei auswählen.'); return }
    setUploading(true)
    setError(null)
    try {
      let videoId = video?.id
      const meta = { title: title.trim(), description: description.trim(), category: category.trim() || 'Allgemein' }

      if (isEdit) {
        const res = await fetch(`/api/learning-videos/${videoId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...authHeaders() },
          body: JSON.stringify(meta),
        })
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Fehler ${res.status}`)
      } else {
        const res = await fetch('/api/learning-videos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders() },
          body: JSON.stringify(meta),
        })
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Fehler ${res.status}`)
        videoId = (await res.json()).id
      }

      // Datei hochladen (falls eine neue gewählt wurde)
      if (file) {
        await new Promise((resolve, reject) => {
          const xhr = new XMLHttpRequest()
          xhr.open('POST', `/api/learning-videos/${videoId}/file`)
          const t = token()
          if (t) xhr.setRequestHeader('Authorization', `Bearer ${t}`)
          xhr.setRequestHeader('Content-Type', 'application/octet-stream')
          xhr.setRequestHeader('X-Filename', file.name)
          xhr.setRequestHeader('X-Mimetype', file.type || 'video/mp4')
          xhr.upload.onprogress = (e) => { if (e.lengthComputable) setProgress(Math.round(e.loaded / e.total * 100)) }
          xhr.onload  = () => xhr.status < 300 ? resolve() : reject(new Error(xhr.responseText || `Fehler ${xhr.status}`))
          xhr.onerror = () => reject(new Error('Netzwerkfehler beim Upload'))
          xhr.send(file)
        })
      }
      onSaved()
      onClose()
    } catch (e) {
      // Bei fehlgeschlagenem Upload das gerade angelegte (leere) Video wieder entfernen
      if (!isEdit && video?.id == null) { /* best effort – Liste wird neu geladen */ }
      setError(e.message)
      setUploading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <h3 className="font-semibold text-night flex items-center gap-2">
            <Film size={18} /> {isEdit ? 'Video bearbeiten' : 'Schulungsvideo hinzufügen'}
          </h3>
          <button className="btn-ghost p-1" onClick={onClose} disabled={uploading}><X size={16} /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {error && (
            <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 px-3 py-2">
              <AlertCircle size={14} className="flex-shrink-0" /> {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Titel *</label>
            <input className="input" value={title} onChange={e => setTitle(e.target.value)} placeholder="z. B. Protokoll anlegen" autoFocus />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Kategorie</label>
            <input className="input" value={category} onChange={e => setCategory(e.target.value)} list="learning-categories" placeholder="z. B. Grundlagen" />
            <datalist id="learning-categories">
              {categories.map(c => <option key={c} value={c} />)}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Beschreibung</label>
            <textarea className="input resize-none" rows={3} value={description} onChange={e => setDescription(e.target.value)}
              placeholder="Worum geht es in diesem Video?" />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">
              Videodatei {isEdit && <span className="text-gray-400">(leer lassen, um die vorhandene zu behalten)</span>}
            </label>
            <input ref={fileRef} type="file" accept="video/*" className="hidden"
              onChange={e => { setFile(e.target.files?.[0] || null); setError(null) }} />
            <button className="btn-secondary w-full justify-center" onClick={() => fileRef.current?.click()} disabled={uploading}>
              <Upload size={14} /> {file ? file.name : (isEdit ? 'Andere Datei wählen…' : 'Datei auswählen…')}
            </button>
            {file && <p className="text-xs text-gray-400 mt-1">{formatBytes(file.size)}</p>}
            {isEdit && video?.filename && !file && (
              <p className="text-xs text-gray-400 mt-1">Aktuell: {video.filename} · {formatBytes(video.size)}</p>
            )}
          </div>

          {uploading && progress > 0 && (
            <div>
              <div className="h-2 bg-gray-100 overflow-hidden">
                <div className="h-full bg-brand-500 transition-all" style={{ width: `${progress}%` }} />
              </div>
              <p className="text-xs text-gray-400 mt-1">Wird hochgeladen… {progress}%</p>
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-gray-200 flex justify-end gap-2">
          <button className="btn-secondary" onClick={onClose} disabled={uploading}>Abbrechen</button>
          <button className="btn-primary" onClick={save} disabled={uploading}>
            {uploading ? <><Loader size={14} className="animate-spin" /> Speichern…</> : <>Speichern</>}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Hinweis verschicken ─────────────────────────────────────────────────────
//
// Kein Zugang und keine Freischaltung: eine Nachricht, dass es dieses Thema
// in der Lernumgebung gibt. Empfaenger sind die Leute mit einem Konto - nur
// die koennen den Link auch oeffnen.
function HinweisModal({ eintrag, onClose }) {
  const [leute,     setLeute]     = useState(null)
  const [gewaehlt,  setGewaehlt]  = useState(() => new Set())
  const [nachricht, setNachricht] = useState('')
  const [senden,    setSenden]    = useState(false)
  const [fehler,    setFehler]    = useState(null)
  const [fertig,    setFertig]    = useState(null)

  useEffect(() => {
    let weg = false
    ;(async () => {
      try {
        const res = await fetch('/api/auth/users', { headers: authHeaders() })
        if (!res.ok) throw new Error(`Fehler ${res.status}`)
        const data = await res.json()
        if (!weg) setLeute(data)
      } catch (e) { if (!weg) setFehler(`Team konnte nicht geladen werden: ${e.message}`) }
    })()
    return () => { weg = true }
  }, [])

  const mitAdresse  = (leute || []).filter(u => String(u.email || '').includes('@'))
  const ohneAdresse = (leute || []).filter(u => !String(u.email || '').includes('@'))

  const um = (name) => setGewaehlt(prev => {
    const n = new Set(prev)
    n.has(name) ? n.delete(name) : n.add(name)
    return n
  })

  const verschicken = async () => {
    setSenden(true); setFehler(null)
    try {
      const res = await fetch(`/api/learning-videos/${encodeURIComponent(eintrag.id)}/hinweis`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          empfaenger:   Array.from(gewaehlt),
          nachricht,
          // Nur fuer mitgelieferte Anleitungen: die stehen nicht in der
          // Datenbank. Bei Videos gewinnt der Datensatz.
          titel:        eintrag.title,
          beschreibung: eintrag.description,
          kategorie:    eintrag.category,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || `Fehler ${res.status}`)
      setFertig(data)
    } catch (e) {
      setFehler(e.message)
    } finally { setSenden(false) }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-black/50 p-4 overflow-y-auto" onClick={onClose}>
      <div className="bg-white shadow-2xl w-full max-w-lg my-auto flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <h3 className="font-semibold text-night flex items-center gap-2">
            <Send size={16} /> Hinweis verschicken
          </h3>
          <button className="btn-ghost p-1" onClick={onClose}><X size={16} /></button>
        </div>

        {fertig ? (
          <div className="p-5 space-y-3">
            <p className="text-sm text-gray-700 flex items-start gap-2">
              <Check size={16} className="text-green-600 flex-shrink-0 mt-0.5" />
              <span>
                Hinweis an <strong>{fertig.verschickt.length}</strong>
                {fertig.verschickt.length === 1 ? ' Person' : ' Personen'} verschickt.
                <span className="block text-xs text-gray-500 mt-0.5">{fertig.verschickt.join(', ')}</span>
              </span>
            </p>
            {fertig.fehler?.length > 0 && (
              <div className="text-xs text-red-600 bg-red-50 border border-red-200 px-3 py-2">
                Nicht zugestellt:
                <ul className="list-disc ml-4 mt-1">{fertig.fehler.map(f => <li key={f}>{f}</li>)}</ul>
              </div>
            )}
            <div className="flex justify-end pt-1">
              <button className="btn-primary" onClick={onClose}>Schließen</button>
            </div>
          </div>
        ) : (
          <>
            <div className="p-5 space-y-4 max-h-[60vh] overflow-y-auto">
              <div className="bg-gray-50 border border-gray-200 px-3 py-2">
                <p className="text-xs text-gray-500">Es geht um</p>
                <p className="text-sm font-medium text-night">{eintrag.title}</p>
              </div>

              {fehler && (
                <div className="flex items-start gap-2 text-sm text-red-600 bg-red-50 border border-red-200 px-3 py-2">
                  <AlertCircle size={14} className="flex-shrink-0 mt-0.5" /> {fehler}
                </div>
              )}

              <div>
                <label className="label">Eigener Satz (sonst steht da der Standardtext)</label>
                <textarea
                  className="input w-full text-sm" rows={2}
                  placeholder="Zum Beispiel: Bitte bis Freitag einmal ansehen, wir brauchen das auf der Baustelle."
                  value={nachricht} onChange={e => setNachricht(e.target.value)} />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="label mb-0">An wen?</label>
                  {mitAdresse.length > 0 && (
                    <button className="text-xs text-brand-600 hover:underline"
                      onClick={() => setGewaehlt(g => g.size === mitAdresse.length
                        ? new Set() : new Set(mitAdresse.map(u => u.username)))}>
                      {gewaehlt.size === mitAdresse.length ? 'Keinen' : 'Alle'}
                    </button>
                  )}
                </div>

                {leute === null ? (
                  <p className="text-xs text-gray-400 flex items-center gap-2 py-2">
                    <Loader size={13} className="animate-spin" /> Team wird geladen…
                  </p>
                ) : (
                  <div className="border border-gray-200 divide-y divide-gray-100 max-h-56 overflow-y-auto">
                    {mitAdresse.map(u => (
                      <label key={u.username}
                        className="flex items-center gap-2 px-3 py-2 text-sm cursor-pointer hover:bg-gray-50">
                        <input type="checkbox" checked={gewaehlt.has(u.username)}
                               onChange={() => um(u.username)} />
                        <span className="flex-1 min-w-0">
                          <span className="block truncate">{u.display_name || u.username}</span>
                          <span className="block text-xs text-gray-400 truncate">{u.email}</span>
                        </span>
                      </label>
                    ))}
                    {mitAdresse.length === 0 && (
                      <p className="px-3 py-4 text-xs text-gray-400 text-center">
                        Für niemanden ist eine E-Mail-Adresse hinterlegt.
                      </p>
                    )}
                  </div>
                )}

                {/* Ohne Adresse kein Hinweis - und das soll man sehen, nicht raten. */}
                {ohneAdresse.length > 0 && (
                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 px-3 py-2 mt-2">
                    Ohne hinterlegte E-Mail-Adresse und deshalb nicht in der Liste:{' '}
                    {ohneAdresse.map(u => u.display_name || u.username).join(', ')}.
                    Nachtragen in der Benutzerverwaltung.
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-gray-200">
              <span className="text-xs text-gray-500">
                {gewaehlt.size === 0 ? 'Niemand gewählt'
                  : `${gewaehlt.size} ${gewaehlt.size === 1 ? 'Person' : 'Personen'}`}
              </span>
              <div className="flex gap-2">
                <button className="btn-secondary" onClick={onClose} disabled={senden}>Abbrechen</button>
                <button className="btn-primary" onClick={verschicken} disabled={senden || gewaehlt.size === 0}>
                  {senden ? <><Loader size={14} className="animate-spin" /> Wird verschickt…</>
                          : <><Mail size={14} /> Hinweis verschicken</>}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

// ── Hauptansicht ────────────────────────────────────────────────────────────
export default function LearningPlatform({ serverUser, onBack }) {
  const [videos,    setVideos]    = useState([])
  const [loading,   setLoading]   = useState(true)
  const [error,     setError]     = useState(null)
  const [selected,  setSelected]  = useState(null)
  const [modal,     setModal]     = useState(null)   // { video } | { } für neu
  const [hinweis,   setHinweis]   = useState(null)   // der Eintrag, auf den hingewiesen wird
  const [activeCat, setActiveCat] = useState(null)

  const isAdmin = isServer && serverUser?.role === 'admin'

  const fetchVideos = useCallback(async () => {
    if (!isServer) { setLoading(false); return }
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/learning-videos', { headers: authHeaders() })
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Fehler ${res.status}`)
      const data = await res.json()
      setVideos(data)
      // Die mitgelieferten Anleitungen stehen oben und sind die Vorauswahl:
      // Wer die Lernplattform öffnet, will wissen, wie das Programm geht.
      const alle = lernListe(data)
      setSelected(prev => (prev ? alle.find(v => v.id === prev.id) : null) || alle[0] || null)
    } catch (e) {
      setError(`Videos konnten nicht geladen werden: ${e.message}`)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchVideos() }, [fetchVideos])

  // Kategorien (sortiert) + Gruppierung
  const alle = useMemo(() => lernListe(videos), [videos])

  const categories = useMemo(() => {
    const set = new Set(alle.map(v => v.category || 'Allgemein'))
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'de'))
  }, [alle])

  const visibleVideos = useMemo(
    () => (activeCat ? alle.filter(v => (v.category || 'Allgemein') === activeCat) : alle),
    [alle, activeCat])

  const handleDelete = async (video) => {
    if (!window.confirm(`Video „${video.title}" wirklich löschen?`)) return
    try {
      const res = await fetch(`/api/learning-videos/${video.id}`, { method: 'DELETE', headers: authHeaders() })
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Fehler ${res.status}`)
      if (selected?.id === video.id) setSelected(null)
      fetchVideos()
    } catch (e) {
      setError(`Löschen fehlgeschlagen: ${e.message}`)
    }
  }

  // Lokaler/Electron-Modus: Plattform braucht den Server
  if (!isServer) {
    return (
      <div className="app-page">
        <div className="flex items-end gap-3">
          <button className="btn-secondary" onClick={onBack}><ArrowLeft size={16} /> Start</button>
          <h1 className="text-2xl font-bold text-night flex items-center gap-2">
            <GraduationCap size={24} className="text-brand-600" /> Learning-Plattform
          </h1>
        </div>
        <div className="card p-12 text-center text-gray-500">
          <Film size={40} className="mx-auto text-gray-300 mb-3" />
          <p className="text-sm">Die Learning-Plattform ist nur im Server-Modus verfügbar.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="app-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="flex items-end gap-3">
          <button className="btn-secondary" onClick={onBack}><ArrowLeft size={16} /> Start</button>
          <div>
            <h1 className="text-2xl font-bold text-night flex items-center gap-2">
              <GraduationCap size={24} className="text-brand-600" /> Learning-Plattform
            </h1>
            <p className="text-sm text-gray-500 mt-0.5">
              Anleitungen und Schulungsvideos zur richtigen Nutzung des Programms
              {videos.length > 0 && ` · ${videos.length} Video${videos.length !== 1 ? 's' : ''}`}
            </p>
          </div>
        </div>
        {isAdmin && (
          <button className="btn-primary" onClick={() => setModal({})}>
            <Plus size={16} /> Video hinzufügen
          </button>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 px-3 py-2">
          <AlertCircle size={14} className="flex-shrink-0" /> {error}
          <button className="ml-auto text-red-400 hover:text-red-600" onClick={() => setError(null)}><X size={14} /></button>
        </div>
      )}

      {loading ? (
        <div className="card p-12 text-center text-gray-400 text-sm">
          <Loader size={24} className="animate-spin mx-auto mb-2 text-brand-400" /> Videos werden geladen…
        </div>
      ) : alle.length === 0 ? (
        <div className="card p-12 text-center text-gray-500">
          <Film size={40} className="mx-auto text-gray-300 mb-3" />
          <p className="text-sm font-medium">Noch keine Schulungsvideos vorhanden.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Player */}
          <div className="lg:col-span-2 space-y-3">
            {selected?.mitgeliefert ? (
              /* Eine mitgelieferte Anleitung – kein Video, sondern der
                 Vorgang selbst, der im Tool mitläuft. */
              <div className="card">
                <div className="px-5 pt-4">
                  <span className="badge-blue text-xs mb-1 inline-block">{selected.category}</span>
                  <h2 className="text-lg font-semibold text-night">{selected.title}</h2>
                  {selected.description && (
                    <p className="text-sm text-gray-600 mt-2">{selected.description}</p>
                  )}
                  {isAdmin && (
                    <button className="btn-secondary mt-3" onClick={() => setHinweis(selected)}>
                      <Send size={14} /> Hinweis verschicken
                    </button>
                  )}
                </div>
                {/* „Die App aufs Handy holen" hat ein mitlaufendes Telefon,
                    die übrigen ein Programmfenster. */}
                {selected.id === 'anleitung:handy'
                  ? <AnleitungInhalt ziel="baustelle" />
                  : <AnleitungSpieler a={anleitung(selected.id)} />}
              </div>
            ) : selected && selected.hasFile ? (
              <>
                <div className="bg-black overflow-hidden border border-gray-200">
                  <video
                    key={selected.id}
                    controls
                    className="w-full aspect-video bg-black"
                    src={`/api/learning-videos/${selected.id}/file?token=${encodeURIComponent(token() || '')}`}
                  />
                </div>
                <div className="card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="badge-blue text-xs mb-1 inline-block">{selected.category || 'Allgemein'}</span>
                      <h2 className="text-lg font-semibold text-night">{selected.title}</h2>
                    </div>
                    {isAdmin && !selected.mitgeliefert && (
                      <div className="flex gap-1 flex-shrink-0">
                        <button className="btn-ghost p-1.5 text-gray-400 hover:text-brand-600" title="Hinweis verschicken"
                          onClick={() => setHinweis(selected)}><Send size={15} /></button>
                        <button className="btn-ghost p-1.5 text-gray-400 hover:text-brand-600" title="Bearbeiten"
                          onClick={() => setModal({ video: selected })}><Pencil size={15} /></button>
                        <button className="btn-ghost p-1.5 text-gray-400 hover:text-red-600" title="Löschen"
                          onClick={() => handleDelete(selected)}><Trash2 size={15} /></button>
                      </div>
                    )}
                  </div>
                  {selected.description && (
                    <p className="text-sm text-gray-600 mt-2 whitespace-pre-wrap">{selected.description}</p>
                  )}
                  <p className="text-xs text-gray-400 mt-3">
                    {selected.filename} · {formatBytes(selected.size)}
                    {selected.uploadedBy && ` · hochgeladen von ${selected.uploadedBy}`}
                  </p>
                </div>
              </>
            ) : selected ? (
              <div className="card p-12 text-center text-gray-400">
                <Film size={36} className="mx-auto text-gray-300 mb-2" />
                <p className="text-sm">Für „{selected.title}" wurde noch keine Videodatei hochgeladen.</p>
                {isAdmin && (
                  <button className="btn-secondary mt-3 mx-auto" onClick={() => setModal({ video: selected })}>
                    <Upload size={14} /> Datei hochladen
                  </button>
                )}
              </div>
            ) : (
              <div className="card p-12 text-center text-gray-400 text-sm">Wähle rechts ein Video aus.</div>
            )}
          </div>

          {/* Liste / Kategorien */}
          <div className="space-y-3">
            {/* Kategorie-Filter */}
            {categories.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setActiveCat(null)}
                  className={`text-xs px-2.5 py-1 border transition-colors ${!activeCat ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-gray-200 text-gray-500 hover:border-gray-300'}`}
                >Alle</button>
                {categories.map(c => (
                  <button key={c}
                    onClick={() => setActiveCat(c)}
                    className={`text-xs px-2.5 py-1 border transition-colors ${activeCat === c ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-gray-200 text-gray-500 hover:border-gray-300'}`}
                  >{c}</button>
                ))}
              </div>
            )}

            <div className="card divide-y divide-gray-100 overflow-hidden">
              {visibleVideos.map(v => {
                const active = selected?.id === v.id
                return (
                  <button
                    key={v.id}
                    onClick={() => setSelected(v)}
                    className={`w-full text-left px-3 py-2.5 flex items-start gap-2.5 transition-colors group ${active ? 'bg-brand-50' : 'hover:bg-gray-50'}`}
                  >
                    <span className={`flex-shrink-0 mt-0.5 w-9 h-9 flex items-center justify-center ${active ? 'bg-brand-600 text-white' : 'bg-gray-100 text-gray-400 group-hover:text-brand-600'}`}>
                      {v.mitgeliefert ? <Smartphone size={15} /> : v.hasFile ? <Play size={15} /> : <Film size={15} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm font-medium truncate ${active ? 'text-brand-700' : 'text-gray-800'}`}>{v.title}</span>
                      <span className="block text-xs text-gray-400 truncate">
                        {v.category || 'Allgemein'}
                        {v.mitgeliefert
                          ? ` · Anleitung${v.dauer ? `, ${v.dauer}` : ''}`
                          : v.hasFile ? '' : ' · keine Datei'}
                      </span>
                    </span>
                    {active && <ChevronRight size={14} className="text-brand-500 flex-shrink-0 mt-1.5" />}
                  </button>
                )
              })}
              {visibleVideos.length === 0 && (
                <div className="px-3 py-6 text-center text-xs text-gray-400 flex flex-col items-center gap-1">
                  <FolderOpen size={20} className="text-gray-300" />
                  Keine Videos in dieser Kategorie.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {hinweis && <HinweisModal eintrag={hinweis} onClose={() => setHinweis(null)} />}

      {modal && (
        <VideoModal
          video={modal.video}
          categories={categories}
          onClose={() => setModal(null)}
          onSaved={fetchVideos}
        />
      )}
    </div>
  )
}
