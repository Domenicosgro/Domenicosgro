// ── Mängel im Plan: die Blätter eines Protokolls ────────────────────────────
//
// Wird ein Mangel in ein Protokoll übernommen, entsteht dort eine Maßnahme.
// Für den Ausdruck muss sie wissen, WO auf dem Plan sie sitzt.
//
// Die Stelle wird beim Übernehmen in die Maßnahme KOPIERT (`planId`,
// `planSeite`, `planTitel`, `position`). Das ist Absicht: Ein Protokoll ist
// eine Urkunde. Verschiebt jemand nächste Woche den Pin des Mangels, darf
// sich das Protokoll von heute nicht rückwirkend ändern.
//
// Für Protokolle, die es schon gibt, wird auf den Mangel zurückgegriffen –
// sonst stünde in jedem Altbestand nichts. Woher die Stelle kommt, steht in
// `quelle` und wird im Ausdruck vermerkt.

/**
 * Die Mangelnummer, mit der die Marker beschriftet werden.
 *
 * Erste Wahl ist die eingefrorene Nummer. Bei Altbestand steht sie nur im
 * Text der Maßnahme („[Mangel 12] …“), wie sie beim Übernehmen
 * geschrieben wurde – daraus wird sie zur Not gelesen.
 */
export function mangelNummer(item, maengel = new Map()) {
  if (item?.defectNo != null && item.defectNo !== '') return item.defectNo
  const mangel = item?.defectId ? maengel.get(item.defectId) : null
  if (mangel?.no != null) return mangel.no
  const m = /^\s*\[Mangel\s+([0-9]+)\]/.exec(item?.description || '')
  return m ? Number(m[1]) : null
}

/** Beschriftung des Markers: die MANGELnummer, mit M davor. */
export function markerText(item, maengel = new Map()) {
  const nr = mangelNummer(item, maengel)
  // Ohne Mangelbezug (direkt angelegte Maßnahme mit Stelle) bleibt die
  // Maßnahmennummer – eine erfundene Mangelnummer wäre schlimmer.
  return nr != null ? `M${nr}` : String(item?.no ?? '')
}

/** Die Stelle einer Maßnahme: eingefroren im Protokoll, sonst aus dem Mangel. */
export function stelleAus(item, maengel = new Map()) {
  if (!item) return null

  if (item.planId && item.position) {
    return {
      planId:    item.planId,
      planSeite: item.planSeite || 1,
      planTitel: item.planTitel || '',
      position:  item.position,
      status:    item.defectStatus || null,
      mangelNr:  item.defectNo ?? null,
      quelle:    'protokoll',
    }
  }

  const mangel = item.defectId ? maengel.get(item.defectId) : null
  if (mangel?.planId && mangel.position) {
    return {
      planId:    mangel.planId,
      planSeite: mangel.planSeite || 1,
      planTitel: mangel.planTitel || '',
      position:  mangel.position,
      status:    mangel.status || null,
      mangelNr:  mangel.no ?? null,
      quelle:    'mangel',
    }
  }
  return null
}

/**
 * Die Blätter eines Protokolls: je Plan und Seite eins, mit allen Pins.
 *
 * Nummeriert wird mit der MASSNAHMEN-Nummer des Protokolls, denn das ist die
 * Nummer, der der Leser folgt. Die Mangelnummer steht daneben im Text.
 *
 * @returns {Array<{planId, seite, titel, pins: Array}>}
 */
export function blaetterAus(actionItems = [], maengel = new Map(), plaene = []) {
  const blaetter = new Map()

  for (const item of actionItems) {
    const stelle = stelleAus(item, maengel)
    if (!stelle) continue

    const plan = plaene.find(p => p.id === stelle.planId)
    // Plan gelöscht: lieber kein Blatt als ein leerer Rahmen.
    if (!plan) continue

    const schluessel = `${stelle.planId}|${stelle.planSeite}`
    if (!blaetter.has(schluessel)) {
      blaetter.set(schluessel, {
        planId: stelle.planId,
        seite:  stelle.planSeite,
        titel:  plan.title || stelle.planTitel || 'Plan',
        pins:   [],
      })
    }
    blaetter.get(schluessel).pins.push({
      id:       item.id,
      nummer:   markerText(item, maengel),
      massnahme: item.no ?? '',
      position: stelle.position,
      // Die Farbe zeigt den Stand der MASSNAHME, nicht den des Mangels:
      // Im Protokoll geht es darum, was noch offen ist. Fuer Altbestand
      // (Stelle aus dem Mangel) gilt dasselbe, sonst waere ein Blatt in
      // zwei Sprachen gefaerbt.
      status:   item.status || stelle.status || 'offen',
      text:     item.description || '',
      quelle:   stelle.quelle,
    })
  }

  return [...blaetter.values()].sort(
    (a, b) => a.titel.localeCompare(b.titel, 'de') || a.seite - b.seite)
}

/** Die Stelle eines Mangels beim Übernehmen ins Protokoll einfrieren. */
export function stelleEinfrieren(defect) {
  if (!defect?.planId || !defect.position) return {}
  return {
    defectNo:  defect.no ?? null,
    planId:    defect.planId,
    planSeite: defect.planSeite || 1,
    planTitel: defect.planTitel || '',
    position:  defect.position,
  }
}
