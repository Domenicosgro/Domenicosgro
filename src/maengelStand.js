// ── Stand der Mangelverfolgung ──────────────────────────────────────────────
//
// Steht hier und nicht in der Kachel, damit die Zählweise prüfbar ist und an
// einer Stelle liegt: Auf der Kachel darf nichts anderes stehen als drinnen.
//
// Drei Lager statt zwei, und das mittlere ist das wichtigste: „behoben" heißt
// gemeldet, aber noch nicht abgenommen. Bei den Maßnahmen genügt erledigt /
// offen; bei einem Mangel ist genau dieser Unterschied der Grund, warum man
// zur Abnahme noch einmal hinfährt.

/**
 * @param {Array<{status?: string}>} maengel
 * @returns {{gesamt:number, offen:number, behoben:number, abgenommen:number, prozent:number}}
 *          prozent = Anteil von behoben UND abgenommen, also „vom Tisch".
 */
export function maengelStand(maengel = []) {
  const liste = Array.isArray(maengel) ? maengel : []
  let behoben = 0, abgenommen = 0
  for (const m of liste) {
    if (m?.status === 'behoben') behoben++
    else if (m?.status === 'abgenommen') abgenommen++
  }
  const gesamt = liste.length
  // Alles andere gilt als offen – auch „in Arbeit" und ein Mangel ohne
  // Zustand. Für die Kachel zählt, was noch nicht vom Tisch ist; wer es
  // genauer braucht, filtert in der Mangelverfolgung selbst.
  const offen = gesamt - behoben - abgenommen
  return {
    gesamt, offen, behoben, abgenommen,
    prozent: gesamt ? Math.round(((behoben + abgenommen) / gesamt) * 100) : 0,
  }
}
