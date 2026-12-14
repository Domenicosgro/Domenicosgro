// ── Mehrere Pläne auf einen Schlag hochladen ────────────────────────────────
//
// Bisher ging nur eine Datei nach der anderen, und zwar ausschließlich über
// die Planverwaltung im BIM-Bereich. Wer vor einer Begehung fünf Grundrisse
// braucht, klickt fünfmal durch dasselbe Formular.
//
// Hochgeladen wird NACHEINANDER, nicht gleichzeitig: Das Aufbereiten der
// Seiten rechnet im Browser (pdfjs). Fünf PDF gleichzeitig zu rendern macht
// die Oberfläche unbenutzbar und ist am Ende nicht schneller.
import React, { useState, useRef } from 'react'
import { X, Upload, FileText, Image as ImageIcon, Loader, AlertCircle, Check } from 'lucide-react'
import { planHochladen, dateienSichten, titelAusDateiname } from '../planUpload'

const PLAN_TYPES = [
  { value: 'grundriss', label: 'Grundriss' },
  { value: 'schnitt',   label: 'Schnitt' },
  { value: 'ansicht',   label: 'Ansicht' },
  { value: 'lageplan',  label: 'Lageplan' },
  { value: 'sonstige',  label: 'Sonstige' },
]

const groesse = (b) => !b ? '' : b < 1024 * 1024 ? `${(b / 1024).toFixed(0)} KB` : `${(b / (1024 * 1024)).toFixed(1)} MB`

export default function PlaeneHochladen({ projectId, token, onFertig, onClose }) {
  const [dateien, setDateien] = useState([])   // { datei, titel, art, stand, fehler, fertig }
  const [laeuft,  setLaeuft]  = useState(false)
  const [hinweis, setHinweis] = useState(null)
  const [ziehen,  setZiehen]  = useState(false)
  const feldRef = useRef(null)

  const aufnehmen = (liste) => {
    const { plaene, verworfen } = dateienSichten(liste)
    setHinweis(verworfen.length
      ? `${verworfen.length === 1 ? 'Eine Datei wurde' : `${verworfen.length} Dateien wurden`} übergangen `
        + '(nur PDF und Bilder – aus einer DWG lässt sich ohne Zeichenprogramm kein Plan zum Pinnen machen).'
      : null)
    setDateien(prev => [
      ...prev,
      ...plaene.map(d => ({ datei: d, titel: titelAusDateiname(d.name), art: 'grundriss', stand: null, fehler: null, fertig: false })),
    ])
  }

  const aendern = (i, patch) => setDateien(prev => prev.map((e, j) => (j === i ? { ...e, ...patch } : e)))

  const starten = async () => {
    setLaeuft(true); setHinweis(null)
    let erfolge = 0
    for (let i = 0; i < dateien.length; i++) {
      if (dateien[i].fertig) continue
      try {
        const plan = await planHochladen(projectId, dateien[i].datei, {
          token,
          meta: { title: dateien[i].titel, planType: dateien[i].art },
          onStand: (s) => aendern(i, {
            stand: s.phase === 'upload' ? `${s.prozent ?? 0} %` : s.text || '…',
          }),
        })
        erfolge++
        aendern(i, {
          fertig: true, stand: null,
          // Der Plan ist da, nur ohne Seitenbilder: das muss man sehen.
          fehler: plan.vorschauFehler ? 'hochgeladen, aber nicht aufbereitet – Pinnen geht noch nicht' : null,
        })
      } catch (e) {
        aendern(i, { fehler: e.message, stand: null })
      }
    }
    setLaeuft(false)
    if (erfolge) onFertig?.(erfolge)
  }

  const offen   = dateien.filter(e => !e.fertig).length
  const fertige = dateien.filter(e => e.fertig).length

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4 no-print"
         onClick={() => !laeuft && onClose?.()}>
      <div className="bg-white w-full max-w-2xl border border-gray-200 shadow-2xl flex flex-col max-h-[85vh]"
           onClick={e => e.stopPropagation()}>

        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <Upload size={16} className="text-brand-600" /> Pläne hochladen
          </h3>
          <button className="btn-ghost p-1" onClick={onClose} disabled={laeuft}><X size={16} /></button>
        </div>

        <div className="px-5 pt-4">
          <input ref={feldRef} type="file" multiple accept=".pdf,image/*" className="hidden"
                 onChange={e => { aufnehmen(e.target.files); e.target.value = '' }} />
          <div
            className={`border-2 border-dashed px-4 py-6 text-center transition-colors cursor-pointer ${
              ziehen ? 'border-brand-400 bg-brand-50' : 'border-gray-300 hover:border-brand-400'}`}
            onClick={() => !laeuft && feldRef.current?.click()}
            onDragOver={e => { e.preventDefault(); setZiehen(true) }}
            onDragLeave={() => setZiehen(false)}
            onDrop={e => { e.preventDefault(); setZiehen(false); if (!laeuft) aufnehmen(e.dataTransfer.files) }}
          >
            <Upload size={20} className="mx-auto text-gray-400 mb-1.5" />
            <p className="text-sm text-gray-600">Dateien hierher ziehen oder klicken</p>
            <p className="text-xs text-gray-400 mt-0.5">
              PDF oder Bild, mehrere auf einmal. Ein mehrseitiges PDF wird zu einem Plan mit mehreren Seiten.
            </p>
          </div>
        </div>

        {hinweis && (
          <p className="mx-5 mt-3 text-xs text-amber-800 bg-amber-50 border border-amber-200 px-3 py-2 flex items-start gap-2">
            <AlertCircle size={13} className="flex-shrink-0 mt-0.5" /> {hinweis}
          </p>
        )}

        <div className="flex-1 overflow-y-auto mt-3 min-h-[60px]">
          {dateien.length === 0 ? (
            <p className="px-5 py-6 text-center text-sm text-gray-400">Noch nichts ausgewählt.</p>
          ) : (
            <div className="divide-y divide-gray-50">
              {dateien.map((e, i) => (
                <div key={i} className="flex items-center gap-2 px-5 py-2">
                  {/\.pdf$/i.test(e.datei.name)
                    ? <FileText size={15} className="text-gray-400 flex-shrink-0" />
                    : <ImageIcon size={15} className="text-gray-400 flex-shrink-0" />}
                  <div className="flex-1 min-w-0">
                    <input className="input text-sm py-1 w-full" value={e.titel} disabled={laeuft || e.fertig}
                           onChange={ev => aendern(i, { titel: ev.target.value })} />
                    <p className="text-[11px] text-gray-400 truncate mt-0.5">
                      {e.datei.name} · {groesse(e.datei.size)}
                      {e.fehler && <span className="text-amber-700"> · {e.fehler}</span>}
                    </p>
                  </div>
                  <select className="input text-xs py-1 w-28 flex-shrink-0" value={e.art} disabled={laeuft || e.fertig}
                          onChange={ev => aendern(i, { art: ev.target.value })}>
                    {PLAN_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                  <div className="w-24 text-right flex-shrink-0 text-xs">
                    {e.fertig   ? <span className="text-green-600 inline-flex items-center gap-1"><Check size={13} /> fertig</span>
                     : e.stand  ? <span className="text-gray-500 inline-flex items-center gap-1"><Loader size={11} className="animate-spin" /> {e.stand}</span>
                     : !laeuft  ? <button className="btn-ghost p-1 text-gray-400 hover:text-red-600"
                                          onClick={() => setDateien(prev => prev.filter((_, j) => j !== i))}><X size={13} /></button>
                     : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-gray-200">
          <span className="text-xs text-gray-400">
            {laeuft ? 'Wird hochgeladen – nacheinander, damit der Browser bedienbar bleibt.'
                    : fertige ? `${fertige} übernommen${offen ? `, ${offen} offen` : ''}`
                    : `${dateien.length || 'keine'} Datei${dateien.length === 1 ? '' : 'en'}`}
          </span>
          <div className="flex gap-2">
            <button className="btn-secondary" onClick={onClose} disabled={laeuft}>
              {fertige && !offen ? 'Schließen' : 'Abbrechen'}
            </button>
            <button className="btn-primary disabled:opacity-40 disabled:cursor-not-allowed"
                    onClick={starten} disabled={laeuft || offen === 0}>
              {laeuft ? <><Loader size={14} className="animate-spin" /> Bitte warten…</>
                      : <><Upload size={14} /> {offen} hochladen</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
