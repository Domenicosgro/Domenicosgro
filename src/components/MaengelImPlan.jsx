// ── „Mängel im Plan" – Übersicht am Ende des Protokolls ─────────────────────
//
// Nur für den DRUCK. Am Bildschirm hat das Protokoll die Mängelverwaltung
// nebenan; auf Papier hat der Leser nur dieses Blatt.
//
// Die Bilder entstehen im Browser (Canvas) und stehen als data:-URL im DOM.
// Das ist nicht nur bequem: Das PDF wird serverseitig von einem Chrome ohne
// Sitzung gerendert. Eine Bildadresse mit Anmeldung bliebe dort leer.
import React from 'react'
import { PIN_FARBE } from '../planAusschnitt'

/**
 * Rein darstellend. Die Bilder kommen fertig aus `useProtokollPlanbilder`,
 * damit das Erzeugen eine Stelle hat und der Druck darauf warten kann.
 *
 * @param {Array} blaetter  [{ planId, seite, titel, bild, pins }]
 */
export default function MaengelImPlan({ blaetter = [] }) {
  if (blaetter.length === 0) return null

  const ausMangel = blaetter.some(b => b.pins.some(p => p.quelle === 'mangel'))

  return (
    <div className="hidden print:block py-4">
      {blaetter.map((b, i) => (
        // Ein Plan gehört auf EINE Seite. Lieber eine neue Seite anfangen als
        // den Plan in der Mitte durchschneiden.
        <div key={`${b.planId}-${b.seite}`}
             style={{ pageBreakBefore: i === 0 ? 'auto' : 'always', marginBottom: '6mm' }}>
          {/* Nur Überschrift und PLAN sind unteilbar. Die Liste darunter darf
              umbrechen – sonst würde ein Blatt mit dreißig Pins die Regel
              sprengen und Chrome schnitte doch mitten durch den Plan. */}
          <div style={{ pageBreakInside: 'avoid', breakInside: 'avoid' }}>
          <h2 style={{ fontSize: '11pt', fontWeight: 'bold', borderBottom: '0.5pt solid #000',
                       paddingBottom: '2mm', marginBottom: '3mm', fontFamily: 'Arial, sans-serif' }}>
            Mängel im Plan
            <span style={{ fontWeight: 'normal', fontSize: '9pt', color: '#555' }}>
              {' – '}{b.titel}{b.seite > 1 ? `, Seite ${b.seite}` : ''}
            </span>
          </h2>

          <img src={b.bild} alt={b.titel}
               style={{ display: 'block', maxWidth: '100%', maxHeight: '195mm',
                        width: 'auto', height: 'auto', border: '0.5pt solid #ccc' }} />
          </div>

          <table style={{ width: '100%', fontSize: '8.5pt', fontFamily: 'Arial, sans-serif',
                          borderCollapse: 'collapse', marginTop: '3mm' }}>
            <tbody>
              {b.pins.map(p => (
                <tr key={p.id} style={{ pageBreakInside: 'avoid', breakInside: 'avoid' }}>
                  <td style={{ padding: '1mm 2mm 1mm 0', width: '14mm', verticalAlign: 'top',
                               fontWeight: 'bold', color: PIN_FARBE[p.status] || PIN_FARBE.offen }}>
                    {p.nummer}
                  </td>
                  <td style={{ padding: '1mm 2mm 1mm 0', width: '20mm', verticalAlign: 'top', color: '#555' }}>
                    {p.massnahme !== '' ? `Maßnahme ${p.massnahme}` : ''}
                  </td>
                  <td style={{ padding: '1mm 0', verticalAlign: 'top' }}>{p.text}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}

      {ausMangel && (
        <p style={{ fontSize: '7.5pt', color: '#555', marginTop: '2mm', fontFamily: 'Arial, sans-serif' }}>
          Die Lage einzelner Punkte wurde der Mängelverwaltung entnommen und gibt deren heutigen Stand wieder.
        </p>
      )}
    </div>
  )
}
