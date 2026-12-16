import React, { useEffect, useMemo, useState } from 'react'
import {
  X, Smartphone, Printer, Play, Pause, ChevronRight, Share, MoreVertical,
  Plus, HardHat, Wifi, KeyRound, AlertTriangle, Check,
} from 'lucide-react'
import QRCode from 'qrcode'
import brand from '../brand'
import {
  SYSTEME, schritteFuer, VORAUSSETZUNGEN, ERSTE_SCHRITTE, WENN_ES_KLEMMT,
  druckeHandyAnleitung,
} from '../handyAnleitung'

// ── Die App aufs Handy holen ─────────────────────────────────────────────────
//
// Eine Anleitung, die zeigt statt beschreibt: neben den Schritten läuft ein
// Handy mit, auf dem genau das passiert, was im Text steht. Das Teilen-Blatt
// fährt herein, das Menü klappt auf, das Symbol poppt auf den Startbildschirm.
//
// Warum gezeichnet und nicht als Aufnahme: Die Menüs von iOS und Android
// ändern sich mit jeder Fassung, und ein Video veraltet still. Ein Schema
// zeigt, WO man tippen muss, und bleibt richtig, auch wenn der Eintrag eines
// Tages anders heißt – der Text daneben sagt ohnehin beide Namen.
//
// Die Schritte selbst stehen in src/handyAnleitung.js, damit die bewegte
// Darstellung und das Blatt zum Ausdrucken nie auseinanderlaufen.

const DAUER = 4200

function erkanntesSystem() {
  if (typeof navigator === 'undefined') return 'ios'
  return /iphone|ipad|ipod/i.test(navigator.userAgent) ? 'ios'
       : /android/i.test(navigator.userAgent) ? 'android'
       : 'ios'
}

/**
 * Die Huelle fuer den Dialog. Derselbe Inhalt steht in der Lernplattform
 * ohne Dialog – deshalb liegt er in AnleitungInhalt und nicht hier.
 */
export default function HandyAnleitung({ onClose, ziel = 'baustelle' }) {
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-black/50 p-4 overflow-y-auto" onClick={onClose}>
      <div className="bg-white w-full max-w-4xl border border-gray-200 shadow-2xl my-4" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <Smartphone size={16} className="text-brand-600" />
            {(ziel === 'baustelle' ? brand.appNameSite : brand.appName)} aufs Handy
          </h3>
          <button className="btn-ghost p-1" onClick={onClose}><X size={16} /></button>
        </div>
        <AnleitungInhalt ziel={ziel} />
      </div>
    </div>
  )
}

/** Der Inhalt selbst – im Dialog und in der Lernplattform derselbe. */
export function AnleitungInhalt({ ziel = 'baustelle' }) {
  const [system,  setSystem]  = useState(erkanntesSystem)
  const [schritt, setSchritt] = useState(0)
  const [laeuft,  setLaeuft]  = useState(true)
  const [qrUrl,   setQrUrl]   = useState(null)

  const url = useMemo(() => (typeof window === 'undefined' ? ''
    : ziel === 'baustelle' ? `${window.location.origin}/baustelle` : window.location.origin), [ziel])
  const appName = ziel === 'baustelle' ? brand.appNameSite : brand.appName
  const schritte = useMemo(() => schritteFuer(system), [system])

  useEffect(() => {
    if (!url) return
    QRCode.toDataURL(url, { width: 320, margin: 2, color: { dark: '#000040', light: '#ffffff' } })
      .then(setQrUrl).catch(() => setQrUrl(null))
  }, [url])

  useEffect(() => { setSchritt(0) }, [system])

  useEffect(() => {
    if (!laeuft) return
    const t = setTimeout(() => setSchritt(s => (s + 1) % schritte.length), DAUER)
    return () => clearTimeout(t)
  }, [laeuft, schritt, schritte.length])

  const jetzt = schritte[schritt] || schritte[0]

  return (
    <div className="p-5 space-y-5">
      <div className="flex justify-end -mb-2">
        <button
          className="btn btn-secondary px-3 py-1.5 text-xs"
          onClick={() => druckeHandyAnleitung({ url, qrDataUrl: qrUrl, appName, betreiber: brand.nameLong })}>
          <Printer size={14} /> Als Blatt drucken
        </button>
      </div>

          {/* Vorher */}
          <div className="bg-amber-50 border border-amber-200 p-3 space-y-2">
            {VORAUSSETZUNGEN.map((v, i) => (
              <div key={v.titel} className="flex items-start gap-2 text-sm">
                {i === 0 ? <Wifi size={15} className="text-amber-700 flex-shrink-0 mt-0.5" />
                         : <KeyRound size={15} className="text-amber-700 flex-shrink-0 mt-0.5" />}
                <span><strong className="text-amber-900">{v.titel}.</strong>{' '}
                  <span className="text-amber-800">{v.text}</span></span>
              </div>
            ))}
          </div>

          {/* Systemwahl */}
          <div className="grid grid-cols-2 gap-1 max-w-xs">
            {SYSTEME.map(s => (
              <button
                key={s.id}
                onClick={() => setSystem(s.id)}
                className={`text-xs px-2 py-2 border ${system === s.id
                  ? 'bg-brand-600 text-white border-brand-600'
                  : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'}`}
              >{s.label} <span className="opacity-70">({s.browser})</span></button>
            ))}
          </div>

          <div className="grid md:grid-cols-[250px_1fr] gap-6 items-start">

            {/* Das mitlaufende Handy */}
            <div>
              <Telefon bild={jetzt.bild} system={system} qrUrl={qrUrl} schluessel={`${system}-${schritt}`} />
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

              <div className="text-xs text-gray-500 pt-1 font-mono break-all">{url}</div>
            </div>
          </div>

          {/* Danach */}
          <div className="grid md:grid-cols-2 gap-5 pt-1 border-t border-gray-200">
            <div className="pt-4">
              <h4 className="text-sm font-semibold text-gray-900 mb-2">Nach dem ersten Start</h4>
              <ul className="space-y-2">
                {ERSTE_SCHRITTE.map(x => (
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
                {WENN_ES_KLEMMT.map(x => (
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

// ── Das gezeichnete Handy ────────────────────────────────────────────────────

function Telefon({ bild, system, qrUrl, schluessel }) {
  return (
    <div className="w-[250px] mx-auto">
      <div className="bg-night p-[9px] pb-[14px] shadow-xl">
        <div className="relative w-full h-[460px] bg-white overflow-hidden">
          {/* Der Schirm wird beim Schrittwechsel neu gebaut – nur so laufen
              die Bewegungen jedes Mal wieder an. */}
          <div key={schluessel} className="absolute inset-0">
            {bild === 'qr'         && <SchirmQr qrUrl={qrUrl} />}
            {bild === 'anmelden'   && <SchirmAnmelden />}
            {bild === 'teilen'     && <SchirmTeilen system={system} />}
            {bild === 'menue'      && <SchirmMenue system={system} />}
            {bild === 'startseite' && <SchirmStart />}
          </div>
        </div>
        <div className="h-1 w-20 bg-white/30 mx-auto mt-2" />
      </div>
    </div>
  )
}

/** Kamerasucher mit dem QR-Code und dem Hinweis, der oben einfährt. */
function SchirmQr({ qrUrl }) {
  return (
    <div className="absolute inset-0 bg-gray-900 flex items-center justify-center">
      <div className="absolute inset-6 border-2 border-white/25" />
      {qrUrl
        ? <img src={qrUrl} alt="" className="w-24 h-24" />
        : <div className="w-24 h-24 bg-white" />}
      <div className="kp-rein absolute top-4 left-4 right-4 bg-white px-3 py-2 flex items-center gap-2 shadow">
        <span className="w-6 h-6 bg-night flex items-center justify-center flex-shrink-0">
          <HardHat size={13} className="text-sky" />
        </span>
        <span className="text-[10px] text-gray-700 leading-tight min-w-0">
          <span className="block font-medium">Website öffnen</span>
          <span className="block text-gray-400 truncate">Protokolltool</span>
        </span>
        <ChevronRight size={13} className="text-gray-400 ml-auto flex-shrink-0" />
      </div>
    </div>
  )
}

/** Die Anmeldung, schematisch. */
function SchirmAnmelden() {
  return (
    <div className="absolute inset-0 bg-light flex flex-col">
      <div className="bg-night text-light px-3 py-2 flex items-center gap-2">
        <HardHat size={13} className="text-sky" />
        <span className="text-[10px] font-semibold">Baustelle</span>
      </div>
      <div className="flex-1 flex flex-col justify-center px-6 gap-3">
        <div className="kp-rein space-y-1">
          <div className="h-1.5 w-12 bg-gray-300" />
          <div className="h-7 bg-white border border-gray-300" />
        </div>
        <div className="kp-rein space-y-1" style={{ animationDelay: '.1s' }}>
          <div className="h-1.5 w-16 bg-gray-300" />
          <div className="h-7 bg-white border border-gray-300" />
        </div>
        <div className="kp-rein h-8 bg-brand-600 flex items-center justify-center"
             style={{ animationDelay: '.2s' }}>
          <span className="text-[10px] text-white font-medium">Anmelden</span>
        </div>
      </div>
    </div>
  )
}

/** Die Leisten des Browsers – dieselben in Schritt 3 und 4. */
function ChromeLeiste({ hervor = false }) {
  return (
    <div className="bg-gray-100 border-b border-gray-300 px-2 py-1.5 flex items-center gap-2">
      <div className="h-3 flex-1 bg-white border border-gray-300" />
      <span className="relative flex items-center justify-center w-5 h-5">
        {hervor && <span className="absolute inline-flex w-5 h-5 bg-sky opacity-75 animate-ping" />}
        <MoreVertical size={13} className="relative text-gray-700" />
      </span>
    </div>
  )
}

function SafariLeiste({ hervor = false }) {
  return (
    <div className="bg-gray-100 border-t border-gray-300 px-4 py-2 flex items-center justify-between">
      <div className="w-3 h-3 bg-gray-300" />
      <span className="relative flex items-center justify-center w-6 h-6">
        {hervor && <span className="absolute inline-flex w-6 h-6 bg-sky opacity-75 animate-ping" />}
        <Share size={14} className="relative text-brand-600" />
      </span>
      <div className="w-3 h-3 bg-gray-300" />
      <div className="w-3 h-3 bg-gray-300" />
    </div>
  )
}

/**
 * Der Browser mit der geöffneten App. Schritt 3 und 4 zeigen denselben
 * Schirm – erst der Knopf, dann das, was er öffnet. Zwei verschiedene Bilder
 * hintereinander würden den Zusammenhang zerreißen.
 */
function Browserschirm({ system, hervor = null, children = null }) {
  return (
    <div className="absolute inset-0 bg-light flex flex-col">
      {system === 'android' && <ChromeLeiste hervor={hervor === 'knopf'} />}
      <AppInhalt gedaempft={!!children} />
      {system === 'ios' && <SafariLeiste hervor={hervor === 'knopf'} />}
      {children}
    </div>
  )
}

/** Die App im Browser – mit dem Knopf, auf den getippt wird. */
function SchirmTeilen({ system }) {
  return <Browserschirm system={system} hervor="knopf" />
}

/** Das Blatt beziehungsweise das Menü, mit dem Eintrag, um den es geht. */
function SchirmMenue({ system }) {
  const eintrag = system === 'ios' ? 'Zum Home-Bildschirm' : 'App installieren'
  const weitere = system === 'ios'
    ? ['Kopieren', 'Zu Favoriten', 'Auf Leseliste', 'Lesezeichen']
    : ['Neuer Tab', 'Lesezeichen', 'Verlauf', 'Teilen']

  const Zeile = ({ text }) => (
    <div className="px-3 py-2 text-[10px] text-gray-500 border-b border-gray-100">{text}</div>
  )
  const Treffer = () => (
    <div className="px-3 py-2 flex items-center justify-between bg-sky/25 border-y border-sky">
      <span className="text-[10px] font-semibold text-brand-700">{eintrag}</span>
      <Plus size={12} className="text-brand-700" />
    </div>
  )

  return (
    <Browserschirm system={system}>
      <div className="absolute inset-0 bg-black/25" />
      {system === 'ios' ? (
        <div className="kp-hoch absolute bottom-0 left-0 right-0 bg-white border-t border-gray-300">
          <div className="h-1 w-10 bg-gray-300 mx-auto my-2" />
          {weitere.slice(0, 2).map(t => <Zeile key={t} text={t} />)}
          <Treffer />
          {weitere.slice(2).map(t => <Zeile key={t} text={t} />)}
        </div>
      ) : (
        <div className="kp-auf absolute top-9 right-2 w-40 bg-white border border-gray-300 shadow-lg origin-top-right">
          {weitere.slice(0, 2).map(t => <Zeile key={t} text={t} />)}
          <Treffer />
          {weitere.slice(2).map(t => <Zeile key={t} text={t} />)}
        </div>
      )}
    </Browserschirm>
  )
}

/** Der Home-Bildschirm, auf dem das Symbol auftaucht. */
function SchirmStart() {
  return (
    <div className="absolute inset-0 bg-gradient-to-b from-brand-100 to-light p-4">
      <div className="grid grid-cols-4 gap-3">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="aspect-square bg-white/60 border border-white" />
        ))}
        {/* Die Beschriftung hängt an der Kachel, nicht unter dem Raster –
            sonst rutscht sie bei anderer Breite neben das falsche Symbol. */}
        <div className="kp-pop relative aspect-square bg-night flex items-center justify-center">
          <HardHat size={18} className="text-sky" />
          <span className="absolute -bottom-4 left-0 right-0 text-[8px] text-center text-brand-700 font-medium">
            Baustelle
          </span>
        </div>
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="aspect-square bg-white/60 border border-white" />
        ))}
      </div>
    </div>
  )
}

/** Immer dasselbe Schema der App, damit man sieht: hier ist man schon drin. */
function AppInhalt({ gedaempft = false }) {
  return (
    <div className={`flex-1 flex flex-col ${gedaempft ? 'opacity-70' : ''}`}>
      <div className="bg-night text-light px-3 py-2 flex items-center gap-2">
        <HardHat size={13} className="text-sky" />
        <span className="text-[10px] font-semibold">Baustelle</span>
      </div>
      <div className="p-3 space-y-2">
        <div className="h-2 w-24 bg-gray-300" />
        <div className="h-7 bg-brand-600" />
        <div className="border border-gray-200 bg-white p-2 space-y-1">
          <div className="h-1.5 w-20 bg-gray-300" />
          <div className="h-1.5 w-28 bg-gray-200" />
        </div>
        <div className="border border-gray-200 bg-white p-2 space-y-1">
          <div className="h-1.5 w-16 bg-gray-300" />
          <div className="h-1.5 w-24 bg-gray-200" />
        </div>
      </div>
    </div>
  )
}
