// ── Mängelliste als Excel-Mappe ─────────────────────────────────────────────
//
// Das PDF ist die Anlage zur Abnahme: unveränderlich, mit Fotos und Plänen.
// Die Excel-Mappe ist das Arbeitsblatt: Sie geht an die Firma, wird dort
// ausgefüllt und kommt zurück. Deshalb trägt sie am Ende zwei LEERE Spalten
// („Rückmeldung der Firma", „behoben am"), und deshalb stehen Frist und
// Datum als echte Datumswerte in der Zelle – sonst kann niemand danach
// sortieren oder filtern.
//
// Bilder bleiben draußen. Eine Mappe mit zweihundert eingebetteten Fotos
// bringt Excel ins Stolpern, und die Bilder stehen im PDF.
import { mappeBauen, mappeHerunterladen } from './xlsx.js'

const STATUS_TEXT = {
  offen: 'Offen', in_arbeit: 'In Arbeit', behoben: 'Behoben', abgenommen: 'Abgenommen',
}
const ABNAHME_TEXT = {
  abgenommen: 'abgenommen',
  behoben:    'behoben, Abnahme offen',
  in_arbeit:  'vorbehalten',
  offen:      'vorbehalten',
}
const PRIO_TEXT = { hoch: 'Hoch', mittel: 'Mittel', niedrig: 'Niedrig' }

export const SPALTEN = [
  { titel: 'Nr.',                   breite: 6,  art: 'zahl'  },
  { titel: 'Mangel',                breite: 34, art: 'lang'  },
  { titel: 'Beschreibung',          breite: 44, art: 'lang'  },
  { titel: 'Ort / Bauteil',         breite: 20, art: 'text'  },
  { titel: 'Plan',                  breite: 18, art: 'text'  },
  { titel: 'Seite',                 breite: 6,  art: 'zahl'  },
  { titel: 'Zuständig',             breite: 26, art: 'text'  },
  { titel: 'Priorität',             breite: 10, art: 'text'  },
  { titel: 'Frist',                 breite: 12, art: 'datum' },
  { titel: 'Zustand',               breite: 12, art: 'text'  },
  { titel: 'Zur Abnahme',           breite: 22, art: 'text'  },
  { titel: 'Erfasst am',            breite: 12, art: 'datum' },
  { titel: 'Angezeigt am',          breite: 12, art: 'datum' },
  // Die beiden letzten sind für die Firma gedacht und bleiben leer.
  { titel: 'Rückmeldung der Firma', breite: 40, art: 'lang'  },
  { titel: 'behoben am',            breite: 12, art: 'datum' },
]

/** Eine Zeile aus einem Mangel. Reihenfolge wie SPALTEN. */
export function zeileAus(mangel) {
  const m = mangel || {}
  return [
    m.no ?? '',
    m.title || '',
    m.description || '',
    m.location || '',
    m.planTitel || '',
    m.planId ? (m.planSeite || 1) : '',
    m.responsible || '',
    PRIO_TEXT[m.priority] || '',
    m.dueDate || '',
    STATUS_TEXT[m.status] || m.status || '',
    ABNAHME_TEXT[m.status] || ABNAHME_TEXT.offen,
    (m.createdAt || '').slice(0, 10),
    (m.angezeigtAm || '').slice(0, 10),
    '', '',
  ]
}

/**
 * Baut die Mappe.
 *
 * @param {Array}  maengel    bereits gefiltert
 * @param {object} optionen   { projektName, gliederung: 'firma'|'plan'|'nummer' }
 * @returns {Uint8Array}
 */
export function maengelMappe(maengel = [], optionen = {}) {
  const { projektName = '', gliederung = 'nummer' } = optionen

  // Sortiert wird nach der gewählten Gliederung. Gruppenüberschriften gibt es
  // bewusst NICHT: Eine Zwischenzeile zerschießt Filter und Sortierung, und
  // beides ist der Grund, warum jemand eine Tabelle haben will.
  const sortiert = [...maengel].sort((a, b) => {
    if (gliederung === 'firma') {
      const av = (a.responsible || '￿'), bv = (b.responsible || '￿')
      const v = av.localeCompare(bv, 'de'); if (v) return v
    }
    if (gliederung === 'plan') {
      const av = (a.planTitel || '￿'), bv = (b.planTitel || '￿')
      const v = av.localeCompare(bv, 'de'); if (v) return v
      const s = (a.planSeite || 1) - (b.planSeite || 1); if (s) return s
    }
    return (a.no ?? 0) - (b.no ?? 0)
  })

  return mappeBauen({
    name: `Mängel ${projektName}`.trim(),
    spalten: SPALTEN,
    zeilen: sortiert.map(zeileAus),
  })
}

/** Dateiname: Projekt und Datum, ohne Zeichen, die Windows nicht mag. */
export function dateiname(projektName = '', datum = new Date()) {
  const sauber = String(projektName).replace(/[/\\:*?"<>|]/g, '-').trim() || 'Projekt'
  const d = `${String(datum.getDate()).padStart(2, '0')}.${String(datum.getMonth() + 1).padStart(2, '0')}.${datum.getFullYear()}`
  return `Maengelliste_${sauber}_${d}.xlsx`
}

/** Erzeugen und herunterladen. */
export function maengelExcelHerunterladen(maengel, optionen = {}) {
  const bytes = maengelMappe(maengel, optionen)
  mappeHerunterladen(bytes, dateiname(optionen.projektName))
  return bytes.length
}
