import React, { useEffect, useMemo, useState } from 'react'
import {
  Printer, Play, Pause, Check, AlertTriangle, Info, MapPin, Mail, Table2,
  FileText, Eye, HardDrive, ChevronRight,
} from 'lucide-react'
import brand from '../brand'
import { druckeAnleitung } from '../anleitungen'

// ── Der Spieler für die mitgelieferten Anleitungen ───────────────────────────
//
// Neben den Schritten läuft ein Programmfenster mit, in dem genau das
// passiert, was im Text daneben steht: das Auswahlfenster fährt herein, der
// Pin poppt auf den Plan, der Abschnitt klappt auf.
//
// Gezeichnet, nicht aufgenommen: Eine Bildschirmaufnahme veraltet still. Sie
// sieht noch richtig aus, wenn der Knopf längst woanders sitzt. Ein Schema
// zeigt, WO etwas steht, und der Text nennt den Knopf beim Namen – der Name
// steht in src/anleitungen.js und wird gegen Handbuch und Quelltext geprüft.

const DAUER = 5000

export default function AnleitungSpieler({ a }) {
  const [schritt, setSchritt] = useState(0)
  const [laeuft,  setLaeuft]  = useState(true)

  const schritte = useMemo(() => a?.schritte || [], [a])

  useEffect(() => { setSchritt(0); setLaeuft(true) }, [a?.id])

  useEffect(() => {
    if (!laeuft || !schritte.length) return
    const t = setTimeout(() => setSchritt(s => (s + 1) % schritte.length), DAUER)
    return () => clearTimeout(t)
  }, [laeuft, schritt, schritte.length])

  if (!a) return null
  const jetzt = schritte[schritt] || schritte[0]

  return (
    <div className="p-5 space-y-5">
      <div className="flex items-start justify-between gap-4">
        <p className="text-sm text-gray-600 max-w-2xl">{a.einleitung}</p>
        <button
          className="btn btn-secondary px-3 py-1.5 text-xs flex-shrink-0"
          onClick={() => druckeAnleitung(a, { betreiber: brand.nameLong })}>
          <Printer size={14} /> Als Blatt drucken
        </button>
      </div>

      {/* Vorher wissen */}
      {a.hinweise?.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 p-3 space-y-2">
          {a.hinweise.map(h => (
            <div key={h.titel} className="flex items-start gap-2 text-sm">
              {h.art === 'achtung'
                ? <AlertTriangle size={15} className="text-amber-700 flex-shrink-0 mt-0.5" />
                : <Info size={15} className="text-amber-700 flex-shrink-0 mt-0.5" />}
              <span><strong className="text-amber-900">{h.titel}.</strong>{' '}
                <span className="text-amber-800">{h.text}</span></span>
            </div>
          ))}
        </div>
      )}

      <div className="grid md:grid-cols-[340px_1fr] gap-6 items-start">

        {/* Das mitlaufende Fenster */}
        <div>
          <Schirm bild={jetzt?.bild} schluessel={`${a.id}-${schritt}`} />
          <div className="flex items-center justify-center gap-2 mt-3">
            <button className="btn btn-ghost px-2 py-1" onClick={() => setLaeuft(v => !v)}
                    title={laeuft ? 'Anhalten' : 'Weiterlaufen lassen'}>
              {laeuft ? <Pause size={14} /> : <Play size={14} />}
            </button>
            <div className="flex gap-1">
              {schritte.map((_, i) => (
                <button
                  key={i}
                  onClick={() => { setSchritt(i); setLaeuft(false) }}
                  aria-label={`Schritt ${i + 1}`}
                  className={`w-6 h-1.5 ${i === schritt ? 'bg-brand-600' : 'bg-gray-300 hover:bg-gray-400'}`} />
              ))}
            </div>
          </div>
        </div>

        {/* Die Schritte */}
        <div className="space-y-2">
          {schritte.map((s, i) => {
            const aktiv = i === schritt
            return (
              <button
                key={s.titel}
                onClick={() => { setSchritt(i); setLaeuft(false) }}
                className={`w-full text-left flex items-start gap-3 p-3 border transition-colors ${
                  aktiv ? 'border-brand-600 bg-brand-50' : 'border-gray-200 hover:border-gray-300'}`}>
                <span className={`w-6 h-6 flex items-center justify-center text-xs font-semibold flex-shrink-0 ${
                  aktiv ? 'bg-brand-600 text-white' : 'bg-concrete text-gray-600'}`}>{i + 1}</span>
                <span className="min-w-0">
                  <span className={`block text-sm font-medium ${aktiv ? 'text-brand-700' : 'text-gray-800'}`}>{s.titel}</span>
                  {aktiv && <span className="block text-xs text-gray-600 mt-1">{s.text}</span>}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Danach */}
      <div className="grid md:grid-cols-2 gap-5 pt-1 border-t border-gray-200">
        <div className="pt-4">
          <h4 className="text-sm font-semibold text-gray-900 mb-2">Gut zu wissen</h4>
          <ul className="space-y-2">
            {(a.danach || []).map(x => (
              <li key={x.titel} className="flex items-start gap-2 text-xs text-gray-600">
                <Check size={13} className="text-brand-600 flex-shrink-0 mt-0.5" />
                <span><strong className="text-gray-800">{x.titel}:</strong> {x.text}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="pt-4">
          <h4 className="text-sm font-semibold text-gray-900 mb-2">Wenn etwas klemmt</h4>
          <ul className="space-y-2">
            {(a.klemmt || []).map(x => (
              <li key={x.frage} className="flex items-start gap-2 text-xs text-gray-600">
                <AlertTriangle size={13} className="text-amber-500 flex-shrink-0 mt-0.5" />
                <span><strong className="text-gray-800">{x.frage}:</strong> {x.antwort}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

// ── Bausteine ────────────────────────────────────────────────────────────────

/** Das Programmfenster. Wird beim Schrittwechsel neu gebaut, sonst laufen die
 *  Bewegungen nur ein einziges Mal. */
function Schirm({ bild, schluessel }) {
  return (
    <div className="w-full max-w-[340px] mx-auto border border-gray-300 shadow-lg bg-white">
      <div className="bg-night px-2 py-1.5 flex items-center gap-1">
        <span className="w-2 h-2 bg-white/30" />
        <span className="w-2 h-2 bg-white/30" />
        <span className="w-2 h-2 bg-white/30" />
      </div>
      <div className="relative h-[300px] overflow-hidden bg-page">
        <div key={schluessel} className="absolute inset-0">
          {SCHIRME[bild] ? SCHIRME[bild]() : <Leer />}
        </div>
      </div>
    </div>
  )
}

const Leer = () => (
  <div className="h-full flex items-center justify-center text-[10px] text-gray-400">ohne Darstellung</div>
)

/** Kopfzeile einer Ansicht im Tool. */
const Kopf = ({ children, symbol: S = FileText }) => (
  <div className="flex items-center gap-1.5 px-2 py-1.5 border-b border-gray-200 bg-white">
    <S size={11} className="text-brand-600" />
    <span className="text-[9px] font-semibold text-gray-800">{children}</span>
  </div>
)

/** Ein Knopf im Schema. `ring` hebt ihn hervor, `an` färbt ihn als gewählt. */
const Knopf = ({ children, ring, an, symbol: S, stil }) => (
  <span className={`relative inline-flex items-center gap-1 px-1.5 py-1 text-[8px] border ${
    an ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-gray-700 border-gray-300'}`} style={stil}>
    {S && <S size={8} />}{children}
    {ring && <span className="absolute -inset-1 border-2 border-brand-500 animate-ping" />}
  </span>
)

/** Eine Zeile in einer Liste. */
const Zeile = ({ children, grau, stil, klasse = '' }) => (
  <div className={`flex items-center gap-1.5 px-2 py-1 text-[8px] border-b border-gray-100 ${
    grau ? 'text-gray-400' : 'text-gray-700'} ${klasse}`} style={stil}>{children}</div>
)

/** Ein Formularfeld mit Beschriftung. */
const Feld = ({ label, wert, breit, stil, klasse = '' }) => (
  <div className={`${breit ? 'col-span-2' : ''} ${klasse}`} style={stil}>
    <div className="text-[7px] text-gray-500">{label}</div>
    <div className="border border-gray-300 bg-white px-1 py-0.5 text-[8px] text-gray-700 truncate">{wert}</div>
  </div>
)

const verzoegert = (ms) => ({ animationDelay: `${ms}ms` })

// ── Die Schirme ──────────────────────────────────────────────────────────────
//
// Je Schritt einer. Der Schlüssel ist das Feld `bild` in src/anleitungen.js.

const SCHIRME = {

  // ── Einen Mangel aufnehmen und verorten ───────────────────────────────────

  plaeneWaehlen: () => (
    <div className="h-full">
      <Kopf symbol={AlertTriangle}>Mangelverfolgung</Kopf>
      <div className="flex gap-1 px-2 py-1.5">
        <Knopf ring symbol={HardDrive}>Pläne wählen</Knopf>
        <Knopf symbol={FileText}>Mängelliste</Knopf>
      </div>
      <div className="absolute inset-x-3 bottom-0 top-16 bg-white border border-gray-300 shadow-xl kp-hoch">
        <div className="px-2 py-1 border-b border-gray-200 text-[8px] text-gray-500">
          04_Plaene › Grundrisse
        </div>
        <Zeile><span className="text-amber-600">▸</span> Bestand</Zeile>
        <Zeile klasse="kp-rein" stil={verzoegert(400)}>
          <input readOnly checked type="checkbox" className="w-2 h-2" /> EG_Grundriss.pdf
        </Zeile>
        <Zeile klasse="kp-rein" stil={verzoegert(700)}>
          <input readOnly checked type="checkbox" className="w-2 h-2" /> OG_Grundriss.pdf
        </Zeile>
        <Zeile>
          <input readOnly type="checkbox" className="w-2 h-2" /> Schnitt_A-A.pdf
        </Zeile>
        <div className="absolute bottom-1 right-1 kp-pop" style={verzoegert(1000)}>
          <Knopf an>2 Pläne übernehmen</Knopf>
        </div>
      </div>
    </div>
  ),

  schonImTool: () => (
    <div className="h-full">
      <Kopf symbol={HardDrive}>Plan aus der Projektablage</Kopf>
      <div className="px-2 py-1 text-[8px] text-gray-500 border-b border-gray-200">04_Plaene › Grundrisse</div>
      <Zeile><input readOnly type="checkbox" className="w-2 h-2" /> Lageplan.pdf</Zeile>
      <Zeile grau>
        <input readOnly disabled type="checkbox" className="w-2 h-2" /> EG_Grundriss.pdf
        <span className="ml-auto italic">schon im Tool</span>
      </Zeile>
      <Zeile grau>
        <input readOnly disabled type="checkbox" className="w-2 h-2" /> OG_Grundriss.pdf
        <span className="ml-auto italic">schon im Tool</span>
      </Zeile>
      <Zeile grau>
        <input readOnly disabled type="checkbox" className="w-2 h-2" /> Detail.dwg
        <span className="ml-auto italic">kein Plan</span>
      </Zeile>
      <div className="absolute bottom-2 left-2 kp-rein" style={verzoegert(600)}>
        <span className="text-[8px] text-brand-700 underline">Nicht in der Ablage? Vom Rechner hochladen</span>
      </div>
    </div>
  ),

  erfassen: () => (
    <div className="h-full">
      <Kopf symbol={AlertTriangle}>Mangel erfassen</Kopf>
      <div className="grid grid-cols-2 gap-1.5 p-2">
        <Feld breit label="Kurztext" wert="Fuge Achse C/4 offen" klasse="kp-rein" />
        <Feld breit label="Beschreibung" wert="Dehnfuge nicht verschlossen" klasse="kp-rein" stil={verzoegert(200)} />
        <Feld label="Ort" wert="EG, Halle Nord" klasse="kp-rein" stil={verzoegert(400)} />
        <Feld label="Frist" wert="08.01.2027" klasse="kp-rein" stil={verzoegert(500)} />
        <Feld label="Dringlichkeit" wert="Hoch" klasse="kp-rein" stil={verzoegert(600)} />
        <Feld label="Firma" wert="Rohbau GmbH" klasse="kp-rein" stil={verzoegert(700)} />
      </div>
      <div className="flex gap-1 px-2">
        <span className="w-8 h-8 bg-concrete border border-gray-300 kp-pop" style={verzoegert(900)} />
        <span className="w-8 h-8 bg-concrete border border-gray-300 kp-pop" style={verzoegert(1050)} />
        <span className="w-8 h-8 border border-dashed border-gray-300 flex items-center justify-center text-[8px] text-gray-400">+</span>
      </div>
      <div className="absolute bottom-2 right-2"><Knopf an>Speichern</Knopf></div>
    </div>
  ),

  verorten: () => (
    <div className="h-full">
      <Kopf symbol={MapPin}>Stelle im Plan</Kopf>
      <div className="flex items-center gap-1 px-2 py-1">
        <Knopf ring symbol={MapPin}>Auf Plan verorten</Knopf>
        <span className="text-[7px] text-gray-500">3 Pläne</span>
      </div>
      <div className="grid grid-cols-2 gap-1.5 px-2 pb-1">
        <Feld label="Plan – 3 zur Wahl" wert="EG Grundriss" />
        <Feld label="Seite" wert="1 von 2" />
      </div>
      <div className="relative mx-2 h-[150px] bg-white border border-gray-300 overflow-hidden">
        <div className="absolute inset-3 border border-gray-300" />
        <div className="absolute left-1/3 inset-y-3 w-px bg-gray-200" />
        <div className="absolute inset-x-3 top-1/2 h-px bg-gray-200" />
        <div className="absolute left-[58%] top-[42%] kp-pop" style={verzoegert(800)}>
          <MapPin size={14} className="text-red-600 fill-red-600" />
        </div>
      </div>
    </div>
  ),

  zuletzt: () => (
    <div className="h-full">
      <Kopf symbol={AlertTriangle}>Nächster Mangel</Kopf>
      <div className="grid grid-cols-2 gap-1.5 p-2">
        <Feld breit label="Kurztext" wert="Putzriss Achse D" />
        <Feld label="Plan – 3 zur Wahl" wert="OG Grundriss" klasse="kp-auf" stil={verzoegert(500)} />
        <Feld label="Seite" wert="1 von 2" klasse="kp-auf" stil={verzoegert(500)} />
      </div>
      <div className="mx-2 bg-brand-50 border border-brand-200 px-2 py-1.5 text-[8px] text-brand-800 kp-rein"
           style={verzoegert(900)}>
        Vorgewählt ist der Plan, auf dem du zuletzt verortet hast.
      </div>
      <div className="relative mx-2 mt-1 h-[100px] bg-white border border-gray-300">
        <div className="absolute inset-2 border border-gray-300" />
        <div className="absolute left-[30%] top-[30%]"><MapPin size={11} className="text-red-600 fill-red-600" /></div>
      </div>
    </div>
  ),

  inProtokoll: () => (
    <div className="h-full">
      <Kopf symbol={AlertTriangle}>Mangel M12</Kopf>
      <Zeile>
        <AlertTriangle size={8} className="text-red-500" /> Fuge Achse C/4 offen
        <span className="ml-auto flex items-center gap-1">
          <Knopf ring symbol={ChevronRight}>ins Protokoll</Knopf>
        </span>
      </Zeile>
      <div className="mt-3 mx-2 bg-white border border-gray-300 kp-auf" style={verzoegert(700)}>
        <div className="px-2 py-1 border-b border-gray-200 text-[8px] font-semibold text-gray-800">
          Baubesprechung Nr. 14 › Maßnahmen
        </div>
        <div className="px-2 py-1.5 text-[8px] text-gray-700">
          <div>1. Fuge Achse C/4 schließen</div>
          <div className="text-[7px] text-gray-500 mt-0.5">
            Pkt. 4.2 · Rohbau GmbH · Frist 08.01.2027 · M12
          </div>
        </div>
      </div>
      <div className="mt-2 mx-2 bg-blue-50 border border-blue-200 px-2 py-1.5 text-[8px] text-blue-900 kp-rein"
           style={verzoegert(1200)}>
        Wird die Maßnahme erledigt, wechselt der Mangel von selbst auf „Behoben“.
      </div>
    </div>
  ),

  // ── Mängelliste und Anzeige ───────────────────────────────────────────────

  listeDialog: () => (
    <div className="h-full">
      <Kopf symbol={AlertTriangle}>Mangelverfolgung</Kopf>
      <div className="flex gap-1 px-2 py-1.5">
        <Knopf symbol={HardDrive}>Pläne wählen</Knopf>
        <Knopf ring symbol={FileText}>Mängelliste</Knopf>
      </div>
      <div className="absolute inset-x-3 bottom-0 top-16 bg-white border border-gray-300 shadow-xl kp-hoch">
        <div className="px-2 py-1 border-b border-gray-200 text-[8px] font-semibold text-gray-800">
          Mängelliste erzeugen
        </div>
        <div className="p-2 space-y-1 text-[8px] text-gray-600">
          <div>Welche Mängel</div>
          <div>Gliederung</div>
          <div>Abnahmedatum</div>
          <div>Was mitgedruckt wird</div>
        </div>
      </div>
    </div>
  ),

  umfang: () => (
    <div className="h-full">
      <Kopf symbol={FileText}>Mängelliste erzeugen</Kopf>
      <div className="p-2 space-y-2">
        <div>
          <div className="text-[7px] text-gray-500 mb-0.5">Welche Mängel</div>
          <div className="flex gap-1"><Knopf>Alle</Knopf><Knopf an>Nicht abgenommen</Knopf><Knopf>Nur offene</Knopf></div>
        </div>
        <div>
          <div className="text-[7px] text-gray-500 mb-0.5">Gliederung</div>
          <div className="flex gap-1"><Knopf an>Nach Firma</Knopf><Knopf>Nach Plan</Knopf></div>
        </div>
        <Feld label="Abnahmedatum" wert="18.12.2026" klasse="kp-rein" stil={verzoegert(600)} />
        <div className="bg-concrete border border-gray-300 px-2 py-1 text-[8px] text-gray-700 kp-rein"
             style={verzoegert(900)}>
          Anlage zur Abnahme vom 18.12.2026
        </div>
      </div>
    </div>
  ),

  ausschnitt: () => (
    <div className="h-full">
      <Kopf symbol={FileText}>Was mitgedruckt wird</Kopf>
      <div className="p-2 space-y-1">
        <Zeile><input readOnly checked type="checkbox" className="w-2 h-2" /> Querformat</Zeile>
        <Zeile><input readOnly checked type="checkbox" className="w-2 h-2" /> Fotos</Zeile>
        <Zeile><input readOnly checked type="checkbox" className="w-2 h-2" /> Planübersicht</Zeile>
        <Zeile><input readOnly checked type="checkbox" className="w-2 h-2" /> Planausschnitt je Mangel</Zeile>
        <div className="flex gap-1 pl-4 pt-0.5">
          <Knopf>eng</Knopf><Knopf an>mittel</Knopf><Knopf>weit</Knopf>
        </div>
      </div>
      <div className="mx-2 mt-1 flex gap-1 items-start kp-pop" style={verzoegert(700)}>
        <div className="relative w-16 h-12 bg-white border border-gray-300">
          <div className="absolute inset-1 border border-gray-200" />
          <MapPin size={9} className="text-red-600 fill-red-600 absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />
        </div>
        <div className="text-[7px] text-gray-500 leading-tight">
          M12 · EG Grundriss<br />Ausschnitt um den Pin
        </div>
      </div>
    </div>
  ),

  blatt: () => (
    <div className="h-full p-2">
      <div className="bg-white border border-gray-300 h-full p-2 kp-auf">
        <div className="text-[8px] font-semibold text-gray-800">EG Grundriss – Seite 1</div>
        <div className="relative mt-1 h-[150px] border border-gray-300">
          <div className="absolute inset-3 border border-gray-300" />
          <div className="absolute left-1/3 inset-y-3 w-px bg-gray-200" />
          <Marker x="28%" y="30%" farbe="bg-red-600" nr="M3" ms={300} />
          <Marker x="62%" y="45%" farbe="bg-blue-600" nr="M7" ms={550} />
          <Marker x="45%" y="70%" farbe="bg-green-600" nr="M12" ms={800} />
        </div>
        <div className="flex gap-2 mt-1.5 text-[7px] text-gray-600">
          <span className="flex items-center gap-1"><i className="w-2 h-2 bg-red-600 inline-block" />vorbehalten</span>
          <span className="flex items-center gap-1"><i className="w-2 h-2 bg-blue-600 inline-block" />behoben</span>
          <span className="flex items-center gap-1"><i className="w-2 h-2 bg-green-600 inline-block" />abgenommen</span>
        </div>
      </div>
    </div>
  ),

  excel: () => (
    <div className="h-full">
      <Kopf symbol={Table2}>Mängelliste.xlsx</Kopf>
      <div className="p-1.5">
        <div className="grid grid-cols-5 text-[7px]">
          {['Nr', 'Mangel', 'Firma', 'Rückmeldung', 'behoben am'].map((h, i) => (
            <div key={h} className={`px-1 py-1 border border-gray-300 font-semibold text-white kp-rein ${
              i >= 3 ? 'bg-brand-600' : 'bg-night'}`} style={verzoegert(i * 90)}>{h}</div>
          ))}
          {[['M3', 'Fuge offen', 'Rohbau'], ['M7', 'Putzriss', 'Putz AG'], ['M12', 'Tür klemmt', 'Tischler']]
            .map((r) => (
              <React.Fragment key={r[0]}>
                {r.map(z => <div key={z} className="px-1 py-1 border border-gray-200 bg-white text-gray-700 truncate">{z}</div>)}
                <div className="px-1 py-1 border border-gray-200 bg-brand-50" />
                <div className="px-1 py-1 border border-gray-200 bg-brand-50" />
              </React.Fragment>
            ))}
        </div>
        <div className="text-[7px] text-gray-500 mt-1.5 kp-rein" style={verzoegert(800)}>
          Zwei leere Spalten zum Ausfüllen und Zurückschicken. Fotos und Pläne sind nicht drin.
        </div>
      </div>
    </div>
  ),

  anzeige: () => (
    <div className="h-full">
      <Kopf symbol={Mail}>Mängelanzeige</Kopf>
      <div className="p-2 space-y-1.5">
        <Feld breit label="An" wert="meier@rohbau.de  (Projektkontakte)" />
        <Feld breit label="Betreff" wert="Mangelanzeige M12 – Fuge Achse C/4" />
        <div className="flex gap-1 items-start">
          <div className="relative w-14 h-11 bg-white border border-gray-300 kp-pop" style={verzoegert(400)}>
            <MapPin size={8} className="text-red-600 fill-red-600 absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />
          </div>
          <span className="w-11 h-11 bg-concrete border border-gray-300 kp-pop" style={verzoegert(550)} />
          <span className="w-11 h-11 bg-concrete border border-gray-300 kp-pop" style={verzoegert(700)} />
        </div>
      </div>
      <div className="absolute bottom-2 left-2 right-2 bg-green-50 border border-green-200 px-2 py-1 text-[8px] text-green-900 kp-rein"
           style={verzoegert(1100)}>
        <Check size={8} className="inline" /> Anzeige am 16.12.2026 an meier@rohbau.de
      </div>
    </div>
  ),

  // ── Ein Protokoll fortschreiben ───────────────────────────────────────────

  neuesProtokoll: () => (
    <div className="h-full">
      <Kopf>Protokolle · Projekt 427</Kopf>
      <Zeile>Baubesprechung Nr. 13 · 02.12.2026</Zeile>
      <Zeile>Baubesprechung Nr. 12 · 18.11.2026</Zeile>
      <div className="absolute top-2 right-2 kp-pop"><Knopf ring an>Neues Protokoll</Knopf></div>
      <div className="absolute inset-x-3 bottom-0 top-20 bg-white border border-gray-300 shadow-xl kp-hoch">
        <div className="px-2 py-1 border-b border-gray-200 text-[8px] font-semibold text-gray-800">
          Neues Protokoll
        </div>
        <div className="grid grid-cols-2 gap-1.5 p-2">
          <Feld label="Besprechungsart" wert="Baubesprechung" />
          <Feld label="Datum" wert="16.12.2026" />
        </div>
      </div>
    </div>
  ),

  vorgaenger: () => (
    <div className="h-full">
      <Kopf>Neues Protokoll</Kopf>
      <div className="p-2 space-y-1.5">
        <Feld breit label="Vorgänger" wert="Baubesprechung Nr. 13 · 02.12.2026" klasse="kp-auf" />
        <div className="bg-brand-50 border border-brand-200 px-2 py-1.5 text-[8px] text-brand-800 kp-rein"
             style={verzoegert(500)}>
          Wird Nr. 14 der Reihe. Offene Punkte aus Nr. 13 laufen mit.
        </div>
      </div>
      <div className="mx-2 mt-1 flex items-center gap-1 text-[8px] text-gray-500">
        <span className="px-1 py-0.5 border border-gray-300 bg-white">Nr. 12</span>
        <ChevronRight size={9} />
        <span className="px-1 py-0.5 border border-gray-300 bg-white">Nr. 13</span>
        <ChevronRight size={9} />
        <span className="px-1 py-0.5 border border-brand-600 bg-brand-600 text-white kp-pop"
              style={verzoegert(900)}>Nr. 14</span>
      </div>
    </div>
  ),

  uebernommen: () => (
    <div className="h-full">
      <Kopf>Baubesprechung Nr. 14 · Protokollpunkte</Kopf>
      <Zeile klasse="kp-rein"><span className="font-semibold">4.2</span> Sprinklerzentrale
        <span className="ml-auto text-[7px] text-gray-500">seit Nr. 11</span></Zeile>
      <Zeile klasse="kp-rein" stil={verzoegert(250)}><span className="font-semibold">5.1</span> Fassade Nord
        <span className="ml-auto text-[7px] text-gray-500">seit Nr. 13</span></Zeile>
      <Zeile klasse="kp-rein" stil={verzoegert(500)}><span className="font-semibold">6</span> Neuer Punkt heute</Zeile>
      <div className="mx-2 mt-2 bg-concrete border border-gray-300 px-2 py-1.5 text-[8px] text-gray-700 kp-rein"
           style={verzoegert(900)}>
        Was offen war, steht mit seiner Nummer wieder da. Erledigtes bleibt in Nr. 13 zurück.
      </div>
    </div>
  ),

  freimelden: () => (
    <div className="h-full">
      <Kopf>Punkt 4.2 löschen?</Kopf>
      <div className="p-2 space-y-1.5">
        <div className="bg-amber-50 border border-amber-200 px-2 py-1.5 text-[8px] text-amber-900 kp-auf">
          <div>Dieser Punkt läuft seit Nr. 11 mit (18.09.2026).</div>
          <div className="mt-0.5">2 Unterpunkte und 3 Aufgaben würden mitgelöscht.</div>
        </div>
        <div className="flex gap-1 pt-1">
          <Knopf ring an>Freimelden statt löschen</Knopf>
          <Knopf>Trotzdem löschen</Knopf>
        </div>
      </div>
      <div className="mx-2 mt-2 bg-white border border-gray-300 px-2 py-1 text-[8px] text-gray-400 kp-rein"
           style={verzoegert(1000)}>
        4.2 Sprinklerzentrale · freigemeldet
      </div>
    </div>
  ),

  gesamt: () => (
    <div className="h-full">
      <Kopf>Baubesprechung Nr. 14</Kopf>
      <div className="flex gap-1 px-2 py-1.5">
        <Knopf symbol={Printer}>Drucken</Knopf>
        <Knopf>Word</Knopf>
        <Knopf ring symbol={FileText}>Gesamtprotokoll</Knopf>
      </div>
      <div className="mx-2 mt-1 bg-white border border-gray-300 p-1.5 kp-auf" style={verzoegert(500)}>
        {['Nr. 11 · 18.09.2026', 'Nr. 12 · 18.11.2026', 'Nr. 13 · 02.12.2026', 'Nr. 14 · 16.12.2026']
          .map((z, i) => (
            <div key={z} className="text-[8px] text-gray-700 border-b border-gray-100 py-0.5 kp-rein"
                 style={verzoegert(600 + i * 150)}>{z}</div>
          ))}
      </div>
      <div className="mx-2 mt-1 text-[7px] text-gray-500">Die ganze Reihe von Beginn an in einer Druckansicht.</div>
    </div>
  ),

  // ── Ein fremdes Protokoll einbinden ───────────────────────────────────────

  ziehen: () => (
    <div className="h-full">
      <Kopf>Protokollpunkte</Kopf>
      <div className="flex gap-1 px-2 py-1.5">
        <Knopf>Mitschrift einlesen</Knopf>
        <Knopf ring>Fremdprotokoll</Knopf>
      </div>
      <div className="absolute inset-x-3 bottom-3 top-16 border-2 border-dashed border-brand-400 bg-brand-50/50
                      flex flex-col items-center justify-center gap-1 kp-auf">
        <FileText size={20} className="text-brand-500 kp-pop" style={verzoegert(500)} />
        <div className="text-[8px] text-brand-800">TGA-Protokoll_Nr12.pdf</div>
        <div className="text-[7px] text-gray-500">wird im Browser gelesen</div>
      </div>
    </div>
  ),

  kopf: () => (
    <div className="h-full">
      <Kopf>Fremdprotokoll einlesen</Kopf>
      <div className="grid grid-cols-2 gap-1.5 p-2">
        <Feld breit label="Bezeichnung" wert="TGA-Besprechung" klasse="kp-rein" />
        <Feld label="Nummer" wert="12" klasse="kp-rein" stil={verzoegert(250)} />
        <Feld label="Datum" wert="02.12.2026" klasse="kp-rein" stil={verzoegert(400)} />
        <Feld breit label="Verfasser" wert="Dipl.-Ing. A. Meyer" klasse="kp-rein" stil={verzoegert(550)} />
      </div>
      <div className="mx-2 bg-concrete border border-gray-300 px-2 py-1 text-[8px] text-gray-600 kp-rein"
           style={verzoegert(800)}>
        Aus dem Kopf des Dokuments übernommen, soweit es dort steht.
      </div>
    </div>
  ),

  erkennen: () => (
    <div className="h-full">
      <Kopf>Punkte erkennen</Kopf>
      <Zeile klasse="kp-rein">
        <input readOnly checked type="checkbox" className="w-2 h-2" />
        <span className="px-1 bg-concrete border border-gray-300 text-[7px]">4.2</span> Lüftungszentrale
      </Zeile>
      <Zeile klasse="kp-rein" stil={verzoegert(220)}>
        <input readOnly checked type="checkbox" className="w-2 h-2" />
        <span className="px-1 bg-concrete border border-gray-300 text-[7px]">4.3</span> Kanalführung UG
      </Zeile>
      <Zeile klasse="kp-rein" stil={verzoegert(440)} grau>
        <input readOnly type="checkbox" className="w-2 h-2" />
        <span className="px-1 bg-concrete border border-gray-300 text-[7px]">5.1</span> Termine
      </Zeile>
      <Zeile klasse="kp-rein" stil={verzoegert(660)}>
        <input readOnly checked type="checkbox" className="w-2 h-2" />
        <span className="px-1 bg-amber-100 border border-amber-300 text-[7px]">ohne Nr.</span> Brandschotts
      </Zeile>
      <div className="absolute bottom-2 right-2 kp-pop" style={verzoegert(900)}><Knopf an>Übernehmen</Knopf></div>
    </div>
  ),

  abschnitt: () => (
    <div className="h-full">
      <Kopf>Baubesprechung Nr. 14</Kopf>
      <Zeile><span className="font-semibold">1</span> Rohbau Nordseite</Zeile>
      <div className="mx-1 mt-1 bg-concrete border border-gray-300 kp-auf">
        <div className="px-2 py-1 flex items-center gap-1 border-b border-gray-300">
          <span className="px-1 bg-gray-700 text-white text-[7px]">Fremdprotokoll</span>
          <span className="text-[8px] text-gray-800">TGA-Besprechung Nr. 12</span>
        </div>
        <div className="px-2 py-1 text-[7px] text-gray-600 italic border-b border-gray-200">
          Wiedergabe des Protokolls eines Dritten, keine Übernahme in die eigene Verantwortung
        </div>
        <Zeile klasse="kp-rein" stil={verzoegert(500)}>
          <span className="font-semibold">2.1</span>
          <span className="px-1 bg-white border border-gray-300 text-[7px]">4.2</span> Lüftungszentrale
        </Zeile>
        <Zeile klasse="kp-rein" stil={verzoegert(700)}>
          <span className="font-semibold">2.2</span>
          <span className="px-1 bg-white border border-gray-300 text-[7px]">4.3</span> Kanalführung UG
        </Zeile>
      </div>
    </div>
  ),

  uebernehmenPunkt: () => (
    <div className="h-full">
      <Kopf>Fremdprotokoll · TGA Nr. 12</Kopf>
      <div className="mx-1 mt-1 bg-concrete border border-gray-300">
        <Zeile>
          <span className="px-1 bg-white border border-gray-300 text-[7px]">4.2</span> Lüftungszentrale
          <span className="ml-auto flex gap-1">
            <Knopf ring>als Punkt</Knopf><Knopf>als Maßnahme</Knopf>
          </span>
        </Zeile>
        <Zeile grau>
          <span className="px-1 bg-white border border-gray-300 text-[7px]">4.3</span> Kanalführung UG
          <span className="ml-auto text-green-700 flex items-center gap-0.5 kp-pop" style={verzoegert(600)}>
            <Check size={8} /> übernommen
          </span>
        </Zeile>
      </div>
      <div className="mx-2 mt-2 bg-white border border-gray-300 px-2 py-1.5 kp-auf" style={verzoegert(900)}>
        <div className="text-[8px] text-gray-800">3 Kanalführung UG</div>
        <div className="text-[7px] text-gray-500 mt-0.5">
          Quelle: Protokoll der TGA-Besprechung, Nr. 12 vom 02.12.2026, Pkt. 4.3
        </div>
      </div>
    </div>
  ),

  reihe: () => (
    <div className="h-full">
      <Kopf>Einhängen</Kopf>
      <div className="px-2 py-1.5 flex gap-1">
        <Knopf>Als neues Fremdprotokoll</Knopf>
        <Knopf an ring>Als Folgeausgabe von …</Knopf>
      </div>
      <div className="mx-1 mt-1 bg-concrete border border-gray-300 text-[8px]">
        <Zeile><span className="font-semibold">2</span>
          <span className="px-1 bg-gray-700 text-white text-[7px]">Fremdprotokoll</span> TGA-Besprechung</Zeile>
        <Zeile><span className="pl-2 font-semibold">2.1</span>
          <span className="px-1 bg-white border border-gray-300 text-[7px]">Ausgabe</span> Nr. 12 vom 02.12.2026</Zeile>
        <Zeile grau><span className="pl-4">2.1.1</span>
          <span className="px-1 bg-white border border-gray-300 text-[7px]">4.2</span> Lüftungszentrale</Zeile>
        <Zeile klasse="kp-rein" stil={verzoegert(700)}><span className="pl-2 font-semibold">2.2</span>
          <span className="px-1 bg-white border border-gray-300 text-[7px]">Ausgabe</span> Nr. 13 vom 09.12.2026</Zeile>
        <Zeile grau klasse="kp-rein" stil={verzoegert(950)}><span className="pl-4">2.2.1</span>
          <span className="px-1 bg-white border border-gray-300 text-[7px]">3.1</span> Heizkreisverteiler</Zeile>
      </div>
    </div>
  ),

  auge: () => (
    <div className="h-full">
      <Kopf>Baubesprechung Nr. 14</Kopf>
      <div className="mx-1 mt-1 bg-concrete border border-gray-300">
        <div className="px-2 py-1 flex items-center gap-1">
          <span className="px-1 bg-gray-700 text-white text-[7px]">Fremdprotokoll</span>
          <span className="text-[8px] text-gray-800">TGA-Besprechung</span>
          <span className="ml-auto"><Knopf ring symbol={Eye}>{''}</Knopf></span>
        </div>
        <div className="px-2 pb-1 kp-rein" style={verzoegert(600)}>
          <span className="px-1 bg-amber-100 border border-amber-300 text-[7px] text-amber-900">Nicht im Ausdruck</span>
        </div>
      </div>
      <div className="mx-2 mt-2 bg-white border border-gray-300 p-1.5 kp-auf" style={verzoegert(900)}>
        <div className="text-[7px] text-gray-500 mb-1">Im PDF steht dann:</div>
        <div className="text-[8px] text-gray-700">1 Rohbau Nordseite</div>
        <div className="text-[8px] text-gray-700">3 Heizkreisverteiler</div>
        <div className="text-[7px] text-gray-500">Quelle: TGA-Besprechung Nr. 13, Pkt. 3.1</div>
      </div>
    </div>
  ),
}

/** Ein Marker auf dem Planblatt. */
function Marker({ x, y, farbe, nr, ms }) {
  return (
    <span className="absolute flex flex-col items-center kp-pop" style={{ left: x, top: y, animationDelay: `${ms}ms` }}>
      <span className={`w-3 h-3 ${farbe} text-white text-[6px] flex items-center justify-center`}>●</span>
      <span className="text-[6px] text-gray-700 mt-0.5">{nr}</span>
    </span>
  )
}
