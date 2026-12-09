/**
 * Prüft, dass jede Maßnahme ihren Protokollpunkt behält (src/utils.js).
 *
 * Hintergrund: Eine Maßnahme, die in einem Punkt entsteht, trägt dessen ID.
 * Wird sie in ein Folgeprotokoll übernommen, wird der Punkt dabei kopiert und
 * bekommt eine **neue** ID — die Maßnahme zeigte danach ins Leere, und
 * ausgerechnet im Folgeprotokoll war nicht mehr zu sehen, wozu sie gehört.
 * Offene Maßnahmen laufen von Sitzung zu Sitzung mit, der Fall ist also der
 * Normalfall, nicht die Ausnahme.
 *
 * Geprüft wird deshalb vor allem der übernommene Fall — und das, was NICHT
 * passieren darf: ein erfundener Bezug, wenn es keinen gibt.
 *
 * Aufruf:  npm run pruefe:punktbezug
 */
import { punktZuMassnahme, punktLabel } from '../src/utils.js'

let fehler = 0
const pruefe = (name, ok, extra = '') => {
  console.log((ok ? '  ok   ' : '  FEHL ') + name + (ok ? '' : '  -> ' + extra))
  if (!ok) fehler++
}

// ── Sitzung 1 ───────────────────────────────────────────────────────────────
const punkt1 = { id: 'p-alt', no: '4.2', topic: 'Sprinklerzentrale' }
const mass1  = { id: 'm1', description: 'Verlegung prüfen', protocolItemId: 'p-alt' }

console.log('\nIm Protokoll, in dem die Maßnahme entstand')
{
  pruefe('der Punkt wird gefunden',
         punktZuMassnahme(mass1, [punkt1])?.id === 'p-alt')
  pruefe('die Beschriftung stimmt',
         punktLabel(mass1, [punkt1]) === 'Pkt. 4.2 – Sprinklerzentrale',
         JSON.stringify(punktLabel(mass1, [punkt1])))
}

// ── Sitzung 2: Punkt und Maßnahme wurden übernommen ────────────────────────
console.log('\nNach dem Übernehmen in die Folgesitzung')
{
  // So kopiert carryProtocolItems: neue ID, carriedFromId zeigt auf die alte.
  const punkt2 = { ...punkt1, id: 'p-neu', carriedFromId: 'p-alt' }

  // a) Altdaten: die Maßnahme zeigt noch auf die alte ID
  const alt = { ...mass1, id: 'm2', carriedFromId: 'm1', protocolItemId: 'p-alt' }
  pruefe('alte Verknüpfung findet den kopierten Punkt',
         punktZuMassnahme(alt, [punkt2])?.id === 'p-neu',
         JSON.stringify(punktZuMassnahme(alt, [punkt2])))
  pruefe('und zeigt dieselbe Beschriftung wie vorher',
         punktLabel(alt, [punkt2]) === 'Pkt. 4.2 – Sprinklerzentrale')

  // b) Neu übernommen: der Verweis wurde beim Übernehmen mitgezogen
  const neu = { ...mass1, id: 'm3', carriedFromId: 'm1', protocolItemId: 'p-neu' }
  pruefe('mitgezogene Verknüpfung findet ihn direkt',
         punktZuMassnahme(neu, [punkt2])?.id === 'p-neu')

  // c) Über zwei Sitzungen hinweg
  const punkt3 = { ...punkt2, id: 'p-neu2', carriedFromId: 'p-neu' }
  pruefe('und auch eine Sitzung weiter',
         punktZuMassnahme({ ...neu, protocolItemId: 'p-neu' }, [punkt3])?.id === 'p-neu2')

  // Der direkte Treffer hat Vorrang vor dem abgeleiteten.
  pruefe('ein direkter Treffer geht vor',
         punktZuMassnahme({ protocolItemId: 'p-alt' },
                          [punkt2, { id: 'p-alt', no: '9', topic: 'Alt' }])?.no === '9')
}

// ── Was es NICHT geben darf ────────────────────────────────────────────────
console.log('\nKein erfundener Bezug')
{
  pruefe('ohne Verknüpfung keine Beschriftung',
         punktLabel({ description: 'frei angelegt' }, [punkt1]) === '')
  pruefe('ins Leere zeigende Verknüpfung ergibt nichts',
         punktLabel({ protocolItemId: 'gibt-es-nicht' }, [punkt1]) === '',
         JSON.stringify(punktLabel({ protocolItemId: 'gibt-es-nicht' }, [punkt1])))
  pruefe('ohne Punkte im Protokoll nichts',
         punktLabel(mass1, []) === '')
  pruefe('ohne Maßnahme nichts', punktLabel(null, [punkt1]) === '')
  pruefe('leere carriedFromId trifft nicht auf leere ID',
         punktZuMassnahme({ protocolItemId: '' }, [{ id: 'x', carriedFromId: '' }]) === null)
}

// ── Beschriftung ───────────────────────────────────────────────────────────
console.log('\nBeschriftung')
{
  const lang = { id: 'p', no: '2', topic: 'Sprinklerzentrale und Verlegung der Leitungen im Technikraum' }
  const m    = { protocolItemId: 'p' }
  const kurz = punktLabel(m, [lang], 20)
  pruefe('langes Thema wird gekürzt', kurz.length <= 'Pkt. 2 – '.length + 20, kurz)
  pruefe('und endet mit Auslassungszeichen', kurz.endsWith('…'), kurz)
  pruefe('ohne Thema nur die Nummer',
         punktLabel(m, [{ id: 'p', no: '7', topic: '' }]) === 'Pkt. 7',
         punktLabel(m, [{ id: 'p', no: '7', topic: '' }]))
  pruefe('ohne Nummer wird das Thema genannt',
         punktLabel(m, [{ id: 'p', no: '', topic: 'Dach' }]) === 'Punkt „Dach“',
         punktLabel(m, [{ id: 'p', no: '', topic: 'Dach' }]))
  pruefe('ohne Nummer und ohne Thema nichts',
         punktLabel(m, [{ id: 'p', no: '', topic: '' }]) === '')
}

console.log(fehler ? `\n${fehler} Fehler\n` : '\nAlles in Ordnung\n')
process.exit(fehler ? 1 : 0)
