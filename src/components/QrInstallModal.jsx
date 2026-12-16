import React, { useState, useEffect } from 'react'
import { X, Smartphone, Loader, PlayCircle } from 'lucide-react'
import QRCode from 'qrcode'
import HandyAnleitung from './HandyAnleitung'

/**
 * QR-Code zur Installation auf dem Smartphone.
 *
 * Zwei Ziele, weil es zwei Anwendungen gibt:
 *
 *   Baustelle (/baustelle) – schlank, für die Baustelle gedacht: Projekt,
 *     Tagesbericht, Mängel, Fotos. Lädt ein Zwanzigstel des Protokolltools
 *     und ist mit einem Daumen bedienbar. Das ist der Normalfall am Handy.
 *   Protokolltool (/) – alles, aber für einen großen Bildschirm gebaut.
 *
 * Beide sind eigene Anwendungen auf dem Home-Bildschirm und können
 * nebeneinander liegen.
 */
export default function QrInstallModal({ onClose }) {
  const [qrUrl, setQrUrl] = useState(null)
  const [ziel,  setZiel]  = useState('baustelle')
  // Die ausführliche Anleitung liegt eine Ebene tiefer: Wer den Weg kennt,
  // scannt und ist fertig; wer ihn nicht kennt, braucht ihn Schritt für Schritt.
  const [anleitung, setAnleitung] = useState(false)
  const appUrl = ziel === 'baustelle'
    ? `${window.location.origin}/baustelle`
    : window.location.origin

  useEffect(() => {
    QRCode.toDataURL(appUrl, { width: 300, margin: 2, color: { dark: '#000040', light: '#ffffff' } })
      .then(setQrUrl)
      .catch(() => setQrUrl(null))
  }, [appUrl])

  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-black/40 p-4 overflow-y-auto" onClick={onClose}>
      {/* Auf einem flachen Bildschirm ist der Dialog höher als das Fenster –
          ohne eigenen Bildlauf wäre der untere Teil nicht erreichbar. */}
      <div className="bg-white w-full max-w-sm border border-gray-200 shadow-2xl my-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <Smartphone size={16} className="text-brand-600" /> App auf dem Handy installieren
          </h3>
          <button className="btn-ghost p-1" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="p-5 text-center">
          <div className="grid grid-cols-2 gap-1 mb-4">
            {[['baustelle', 'Baustelle'], ['tool', 'Protokolltool']].map(([v, l]) => (
              <button
                key={v}
                onClick={() => setZiel(v)}
                className={`text-xs px-2 py-2 border ${ziel === v
                  ? 'bg-brand-600 text-white border-brand-600'
                  : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'}`}
              >{l}</button>
            ))}
          </div>
          <p className="text-xs text-gray-500 mb-3">
            {ziel === 'baustelle'
              ? 'Schlanke Oberfläche für die Baustelle: Tagesbericht, Mängel, Fotos.'
              : 'Das vollständige Protokolltool – für einen großen Bildschirm gebaut.'}
          </p>
          {qrUrl
            ? <img src={qrUrl} alt="QR-Code zur App" className="mx-auto w-64 h-64" />
            : <div className="w-64 h-64 mx-auto flex items-center justify-center"><Loader size={22} className="animate-spin text-gray-300" /></div>}
          <p className="text-xs text-gray-500 mt-2 font-mono break-all">{appUrl}</p>

          <div className="text-left mt-4 space-y-2 text-sm text-gray-600">
            <p className="font-medium text-gray-800">So geht's:</p>
            <ol className="list-decimal list-inside space-y-1 text-xs">
              <li>QR-Code mit der Handy-Kamera scannen (Handy muss im selben Netzwerk bzw. VPN sein)</li>
              <li>Seite öffnet sich im Browser und anmelden</li>
              <li><strong>Android/Chrome:</strong> Menü ⋮ → „App installieren"</li>
              <li><strong>iPhone/Safari:</strong> Teilen-Symbol → „Zum Home-Bildschirm"</li>
            </ol>
            <p className="text-xs text-gray-400 pt-1">
              Danach startet die App wie eine normale App vom Home-Bildschirm – ideal für Baudokumentation
              und Mängelerfassung mit Foto direkt von der Baustelle.
            </p>

            <button
              className="btn btn-secondary w-full justify-center py-2 mt-1"
              onClick={() => setAnleitung(true)}>
              <PlayCircle size={15} /> Schritt für Schritt zeigen
            </button>
          </div>
        </div>
      </div>

      {anleitung && <HandyAnleitung ziel={ziel} onClose={() => setAnleitung(false)} />}
    </div>
  )
}
