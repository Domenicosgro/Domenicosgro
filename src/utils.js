export const uid = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    try { return crypto.randomUUID() } catch {}
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16)
  })
}

export const today = () => new Date().toISOString().slice(0, 10)

/**
 * Prüft eine Eingabe für den NAS-Projektordner und sagt, WARUM sie nicht geht.
 *
 * Anlass (14.12.2026): In das Feld wurde ein DSM-Freigabe-Link
 * (https://gofile.me/…) eingetragen. Der wurde stumm gespeichert, und die
 * Ablage blieb danach ohne erkennbaren Grund leer. Das Tool meldet sich mit
 * dem eigenen Dienstkonto bei der File Station an und braucht deshalb den
 * Pfad auf der NAS, nicht einen Link, der fremden Leuten Zugang gibt.
 *
 * @returns {string|null} Klartext für die Oberfläche, oder null wenn in Ordnung.
 */
export function pfadProblem(eingabe) {
  const s = String(eingabe || '').trim()
  if (!s) return null
  if (/^https?:\/\//i.test(s) || /gofile\.me|quickconnect|synology\.me/i.test(s)) {
    return 'Das ist ein Freigabe-Link aus DSM, kein Ordnerpfad. Das Tool meldet sich mit dem '
         + 'eigenen Dienstkonto bei der File Station an und braucht deshalb den Pfad auf der '
         + 'NAS, z. B. /projekte/1234_Beispiel. Mit \u201eOrdner w\u00e4hlen" findest du ihn, ohne ihn zu kennen.'
  }
  if (/^[a-z]:[\\/]/i.test(s) || s.startsWith('\\\\')) {
    return 'Das ist ein Windows-Pfad. Gebraucht wird der Pfad auf der NAS, z. B. /projekte/1234_Beispiel.'
  }
  if (!s.startsWith('/')) {
    return 'Der Pfad muss mit einem Schr\u00e4gstrich beginnen, z. B. /projekte/1234_Beispiel.'
  }
  return null
}

export const formatDate = (iso) => {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  return `${d}.${m}.${y}`
}

export const MEETING_TYPES = ['Baubesprechung', 'Team-Besprechung', 'Projektbesprechung', 'Jour Fixe']

export const ACTION_STATUSES = [
  { value: 'offen',       label: 'Offen',       color: 'badge-yellow' },
  { value: 'in_arbeit',   label: 'In Arbeit',   color: 'badge-blue'   },
  { value: 'erledigt',    label: 'Erledigt',    color: 'badge-green'  },
  { value: 'verschoben',  label: 'Verschoben',  color: 'badge-red'    },
]

export const PRIORITIES = [
  { value: 'hoch',   label: 'Hoch',   color: 'badge-red'    },
  { value: 'mittel', label: 'Mittel', color: 'badge-yellow' },
  { value: 'niedrig',label: 'Niedrig',color: 'badge-gray'   },
]

// Art einer Aufgabe/Maßnahme. Einfachauswahl; Liste bewusst als Konstante,
// damit sie später leicht konfigurierbar gemacht werden kann.
export const ACTION_ARTEN = [
  { value: 'planung',     label: 'Planung',     color: 'badge-blue'   },
  { value: 'ausfuehrung', label: 'Ausführung',  color: 'badge-yellow' },
  { value: 'ag',          label: 'AG',          color: 'badge-green'  },
  { value: 'gp',          label: 'GP',          color: 'badge-gray'   },
]
export const artBadge = (val) => ACTION_ARTEN.find(a => a.value === val) ?? null

export const statusBadge = (val) =>
  ACTION_STATUSES.find(s => s.value === val) ?? ACTION_STATUSES[0]

export const priorityBadge = (val) =>
  PRIORITIES.find(p => p.value === val) ?? PRIORITIES[1]

// Fixed abbreviations for known meeting types; custom types → initials or first 3 chars
const MEETING_TYPE_ABBREV = {
  'Baubesprechung':    'BB',
  'Team-Besprechung':  'TB',
  'Projektbesprechung':'PB',
  'Jour Fixe':         'JF',
  'Jour-Fix':          'JF',   // legacy alias
}
export const getMeetingAbbrev = (meetingType) => {
  if (!meetingType?.trim()) return ''
  const fixed = MEETING_TYPE_ABBREV[meetingType.trim()]
  if (fixed) return fixed
  const words = meetingType.trim().split(/[\s\-_]+/)
  if (words.length > 1) return words.map(w => w[0]?.toUpperCase() ?? '').join('').slice(0, 4)
  return meetingType.trim().slice(0, 3).toUpperCase()
}

// Returns the chain sequence number for a protocol (1-based).
// Returns null if the protocol is standalone (no predecessor and not referenced as one).
export const getChainNo = (protocol, allProtocols) => {
  const pool = allProtocols ?? []
  const hasPred = !!protocol.predecessorId
  const hasSucc = pool.some(p => p.predecessorId === protocol.id)
  if (!hasPred && !hasSucc) return null   // standalone → no prefix

  let depth = 1
  let pred = protocol.predecessorId ? pool.find(p => p.id === protocol.predecessorId) : null
  while (pred) {
    depth++
    pred = pred.predecessorId ? pool.find(p => p.id === pred.predecessorId) : null
    if (depth > 200) break  // safety guard against circular refs
  }
  return depth
}

// Auto-generate protocol number: ["N - "]["TYPE-"]"ProjektName_DD.MM.YYYY"
export const buildProtocolNo = (projectName, date, chainNo = null, meetingType = null) => {
  const name   = (projectName || '').trim().replace(/\s+/g, '-') || 'Protokoll'
  const d      = date ? formatDate(date) : formatDate(today())
  const prefix = chainNo !== null ? `${chainNo} - ` : ''
  const abbrev = meetingType?.trim() ? `${getMeetingAbbrev(meetingType)}-` : ''
  return `${prefix}${abbrev}${name}_${d}`
}

// ── HOAI-Konstanten ───────────────────────────────────────────────────────────

export const HOAI_LEISTUNGSBILDER = [
  { type: 'gebaeude',    label: 'Gebäude (§ 34)' },
  { type: 'freianlagen', label: 'Freianlagen (§ 39)' },
  { type: 'ingbauwerke', label: 'Ingenieurbauwerke (§ 43)' },
  { type: 'tragwerk',    label: 'Tragwerksplanung (§ 51)' },
  { type: 'tga',         label: 'Technische Ausrüstung (§ 55)' },
]

export const HOAI_PHASEN = {
  1: 'Grundlagenermittlung',
  2: 'Vorplanung',
  3: 'Entwurfsplanung',
  4: 'Genehmigungsplanung',
  5: 'Ausführungsplanung',
  6: 'Vorbereitung der Vergabe',
  7: 'Mitwirkung bei der Vergabe',
  8: 'Objektüberwachung (Bauüberwachung)',
  9: 'Objektbetreuung',
}

export const emptyHoaiService = (type = 'gebaeude') => ({
  id: uid(),
  type,
  label: HOAI_LEISTUNGSBILDER.find(l => l.type === type)?.label ?? type,
  phases: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 },
  activePhase: 1,
})

// Gesamtfortschritt eines Projekts (0–100)
export const calcProjectProgress = (hoaiServices = []) => {
  if (!hoaiServices.length) return 0
  const totals = hoaiServices.map(svc => {
    const vals = Object.values(svc.phases ?? {})
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0
  })
  return Math.round(totals.reduce((a, b) => a + b, 0) / totals.length)
}

// ── Factory functions ─────────────────────────────────────────────────────────

export const emptyContact = () => ({
  id: uid(),
  name: '',
  company: '',
  gewerk: '',
  role: '',
  email: '',
  phone: '',
  mobile: '',
  street: '',
  zip: '',
  city: '',
  notes: '',
  category: '',
})

// ── Baudokumentation: Berichtsbausteine je Projekt ───────────────────────────
// Welche Blöcke der Bericht führt, hängt vom Leistungsbild ab: ein General-
// planer dokumentiert Abnahmen und Koordination, eine reine Objektplanung oft
// nicht. Die Voreinstellung richtet sich nach den Projektdaten, der Projekt-
// Admin kann sie je Projekt ändern.
export const DIARY_BLOCKS = [
  { key: 'obstructions', label: 'Behinderungen / Stillstände',
    hint: 'Uhrzeit und Ursache – Grundlage für Bauzeitverlängerung' },
  { key: 'inspections',  label: 'Abnahmen & Prüfungen',
    hint: 'z. B. Bewehrungsabnahme, Betonierfreigabe – mit Prüfer und Ergebnis' },
]

export const diaryConfigFor = (project) => {
  const gp  = !!project?.projectData?.isGeneralplanung
  const def = { obstructions: true, inspections: gp }
  return { ...def, ...(project?.diaryConfig || {}) }
}

// ── Verteiler (Nachrichten-Terminal je Projekt) ───────────────────────────────
// Steuert je Empfänger, welche Nachrichtenarten er erhält. Zentrale Definition
// der Kanäle – von UI, Speicher-Validierung und Versand gemeinsam genutzt.
export const DISTRIBUTION_CHANNELS = [
  { key: 'report',   label: 'Bericht',   hint: 'Wochen- / Statusbericht (automatisch)' },
  { key: 'protocol', label: 'Protokoll', hint: 'Protokoll-Versand – Vorauswahl im Dialog' },
  { key: 'freigabe', label: 'Freigabe',  hint: 'Protokoll zur Freigabe – Vorauswahl im Dialog' },
  { key: 'actions',  label: 'Aufgaben',  hint: 'Aufgaben-/Maßnahmenversand – als Kopie (CC)' },
  { key: 'diary',    label: 'Baudoku',   hint: 'Baudokumentation – Vorauswahl im Versanddialog' },
]

export const emptyDistributionRecipient = () => ({
  id: uid(),
  name: '',
  email: '',
  contactId: null,       // optional: verknüpfter Projektkontakt
  username: null,        // optional: verknüpfter App-Benutzer
  scope: 'short',        // 'full' = vollständiger Bericht (intern), 'short' = gekürzt (extern)
  channels: { report: false, protocol: false, freigabe: false, actions: false, diary: false },
})

// Empfänger eines Kanals: valide E-Mail, Kanal aktiv, nach E-Mail dedupliziert.
export const distributionFor = (project, channel) => {
  const list = project?.distribution?.recipients
  if (!Array.isArray(list)) return []
  const seen = new Set()
  const out = []
  for (const r of list) {
    const email = (r.email || '').trim()
    if (!email || !email.includes('@')) continue
    if (!r.channels?.[channel]) continue
    const key = email.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ name: (r.name || '').trim(), email, scope: r.scope === 'full' ? 'full' : 'short' })
  }
  return out
}

export const emptyProject = () => ({
  id: uid(),
  name: '',
  contacts: [],
  distribution: { recipients: [] },   // Nachrichten-Verteiler (Terminal je Projekt)
  passwordHash: null,        // legacy SHA-256 hex – null after migration to AES-GCM
  isEncrypted: false,
  encryptedContacts: null,   // base64 AES-GCM ciphertext
  cryptoSalt: null,          // base64 32-byte PBKDF2 salt (stable per password)
  cryptoIv: null,            // base64 12-byte AES-GCM IV (refreshed on every save)
  hoaiServices: [],          // HOAI-Leistungsbilder mit LPH-Fortschritt
  linkedFolders: [],         // verknüpfte Synology-Freigabe-Links
  tiles: [],                 // Schnellzugriff-Kacheln (gültig für alle Protokolle des Projekts)
  logo: '',                  // Büro-/Eigen-Logo (base64) – Fallback auf globales Logo
  clientLogo: '',            // Auftraggeber-Logo (base64)
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
})

// Hash a password with SHA-256 (Web Crypto API — works in Electron + browser)
export async function hashPassword(password) {
  const data   = new TextEncoder().encode(password)
  const buffer = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(buffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
}

// ── Phasen & Notizen ─────────────────────────────────────────────────────────

export const PHASES = [
  { value: 'planung', label: 'Planungsphase', color: 'badge-blue'   },
  { value: 'bau',     label: 'Bauphase',      color: 'badge-yellow' },
]

export const phaseBadge = (val) => PHASES.find(p => p.value === val) ?? null

export const NOTE_TYPES = [
  { value: 'aktennotiz',   label: 'Aktennotiz',       color: 'badge-blue'   },
  { value: 'telefonnotiz', label: 'Telefonnotiz',      color: 'badge-yellow' },
  { value: 'besprochen',   label: 'Besprechungsnotiz', color: 'badge-green'  },
]

// Reiner Text aus HTML – hier nur, um zu erkennen, ob überhaupt etwas drinsteht.
const stripHtml = (html) => String(html || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').trim()

// ── Notizvorlagen ────────────────────────────────────────────────────────────
//
// Eine Vorlage ist ein Gerüst für einen bestimmten Zweck: sie setzt die Art,
// einen Betreffvorschlag, die Überschriften im Inhalt – und, wo es dazugehört,
// gleich die Aufgaben, die aus so einer Notiz üblicherweise folgen
// (`tasks`, mit `fristTage` als Abstand zum heutigen Tag).
//
// Felder:
//   id, label  – Kennung und Name im Menü
//   zweck      – eine Zeile: wofür man das nimmt (steht im Menü darunter)
//   type       – aktennotiz | telefonnotiz | besprochen
//   subject    – Betreffvorschlag
//   content    – HTML-Gerüst (derselbe Rechteditor wie im Protokoll)
//   tasks      – [{ description, responsible?, fristTage? }]
//
// Eigene Vorlagen des Büros kommen aus der Datenbank dazu (appState
// `note_templates`, Routen /api/note-templates) und tragen `eigen: true`.
// Sie entstehen nicht in einem Formular, sondern aus einer bestehenden Notiz:
// „Als Vorlage speichern" – so wie ein Büro seine Formulare wirklich bildet.
export const NOTE_TEMPLATES = [
  {
    id: 'tel',
    type: 'telefonnotiz',
    label: 'Telefonnotiz',
    zweck: 'Wer hat angerufen, worum ging es, was folgt daraus',
    subject: 'Telefonnotiz',
    content: '<p><strong>Gesprächspartner:</strong> </p><p><strong>Thema:</strong> </p><p><strong>Ergebnis:</strong> </p><p><strong>Weiteres Vorgehen:</strong> </p>',
  },
  {
    id: 'akte',
    type: 'aktennotiz',
    label: 'Aktennotiz',
    zweck: 'Sachverhalt für die Akte festhalten',
    subject: 'Aktennotiz',
    content: '<p><strong>Betreff:</strong> </p><p><strong>Sachverhalt:</strong> </p><p><strong>Ergebnis / Beschluss:</strong> </p>',
  },
  {
    id: 'bespr',
    type: 'besprochen',
    label: 'Besprechungsnotiz',
    zweck: 'Kurze Besprechung ohne eigenes Protokoll',
    subject: 'Besprechungsnotiz',
    content: '<p><strong>Teilnehmer:</strong> </p><p><strong>Themen:</strong> </p><p><strong>Beschlüsse:</strong> </p><p><strong>Nächste Schritte:</strong> </p>',
  },
  {
    id: 'memo',
    type: 'aktennotiz',
    label: 'Memo / Kurzmitteilung',
    zweck: 'Eine Seite an einen Empfänger, mit Bitte um Rückmeldung',
    subject: 'Memo',
    content: '<p><strong>An:</strong> </p><p><strong>Von:</strong> </p><p><strong>Betreff:</strong> </p><p>&nbsp;</p>'
           + '<p><strong>Mitteilung:</strong> </p><p>&nbsp;</p>'
           + '<p><strong>Bitte um Rückmeldung:</strong> </p>',
    tasks: [{ description: 'Rückmeldung einholen', fristTage: 7 }],
  },
  {
    id: 'ortstermin',
    type: 'besprochen',
    label: 'Ortstermin / Begehung',
    zweck: 'Baustellenbegehung mit Feststellungen und Vereinbarungen',
    subject: 'Ortstermin',
    content: '<p><strong>Anwesende:</strong> </p><p><strong>Anlass der Begehung:</strong> </p>'
           + '<p><strong>Feststellungen:</strong></p><ul><li></li></ul>'
           + '<p><strong>Vereinbarungen:</strong></p><ul><li></li></ul>'
           + '<p><strong>Nächste Schritte:</strong> </p>',
    tasks: [{ description: 'Feststellungen aus der Begehung abarbeiten', fristTage: 14 }],
  },
  {
    id: 'entscheidung',
    type: 'aktennotiz',
    label: 'Entscheidungsvorlage',
    zweck: 'Dem Bauherrn eine Entscheidung mit Varianten vorlegen',
    subject: 'Entscheidungsvorlage',
    content: '<p><strong>Sachverhalt:</strong> </p>'
           + '<p><strong>Variante 1:</strong> </p><p>Kosten / Terminfolge: </p>'
           + '<p><strong>Variante 2:</strong> </p><p>Kosten / Terminfolge: </p>'
           + '<p><strong>Empfehlung:</strong> </p>'
           + '<p><strong>Entscheidung erforderlich bis:</strong> </p>'
           + '<p><strong>Entscheidung:</strong> </p>',
    tasks: [{ description: 'Entscheidung des Bauherrn einholen', fristTage: 7 }],
  },
  {
    id: 'behoerde',
    type: 'telefonnotiz',
    label: 'Abstimmung mit Behörde',
    zweck: 'Auskunft einer Behörde festhalten – mit Verbindlichkeit',
    subject: 'Abstimmung',
    content: '<p><strong>Stelle / Behörde:</strong> </p><p><strong>Gesprächspartner:</strong> </p>'
           + '<p><strong>Sachverhalt:</strong> </p><p><strong>Auskunft:</strong> </p>'
           + '<p><strong>Verbindlichkeit:</strong> mündlich / schriftlich zugesagt / unverbindlich</p>'
           + '<p><strong>Offene Punkte:</strong> </p>',
    tasks: [{ description: 'Auskunft schriftlich bestätigen lassen', fristTage: 10 }],
  },
  {
    id: 'punkteliste',
    type: 'besprochen',
    label: 'Punkteliste / Jour fixe',
    zweck: 'Tabelle statt Fließtext: je Zeile ein Thema mit Zuständigem und Frist',
    subject: 'Punkteliste',
    content: '<p><strong>Anlass:</strong> </p><p><strong>Teilnehmer:</strong> </p>',
    // Die Zeilen stehen schon da – ausgefüllt wird in der Tabelle darunter.
    // Ohne Frist: die setzt, wer den Punkt vergibt.
    tasks: [
      { topic: 'Termine' },
      { topic: 'Kosten' },
      { topic: 'Planung' },
      { topic: 'Ausführung' },
      { topic: 'Sonstiges' },
    ],
  },
  {
    id: 'bemusterung',
    type: 'besprochen',
    label: 'Bemusterung / Freigabe',
    zweck: 'Muster vorgelegt, entschieden, freigegeben',
    subject: 'Bemusterung',
    content: '<p><strong>Gegenstand:</strong> </p><p><strong>Vorgelegte Muster:</strong></p><ul><li></li></ul>'
           + '<p><strong>Entscheidung:</strong> </p><p><strong>Auflagen / Bedingungen:</strong> </p>'
           + '<p><strong>Freigabe erteilt am:</strong> </p>',
    tasks: [{ description: 'Freigabe an die ausführende Firma weitergeben', fristTage: 3 }],
  },
]

/** Datum in `fristTage` Tagen – für die Fristen aus einer Vorlage. */
export const fristAus = (tage) => {
  if (tage === undefined || tage === null || tage === '') return ''
  const d = new Date()
  d.setDate(d.getDate() + Number(tage))
  return d.toISOString().slice(0, 10)
}

/**
 * Vorlage auf eine Notiz anwenden – auch auf eine bestehende.
 *
 * wie: {
 *   inhalt:   'anhaengen' | 'ersetzen' | 'nichts'
 *   betreff:  bool   – Betreff übernehmen (nur wenn er leer ist, siehe unten)
 *   art:      bool   – Art der Notiz übernehmen
 *   aufgaben: bool   – Aufgaben der Vorlage ergänzen
 * }
 *
 * Rückgabe: Patch für die Notiz (nur die Felder, die sich ändern). Was nicht
 * in `wie` steht, bleibt unberührt – eine Vorlage soll ergänzen können, ohne
 * eine halb geschriebene Notiz zu überschreiben.
 */
export const applyNoteTemplate = (note, tpl, wie = {}) => {
  const { inhalt = 'anhaengen', betreff = true, art = false, aufgaben = true } = wie
  const patch = {}
  const alt = String(note?.content || '')

  if (inhalt === 'ersetzen') patch.content = tpl.content || ''
  else if (inhalt === 'anhaengen' && (tpl.content || '')) {
    // Trenner nur, wenn vorher wirklich etwas stand – und zwar mit dem Namen
    // der Vorlage, damit man beim Lesen sieht, wo der zweite Teil herkommt.
    // Eine <hr> wäre schöner, überlebt aber den Rechteditor nicht.
    patch.content = stripHtml(alt).trim()
      ? `${alt}<p>&nbsp;</p><p><strong>— ${tpl.label || 'Vorlage'} —</strong></p>${tpl.content}`
      : (tpl.content || '')
  }

  // Der Betreff wird nie überschrieben: ein geschriebener Betreff ist eine
  // Entscheidung, die Vorlage ist nur ein Vorschlag.
  if (betreff && tpl.subject && !String(note?.subject || '').trim()) patch.subject = tpl.subject
  if (art && tpl.type) patch.type = tpl.type

  if (aufgaben && Array.isArray(tpl.tasks) && tpl.tasks.length) {
    const vorhanden = Array.isArray(note?.actionItems) ? note.actionItems : []
    let nr = vorhanden.reduce((m, a) => Math.max(m, a.no || 0), 0)
    patch.actionItems = [
      ...vorhanden,
      ...tpl.tasks.map(a => ({
        ...emptyNoteTask(),
        no: ++nr,
        topic: a.topic || '',
        description: a.description || '',
        responsible: a.responsible || '',
        deadline: a.deadline || fristAus(a.fristTage),
        priority: a.priority || 'mittel',
      })),
    ]
  }
  return patch
}

/** Eine bestehende Notiz als eigene Vorlage – das Gerüst, nicht der Inhalt. */
export const noteToTemplate = (note, label) => ({
  id: `eigen_${uid()}`,
  eigen: true,
  label: String(label || note.subject || 'Eigene Vorlage').slice(0, 80),
  zweck: 'Eigene Vorlage des Büros',
  type: note.type || 'aktennotiz',
  subject: String(note.subject || '').slice(0, 200),
  content: String(note.content || ''),
  // Aufgaben kommen ohne Zuständigen und mit dem Abstand zum heutigen Tag
  // als Frist mit – eine Vorlage soll kein fremdes Datum mitschleppen.
  tasks: (Array.isArray(note.actionItems) ? note.actionItems : [])
    .filter(a => (a.description || a.topic || '').trim())
    .map(a => ({
      topic: a.topic || '',
      description: a.description || '',
      fristTage: a.deadline
        ? Math.max(0, Math.round((Date.parse(a.deadline + 'T12:00:00') - Date.now()) / 86400000))
        : undefined,
    })),
  createdAt: new Date().toISOString(),
})

export const emptyNote = (projectId = null) => ({
  id: uid(),
  projectId,
  type: 'aktennotiz',
  date: today(),
  time: '',
  subject: '',
  content: '',
  linkedContactId: null,
  participants: [],          // Teilnehmer aus Kontakten: { id, name, company, email }
  // Aufgaben aus der Notiz – gleiche Felder wie eine Maßnahme im Protokoll,
  // damit die Übernahme dorthin eine Kopie ist und keine Übersetzung.
  actionItems: [],
  sentAt: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
})

// Aufgabe aus einer Notiz. Bewusst die Felder der Maßnahme (emptyActionItem),
// ohne Freimeldung: die hängt am Protokoll, und dorthin wird die Aufgabe
// übernommen, wenn sie verfolgt werden soll.
export const emptyNoteTask = () => ({
  id: uid(),
  no: 1,
  // Stichwort der Zeile („Fenster OG"). Macht aus der Aufgabenliste eine
  // Punkteliste: Nr. · Thema · Punkt/Ergebnis · Zuständig · Frist · Status.
  topic: '',
  description: '',
  responsible: '',
  deadline: '',
  // Zuständige mit je eigener Frist: [{ name, frist, erledigtAm }].
  // `responsible` und `deadline` werden mitgeschrieben und bleiben die Felder,
  // die Ausdruck, E-Mail, Freimeldung und Suche lesen (src/zustaendige.js).
  zustaendige: [],
  status: 'offen',
  priority: 'mittel',
  // Gesetzt, sobald die Aufgabe als Maßnahme in ein Protokoll übernommen
  // wurde: { protocolId, actionId, datum }. Danach führt die Maßnahme, der
  // Zustand hier folgt ihr (server/maengel.js).
  protocolRef: null,
  statusQuelle: '',
})

export const emptyProtocol = () => ({
  id: uid(),
  meetingType: '',
  subtitle: '',      // freier Untertitel = Protokollbezeichnung (Kopf, Ausdruck, E-Mail)
  projectName: '',
  projectId: null,   // link to project database entry
  date: today(),
  time: '',
  location: '',
  nextMeeting: '',
  nextMeetingTime: '',
  preparedBy: '',
  notes: '',
  predecessorId: null,
  phase: null,           // 'planung' | 'bau' | null
  hideAgenda: false,     // Agenda im Editor ausblenden + NICHT mitdrucken (nur Protokoll)
  itemCarriedFrom: null, // Vorgänger-ID, dessen Protokollpunkte bereits auto-übernommen wurden
  actionCarriedFrom: null, // Vorgänger-ID, dessen offene Maßnahmen bereits auto-übernommen wurden
  isClosed: false,       // protocol is finalized / locked
  closedAt: null,
  participants: [],
  agenda: [],
  agendaSentAt: null,
  agendaGreeting: '',
  agendaItems: [],       // Protokollpunkte
  actionItems: [],
  tiles: [],             // Kacheln in der Sidebar (Dokument-/URL-Links)
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
})

export const emptyParticipant = () => ({
  id: uid(),
  name: '',
  company: '',
  role: '',
  email: '',
  present: true,
  contactId: null,   // link to project contact (for sync detection)
})

// Pre-meeting agenda draft item
export const emptyAgendaDraftItem = () => ({
  id: uid(),
  no: '',
  topic: '',
  time: '',        // optionale Uhrzeit des Themas (HH:MM)
  duration: '',
  responsible: '',
  documents: '',
  linkedProtocolItemId: null,  // links to an existing agendaItem.id (or null = create new)
})

// Builds the plain-text agenda body for the email
export const buildAgendaEmailBody = (protocol) => {
  const { projectName, meetingType, date, time, location, preparedBy, agenda, agendaGreeting, participants } = protocol
  const dateStr = date ? formatDate(date) : '–'
  const timeStr = time ? `${time} Uhr` : ''

  const lines = []

  lines.push(`Einladung zur ${meetingType}`)
  lines.push('='.repeat(50))
  lines.push('')
  lines.push(`Projekt:   ${projectName || '–'}`)
  lines.push(`Datum der Besprechung: ${dateStr}${timeStr ? '   ' + timeStr : ''}`)
  lines.push(`Ort:       ${location || '–'}`)
  if (preparedBy) lines.push(`Einladung: ${preparedBy}`)
  lines.push('')

  if (agendaGreeting) {
    lines.push(agendaGreeting)
    lines.push('')
  }

  lines.push('TAGESORDNUNG')
  lines.push('-'.repeat(50))

  const totalMinutes = agenda.reduce((s, a) => s + (parseInt(a.duration) || 0), 0)

  // Level-1 protocol items without linkedFromAgendaId serve as section headers
  const sectionItems = (protocol.agendaItems ?? []).filter(
    it => it.topic && (it.level ?? 1) === 1 && !it.linkedFromAgendaId
  )

  if (sectionItems.length > 0) {
    // Structured view: section headers from agendaItems, sub-items from agenda[]
    sectionItems.forEach(si => {
      const label = `${si.no ? si.no + ' – ' : ''}${si.topic}`
      lines.push('')
      lines.push(`** ${label} **`)
      const linked = agenda.filter(a => a.linkedProtocolItemId === si.id)
      linked.forEach((item, i) => {
        const no          = si.no ? `${si.no}.${i + 1}` : String(i + 1)
        const topic       = (item.time ? `${item.time} · ` : '') + (item.topic || '(kein Thema)')
        const dur         = item.duration    ? `${item.duration} min` : ''
        const responsible = item.responsible ? `  [${item.responsible}]` : ''
        lines.push(`  ${no.padEnd(4)} ${topic.padEnd(38)} ${dur.padStart(7)}${responsible}`)
        if (item.documents) lines.push(`       Unterlagen: ${item.documents}`)
      })
    })
    // Unlinked agenda items (not under any section)
    const linkedIds = new Set(sectionItems.map(si => si.id))
    const unlinked = agenda.filter(a => !a.linkedProtocolItemId || !linkedIds.has(a.linkedProtocolItemId))
    unlinked.forEach((item, i) => {
      const no          = String(i + 1)
      const topic       = (item.time ? `${item.time} · ` : '') + (item.topic || '(kein Thema)')
      const dur         = item.duration    ? `${item.duration} min` : ''
      const responsible = item.responsible ? `  [${item.responsible}]` : ''
      lines.push(`${no.padEnd(4)} ${topic.padEnd(40)} ${dur.padStart(7)}${responsible}`)
      if (item.documents) lines.push(`     Unterlagen: ${item.documents}`)
    })
  } else {
    agenda.forEach((item, i) => {
      const no          = String(i + 1)
      const topic       = (item.time ? `${item.time} · ` : '') + (item.topic || '(kein Thema)')
      const dur         = item.duration    ? `${item.duration} min` : ''
      const responsible = item.responsible ? `  [${item.responsible}]` : ''
      lines.push(`${no.padEnd(4)} ${topic.padEnd(40)} ${dur.padStart(7)}${responsible}`)
      if (item.documents) lines.push(`     Unterlagen: ${item.documents}`)
    })
  }

  if (agenda.length === 0 && sectionItems.length === 0) lines.push('(keine Tagesordnungspunkte erfasst)')

  lines.push('-'.repeat(50))
  if (totalMinutes > 0) lines.push(`     Geplante Dauer gesamt: ca. ${totalMinutes} min`)
  lines.push('')

  const attending = (participants || []).filter(p => p.present).map(p => p.name).filter(Boolean)
  if (attending.length > 0) {
    lines.push(`Teilnehmer: ${attending.join(', ')}`)
    lines.push('')
  }

  lines.push('Mit freundlichen Grüßen')
  if (preparedBy) lines.push(preparedBy)

  return lines.join('\n')
}

// level: 1 = Hauptpunkt, 2 = Unterpunkt, 3 = Unter-Unterpunkt
// status: 'offen' | 'erledigt'
// carriedGray: true  → item was erledigt in direct predecessor (show gray)
//              false → normal carry or new item
// Items with carriedGray=true AND status='erledigt' are NOT carried to the next protocol
export const emptyAgendaItem = (level = 1) => ({
  id: uid(),
  no: '',
  topic: '',
  discussion: '',
  result: '',
  level,
  status: 'offen',
  assignedTo: '',
  carriedGray: false,
  carriedFromId: null,
  createdAt: new Date().toISOString(),
  attachment: null,   // { name, mimeType, data (base64), size }
  // ── Fremdprotokoll ────────────────────────────────────────────────────────
  // `fremd` steht nur an den BEHÄLTERN eines fremden Protokolls und trägt die
  // Rolle:
  //   { rolle: 'reihe',   bezeichnung, ausgeblendet }
  //       Die REIHE: ein fremdes Protokoll, das fortgeschrieben wird
  //       („TGA-Besprechung"). Darunter hängen seine Ausgaben.
  //   { rolle: 'ausgabe', bezeichnung, nummer, datum, verfasser, eingebundenAm }
  //       EINE AUSGABE dieser Reihe („Nr. 12 vom 02.12.2026").
  // Fehlt `rolle`, ist es eine Ausgabe (Altdaten aus der Zeit vor den Reihen).
  // `fremdNr` steht an den übernommenen Punkten und hält die Nummer, die sie
  // IM FREMDEN PROTOKOLL hatten.
  //
  // Warum nicht einfach in `no`: `renumberItems` schreibt alle Nummern neu,
  // sobald irgendwo ein Punkt gelöscht wird. Die fremde Nummer wäre dann weg,
  // und genau sie braucht man im Gespräch mit dem anderen Büro („euer 4.2").
  fremd: null,
  fremdNr: '',
})

// ── Fremdprotokolle: Reihe, Ausgabe, Ausblenden ──────────────────────────────
//
// Ein fremdes Protokoll ist selten ein Einzelstück. Die TGA-Besprechung tagt
// alle zwei Wochen, und beim nächsten Mal kommt Nr. 13. Damit die Ausgaben
// zusammenbleiben, gibt es zwei Behälter-Ebenen:
//
//   1  Fremdprotokoll  TGA-Besprechung          ← Reihe   (fremd.rolle 'reihe')
//   1.1   Nr. 12 vom 02.12.2026                 ← Ausgabe (fremd.rolle 'ausgabe')
//   1.1.1   [4.2] Lüftungszentrale              ← Punkt   (fremdNr '4.2')
//
// Drei Ebenen sind das Maximum des Protokolls (siehe `renumberItems`). Das
// trägt, weil die Gliederung des fremden Protokolls in `fremdNr` steckt
// („4.2") und nicht in der eigenen Einrückung.
export const FREMD_REIHE   = 'reihe'
export const FREMD_AUSGABE = 'ausgabe'

/** 'reihe' | 'ausgabe' | null — Altdaten ohne `rolle` gelten als Ausgabe. */
export const fremdRolle = (item) =>
  item?.fremd ? (item.fremd.rolle || FREMD_AUSGABE) : null

export const istFremdReihe   = (item) => fremdRolle(item) === FREMD_REIHE
export const istFremdAusgabe = (item) => fremdRolle(item) === FREMD_AUSGABE
/** Gehört der Punkt zu einem fremden Protokoll (Behälter oder Inhalt)? */
export const istFremd = (item) => !!item?.fremd || !!item?.fremdNr

const ebene        = (it) => Math.min(Math.max(it?.level ?? 1, 1), 3)
const teilbaumEnde = (items, idx) => {
  const lvl = ebene(items[idx])
  let i = idx + 1
  while (i < items.length && ebene(items[i]) > lvl) i++
  return i
}

/**
 * Die Behälter über einem Punkt: { reihe, ausgabe } (je null, wenn es keinen
 * gibt). Gesucht wird nach oben über die Einrückung — so steht die Herkunft
 * auch an einem Punkt fest, der selbst nichts davon weiß.
 */
export const fremdKontext = (items = [], idx) => {
  let reihe = null, ausgabe = null
  if (!items[idx]) return { reihe, ausgabe }
  if (istFremdReihe(items[idx]))   reihe   = items[idx]
  if (istFremdAusgabe(items[idx])) ausgabe = items[idx]
  let lvl = ebene(items[idx])
  for (let i = idx - 1; i >= 0 && lvl > 1; i--) {
    if (ebene(items[i]) >= lvl) continue
    lvl = ebene(items[i])
    if (istFremdReihe(items[i]))   reihe   = reihe   || items[i]
    if (istFremdAusgabe(items[i])) ausgabe = ausgabe || items[i]
  }
  return { reihe, ausgabe }
}

/**
 * Ist dieser Punkt ausgeblendet, weil sein fremdes Protokoll ausgeblendet ist?
 * Das Ausblenden sitzt am obersten Behälter und gilt für alles darunter: Es
 * wäre sonst möglich, die Reihe auszublenden und die Punkte trotzdem zu
 * drucken — ohne den Satz, der sagt, dass es nicht die eigene Feststellung ist.
 */
export const fremdAusgeblendet = (items = [], idx) => {
  const it = items[idx]
  if (!it) return false
  if (it.fremd?.ausgeblendet) return true
  const { reihe, ausgabe } = fremdKontext(items, idx)
  return !!(reihe?.fremd?.ausgeblendet || ausgabe?.fremd?.ausgeblendet)
}

/** Die Punkte, die in Druck, PDF und Word erscheinen. */
export const sichtbareItems = (items = []) =>
  items.filter((_, i) => !fremdAusgeblendet(items, i))

/**
 * Die Ziele, an die eine weitere Ausgabe angehängt werden kann:
 * [{ id, name, ausgaben, altbestand }]. `altbestand` heißt: ein fremdes
 * Protokoll aus der Zeit vor den Reihen — es wird beim Anhängen zur Reihe.
 */
export const fremdZiele = (items = []) => {
  const ziele = []
  items.forEach((it, i) => {
    if (istFremdReihe(it)) {
      ziele.push({
        id:    it.id,
        name:  (it.fremd.bezeichnung || it.topic || 'Fremdprotokoll').trim(),
        ausgaben: items.slice(i + 1, teilbaumEnde(items, i)).filter(istFremdAusgabe).length,
        altbestand: false,
      })
    } else if (istFremdAusgabe(it) && !fremdKontext(items, i).reihe) {
      ziele.push({
        id:    it.id,
        name:  (it.fremd.bezeichnung || it.topic || 'Fremdprotokoll').trim(),
        ausgaben: 1,
        altbestand: true,
      })
    }
  })
  return ziele
}

/**
 * Eine weitere Ausgabe einhängen.
 *
 * `zielId` null → neue Reihe am Ende. Zeigt `zielId` auf eine Reihe, kommt die
 * Ausgabe hinter deren letzte. Zeigt es auf ein einzelnes fremdes Protokoll aus
 * den Altdaten, wird daraus erst eine Reihe: Der Behälter rückt eine Ebene ein,
 * seine Punkte mit ihm, und darüber entsteht die Reihe.
 *
 * `reihe`, `ausgabe` und `punkte` sind fertige Punkte (Titel, Text und
 * Kennzeichnung baut der Aufrufer) — hier wird nur Position und Ebene gesetzt.
 */
export const fremdAnhaengen = (items = [], zielId, { reihe, ausgabe, punkte = [] }) => {
  const liste = [...items]
  const auf   = (it, lvl) => ({ ...it, level: Math.min(lvl, 3) })
  const neu   = (lvl) => [auf(ausgabe, lvl), ...punkte.map(p => auf(p, lvl + 1))]

  let zielIdx = zielId ? liste.findIndex(it => it.id === zielId) : -1
  // Eine Ausgabe als Ziel: gemeint ist ihre Reihe.
  if (zielIdx >= 0 && istFremdAusgabe(liste[zielIdx])) {
    const r = fremdKontext(liste, zielIdx).reihe
    if (r) zielIdx = liste.findIndex(it => it.id === r.id)
  }

  // 1 · Neue Reihe am Ende
  if (zielIdx < 0) return renumberItems([...liste, auf(reihe, 1), ...neu(2)])

  // 2 · Bestehende Reihe
  if (istFremdReihe(liste[zielIdx])) {
    const ende = teilbaumEnde(liste, zielIdx)
    return renumberItems([...liste.slice(0, ende), ...neu(2), ...liste.slice(ende)])
  }

  // 3 · Altbestand: einzelnes fremdes Protokoll wird zur Reihe
  const ende  = teilbaumEnde(liste, zielIdx)
  const alt   = liste.slice(zielIdx, ende)
  const stufe = ebene(liste[zielIdx])
  // Eingerückt wird um den Abstand zur Ebene 2. Mehr als Ebene 3 gibt es
  // nicht: Ein Unterpunkt, der dort schon steht, bleibt stehen, statt aus der
  // Gliederung zu fallen.
  const tiefer = alt.map(it => auf(it, ebene(it) + (2 - stufe)))
  return renumberItems([
    ...liste.slice(0, zielIdx),
    auf({
      ...reihe,
      fremd: {
        ...(reihe?.fremd || {}),
        rolle:        FREMD_REIHE,
        // War das Einzelstueck ausgeblendet, bleibt es das auch als Reihe.
        ausgeblendet: !!liste[zielIdx].fremd?.ausgeblendet,
      },
    }, 1),
    ...tiefer,
    ...neu(2),
    ...liste.slice(ende),
  ])
}

/**
 * Der Name der Reihe aus der Bezeichnung einer Ausgabe.
 *
 * Im Kopf eines fremden Protokolls steht meist „Protokoll der TGA-Besprechung
 * Nr. 12". Die Nummer gehört an die Ausgabe, nicht an die Reihe — sonst hieße
 * die Reihe für immer nach ihrer ersten Ausgabe, und die Folgeausgabe Nr. 13
 * stünde unter „… Nr. 12".
 */
export const fremdReiheTitel = (bezeichnung) => {
  const roh = String(bezeichnung ?? '').trim()
  const ohne = roh.replace(/[\s,;·–-]*(?:nr\.?|nummer)\s*[\d/.-]+\s*$/i, '').trim()
  return ohne || roh
}

/**
 * Alle Nummern neu aus der Position ableiten. Stand bis Dezember 2026 in
 * `ProtocolItems`; liegt hier, weil auch das Einhängen eines fremden
 * Protokolls neu nummerieren muss.
 */
export const renumberItems = (items = []) => {
  const parentNo = { 1: '', 2: '', 3: '' }
  const counter  = { 1: 0,  2: 0,  3: 0  }
  return items.map(item => {
    const lvl = ebene(item)
    if (lvl < 3) counter[3] = 0
    if (lvl < 2) counter[2] = 0
    counter[lvl]++
    let no
    if      (lvl === 1) { no = String(counter[1]);             parentNo[1] = no }
    else if (lvl === 2) { no = `${parentNo[1]}.${counter[2]}`; parentNo[2] = no }
    else                { no = `${parentNo[2]}.${counter[3]}` }
    return { ...item, no }
  })
}

export const emptyActionItem = () => ({
  id: uid(),
  no: '',
  title: '',              // Kurztitel der Aufgabe (in E-Mail erkennbar)
  description: '',
  art: '',                // Art der Aufgabe: planung | ausfuehrung | ag | gp
  responsible: '',
  deadline: '',
  // Zuständige mit je eigener Frist: [{ name, frist, erledigtAm }].
  // `responsible` und `deadline` werden mitgeschrieben und bleiben die Felder,
  // die Ausdruck, E-Mail, Freimeldung und Suche lesen (src/zustaendige.js).
  zustaendige: [],
  status: 'offen',
  priority: 'mittel',
  remarks: '',
  carriedFromId: null,
  completedAt: null,
  protocolItemId: null,   // links to an agendaItem.id when added from within a protocol point
  // Seit wann es diese Maßnahme gibt. Wie beim Protokollpunkt das Datum der
  // BESPRECHUNG, nicht der Zeitpunkt der Eingabe: Bei Vor- und Nachbereitung
  // stünde sonst ein Datum da, an dem niemand darüber gesprochen hat. Beim
  // Übernehmen in die Folgesitzung bleibt es stehen — die Frage lautet „seit
  // wann steht das drin", nicht „wann wurde es zuletzt kopiert".
  createdAt: new Date().toISOString(),
})

// ── Wann wurde eine Maßnahme angelegt? ──────────────────────────────────────
//
// `createdAt` gibt es erst seit Dezember 2026. Für alles, was vorher angelegt
// wurde, wird das Datum hergeleitet: Über `carriedFromId` lässt sich die
// Übernahmekette zurückverfolgen bis zu dem Protokoll, in dem die Maßnahme
// zuerst stand. Dessen Besprechungsdatum ist die Antwort.
//
// Ohne diese Herleitung stünde bei jeder übernommenen Altmaßnahme das Datum
// der aktuellen Sitzung — also gerade bei denen falsch, die am längsten
// mitlaufen und bei denen die Frage am häufigsten aufkommt.
const findeMassnahme = (protokolle, id) => {
  for (const p of protokolle ?? []) {
    const a = (p.actionItems ?? []).find(x => x.id === id)
    if (a) return { action: a, protokoll: p }
  }
  return null
}

export const massnahmeErstellt = (action, protokolle = [], protokollDatum = null) => {
  if (!action) return ''
  if (action.createdAt) return String(action.createdAt).slice(0, 10)

  let aktuell = action
  let datum   = protokollDatum || ''
  const gesehen = new Set([action.id])
  while (aktuell?.carriedFromId && !gesehen.has(aktuell.carriedFromId)) {
    gesehen.add(aktuell.carriedFromId)
    const vorher = findeMassnahme(protokolle, aktuell.carriedFromId)
    if (!vorher) break
    if (vorher.action.createdAt) return String(vorher.action.createdAt).slice(0, 10)
    if (vorher.protokoll.date) datum = vorher.protokoll.date
    aktuell = vorher.action
  }
  return datum
}

// ── Zu welchem Protokollpunkt gehört eine Maßnahme? ─────────────────────────
//
// Eine Maßnahme, die in einem Punkt entsteht, trägt dessen ID in
// `protocolItemId`. Das reicht im Protokoll, in dem sie entstanden ist.
//
// **Wird sie in ein Folgeprotokoll übernommen, reicht es nicht mehr:** Der
// Punkt wird beim Übernehmen kopiert und bekommt eine neue ID
// (`carryProtocolItems`), die Maßnahme zeigt aber weiter auf die alte. Der
// Bezug war damit im Folgeprotokoll verloren — und gerade dort braucht man
// ihn, weil offene Maßnahmen von Sitzung zu Sitzung mitlaufen.
//
// Deshalb wird hier zweistufig gesucht: erst die ID selbst, dann der Punkt,
// der von ihr abstammt (`carriedFromId`). Beim Übernehmen wird der Verweis
// zusätzlich mitgezogen (`ProtocolEditor.handleActionCarryover`), sodass die
// Kette über beliebig viele Sitzungen trägt; diese Suche fängt die Altdaten
// ab, in denen das noch nicht geschehen ist.
export const punktZuMassnahme = (action, agendaItems = []) => {
  const id = action?.protocolItemId
  if (!id) return null
  return agendaItems.find(it => it.id === id)
      ?? agendaItems.find(it => it.carriedFromId === id)
      ?? null
}

/** Die Maßnahmen, die zu einem Punkt gehören – Übernahmen eingeschlossen. */
export const massnahmenZuPunkt = (actions = [], punkt, agendaItems = []) =>
  (actions ?? []).filter(a => punktZuMassnahme(a, agendaItems)?.id === punkt?.id)

/** „Pkt. 4.2 – Sprinklerzentrale" oder '' — für Anzeige, Druck, PDF, Word. */
export const punktLabel = (action, agendaItems = [], maxThema = 40) => {
  const punkt = punktZuMassnahme(action, agendaItems)
  if (!punkt) return ''
  const nr    = String(punkt.no || '').trim()
  const thema = String(punkt.topic || '').trim()
  const kurz  = thema.length > maxThema ? thema.slice(0, maxThema - 1).trimEnd() + '…' : thema
  // Ein Punkt ohne Nummer ist die Ausnahme (die Nummer wird beim Anlegen
  // vorgeschlagen), aber „Pkt. – – Dach" liest sich wie ein Fehler.
  if (!nr)   return kurz ? `Punkt „${kurz}“` : ''
  return kurz ? `Pkt. ${nr} – ${kurz}` : `Pkt. ${nr}`
}

// BIM-Issues und Planprüfungen werden als Maßnahme ins Protokoll gespiegelt.
// Ihr Status wird in der jeweiligen Datenquelle gepflegt, nicht am Spiegel –
// der bleibt für immer auf "offen". Sie zählen deshalb nie als reguläre
// Maßnahme und werden in eigenen Abschnitten dargestellt.
export const isMirrorAction = (a) => !!a.bimIssueId || !!a.planReviewId

// Wird eine offene Maßnahme in ein Folgeprotokoll übernommen, entsteht dort eine
// Kopie mit carriedFromId → ID des Originals. Das Original bleibt im Vorgänger
// stehen (historischer Beleg) und behält seinen Status. In projektweiten
// Übersichten und Statusmeldungen darf deshalb NUR die jüngste Kopie zählen –
// sonst erscheint dieselbe Maßnahme je Protokoll der Kette erneut.
// Liefert die IDs aller Maßnahmen, die von einer Kopie abgelöst wurden.
// IDs sind global eindeutig (uid), daher gefahrlos über alle Protokolle bildbar.
export const supersededActionIds = (protocols) => {
  const ids = new Set()
  for (const p of protocols ?? []) {
    for (const a of (p.actionItems ?? [])) {
      if (a.carriedFromId) ids.add(a.carriedFromId)
    }
  }
  return ids
}

// Die eine Definition einer "regulären, aktuellen Maßnahme" für alle projekt-
// weiten Ansichten (Projektkachel, Projektübersicht, Maßnahmenbereich, Bericht):
// ohne Spiegel-Einträge und ohne in ein Folgeprotokoll übernommene Vorgänger.
// protos       – Protokolle, deren Maßnahmen gelistet werden sollen
// allProtocols – Gesamtbestand zur Ermittlung der Übernahmen (Folgeprotokolle
//                können außerhalb von protos liegen); Default: protos
export const liveActionItems = (protos, allProtocols) => {
  const superseded = supersededActionIds(allProtocols ?? protos)
  return (protos ?? []).flatMap(p => (p.actionItems ?? [])
    .filter(a => !isMirrorAction(a) && !superseded.has(a.id)))
}

// ── Info-Punkte (Zuständigkeit "Info") ───────────────────────────────────────
// Ein Protokollpunkt mit der Zuständigkeit "Info" dient nur der Kenntnisnahme.
// Er wandert durch die Folgeprotokolle, bis er freigemeldet ist – dann fällt er
// aus dem Protokoll heraus und wäre nur noch im alten Protokoll auffindbar.
// Diese Ableitung sammelt die Info-Punkte projektweit: je Information die
// JÜNGSTE Fassung (übernommene Vorgänger fallen weg, wie bei den Maßnahmen),
// mit der Herkunft aus dem Protokoll, in dem sie zuletzt stand.
export const isInfoItem = (item) =>
  (item?.assignedTo ?? '').trim().toLowerCase() === 'info'

export const infoItemsForProject = (protos, allProtocols) => {
  const all = allProtocols ?? protos ?? []
  // In ein Folgeprotokoll übernommene Vorgänger nicht doppelt listen
  const superseded = new Set()
  for (const p of all) {
    for (const it of (p.agendaItems ?? [])) {
      if (it.carriedFromId) superseded.add(it.carriedFromId)
    }
  }
  const rows = []
  for (const p of (protos ?? [])) {
    for (const it of (p.agendaItems ?? [])) {
      if (!isInfoItem(it) || superseded.has(it.id)) continue
      rows.push({
        item: it,
        protocolId:  p.id,
        meetingType: p.meetingType ?? '',
        subtitle:    p.subtitle ?? '',
        date:        p.date ?? '',
        // "Entfallen" = freigemeldet/erledigt → wird nicht mehr weitergetragen
        closed: it.status === 'erledigt',
      })
    }
  }
  return rows.sort((a, b) =>
    (b.date || '').localeCompare(a.date || '') ||
    String(a.item.no || '').localeCompare(String(b.item.no || ''), 'de', { numeric: true }))
}

export const emptyTile = (color = 'night') => ({
  id: uid(),
  label: '',
  kind: 'url',   // 'folder' | 'url' | 'doc'
  url: '',
  color,         // 'night' | 'sky' | 'concrete'
})
