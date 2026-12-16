// ── Mitgelieferte Anleitungen ────────────────────────────────────────────────
//
// Die Lernplattform hält Schulungsvideos, die jemand hochlädt. Daneben gibt es
// Anleitungen, die zum Programm gehören und mit ihm ausgeliefert werden.
//
// Warum nicht einfach ein Video aufnehmen: Ein Video veraltet still. Es sieht
// noch richtig aus, wenn der Knopf längst woanders sitzt, und niemand merkt
// es, bis jemand danebensteht. Eine mitgelieferte Anleitung wird mit dem Tool
// zusammen geändert und ist nie älter als die Fassung, in der sie läuft.
//
// Sie lassen sich nicht bearbeiten und nicht löschen – sie sind Teil des
// Programms, nicht Inhalt der Datenbank.

export const MITGELIEFERT = [
  {
    id: 'anleitung:handy',
    titel: 'Die App aufs Handy holen',
    kategorie: 'Baustelle',
    beschreibung:
      'Schritt für Schritt, mit mitlaufendem Handy: QR-Code scannen, anmelden, Symbol auf den '
      + 'Home-Bildschirm legen. Getrennt für iPhone und Android, weil der Weg sich unterscheidet. '
      + 'Über „Als Blatt drucken“ kommt dieselbe Anleitung auf Papier – für die Bautafel oder zum '
      + 'Mitgeben an jemanden, der neu anfängt.',
    dauer: '2 Minuten',
  },
]

/** Gehört diese Kennung zu einer mitgelieferten Anleitung? */
export const istMitgeliefert = (id) => typeof id === 'string' && id.startsWith('anleitung:')

/**
 * Mitgelieferte Anleitungen und hochgeladene Videos in EINER Liste, in der
 * Form, die die Oberfläche kennt. Die Anleitungen stehen oben: sie erklären
 * das Programm, die Videos erklären die Arbeit damit.
 */
export function lernListe(videos = []) {
  const anleitungen = MITGELIEFERT.map(a => ({
    id: a.id,
    title: a.titel,
    category: a.kategorie,
    description: a.beschreibung,
    dauer: a.dauer,
    mitgeliefert: true,
    hasFile: true,          // es gibt etwas zu sehen – nur eben kein Video
  }))
  return [...anleitungen, ...(Array.isArray(videos) ? videos : [])]
}
