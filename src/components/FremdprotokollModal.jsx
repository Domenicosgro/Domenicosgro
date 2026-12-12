import React, { useState, useRef } from 'react'
import { X, Upload, FileText, Sparkles, AlertTriangle, Check, FileInput } from 'lucide-react'
import { pdfLesen, textLesen, vorbefund } from '../fremdLesen'
import { formatDate } from '../utils'

// ── Ein fremdes Protokoll einlesen ───────────────────────────────────────────
//
// Drei Stufen, in dieser Reihenfolge:
//
//   1. Lesen       Die Datei wird im Browser gelesen (pdfjs), aus den
//                  Koordinaten entstehen wieder Zeilen und Spalten.
//   2. Ordnen      Die KI im Haus ordnet zu, was Thema, Ergebnis und
//                  Maßnahme ist. Nummern und Fristen gibt sie NICHT vor,
//                  die kommen aus dem Dokument (server/fremdprotokoll.js).
//   3. Prüfen      Dieselbe Liste zum Abhaken wie bei der Mitschrift.
//
// Was dabei entsteht, ist ein **Fremdabschnitt**: ein Behälter im laufenden
// Protokoll, dem die fremden Punkte als Unterpunkte untergeordnet sind. Er
// ist als fremd gekennzeichnet und bleibt es, auch im Ausdruck. Ein fremdes
// Protokoll ist die Aussage eines Dritten; es darf nicht aussehen wie eine
// eigene Feststellung.

const MAX_MB = 25

function apiHeaders() {
  const h = { 'Content-Type': 'application/json' }
  const token = typeof window !== 'undefined' ? localStorage.getItem('kp_session_token') : null
  if (token) h['Authorization'] = `Bearer ${token}`
  return h
}

export default function FremdprotokollModal({ projektId, ziele = [], onApply, onClose }) {
  const [gelesen,  setGelesen]  = useState(null)   // { text, zeilen, seiten, scan }
  const [kopf,     setKopf]     = useState({ bezeichnung: '', nummer: '', datum: '', verfasser: '' })
  const [dateiName, setDateiName] = useState('')
  const [text,     setText]     = useState('')
  const [laeuft,   setLaeuft]   = useState(false)
  const [fehler,   setFehler]   = useState('')
  const [ergebnis, setErgebnis] = useState(null)
  const [gewaehlt, setGewaehlt] = useState(new Set())
  const [ueberZiehen, setUeberZiehen] = useState(false)
  // Wohin die Punkte gehen: '' = neues Fremdprotokoll, sonst die ID der Reihe,
  // deren Folgeausgabe das ist.
  const [zielId,   setZielId]   = useState('')
  const dateiRef = useRef(null)

  const uebernehmenKopf = (gl, name) => {
    const { kopf: k } = vorbefund(gl)
    setKopf(vor => ({
      bezeichnung: vor.bezeichnung || k.bezeichnung || name.replace(/\.pdf$/i, ''),
      nummer:      vor.nummer      || k.nummer,
      datum:       vor.datum       || k.datum,
      verfasser:   vor.verfasser   || k.verfasser,
    }))
  }

  const dateiLesen = async (datei) => {
    if (!datei) return
    setFehler(''); setErgebnis(null)
    if (datei.size > MAX_MB * 1024 * 1024) {
      setFehler(`Die Datei ist größer als ${MAX_MB} MB.`)
      return
    }
    if (/\.docx?$/i.test(datei.name)) {
      setFehler('Word-Dateien kann das Tool nicht lesen. Bitte als PDF speichern – oder den Inhalt unten einfügen.')
      return
    }
    try {
      setLaeuft(true)
      const gl = /\.pdf$/i.test(datei.name)
        ? await pdfLesen(datei)
        : textLesen(await datei.text())
      if (gl.scan) {
        setFehler('In dieser Datei steht kein auslesbarer Text. Sie ist vermutlich ein Scan; '
                + 'dann hilft nur, den Inhalt einzufügen oder abzutippen.')
        setGelesen(null)
        return
      }
      setGelesen(gl); setDateiName(datei.name); setText('')
      uebernehmenKopf(gl, datei.name)
    } catch (e) {
      setFehler('Die Datei war nicht lesbar: ' + (e?.message || 'unbekannter Fehler'))
    } finally {
      setLaeuft(false)
    }
  }

  const textUebernehmen = (roh) => {
    setText(roh)
    const gl = textLesen(roh)
    setGelesen(roh.trim() ? gl : null)
    setDateiName('')
    if (roh.trim()) uebernehmenKopf(gl, '')
  }

  const ordnen = () => {
    if (!gelesen) return
    setLaeuft(true); setFehler(''); setErgebnis(null)
    const { punkte } = vorbefund(gelesen)
    fetch('/api/fremdprotokoll/lesen', {
      method: 'POST', headers: apiHeaders(),
      body: JSON.stringify({
        text: gelesen.text,
        kopf,
        nummern: punkte.map(p => p.nummer).filter(Boolean),
        projektId: projektId || null,
      }),
    })
      .then(async r => {
        const d = await r.json().catch(() => ({}))
        if (!r.ok) throw new Error(d.error || 'Das Protokoll konnte nicht ausgewertet werden.')
        return d
      })
      .then(d => {
        setErgebnis(d)
        setGewaehlt(new Set((d.punkte || []).map((_, i) => i)))
      })
      .catch(e => setFehler(e.message))
      .finally(() => setLaeuft(false))
  }

  const umschalten = (i) => setGewaehlt(s => {
    const n = new Set(s); n.has(i) ? n.delete(i) : n.add(i); return n
  })

  const uebernehmen = () => {
    const punkte = (ergebnis?.punkte || []).filter((_, i) => gewaehlt.has(i))
    if (!punkte.length) return
    onApply({ kopf, punkte, zielId: zielId || null })
  }

  const bereit = !!gelesen && !laeuft

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 no-print">
      <div className="bg-white w-full max-w-3xl border border-gray-200 flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <FileInput size={16} className="text-brand-600" /> Fremdes Protokoll einlesen
          </h3>
          <button className="btn-ghost p-1.5 text-gray-400" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="px-5 py-4 overflow-y-auto space-y-4">
          {!ergebnis && (
            <>
              <p className="text-sm text-gray-600">
                Das Protokoll eines anderen Büros als <span className="font-mono text-xs">PDF</span> hier
                ablegen. Es wird im Browser gelesen; an die KI im Haus geht nur der Text.
              </p>

              <div
                className={`border-2 border-dashed p-6 text-center transition-colors ${
                  ueberZiehen ? 'border-brand-400 bg-brand-50' : 'border-gray-200'}`}
                onDragOver={e => { e.preventDefault(); setUeberZiehen(true) }}
                onDragLeave={() => setUeberZiehen(false)}
                onDrop={e => { e.preventDefault(); setUeberZiehen(false); dateiLesen(e.dataTransfer.files?.[0]) }}
              >
                <Upload size={20} className="mx-auto text-gray-300 mb-2" />
                <button className="btn-secondary text-sm" onClick={() => dateiRef.current?.click()}>
                  Datei wählen
                </button>
                <input ref={dateiRef} type="file" accept=".pdf,.txt" className="hidden"
                       onChange={e => dateiLesen(e.target.files?.[0])} />
                <p className="text-xs text-gray-400 mt-2">PDF oder .txt – oder hierher ziehen</p>
                {gelesen && dateiName && (
                  <p className="text-xs text-green-700 mt-2 flex items-center justify-center gap-1">
                    <Check size={12} /> {dateiName}: {gelesen.seiten} Seite{gelesen.seiten !== 1 ? 'n' : ''},
                    {' '}{gelesen.zeilen.length} Zeilen gelesen
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">
                  …oder Inhalt einfügen
                </label>
                <textarea
                  className="input font-mono text-xs h-24"
                  placeholder="Protokolltext einfügen"
                  value={text}
                  onChange={e => textUebernehmen(e.target.value)}
                />
              </div>

              {/* Folgeausgabe oder neues Fremdprotokoll. Die Reihe haelt die
                  Ausgaben zusammen - sonst steht die TGA-Besprechung nach
                  einem halben Jahr als zwölf einzelne Hauptpunkte im
                  Protokoll, in der Reihenfolge des Einlesens. */}
              {ziele.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">
                    Einhängen
                  </label>
                  <select className="input text-sm" value={zielId}
                          onChange={e => setZielId(e.target.value)}>
                    <option value="">Als neues Fremdprotokoll</option>
                    {ziele.map(z => (
                      <option key={z.id} value={z.id}>
                        Als Folgeausgabe von: {z.name}
                        {z.ausgaben ? ` (${z.ausgaben} ${z.ausgaben === 1 ? 'Ausgabe' : 'Ausgaben'})` : ''}
                      </option>
                    ))}
                  </select>
                  {zielId && ziele.find(z => z.id === zielId)?.altbestand && (
                    <p className="text-xs text-gray-500 mt-1">
                      Aus dem bisherigen Einzelabschnitt wird dabei eine Reihe – die vorhandenen
                      Punkte rücken eine Ebene ein und bleiben erhalten.
                    </p>
                  )}
                </div>
              )}

              {/* Kopfdaten: so weit wie möglich aus dem Dokument gelesen,
                  immer von Hand änderbar. Sie stehen später über dem
                  Fremdabschnitt und sagen, wessen Protokoll das ist. */}
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">Bezeichnung</label>
                  <input className="input text-sm" placeholder="z. B. TGA-Besprechung"
                         value={kopf.bezeichnung}
                         onChange={e => setKopf(k => ({ ...k, bezeichnung: e.target.value }))} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">Nummer</label>
                  <input className="input text-sm" placeholder="12" value={kopf.nummer}
                         onChange={e => setKopf(k => ({ ...k, nummer: e.target.value }))} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">Datum</label>
                  <input className="input text-sm" type="date" value={kopf.datum}
                         onChange={e => setKopf(k => ({ ...k, datum: e.target.value }))} />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">Verfasser</label>
                  <input className="input text-sm" placeholder="Ingenieurbüro Meyer"
                         value={kopf.verfasser}
                         onChange={e => setKopf(k => ({ ...k, verfasser: e.target.value }))} />
                </div>
              </div>
            </>
          )}

          {fehler && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 px-3 py-2">{fehler}</p>
          )}

          {laeuft && (
            <div className="py-6 text-center">
              <Sparkles size={22} className="mx-auto text-brand-400 animate-pulse mb-2" />
              <p className="text-sm text-gray-600">
                {ergebnis === null && gelesen ? 'Das Protokoll wird geordnet…' : 'Die Datei wird gelesen…'}
              </p>
              <p className="text-xs text-gray-400 mt-1">Bei einem langen Protokoll dauert das ein paar Minuten.</p>
            </div>
          )}

          {ergebnis && (
            <>
              <div className="flex items-start gap-2 text-sm text-amber-800 bg-amber-50 border border-amber-200 px-3 py-2">
                <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                <span>
                  <span className="font-medium">Fremdes Protokoll.</span> Was Sie übernehmen, wird in Ihrem
                  Protokoll als Wiedergabe gekennzeichnet, nicht als eigene Feststellung. Punktnummern und
                  Fristen stammen aus dem Dokument; lesen Sie sie trotzdem gegen.
                </span>
              </div>

              <div className="flex items-center justify-between text-xs text-gray-500">
                <span>
                  {ergebnis.punkte.length} Punkte
                  {ergebnis.abschnitte > 1 && ` · ${ergebnis.abschnitte} Abschnitte`}
                  {ergebnis.modell && ` · ${ergebnis.modell}`}
                  {ergebnis.dauerS != null && ` · ${ergebnis.dauerS} s`}
                </span>
                <span className="flex gap-2">
                  <button className="hover:underline"
                          onClick={() => setGewaehlt(new Set(ergebnis.punkte.map((_, i) => i)))}>alle</button>
                  <button className="hover:underline" onClick={() => setGewaehlt(new Set())}>keinen</button>
                </span>
              </div>

              {ergebnis.gekuerzt && (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 px-3 py-2">
                  Das Protokoll war länger als auf einmal auswertbar – der Schluss fehlt.
                </p>
              )}

              <div className="space-y-2">
                {ergebnis.punkte.map((p, i) => {
                  const an = gewaehlt.has(i)
                  return (
                    <div key={i}
                         className={`border px-3 py-2 ${an ? 'border-brand-200 bg-white' : 'border-gray-200 bg-gray-50 opacity-70'}`}>
                      <div className="flex items-start gap-2">
                        <input type="checkbox" className="mt-1 shrink-0" checked={an}
                               onChange={() => umschalten(i)} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            {p.nummer
                              ? <span className="badge text-xs bg-gray-200 text-gray-700 font-mono">{p.nummer}</span>
                              : <span className="badge text-xs bg-gray-100 text-gray-400">ohne Nr.</span>}
                            <span className="font-medium text-sm text-gray-900">{p.thema}</span>
                            {p.massnahme && <span className="badge-yellow">Maßnahme</span>}
                            {p.zustaendig && <span className="text-xs text-gray-500">{p.zustaendig}</span>}
                            {p.frist && <span className="text-xs text-gray-500">bis {formatDate(p.frist)}</span>}
                          </div>
                          {p.text && <p className="text-xs text-gray-600 mt-1 whitespace-pre-wrap">{p.text}</p>}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-gray-200">
          <div className="text-xs text-gray-400 flex items-center gap-1.5">
            <FileText size={12} />
            {ergebnis
              ? `${gewaehlt.size} von ${ergebnis.punkte.length} ausgewählt`
              : zielId
                ? 'Die Punkte kommen als weitere Ausgabe unter das vorhandene Fremdprotokoll.'
                : 'Die Punkte kommen als eigener, zugeklappter Abschnitt ans Ende.'}
          </div>
          <div className="flex gap-2">
            <button className="btn-secondary" onClick={onClose}>Abbrechen</button>
            {!ergebnis
              ? <button className="btn-primary" disabled={!bereit} onClick={ordnen}>
                  <Sparkles size={14} /> Punkte erkennen
                </button>
              : <button className="btn-primary" disabled={!gewaehlt.size} onClick={uebernehmen}>
                  <Check size={14} /> {gewaehlt.size} Punkte übernehmen
                </button>}
          </div>
        </div>
      </div>
    </div>
  )
}
