import React, { useState } from 'react'
import { X, Plus, User, Calendar, Check } from 'lucide-react'
import ContactAutocomplete from './ContactAutocomplete'
import { zustaendigeAus, spiegel, istUeberfaelligFuer, zeilenFuerDruck } from '../zustaendige'

// ── Zuständige mit je eigener Frist ──────────────────────────────────────────
//
// Je Person eine Zeile: Name, Frist, und -- sobald es mehr als eine ist --
// ein Haken zum Abhaken.
//
// **Mit einer Person sieht es aus wie vorher**, ein Name und ein Datum. Das
// ist Absicht: Die allermeisten Maßnahmen haben genau einen Zuständigen, und
// die sollen durch eine Erweiterung nicht umständlicher werden. Den Haken je
// Person gibt es erst ab zwei -- bei einer einzigen stünde er neben dem
// Zustand der Maßnahme und sagte dasselbe zweimal.
//
// Ist noch niemand eingetragen, steht hier dasselbe wie früher: ein Feld für
// den Namen und eines für die Frist. Eine Maßnahme darf eine Frist haben,
// ohne dass schon feststeht, wer sie hält; die Frist wandert dann zu dem
// ersten, der eingetragen wird.

const heuteIso = () => new Date().toISOString().slice(0, 10)

export default function ZustaendigeFeld({
  item,
  onPatch,
  quellen = null,
  contacts = [],
  extraOptions = [],
  preferredLabel,
  disabled = false,
  klein = false,
}) {
  const liste = zustaendigeAus(item)
  const [entwurf, setEntwurf] = useState('')
  const [offen, setOffen] = useState(false)

  const feldKlasse = klein ? 'input py-0.5 text-xs w-36' : 'input py-0.5 text-xs w-40'
  const setzen = (neu) => onPatch(spiegel(neu))

  const hinzu = (name) => {
    const n = String(name || '').trim()
    if (!n) return
    if (liste.some(z => z.name.toLowerCase() === n.toLowerCase())) { setEntwurf(''); return }
    // Die erste Person erbt eine Frist, die schon an der Maßnahme stand.
    const frist = liste.length === 0 ? String(item?.deadline || '').trim() : ''
    setzen([...liste, { name: n, frist, erledigtAm: '' }])
    setEntwurf('')
    setOffen(false)
  }

  const weg      = (i) => setzen(liste.filter((_, k) => k !== i))
  const fristSetzen = (i, wert) =>
    setzen(liste.map((z, k) => k === i ? { ...z, frist: wert } : z))
  const hakenUmschalten = (i) =>
    setzen(liste.map((z, k) => k === i ? { ...z, erledigtAm: z.erledigtAm ? '' : heuteIso() } : z))

  const mehrere = liste.length > 1

  // Im Ausdruck stehen Felder schlecht: ein Eingabefeld druckt als Kasten, und
  // ein <input type="date"> zeigt je nach Browser gar kein Datum. Gedruckt wird
  // deshalb schlichter Text -- je Person eine Zeile mit ihrer Frist.
  const druckZeilen = zeilenFuerDruck(item, (d) => d.split('-').reverse().join('.'))
  const gemeinsam = new Set(liste.map(z => z.frist)).size === 1 && liste.length > 1
    ? (liste[0].frist ? liste[0].frist.split('-').reverse().join('.') : '')
    : ''

  return (
    <>
    <div className="hidden print:block text-xs" style={{ lineHeight: 1.5 }}>
      {druckZeilen.length === 0
        ? <span>Zuständig: –{item?.deadline ? ` · Frist: ${String(item.deadline).split('-').reverse().join('.')}` : ''}</span>
        : druckZeilen.map((z, i) => (
            <span key={`d-${i}`} className="block">
              {i === 0 ? 'Zuständig: ' : ''}{z.name}{z.erledigt ? ' ✓' : ''}
              {z.frist ? ` · Frist: ${z.frist}` : ''}
              {i === 0 && gemeinsam ? ` · Frist: ${gemeinsam}` : ''}
            </span>
          ))}
    </div>

    <div className="flex flex-col gap-1 print:hidden">
      {liste.map((z, i) => {
        const spaet = istUeberfaelligFuer(item, z.name)
        return (
          <div key={`${z.name}-${i}`} className="flex items-center gap-1.5 flex-wrap">
            <User size={12} className="text-gray-400 flex-shrink-0" />
            <span className={`inline-flex items-center gap-1 text-xs px-1.5 py-0.5 border max-w-[12rem] ${
              z.erledigtAm
                ? 'bg-green-50 border-green-200 text-green-800 line-through'
                : 'bg-brand-50 border-brand-100 text-brand-800'}`}>
              <span className="truncate">{z.name}</span>
              {!disabled && (
                <button className="text-brand-400 hover:text-red-500 flex-shrink-0"
                        onClick={() => weg(i)} title={`${z.name} entfernen`}>
                  <X size={10} />
                </button>
              )}
            </span>

            <Calendar size={12} className={`flex-shrink-0 ${spaet ? 'text-red-500' : 'text-gray-400'}`} />
            <input
              type="date"
              title={`Frist für ${z.name}`}
              className={`input py-0.5 text-xs w-32 ${spaet ? 'text-red-600 font-semibold border-red-400' : ''} ${
                z.erledigtAm ? 'text-gray-400' : ''}`}
              value={z.frist || ''}
              disabled={disabled}
              onChange={e => fristSetzen(i, e.target.value)} />

            {mehrere && !disabled && (
              <button
                onClick={() => hakenUmschalten(i)}
                title={z.erledigtAm ? `Haken zurücknehmen (abgehakt am ${z.erledigtAm})` : `${z.name} hat geliefert`}
                className={`inline-flex items-center gap-1 text-xs px-1.5 py-0.5 border ${
                  z.erledigtAm
                    ? 'bg-green-100 border-green-300 text-green-800'
                    : 'bg-white border-gray-200 text-gray-400 hover:border-green-300 hover:text-green-700'}`}>
                <Check size={11} /> {z.erledigtAm ? 'erledigt' : 'offen'}
              </button>
            )}

            {spaet && <span className="text-xs text-red-600 font-medium">überfällig</span>}
          </div>
        )
      })}

      {/* Niemand eingetragen: Name und Frist wie bisher nebeneinander. */}
      {liste.length === 0 ? (
        <div className="flex items-center gap-1.5 flex-wrap">
          <User size={12} className="text-gray-400 flex-shrink-0" />
          <ContactAutocomplete
            className={feldKlasse}
            placeholder="Zuständig…"
            title="Namen wählen oder eintippen; Enter übernimmt ihn. Mehrere sind möglich, jeder mit eigener Frist."
            value={entwurf}
            onChange={setEntwurf}
            onPick={(label) => hinzu(label)}
            onSubmit={(text) => hinzu(text)}
            quellen={quellen}
            contacts={contacts}
            extraOptions={extraOptions}
            preferredLabel={preferredLabel}
            disabled={disabled} />
          <Calendar size={12} className="text-gray-400 flex-shrink-0" />
          <input
            type="date"
            title="Frist"
            className="input py-0.5 text-xs w-32"
            value={item?.deadline || ''}
            disabled={disabled}
            onChange={e => onPatch({ deadline: e.target.value })} />
        </div>
      ) : !disabled && (
        offen ? (
          <div className="flex items-center gap-1.5">
            <Plus size={12} className="text-gray-400 flex-shrink-0" />
            <ContactAutocomplete
              className={feldKlasse}
              placeholder="weitere Person…"
              title="Weitere zuständige Person mit eigener Frist"
              value={entwurf}
              onChange={setEntwurf}
              onPick={(label) => hinzu(label)}
              onSubmit={(text) => hinzu(text)}
              quellen={quellen}
              contacts={contacts}
              extraOptions={extraOptions}
              preferredLabel={preferredLabel} />
            <button className="btn-ghost p-0.5 text-gray-400 hover:text-gray-600"
                    onClick={() => { setOffen(false); setEntwurf('') }} title="Abbrechen">
              <X size={12} />
            </button>
          </div>
        ) : (
          <button
            className="self-start inline-flex items-center gap-1 text-xs text-gray-400 hover:text-brand-600"
            onClick={() => setOffen(true)}
            title="Weitere zuständige Person mit eigener Frist">
            <Plus size={11} /> weitere Person
          </button>
        )
      )}
    </div>
    </>
  )
}
