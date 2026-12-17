import React, { useState, useRef } from 'react'
import { X, Upload, Sparkles, AlertTriangle, FileText, Check } from 'lucide-react'
import { pdfLesen, textLesen, vorbefund } from '../fremdLesen'
import { punkteNormalisieren, vorauswahl, datumDeutsch } from '../notizImport'

// ── Eine Mitschrift oder ein fremdes Protokoll in eine Notiz einlesen ────────
//
// Dieselben zwei Quellen und dieselben zwei Serverwege wie beim Protokoll
// (/api/termine/mitschrift, /api/fremdprotokoll/lesen). Neu ist allein, wohin
// das Ergebnis geht: je Punkt in den Inhalt oder in die Aufgaben der Notiz.
//
// Die Quelle wird oben gewählt und nicht geraten. Die beiden Fälle bedeuten
// Verschiedenes: Eine Mitschrift ist die eigene Besprechung, ein fremdes
// Protokoll ist die Wiedergabe eines Dritten -- und das steht am Ende auch so
// in der Notiz.

const MAX_MB = 8

function apiHeaders() {
  const h = { 'Content-Type': 'application/json' }
  const token = typeof window !== 'undefined' ? localStorage.getItem('kp_session_token') : null
  if (token) h['Authorization'] = `Bearer ${token}`
  return h
}

const QUELLEN = [
  { id: 'mitschrift',     label: 'Mitschrift',        hinweis: 'Transkript der eigenen Besprechung (.vtt aus Teams) oder abgetippt.' },
  { id: 'fremdprotokoll', label: 'Fremdes Protokoll', hinweis: 'Protokoll eines anderen Büros als PDF oder eingefügt.' },
]

export default function NotizImportModal({ projektId, betreff, note, onApply, onClose }) {
  const [quelle,   setQuelle]   = useState('mitschrift')
  const [text,     setText]     = useState('')
  const [gelesen,  setGelesen]  = useState(null)      // nur beim Fremdprotokoll: { text, zeilen, scan }
  const [dateiName, setDateiName] = useState('')
  const [kopf,     setKopf]     = useState({ bezeichnung: '', nummer: '', datum: '', verfasser: '' })
  const [hinweis,  setHinweis]  = useState('')
  const [laeuft,   setLaeuft]   = useState(false)
  const [fehler,   setFehler]   = useState('')
  const [ergebnis, setErgebnis] = useState(null)      // { punkte: [...], ... }
  const [ziele,    setZiele]    = useState(new Map()) // Index -> 'inhalt' | 'aufgabe' | 'nichts'
  const [ueberZiehen, setUeberZiehen] = useState(false)
  const dateiRef = useRef(null)

  const zuruecksetzen = () => {
    setText(''); setGelesen(null); setDateiName(''); setErgebnis(null)
    setZiele(new Map()); setFehler('')
    setKopf({ bezeichnung: '', nummer: '', datum: '', verfasser: '' })
  }

  const quelleWechseln = (id) => { if (id !== quelle) { setQuelle(id); zuruecksetzen() } }

  const kopfUebernehmen = (gl, name) => {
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
      setFehler(quelle === 'mitschrift'
        ? 'Word-Dateien kann das Tool nicht lesen. In Teams gibt es neben .docx auch .vtt – bitte das nehmen.'
        : 'Word-Dateien kann das Tool nicht lesen. Bitte als PDF speichern oder den Inhalt unten einfügen.')
      return
    }

    // Die Mitschrift ist reiner Text; das fremde Protokoll kommt meist als
    // PDF und wird mit Spalten gelesen (pdfjs, im Browser).
    if (quelle === 'mitschrift') {
      const leser = new FileReader()
      leser.onload = () => { setText(String(leser.result || '')); setDateiName(datei.name) }
      leser.onerror = () => setFehler('Die Datei war nicht lesbar.')
      leser.readAsText(datei, 'utf-8')
      return
    }

    try {
      setLaeuft(true)
      const gl = /\.pdf$/i.test(datei.name) ? await pdfLesen(datei) : textLesen(await datei.text())
      if (gl.scan) {
        setFehler('In dieser Datei steht kein auslesbarer Text. Sie ist vermutlich ein Scan; '
                + 'dann hilft nur, den Inhalt einzufügen oder abzutippen.')
        setGelesen(null)
        return
      }
      setGelesen(gl); setDateiName(datei.name); setText('')
      kopfUebernehmen(gl, datei.name)
    } catch (e) {
      setFehler('Die Datei war nicht lesbar: ' + (e?.message || 'unbekannter Fehler'))
    } finally {
      setLaeuft(false)
    }
  }

  const textSetzen = (roh) => {
    setText(roh); setDateiName('')
    if (quelle === 'fremdprotokoll') {
      const gl = textLesen(roh)
      setGelesen(roh.trim() ? gl : null)
      if (roh.trim()) kopfUebernehmen(gl, '')
    }
  }

  const auswerten = () => {
    setLaeuft(true); setFehler(''); setErgebnis(null)

    const anfrage = quelle === 'mitschrift'
      ? { pfad: '/api/termine/mitschrift',
          rumpf: { text, projektId: projektId || null, betreff: betreff || '', hinweis } }
      : { pfad: '/api/fremdprotokoll/lesen',
          rumpf: { text: gelesen?.text || '', kopf,
                   nummern: vorbefund(gelesen).punkte.map(p => p.nummer).filter(Boolean),
                   projektId: projektId || null } }

    fetch(anfrage.pfad, { method: 'POST', headers: apiHeaders(), body: JSON.stringify(anfrage.rumpf) })
      .then(async r => {
        const d = await r.json().catch(() => ({}))
        if (!r.ok) throw new Error(d.error || 'Der Text konnte nicht ausgewertet werden.')
        return d
      })
      .then(d => {
        const punkte = punkteNormalisieren(d.punkte, quelle)
        if (!punkte.length) throw new Error('Aus dem Text ließen sich keine Punkte ableiten.')
        setErgebnis({ ...d, punkte })
        setZiele(vorauswahl(punkte))
      })
      .catch(e => setFehler(e.message))
      .finally(() => setLaeuft(false))
  }

  const zielSetzen = (i, ziel) => setZiele(m => {
    const n = new Map(m); n.set(i, ziel); return n
  })

  const uebernehmen = () => {
    if (!ergebnis?.punkte?.length) return
    onApply({ punkte: ergebnis.punkte, ziele, quelle, kopf, dateiName })
  }

  const zeichen = quelle === 'mitschrift' ? text.trim().length : (gelesen?.text || '').trim().length
  const mindest = quelle === 'mitschrift' ? 80 : 40
  const bereit  = zeichen >= mindest && !laeuft

  const zahlInhalt  = [...ziele.values()].filter(z => z === 'inhalt').length
  const zahlAufgabe = [...ziele.values()].filter(z => z === 'aufgabe').length

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 no-print">
      <div className="bg-white w-full max-w-3xl border border-gray-200 flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <Upload size={16} className="text-brand-600" /> In die Notiz einlesen
          </h3>
          <button className="btn-ghost p-1.5 text-gray-400" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="px-5 py-4 overflow-y-auto space-y-4">
          {/* Quelle – die beiden Fälle bedeuten Verschiedenes, also wird gewählt. */}
          <div className="flex gap-2">
            {QUELLEN.map(q => (
              <button
                key={q.id}
                onClick={() => quelleWechseln(q.id)}
                className={`px-3 py-1.5 text-sm border ${quelle === q.id
                  ? 'bg-brand-600 text-white border-brand-600'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'}`}
              >{q.label}</button>
            ))}
          </div>

          {!ergebnis && (
            <>
              <p className="text-sm text-gray-600">
                {QUELLEN.find(q => q.id === quelle)?.hinweis}
              </p>

              <div
                onDragOver={e => { e.preventDefault(); setUeberZiehen(true) }}
                onDragLeave={() => setUeberZiehen(false)}
                onDrop={e => { e.preventDefault(); setUeberZiehen(false); dateiLesen(e.dataTransfer.files?.[0]) }}
                onClick={() => dateiRef.current?.click()}
                className={`border border-dashed p-6 text-center cursor-pointer ${ueberZiehen
                  ? 'border-brand-400 bg-brand-50' : 'border-gray-300 bg-gray-50 hover:border-gray-400'}`}
              >
                <FileText size={20} className="mx-auto text-gray-400 mb-2" />
                <p className="text-sm text-gray-600">
                  {dateiName
                    ? <span className="font-medium text-gray-900">{dateiName}</span>
                    : <>Datei hierher ziehen oder <span className="text-brand-600">auswählen</span></>}
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  {quelle === 'mitschrift' ? '.vtt, .txt – bis 8 MB' : 'PDF oder Textdatei – bis 8 MB'}
                </p>
                <input
                  ref={dateiRef} type="file" className="hidden"
                  accept={quelle === 'mitschrift' ? '.vtt,.txt,text/plain' : '.pdf,.txt,application/pdf,text/plain'}
                  onChange={e => { dateiLesen(e.target.files?.[0]); e.target.value = '' }} />
              </div>

              <div>
                <label className="text-xs font-medium text-gray-500 block mb-1">
                  …oder Inhalt einfügen
                </label>
                <textarea
                  className="input text-sm font-mono h-32"
                  placeholder={quelle === 'mitschrift' ? 'Mitschrift einfügen…' : 'Protokolltext einfügen…'}
                  value={text}
                  onChange={e => textSetzen(e.target.value)} />
                <p className="text-xs text-gray-400 mt-1">
                  {zeichen} Zeichen{zeichen > 0 && zeichen < mindest ? ` – mindestens ${mindest} nötig` : ''}
                </p>
              </div>

              {quelle === 'mitschrift' && (
                <div>
                  <label className="text-xs font-medium text-gray-500 block mb-1">
                    Hinweis für die Auswertung (freiwillig)
                  </label>
                  <input
                    className="input text-sm"
                    placeholder="z. B. nur die Punkte zur Fassade"
                    value={hinweis}
                    onChange={e => setHinweis(e.target.value)} />
                </div>
              )}

              {quelle === 'fremdprotokoll' && gelesen && (
                <div className="grid grid-cols-2 gap-3">
                  {[['bezeichnung', 'Bezeichnung'], ['nummer', 'Nummer'],
                    ['datum', 'Datum (JJJJ-MM-TT)'], ['verfasser', 'Verfasser']].map(([feld, label]) => (
                    <div key={feld}>
                      <label className="text-xs font-medium text-gray-500 block mb-1">{label}</label>
                      <input
                        className="input text-sm"
                        value={kopf[feld] || ''}
                        onChange={e => setKopf(k => ({ ...k, [feld]: e.target.value }))} />
                    </div>
                  ))}
                  <p className="col-span-2 text-xs text-gray-400">
                    Diese Angaben stehen später als Herkunft in der Notiz. Was im Dokument stand,
                    ist schon eingetragen.
                  </p>
                </div>
              )}
            </>
          )}

          {fehler && (
            <div className="flex gap-2 items-start text-sm text-red-700 bg-red-50 border border-red-200 px-3 py-2">
              <AlertTriangle size={14} className="mt-0.5 flex-shrink-0" /> <span>{fehler}</span>
            </div>
          )}

          {ergebnis && (
            <>
              <div className="flex gap-2 items-start text-sm text-amber-800 bg-amber-50 border border-amber-200 px-3 py-2">
                <AlertTriangle size={14} className="mt-0.5 flex-shrink-0" />
                <span>
                  {quelle === 'fremdprotokoll'
                    ? 'Das ist die Wiedergabe eines fremden Protokolls. In der Notiz steht das auch so – '
                      + 'übernommen wird nichts, was du nicht hier auswählst.'
                    : 'Ein Vorschlag aus der Mitschrift. Eine Besprechung besteht nicht aus dem, was gesagt '
                      + 'wurde, sondern aus dem, was gilt – das entscheidest du hier.'}
                </span>
              </div>

              <div className="space-y-2">
                {ergebnis.punkte.map((p, i) => {
                  const ziel = ziele.get(i) || 'nichts'
                  return (
                    <div key={i} className={`border px-3 py-2 ${ziel === 'nichts'
                      ? 'border-gray-200 bg-gray-50 opacity-60' : 'border-gray-200'}`}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-gray-900">
                            {[p.nummer, p.thema].filter(Boolean).join(' ') || 'Ohne Thema'}
                          </p>
                          {p.text && <p className="text-sm text-gray-600 mt-0.5">{p.text}</p>}
                          {(p.zustaendig || p.frist) && (
                            <p className="text-xs text-gray-500 mt-0.5">
                              {[p.zustaendig ? `Zuständig: ${p.zustaendig}` : null,
                                p.frist ? `Frist: ${datumDeutsch(p.frist)}` : null]
                                .filter(Boolean).join(' · ')}
                            </p>
                          )}
                        </div>
                        <div className="flex gap-1 flex-shrink-0">
                          {[['inhalt', 'Inhalt'], ['aufgabe', 'Aufgabe'], ['nichts', 'Weglassen']].map(([wert, label]) => (
                            <button
                              key={wert}
                              onClick={() => zielSetzen(i, wert)}
                              className={`px-2 py-1 text-xs border ${ziel === wert
                                ? 'bg-brand-600 text-white border-brand-600'
                                : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'}`}
                            >{label}</button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>

              {ergebnis.hinweis && (
                <p className="text-xs text-amber-700">{ergebnis.hinweis}</p>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-gray-200">
          <span className="text-xs text-gray-500">
            {ergebnis
              ? `${zahlInhalt} in den Inhalt, ${zahlAufgabe} als ${zahlAufgabe === 1 ? 'Aufgabe' : 'Aufgaben'}`
              : laeuft ? 'Wird ausgewertet…' : ''}
          </span>
          <div className="flex gap-2">
            <button className="btn-secondary text-sm" onClick={onClose}>Abbrechen</button>
            {!ergebnis ? (
              <button className="btn-primary text-sm flex items-center gap-1.5" disabled={!bereit} onClick={auswerten}>
                <Sparkles size={14} /> {laeuft ? 'Wird gelesen…' : 'Auswerten'}
              </button>
            ) : (
              <button
                className="btn-primary text-sm flex items-center gap-1.5"
                disabled={!zahlInhalt && !zahlAufgabe}
                onClick={uebernehmen}
              >
                <Check size={14} /> In die Notiz übernehmen
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
