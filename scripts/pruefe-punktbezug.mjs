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
import { punktZuMassnahme, punktLabel, massnahmeErstellt } from '../src/utils.js'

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

// ── Seit wann gibt es die Maßnahme? ────────────────────────────────────────
//
// Das Feld createdAt gibt es erst seit Dezember 2026. Für alles, was vorher
// angelegt wurde, wird das Datum über die Übernahmekette hergeleitet. Ohne
// das stünde bei jeder übernommenen Altmaßnahme das Datum der aktuellen
// Sitzung — also gerade bei denen falsch, die am längsten mitlaufen.
console.log('\nErstellungsdatum')
{
  pruefe('eigenes Datum gewinnt',
         massnahmeErstellt({ createdAt: '2026-12-02T12:00:00.000Z' }, [], '2026-12-09') === '2026-12-02')

  const p1 = { id: 'pr1', date: '2026-11-25', actionItems: [{ id: 'a1' }] }
  const p2 = { id: 'pr2', date: '2026-12-02', actionItems: [{ id: 'a2', carriedFromId: 'a1' }] }
  const a3 = { id: 'a3', carriedFromId: 'a2' }

  pruefe('übernommene Maßnahme zeigt die Sitzung, in der sie entstand',
         massnahmeErstellt(a3, [p1, p2], '2026-12-09') === '2026-11-25',
         massnahmeErstellt(a3, [p1, p2], '2026-12-09'))
  pruefe('ein createdAt weiter hinten in der Kette gewinnt',
         massnahmeErstellt(a3, [{ ...p1, actionItems: [{ id: 'a1', createdAt: '2026-11-20T12:00:00Z' }] }, p2],
                           '2026-12-09') === '2026-11-20')
  pruefe('ohne Kette das Datum dieses Protokolls',
         massnahmeErstellt({ id: 'x' }, [], '2026-12-09') === '2026-12-09')
  pruefe('abgerissene Kette endet beim letzten bekannten Datum',
         massnahmeErstellt({ id: 'y', carriedFromId: 'weg' }, [p2], '2026-12-09') === '2026-12-09')
  pruefe('ein Ring dreht sich nicht fest',
         massnahmeErstellt({ id: 'r1', carriedFromId: 'r2' },
                           [{ id: 'p', date: '2026-10-01',
                              actionItems: [{ id: 'r2', carriedFromId: 'r1' }] }],
                           '2026-12-09') === '2026-10-01')
  pruefe('ohne Maßnahme nichts', massnahmeErstellt(null, [], '2026-12-09') === '')
}

console.log(fehler ? `\n${fehler} Fehler\n` : '\nAlles in Ordnung\n')
process.exit(fehler ? 1 : 0)
