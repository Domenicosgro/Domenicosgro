import React, { useState, useEffect } from 'react'
import { Plus, Trash2, FileText, IndentIncrease, IndentDecrease, Search, X,
         CheckCircle2, Circle, User, Calendar, Paperclip, ExternalLink, GripVertical,
         ChevronRight, ChevronDown, CalendarClock, Info, Eye, EyeOff,
         Files } from 'lucide-react'
import { emptyAgendaItem, emptyActionItem, uid, formatDate, massnahmenZuPunkt,
         renumberItems, istFremdReihe, istFremdAusgabe, fremdKontext,
         fremdAusgeblendet, FREMD_AUSGABE } from '../utils'
import RichTextEditor, { stripHtml } from './RichTextEditor'
import ContactAutocomplete from './ContactAutocomplete'
import ZustaendigeFeld from './ZustaendigeFeld'
import { zeilenFuerDruck, gemeinsameFrist } from '../zustaendige'
import { attachmentStore } from '../attachmentStore'

const isElectron = typeof window !== 'undefined' && !!window.electronAPI

// Feste Auswahl in der Zuständigkeit eines Protokollpunkts: "Info" = der Punkt
// dient nur der Kenntnisnahme, es gibt keine handelnde Zuständigkeit.
// Modulebene, damit die Referenz stabil bleibt (Memoisierung im Autocomplete).
const ASSIGNEE_EXTRA_OPTIONS = [
  { value: 'Info', hint: 'Zur Information / Kenntnisnahme – keine Zuständigkeit' },
]

const isInfoAssignee = (v) => (v ?? '').trim().toLowerCase() === 'info'

function formatFileSize(bytes) {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

async function openAttachment(attachment) {
  // Support both old format (attachment.data) and new format (attachment.id)
  let base64 = attachment.data ?? null
  if (!base64 && attachment.id) {
    try { base64 = await attachmentStore.load(attachment.id) } catch {}
  }
  if (!base64) {
    alert('Anlage nicht gefunden. Die Datei wurde möglicherweise auf einem anderen Gerät gespeichert.')
    return
  }
  if (isElectron && window.electronAPI.openAttachment) {
    window.electronAPI.openAttachment({ ...attachment, data: base64 })
    return
  }
  const byteChars = atob(base64)
  const byteArr   = new Uint8Array(byteChars.length)
  for (let i = 0; i < byteChars.length; i++) byteArr[i] = byteChars.charCodeAt(i)
  const blob = new Blob([byteArr], { type: attachment.mimeType })
  window.open(URL.createObjectURL(blob), '_blank')
}

const LEVEL_STYLES = {
  1: { indent: '',       label: 'text-sm font-bold text-night',        noStyle: 'text-sm font-bold text-brand-600',     borderL: 'border-l-4 border-night' },
  2: { indent: 'ml-6',   label: 'text-sm font-semibold text-night',    noStyle: 'text-sm font-semibold text-brand-500', borderL: 'border-l-4 border-sky' },
  3: { indent: 'ml-12',  label: 'text-sm font-medium text-night/70',   noStyle: 'text-sm font-medium text-brand-400',   borderL: 'border-l-4 border-concrete' },
}

// ── Hierarchy helpers ─────────────────────────────────────────────────────────

function subtreeEnd(items, parentIdx) {
  const parentLevel = items[parentIdx].level ?? 1
  let i = parentIdx + 1
  while (i < items.length && (items[i].level ?? 1) > parentLevel) i++
  return i
}

// Move item (+ its subtree) so it is placed at insertBeforeIdx in the result array.
function moveSubtree(items, sourceId, insertBeforeIdx) {
  const srcIdx = items.findIndex(it => it.id === sourceId)
  if (srcIdx < 0) return items
  const endIdx   = subtreeEnd(items, srcIdx)
  const subtree  = items.slice(srcIdx, endIdx)
  const size     = subtree.length
  // Prevent inserting inside own subtree
  if (insertBeforeIdx > srcIdx && insertBeforeIdx < endIdx) return items
  const without  = [...items.slice(0, srcIdx), ...items.slice(endIdx)]
  let target     = insertBeforeIdx >= endIdx ? insertBeforeIdx - size : insertBeforeIdx
  target         = Math.max(0, Math.min(target, without.length))
  return [...without.slice(0, target), ...subtree, ...without.slice(target)]
}

// Suggest number for a new child (uses max existing suffix to avoid gaps)
function suggestChildNo(items, parentIdx) {
  const parent      = items[parentIdx]
  const childLvl    = Math.min((parent.level ?? 1) + 1, 3)
  const parentLevel = parent.level ?? 1
  const prefix      = parent.no || String(parentIdx + 1)
  let maxSuffix     = 0
  for (let i = parentIdx + 1; i < items.length; i++) {
    const lvl = items[i].level ?? 1
    if (lvl <= parentLevel) break
    if (lvl === childLvl) {
      const s = parseInt((items[i].no ?? '').split('.').pop()) || 0
      if (s > maxSuffix) maxSuffix = s
    }
  }
  return `${prefix}.${maxSuffix + 1}`
}

function suggestTopNo(items) {
  const max = items
    .filter(it => (it.level ?? 1) === 1)
    .reduce((m, it) => Math.max(m, parseInt(it.no) || 0), 0)
  return String(max + 1)
}

function isHiddenByCollapse(items, idx, collapsed) {
  const lvl = items[idx].level ?? 1
  if (lvl === 1) return false
  let targetLvl = lvl - 1
  for (let i = idx - 1; i >= 0; i--) {
    if ((items[i].level ?? 1) === targetLvl) {
      if (collapsed.has(items[i].id)) return true
      targetLvl--
      if (targetLvl === 0) break
    }
  }
  return false
}

// ── Component ─────────────────────────────────────────────────────────────────


// Kurzform fuer die Nur-Lesen-Zeile am Punkt: "[Meier bis 20.12.2026]", bei
// mehreren mit je eigener Frist "[Meier bis 20.12. / Schulz bis 15.01.]".
function zustaendigKurz(task) {
  const zeilen = zeilenFuerDruck(task, formatDate)
  if (!zeilen.length) return task.deadline ? ` · bis ${formatDate(task.deadline)}` : ''
  const eine = gemeinsameFrist(task, formatDate)
  const namen = zeilen.map(z => z.name + (z.erledigt ? ' \u2713' : '')).join(' / ')
  if (eine) return ` [${namen}] · bis ${eine}`
  const mit = zeilen.filter(z => z.frist)
  if (!mit.length) return ` [${namen}]`
  return ' [' + zeilen.map(z => z.name + (z.erledigt ? ' \u2713' : '') + (z.frist ? ` bis ${z.frist}` : '')).join(' / ') + ']'
}

export default function ProtocolItems({ items, onChange, allTasks = [], onTasksChange = () => {}, readOnly, projectContacts, protocolDate }) {
  const [search,        setSearch]        = useState('')
  const [showCompleted, setShowCompleted] = useState(true)
  // Neu angelegter Punkt: Ansicht springt dorthin und der Titel wird fokussiert.
  const [focusId, setFocusId] = useState(null)
  // Drag-and-drop state
  const [dragId,  setDragId]  = useState(null)   // id of item being dragged
  const [dropIdx, setDropIdx] = useState(null)   // insert-before index in `items`
  // Collapse state. Fremde Protokolle starten zugeklappt: Vierzig fremde
  // Punkte ueber dem eigenen ersten Punkt sind keine Arbeitsgrundlage.
  const [collapsed, setCollapsed] = useState(
    () => new Set((items ?? []).filter(it => it.fremd).map(it => it.id))
  )
  const toggleCollapse = (id) => setCollapsed(prev => {
    const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next
  })
  const hasChildren = (id) => {
    const idx = items.findIndex(it => it.id === id)
    return idx >= 0 && idx + 1 < items.length && (items[idx + 1].level ?? 1) > (items[idx].level ?? 1)
  }

  // Nach dem Anlegen: zum neuen Punkt scrollen und dessen Titelfeld fokussieren,
  // damit man sofort weiterschreiben kann (auch bei langen Protokollen).
  useEffect(() => {
    if (!focusId) return
    const el = document.querySelector(`[data-item-id="${focusId}"]`)
    if (!el) return
    // Erst fokussieren OHNE eigenes Scrollen des Browsers (preventScroll), sonst
    // konkurriert dessen Sprung mit dem sanften Scrollen und das Ziel wird verfehlt.
    el.querySelector('input[data-topic-input]')?.focus({ preventScroll: true })
    // Bewusst 'auto' (Sofortsprung) statt 'smooth': sanftes Scrollen wird bei
    // aktivierter Systemeinstellung "Bewegung reduzieren" unterdrückt – der
    // Sprung zum neuen Punkt muss aber immer stattfinden.
    el.scrollIntoView({ behavior: 'auto', block: 'center' })
    setFocusId(null)
  }, [focusId, items])

  // ── Mutations ──────────────────────────────────────────────────────────────

  // Ein Protokollpunkt trägt das Datum der BESPRECHUNG, nicht den Zeitpunkt der
  // Eingabe – sonst stünde bei Vor-/Nachbereitung ein irreführendes Datum am Punkt.
  const newItem = (level) => {
    const base = emptyAgendaItem(level)
    return protocolDate
      ? { ...base, createdAt: `${protocolDate}T12:00:00.000Z` }
      : base
  }

  const addTop = () => {
    if (readOnly) return
    const item = { ...newItem(1), no: suggestTopNo(items) }
    onChange([...items, item])
    setFocusId(item.id)
  }

  const addChild = (parentId) => {
    if (readOnly) return
    const parentIdx = items.findIndex(it => it.id === parentId)
    if (parentIdx < 0) return
    const parent     = items[parentIdx]
    const childLevel = Math.min((parent.level ?? 1) + 1, 3)
    const no         = suggestChildNo(items, parentIdx)
    const insertAt   = subtreeEnd(items, parentIdx)
    const next       = [...items]
    // Jeder Unterpunkt übernimmt zunächst den Titel des übergeordneten Punkts
    // (Ebene 2 vom Hauptpunkt, Ebene 3 vom Unterpunkt) – bleibt frei änderbar.
    const topic      = parent.topic || ''
    const item       = { ...newItem(childLevel), no, topic }
    next.splice(insertAt, 0, item)
    onChange(next)
    setFocusId(item.id)
    // Eltern aufklappen, damit der neue Unterpunkt auch sichtbar ist
    setCollapsed(prev => { const n = new Set(prev); n.delete(parentId); return n })
  }

  const update = (id, field, value) => {
    if (readOnly) return
    onChange(items.map(it => it.id === id ? { ...it, [field]: value } : it))
  }

  // Called when the user finishes editing the `no` field.
  // Interprets the typed number to derive level + parent, then moves the item
  // to the right position and renumbers the whole list.
  const handleNoBlur = (id, typedNo) => {
    if (readOnly) return
    const raw = typedNo.trim()
    if (!raw) return
    const parts    = raw.split('.')
    const newLevel = Math.min(parts.length, 3)

    // Update level from the typed number
    let next = items.map(it => it.id === id ? { ...it, no: raw, level: newLevel } : it)

    if (newLevel === 1) {
      // Top-level: insert after the top-level item whose number is just below the target
      const targetNum = parseInt(parts[0]) || 1
      const topItems  = next.filter(it => (it.level ?? 1) === 1 && it.id !== id)
      const prev      = topItems.filter(it => (parseInt(it.no) || 0) < targetNum).pop()
      const insertAt  = prev
        ? subtreeEnd(next, next.findIndex(it => it.id === prev.id))
        : 0
      next = moveSubtree(next, id, insertAt)
    } else {
      // Find the parent by prefix (e.g., "2" for "2.3")
      const parentNo  = parts.slice(0, -1).join('.')
      const parentItem = next.find(it => it.no === parentNo)
      if (parentItem) {
        const parentIdx = next.findIndex(it => it.id === parentItem.id)
        const insertAt  = subtreeEnd(next, parentIdx)
        next = moveSubtree(next, id, insertAt)
      }
    }

    onChange(renumberItems(next))
  }

  // ── Einen fremden Punkt uebernehmen ───────────────────────────────────────
  //
  // Von einem fremden Protokoll sind meistens zwei oder drei Punkte fuer uns
  // relevant, nicht alle vierzig. Der Fremdabschnitt ist die Arbeitsgrundlage,
  // das hier macht daraus etwas Eigenes:
  //
  //   als eigenen Punkt  -> neuer Hauptpunkt am Ende, mit Quellenangabe
  //   als Massnahme      -> neue Massnahme, ebenfalls mit Quellenangabe
  //
  // **Die Quelle steht im Text, nicht nur in einer Verknuepfung.** Wer den
  // Fremdabschnitt spaeter loescht, soll an der uebernommenen Stelle immer
  // noch lesen koennen, woher sie stammt. Deshalb bekommt die Massnahme auch
  // keine protocolItemId auf den fremden Punkt: Sie wuerde mit ihm
  // verschwinden.
  const quelleText = (item, idx) => {
    // Die Titel der Behaelter sind die Herkunft: Sie sind beim Einhaengen
    // zusammengesetzt worden (Bezeichnung, Nummer, Datum) und seitdem
    // womoeglich von Hand korrigiert. Sie noch einmal aus den Einzelteilen
    // zu bauen hiesse, eine zweite Wahrheit zu fuehren - und sie stand beim
    // ersten Versuch prompt als "Nr. 12 Nr. 12" da.
    //
    // Reihe UND Ausgabe: Die Reihe heisst "TGA-Besprechung", die Ausgabe
    // "Nr. 12 vom 02.12.2026". Nur eine von beiden waere keine Quellenangabe.
    const { reihe, ausgabe } = fremdKontext(items, idx)
    const teile = [reihe?.topic, ausgabe?.topic].map(t => (t || '').trim()).filter(Boolean)
    const herkunft = teile.join(', ') || 'fremdes Protokoll'
    return `Quelle: ${herkunft}${item.fremdNr ? `, Pkt. ${item.fremdNr}` : ''}`
  }

  // ── Kennzeichnen und ausblenden ────────────────────────────────────────────
  //
  // Nicht jedes fremde Protokoll kommt als Datei. Manches wird abgetippt oder
  // aus einer Mail eingefuegt, und dann muss ein eigener Punkt nachtraeglich
  // als Fremdprotokoll zu kennzeichnen sein - sonst liest der Empfaenger die
  // Wiedergabe als eigene Feststellung.
  const alsFremdKennzeichnen = (id) => {
    if (readOnly) return
    const heute = new Date().toISOString().slice(0, 10)
    onChange(items.map(it => it.id === id ? {
      ...it,
      fremd: {
        rolle:         FREMD_AUSGABE,
        bezeichnung:   (it.topic || '').trim(),
        nummer:        '',
        datum:         '',
        verfasser:     '',
        eingebundenAm: heute,
        ausgeblendet:  false,
      },
    } : it))
  }

  const fremdKennzeichnungWeg = (id) => {
    if (readOnly) return
    onChange(items.map(it => it.id === id ? { ...it, fremd: null } : it))
  }

  // Ausblenden heisst: nicht mitdrucken. Am Bildschirm bleibt der Abschnitt
  // erreichbar - man muss darin arbeiten koennen, auch wenn er nicht in den
  // Umlauf geht. Beim Ausblenden faltet er sich einmal zusammen.
  const fremdSichtbarkeit = (id) => {
    if (readOnly) return
    const jetztAus = !items.find(it => it.id === id)?.fremd?.ausgeblendet
    onChange(items.map(it => it.id === id
      ? { ...it, fremd: { ...(it.fremd || {}), ausgeblendet: jetztAus } }
      : it))
    if (jetztAus) setCollapsed(prev => new Set(prev).add(id))
  }

  const fremdUebernehmen = (item, idx, art) => {
    if (readOnly) return
    const quelle = quelleText(item, idx)

    if (art === 'massnahme') {
      const nr = String(allTasks.length + 1)
      onTasksChange([...allTasks, {
        ...emptyActionItem(),
        no: nr,
        title:       item.topic || '',
        description: [stripHtml(item.discussion || '').trim(), quelle].filter(Boolean).join('\n'),
        ...(protocolDate ? { createdAt: `${protocolDate}T12:00:00.000Z` } : {}),
      }])
    } else {
      const neuerPunkt = {
        ...newItem(1),
        no:    suggestTopNo(items),
        topic: item.topic || '',
        discussion: `${item.discussion || ''}<p><em>${quelle}</em></p>`,
      }
      onChange([...items.map(it => it.id === item.id ? { ...it, uebernommen: true } : it), neuerPunkt])
      setFocusId(neuerPunkt.id)
      return
    }
    // Bei der Massnahme den fremden Punkt getrennt markieren (onChange und
    // onTasksChange sind zwei verschiedene Wege ins Protokoll).
    onChange(items.map(it => it.id === item.id ? { ...it, uebernommen: true } : it))
  }

  // ── Per-item inline tasks ──────────────────────────────────────────────────
  // Nicht ueber die rohe ID vergleichen: Eine uebernommene Massnahme zeigt
  // noch auf den Punkt der Vorsitzung, der hier eine neue ID hat.
  const itemTasks  = (itemId) =>
    massnahmenZuPunkt(allTasks, items.find(it => it.id === itemId), items)

  const addTask = (protocolItemId) => {
    // Wie beim Punkt: das Datum der BESPRECHUNG, nicht der Eingabe.
    const newTask = {
      ...emptyActionItem(), protocolItemId, no: String(allTasks.length + 1),
      ...(protocolDate ? { createdAt: `${protocolDate}T12:00:00.000Z` } : {}),
    }
    onTasksChange([...allTasks, newTask])
  }
  // Die Zustaendigen schreiben drei Felder zusammen (src/zustaendige.js).
  const patchTask = (taskId, felder) =>
    onTasksChange(allTasks.map(t => (t.id === taskId ? { ...t, ...felder } : t)))

  const updateTask = (taskId, field, value) => {
    onTasksChange(allTasks.map(t => {
      if (t.id !== taskId) return t
      const upd = { ...t, [field]: value }
      if (field === 'status') upd.completedAt = value === 'erledigt' ? new Date().toISOString() : null
      return upd
    }))
  }
  const removeTask = (taskId) => onTasksChange(allTasks.filter(t => t.id !== taskId))
  const toggleTask = (taskId) => onTasksChange(allTasks.map(t =>
    t.id === taskId ? { ...t, status: t.status === 'erledigt' ? 'offen' : 'erledigt',
      completedAt: t.status !== 'erledigt' ? new Date().toISOString() : null } : t
  ))

  const handleAttachFile = (id, file) => {
    if (!file) return
    if (file.size > 20 * 1024 * 1024) { alert('Datei ist zu groß (max. 20 MB).'); return }
    const reader = new FileReader()
    reader.onload = async (e) => {
      const base64 = e.target.result.split(',')[1]
      const attId  = uid()
      try {
        await attachmentStore.save(attId, base64)
        update(id, 'attachment', { name: file.name, mimeType: file.type || 'application/octet-stream', size: file.size, id: attId })
      } catch {
        alert('Anlage konnte nicht gespeichert werden.')
      }
    }
    reader.readAsDataURL(file)
  }

  const toggleDone = (id) => {
    if (readOnly) return
    onChange(items.map(it =>
      it.id === id ? { ...it, status: it.status === 'erledigt' ? 'offen' : 'erledigt' } : it
    ))
  }

  // ── Wie alt ist dieser Punkt, und was haengt an ihm? ──────────────────────
  //
  // Ein Punkt, der aus einer frueheren Besprechung mitlaeuft, ist etwas
  // anderes als einer, den man gerade eben angelegt hat: An ihm haengt
  // Geschichte. Einmal geloescht, ist nicht mehr nachvollziehbar, dass es ihn
  // gab - in der Kette klafft eine Luecke, und die faellt erst auf, wenn
  // jemand danach fragt.
  //
  // Deshalb wird vor dem Loeschen gefragt, und zwar mit Inhalt: seit wann der
  // Punkt mitlaeuft, wie viele Unterpunkte und Aufgaben mitgehen. Und mit dem
  // Hinweis auf den Weg, der fast immer der richtige ist: **freimelden statt
  // loeschen.** Dann bleibt der Punkt grau in der Kette stehen.
  const loeschFolgen = (id) => {
    const idx = items.findIndex(it => it.id === id)
    if (idx < 0) return null
    const end       = subtreeEnd(items, idx)
    const betroffen = items.slice(idx, end)
    const ids       = new Set(betroffen.flatMap(it => [it.id, it.carriedFromId]).filter(Boolean))
    const item      = items[idx]
    // „Aelter" heisst: Der Punkt stand schon in einer frueheren Besprechung -
    // entweder uebernommen, oder sein Datum liegt vor diesem Protokoll.
    const datum     = String(item.createdAt || '').slice(0, 10)
    const aelter    = !!item.carriedFromId
                      || (!!datum && !!protocolDate && datum < protocolDate)
    return {
      item, idx, aelter, datum,
      unterpunkte: betroffen.length - 1,
      aufgaben:    allTasks.filter(a => ids.has(a.protocolItemId)).length,
    }
  }

  // Der Punkt, dessen Loeschung gerade nachgefragt wird.
  const [loeschFrage, setLoeschFrage] = useState(null)

  const removeFragen = (id) => {
    if (readOnly) return
    const folgen = loeschFolgen(id)
    if (!folgen) return
    // Ohne Geschichte und ohne Anhang: direkt weg. Eine Rueckfrage bei jedem
    // frisch angelegten, leeren Punkt waere nur im Weg.
    if (!folgen.aelter && !folgen.unterpunkte && !folgen.aufgaben) { remove(id); return }
    setLoeschFrage(folgen)
  }

  const freimeldenStattLoeschen = (id) => {
    onChange(items.map(it => it.id === id
      ? { ...it, status: 'erledigt', carriedGray: true }
      : it))
    setLoeschFrage(null)
  }

  const remove = (id) => {
    if (readOnly) return
    const idx = items.findIndex(it => it.id === id)
    if (idx < 0) return
    // Den kompletten Teilbaum löschen (Punkt + alle Unterpunkte)
    const end        = subtreeEnd(items, idx)
    // Auch die Herkunfts-IDs mitnehmen, sonst bleiben die Aufgaben einer
    // uebernommenen Gruppe als Waisen stehen: Sie zeigen auf den Punkt der
    // Vorsitzung, nicht auf den hier geloeschten.
    const geloescht  = items.slice(idx, end)
    const removedIds = new Set(
      geloescht.flatMap(it => [it.id, it.carriedFromId]).filter(Boolean))
    const next       = [...items.slice(0, idx), ...items.slice(end)]
    // Neu durchnummerieren, damit keine Lücke entsteht (1, 2, 4 → 1, 2, 3)
    onChange(renumberItems(next))
    // Verwaiste Aufgaben der gelöschten Punkte mitlöschen
    const remaining = allTasks.filter(t => !removedIds.has(t.protocolItemId))
    if (remaining.length !== allTasks.length) onTasksChange(remaining)
    setLoeschFrage(null)
  }

  const reactivate = (id) => {
    if (readOnly) return
    onChange(items.map(it => it.id === id ? { ...it, status: 'offen', carriedGray: false } : it))
  }

  const changeLevel = (id, delta) => {
    if (readOnly) return
    const idx      = items.findIndex(it => it.id === id)
    const cur      = items[idx]
    const newLevel = Math.min(3, Math.max(1, (cur.level ?? 1) + delta))
    // Beim Einrücken den Titel des jeweils übergeordneten Punkts übernehmen
    // (Ebene 2 ← Hauptpunkt, Ebene 3 ← Unterpunkt) – nur wenn noch kein Titel
    // gesetzt ist, damit vorhandene Eingaben nie überschrieben werden.
    let topicPatch = {}
    if (newLevel > (cur.level ?? 1) && !(cur.topic || '').trim()) {
      const parentLevel = newLevel - 1
      for (let i = idx - 1; i >= 0; i--) {
        const l = items[i].level ?? 1
        if (l === parentLevel) { topicPatch = { topic: items[i].topic || '' }; break }
        if (l < parentLevel) break   // übergeordnete Ebene übersprungen → kein Elternteil
      }
    }
    const next = items.map(it => it.id === id
      ? { ...it, level: newLevel, ...topicPatch }
      : it)
    onChange(renumberItems(next))
  }

  // ── Drag & Drop ────────────────────────────────────────────────────────────

  const handleDragStart = (e, id) => {
    setDragId(id)
    e.dataTransfer.effectAllowed = 'move'
    // Needed for Firefox
    e.dataTransfer.setData('text/plain', id)
  }

  const handleDragEnd = () => { setDragId(null); setDropIdx(null) }

  // Called by the drop-zone divs between items
  const handleDropZoneDragOver = (e, idx) => {
    if (!dragId) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setDropIdx(idx)
  }

  const handleDropZoneDrop = (e, insertBeforeIdx) => {
    e.preventDefault()
    if (!dragId) return
    const moved    = moveSubtree(items, dragId, insertBeforeIdx)
    const numbered = renumberItems(moved)
    onChange(numbered)
    setDragId(null)
    setDropIdx(null)
  }

  // ── Filtering ──────────────────────────────────────────────────────────────

  const q             = search.trim().toLowerCase()
  const completedCount = items.filter(it => it.status === 'erledigt' && !it.carriedGray).length
  // Neu eingefügte Punkte (ohne carriedFromId) nur hervorheben, wenn es auch
  // übernommene Punkte gibt – im Erstprotokoll ist ohnehin alles neu.
  const hasCarried    = items.some(it => it.carriedFromId)
  const dndActive     = !q && !readOnly   // disable DnD while searching

  const visible = items.filter((it, idx) => {
    if (q) return (
      it.topic.toLowerCase().includes(q) ||
      it.discussion.toLowerCase().includes(q) ||
      (it.assignedTo ?? '').toLowerCase().includes(q) ||
      (it.no ?? '').toLowerCase().includes(q)
    )
    // Eingeklappte Unterpunkte NICHT herausfiltern – sie werden nur am Bildschirm
    // per CSS ausgeblendet (hidden print:block), damit der Ausdruck vollständig bleibt.
    if (!showCompleted && it.status === 'erledigt' && !it.carriedGray) return false
    return true
  })

  const searchHitsCompleted = q && visible.some(it => it.status === 'erledigt')

  // ── Drop zone (thin bar between items) ────────────────────────────────────

  const DropZone = ({ insertBeforeIdx }) => {
    if (!dndActive || !dragId) return null
    const active = dropIdx === insertBeforeIdx
    return (
      <div
        className={`h-1.5 rounded transition-colors ${active ? 'bg-sky' : 'bg-transparent'}`}
        onDragOver={e => handleDropZoneDragOver(e, insertBeforeIdx)}
        onDragLeave={() => setDropIdx(null)}
        onDrop={e => handleDropZoneDrop(e, insertBeforeIdx)}
      />
    )
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-3">
      {/* Section header */}
      <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-gray-200">
        <div className="flex items-center gap-3 flex-wrap">
          <h2 className="section-title"><FileText size={16} /> Protokollpunkte</h2>
          {completedCount > 0 && <span className="badge-green">{completedCount} freigemeldet</span>}
        </div>
        {!readOnly && (
          <button className="btn-primary btn-sm no-print" onClick={addTop}>
            <Plus size={13} /> Hauptpunkt
          </button>
        )}
      </div>

      {/* Search */}
      {items.length > 0 && (
        <div className="flex gap-2 flex-wrap no-print">
          <div className="relative flex-1 min-w-48">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              className="input pl-9 pr-9"
              placeholder="Protokollpunkte durchsuchen (auch freigemeldete)…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            {search && (
              <button className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600" onClick={() => setSearch('')}>
                <X size={14} />
              </button>
            )}
          </div>
          {completedCount > 0 && !q && (
            <button className="btn-secondary text-xs" onClick={() => setShowCompleted(v => !v)}>
              {showCompleted ? 'Freigemeldete ausblenden' : 'Freigemeldete einblenden'}
            </button>
          )}
        </div>
      )}

      {searchHitsCompleted && (
        <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded px-3 py-1.5 no-print">
          Suche zeigt auch freigemeldete Punkte.
        </p>
      )}

      {items.length === 0 && (
        <p className="text-sm text-gray-400 italic py-2">Keine Protokollpunkte erfasst.</p>
      )}
      {visible.length === 0 && items.length > 0 && (
        <p className="text-sm text-gray-400 italic py-2">
          {q ? 'Keine Treffer.' : 'Alle Punkte freigemeldet.'}
        </p>
      )}

      {/* Items list */}
      <div className="space-y-2" onDragLeave={() => setDropIdx(null)}>
        {/* Drop zone before first item */}
        <DropZone insertBeforeIdx={0} />

        {visible.map((item, visIdx) => {
          const realIdx = items.findIndex(it => it.id === item.id)
          const lvl     = item.level ?? 1
          const s       = LEVEL_STYLES[lvl]
          const done    = item.status === 'erledigt'
          const gray    = done && item.carriedGray
          const isNew   = hasCarried && !item.carriedFromId
          const isDragging = dragId === item.id
          // Durch Einklappen verborgen: am Bildschirm aus, im Ausdruck sichtbar.
          const hiddenByCollapse = !q && isHiddenByCollapse(items, realIdx, collapsed)
          // Ausgeblendetes Fremdprotokoll: genau umgekehrt - am Bildschirm da,
          // im Ausdruck nicht. Gilt fuer den Behaelter und alles darunter.
          const fremdWeg   = fremdAusgeblendet(items, realIdx)
          const istReihe   = istFremdReihe(item)
          const istAusgabe = istFremdAusgabe(item)
          // Anzahl der durch Einklappen dieses Punkts verborgenen Unterpunkte
          const collapsedCount = collapsed.has(item.id) ? subtreeEnd(items, realIdx) - realIdx - 1 : 0

          return (
            <div key={item.id} data-item-id={item.id} className={`protocol-item ${isDragging ? 'opacity-40' : ''} ${hiddenByCollapse ? 'hidden print:block' : ''} ${fremdWeg ? 'no-print' : ''}`}>
              <div
                className={`${s.indent} print-level-${lvl} rounded-lg ${s.borderL} pl-2 pr-3 py-3 space-y-2
                  ${gray ? 'bg-gray-50 opacity-60'
                    : item.fremd ? 'bg-slate-100 border-l-slate-400'
                    : item.fremdNr ? 'bg-slate-50'
                    : done ? 'bg-green-50' : isNew ? 'bg-amber-50 protocol-item-new' : 'bg-white'}`}
              >
                {/* Row 1: collapse + drag handle + number + topic + controls */}
                <div className="flex items-start gap-2">

                  {/* Collapse toggle */}
                  {lvl <= 2 && (
                    <button
                      className={`flex-shrink-0 mt-0.5 no-print transition-colors ${
                        hasChildren(item.id) ? 'text-gray-400 hover:text-brand-600' : 'invisible'
                      }`}
                      onClick={() => toggleCollapse(item.id)}
                      tabIndex={hasChildren(item.id) ? 0 : -1}
                      title={collapsed.has(item.id) ? 'Unterpunkte einblenden' : 'Unterpunkte ausblenden'}
                    >
                      {collapsed.has(item.id) ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                    </button>
                  )}

                  {/* Drag handle – nur der Griff ist ziehbar, damit Text im Punkt frei markierbar/kopierbar bleibt */}
                  {dndActive && !gray && (
                    <div
                      className="flex-shrink-0 mt-1 text-gray-300 hover:text-gray-500 cursor-grab no-print"
                      title="Zum Verschieben am Griff ziehen"
                      draggable
                      onDragStart={e => handleDragStart(e, item.id)}
                      onDragEnd={handleDragEnd}
                    >
                      <GripVertical size={14} />
                    </div>
                  )}

                  {/* Editable number */}
                  <div className="flex-shrink-0 w-14">
                    {readOnly || gray
                      ? <span className={`${s.noStyle} ${done ? 'opacity-50' : ''}`}>{item.no || '–'}</span>
                      : <input
                          className={`input py-0.5 text-center font-semibold ${s.noStyle} ${done ? 'opacity-50' : ''}`}
                          value={item.no}
                          title="Nummer ändern und Enter/Tab drücken um den Punkt automatisch zu verschieben"
                          onChange={e => update(item.id, 'no', e.target.value)}
                          onBlur={e  => handleNoBlur(item.id, e.target.value)}
                          onKeyDown={e => { if (e.key === 'Enter') e.target.blur() }}
                          placeholder="Nr."
                        />
                    }
                  </div>

                  {!readOnly && !gray && (
                    <button
                      className={`flex-shrink-0 mt-0.5 no-print transition-colors ${done ? 'text-green-600 hover:text-gray-400' : 'text-gray-300 hover:text-green-500'}`}
                      onClick={() => toggleDone(item.id)}
                      title={done ? 'Als offen markieren' : 'Als freigemeldet markieren'}
                    >
                      {done ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                    </button>
                  )}
                  {gray && (
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="badge text-xs bg-gray-200 text-gray-500">Freigemeldet (Vorgänger)</span>
                      {!readOnly && (
                        <button className="text-xs text-brand-600 hover:text-brand-800 underline no-print"
                          onClick={() => reactivate(item.id)} title="Punkt wieder aktivieren">
                          Reaktivieren
                        </button>
                      )}
                    </div>
                  )}
                  {/* Fremdprotokoll: Der Behälter traegt die Herkunft, die Punkte
                      darunter ihre fremde Nummer. Beides wird MITGEDRUCKT -
                      ein fremdes Protokoll darf nicht aussehen wie eine eigene
                      Feststellung. */}
                  {istReihe && (
                    <span className="badge text-xs flex-shrink-0 bg-slate-600 text-white"
                          title="Fremdes Protokoll, das fortgeschrieben wird. Folgeausgaben kommen als Unterpunkte darunter.">
                      Fremdprotokoll
                    </span>
                  )}
                  {istAusgabe && (
                    <span className={`badge text-xs flex-shrink-0 ${
                            fremdKontext(items, realIdx).reihe
                              ? 'bg-slate-300 text-slate-800'
                              : 'bg-slate-600 text-white'}`}
                          title="Eine Ausgabe eines fremden Protokolls - Wiedergabe, keine eigene Feststellung">
                      {fremdKontext(items, realIdx).reihe ? 'Ausgabe' : 'Fremdprotokoll'}
                    </span>
                  )}
                  {/* Nur am Behälter, der das Ausblenden trägt – an jedem
                      Unterpunkt wiederholt wäre es Lärm statt Hinweis. */}
                  {item.fremd?.ausgeblendet && (
                    <span className="badge text-xs flex-shrink-0 bg-amber-100 text-amber-800 border border-amber-300 no-print"
                          title="Dieser Abschnitt wird nicht mitgedruckt - weder im PDF noch im Word-Export noch in der E-Mail">
                      Nicht im Ausdruck
                    </span>
                  )}
                  {item.fremdNr && (
                    <span className="badge text-xs flex-shrink-0 bg-slate-200 text-slate-700 font-mono"
                          title="Nummer im fremden Protokoll">
                      {item.fremdNr}
                    </span>
                  )}
                  {!gray && item.carriedFromId && <span className="badge-blue text-xs flex-shrink-0 no-print">↩ Übernommen</span>}
                  {isNew && !gray && <span className="badge text-xs flex-shrink-0 bg-amber-100 text-amber-800 border border-amber-300">Neu</span>}

                  {/* Topic */}
                  <div className="flex-1">
                    {readOnly || gray
                      ? <span className={`${s.label} ${done ? 'line-through text-gray-400' : ''}`}>{item.topic || '–'}</span>
                      : <input className={`input py-0.5 ${s.label} ${done ? 'line-through text-gray-400' : ''}`}
                          data-topic-input
                          placeholder="Thema…" value={item.topic}
                          onChange={e => update(item.id, 'topic', e.target.value)} />
                    }
                  </div>

                  {/* Einklapp-Hinweis – eindeutig sichtbar, dass Unterpunkte verborgen sind (nur Bildschirm) */}
                  {collapsedCount > 0 && (
                    <button
                      onClick={() => toggleCollapse(item.id)}
                      className="flex-shrink-0 self-center flex items-center gap-1 no-print badge text-[11px] bg-amber-100 text-amber-800 border border-amber-300 hover:bg-amber-200 transition-colors"
                      title="Ausgeblendete Unterpunkte einblenden"
                    >
                      <ChevronRight size={11} /> {collapsedCount} {collapsedCount === 1 ? 'Unterpunkt' : 'Unterpunkte'} ausgeblendet
                    </button>
                  )}

                  {/* Fremder Punkt: in das eigene Protokoll uebernehmen. Nur am
                      Bildschirm - im Ausdruck waere es ein Knopf ins Leere. */}
                  {!readOnly && !gray && !item.fremd
                    && (item.fremdNr || fremdKontext(items, realIdx).ausgabe) && (
                    item.uebernommen
                      ? <span className="badge text-xs flex-shrink-0 bg-green-100 text-green-700 no-print"
                              title="Dieser Punkt wurde in das eigene Protokoll übernommen">
                          ✓ übernommen
                        </span>
                      : <div className="flex items-center gap-1 no-print flex-shrink-0">
                          <button className="text-[11px] px-1.5 py-0.5 border border-slate-300 text-slate-600 hover:bg-slate-200"
                            onClick={() => fremdUebernehmen(item, realIdx, 'punkt')}
                            title="Als eigenen Protokollpunkt übernehmen (mit Quellenangabe)">
                            als Punkt
                          </button>
                          <button className="text-[11px] px-1.5 py-0.5 border border-slate-300 text-slate-600 hover:bg-slate-200"
                            onClick={() => fremdUebernehmen(item, realIdx, 'massnahme')}
                            title="Als eigene Maßnahme übernehmen (mit Quellenangabe)">
                            als Maßnahme
                          </button>
                        </div>
                  )}

                  {!readOnly && !gray && (
                    <div className="flex items-center gap-1 no-print flex-shrink-0">
                      {/* Ausblenden sitzt am obersten Behaelter: Eine einzelne
                          Ausgabe innerhalb einer Reihe laesst sich ebenso
                          ausblenden wie die ganze Reihe. */}
                      {item.fremd && (
                        <button className={`btn-ghost p-1 ${item.fremd.ausgeblendet
                                   ? 'text-amber-600 hover:text-amber-700'
                                   : 'text-gray-400 hover:text-brand-600'}`}
                          onClick={() => fremdSichtbarkeit(item.id)}
                          title={item.fremd.ausgeblendet
                                   ? 'Wieder mitdrucken'
                                   : 'Nicht mitdrucken (bleibt am Bildschirm erhalten)'}>
                          {item.fremd.ausgeblendet ? <EyeOff size={13} /> : <Eye size={13} />}
                        </button>
                      )}
                      {item.fremd
                        ? <button className="btn-ghost p-1 text-slate-500 hover:text-slate-700"
                            onClick={() => fremdKennzeichnungWeg(item.id)}
                            title="Kennzeichnung als Fremdprotokoll entfernen">
                            <Files size={13} />
                          </button>
                        : !item.fremdNr && !fremdKontext(items, realIdx).ausgabe && (
                            <button className="btn-ghost p-1 text-gray-400 hover:text-slate-700"
                              onClick={() => alsFremdKennzeichnen(item.id)}
                              title="Als Fremdprotokoll kennzeichnen (Wiedergabe eines Dritten)">
                              <Files size={13} />
                            </button>
                          )}
                      <button className="btn-ghost p-1 text-gray-400 hover:text-brand-600 disabled:opacity-30"
                        onClick={() => changeLevel(item.id, 1)} disabled={lvl >= 3} title="Einrücken (Unterpunkt)">
                        <IndentIncrease size={13} />
                      </button>
                      <button className="btn-ghost p-1 text-gray-400 hover:text-brand-600 disabled:opacity-30"
                        onClick={() => changeLevel(item.id, -1)} disabled={lvl <= 1} title="Ausrücken (Hauptpunkt)">
                        <IndentDecrease size={13} />
                      </button>
                      <button className="btn-ghost p-1 text-red-400 hover:text-red-600 hover:bg-red-50"
                        onClick={() => removeFragen(item.id)} title="Entfernen">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>

                {/* Row 2: createdAt + assignedTo + Frist */}
                {!gray && (
                  <div className="flex items-center gap-4 pl-16 flex-wrap">
                    <span className="flex items-center gap-1 text-xs text-gray-400 flex-shrink-0">
                      <Calendar size={11} />
                      {item.createdAt ? formatDate(item.createdAt.slice(0, 10)) : '–'}
                    </span>
                    <div className={`flex items-center gap-1 flex-1 min-w-[8rem] ${!item.assignedTo ? 'print:hidden' : ''}`}>
                      {isInfoAssignee(item.assignedTo)
                        ? <Info size={13} className="text-sky flex-shrink-0" />
                        : <User size={13} className="text-gray-400 flex-shrink-0" />}
                      {readOnly
                        ? <span className="text-xs text-gray-500">{item.assignedTo || '–'}</span>
                        : <ContactAutocomplete
                            className="input py-0.5 text-xs max-w-64"
                            placeholder="Zugewiesen an (Person / Firma / Info)…"
                            value={item.assignedTo ?? ''}
                            contacts={projectContacts ?? []}
                            extraOptions={ASSIGNEE_EXTRA_OPTIONS}
                            onChange={v => update(item.id, 'assignedTo', v)}
                          />
                      }
                    </div>
                    {/* Frist zur Erledigung des Punkts – unabhängig von Aufgaben */}
                    <div className={`flex items-center gap-1 flex-shrink-0 ${!item.deadline ? 'print:hidden' : ''}`}>
                      <CalendarClock size={13} className="text-gray-400 flex-shrink-0" />
                      {readOnly
                        ? <span className="text-xs text-gray-500">{item.deadline ? `Frist: ${formatDate(item.deadline)}` : '–'}</span>
                        : <input
                            type="date"
                            className="input py-0.5 text-xs w-36"
                            title="Frist zur Erledigung dieses Punkts (unabhängig von einer Aufgabe)"
                            value={item.deadline ?? ''}
                            onChange={e => update(item.id, 'deadline', e.target.value)}
                          />
                      }
                    </div>
                  </div>
                )}

                {/* Discussion */}
                {!gray && (
                  <div className={`space-y-2 pl-16 ${!stripHtml(item.discussion).trim() ? 'print:hidden' : ''}`}>
                    <div>
                      <label className="block text-xs text-gray-400 mb-0.5 no-print">Besprechungsinhalt</label>
                      {readOnly
                        ? <div
                            className={`text-sm text-gray-700 rich-text ${done ? 'text-gray-400' : ''}`}
                            dangerouslySetInnerHTML={{ __html: item.discussion || '' }}
                          />
                        : <RichTextEditor
                            value={item.discussion}
                            placeholder="Inhalt… (- oder 1. für Listen, Strg+B für Fett, Bild einfügen mit Strg+V)"
                            onChange={html => update(item.id, 'discussion', html)}
                            allowImages
                          />
                      }
                    </div>
                  </div>
                )}

                {/* Attachment */}
                {!gray && (
                  <div className="pl-16 flex items-center gap-2 flex-wrap">
                    {item.attachment ? (
                      <>
                        <Paperclip size={13} className="text-brand-600 flex-shrink-0" />
                        <span className="text-xs font-medium text-brand-700 print:text-gray-700">
                          Anlage {item.no ? `${item.no} – ` : ''}{item.attachment.name}
                        </span>
                        <span className="text-xs text-gray-400">{formatFileSize(item.attachment.size)}</span>
                        <button className="btn-ghost p-1 text-brand-600 hover:text-brand-800 no-print"
                          title="Anlage öffnen" onClick={() => openAttachment(item.attachment)}>
                          <ExternalLink size={12} />
                        </button>
                        {!readOnly && (
                          <button className="btn-ghost p-1 text-red-400 hover:text-red-600 no-print"
                            title="Anlage entfernen" onClick={() => update(item.id, 'attachment', null)}>
                            <X size={12} />
                          </button>
                        )}
                      </>
                    ) : !readOnly ? (
                      <>
                        <input type="file" id={`attach-${item.id}`} className="hidden"
                          accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.dwg,.dxf"
                          onChange={e => { handleAttachFile(item.id, e.target.files?.[0]); e.target.value = '' }}
                        />
                        <label htmlFor={`attach-${item.id}`}
                          className="flex items-center gap-1 text-xs text-gray-400 hover:text-brand-600 cursor-pointer transition-colors no-print">
                          <Paperclip size={12} /> Anlage hinzufügen
                        </label>
                      </>
                    ) : null}
                  </div>
                )}

                {/* Inline tasks per item */}
                {!gray && (itemTasks(item.id).length > 0 || (!readOnly && !q)) && (
                  <div className={`pl-16 ${itemTasks(item.id).length === 0 ? 'no-print' : ''}`}>
                    {itemTasks(item.id).length > 0 && (
                      <div className="mt-1 mb-1">
                        <div className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-0.5 no-print">Aufgaben</div>
                        <div className="space-y-0.5">
                          {itemTasks(item.id).map(task => {
                            const taskDone = task.status === 'erledigt'
                            return (
                              <div key={task.id} className="flex items-center gap-1.5 py-0.5">
                                <button
                                  className={`flex-shrink-0 ${taskDone ? 'text-green-600' : 'text-gray-300'} no-print`}
                                  onClick={() => !readOnly && toggleTask(task.id)}
                                  disabled={readOnly}
                                  title={taskDone ? 'Als offen markieren' : 'Als erledigt markieren'}
                                >
                                  {taskDone ? <CheckCircle2 size={13} /> : <Circle size={13} />}
                                </button>
                                <span className={`hidden print:inline text-xs ${taskDone ? 'text-green-700' : 'text-gray-400'}`}>
                                  {taskDone ? '✓' : '○'}
                                </span>
                                {readOnly
                                  ? <span className={`text-xs flex-1 ${taskDone ? 'line-through text-gray-400' : 'text-gray-700'}`}>
                                      {task.description || '–'}{zustaendigKurz(task)}
                                    </span>
                                  : <>
                                      <input className={`input py-0.5 text-xs flex-1 ${taskDone ? 'line-through text-gray-400' : ''}`}
                                        placeholder="Aufgabe…" value={task.description}
                                        onChange={e => updateTask(task.id, 'description', e.target.value)} />
                                      <ZustaendigeFeld
                                        item={task}
                                        onPatch={(felder) => patchTask(task.id, felder)}
                                        contacts={projectContacts ?? []}
                                        disabled={taskDone}
                                        klein />
                                      <button className="no-print btn-ghost p-0.5 text-red-400 hover:text-red-600 flex-shrink-0"
                                        onClick={() => removeTask(task.id)}><Trash2 size={11} /></button>
                                    </>
                                }
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}
                    {!readOnly && (
                      <button
                        className="no-print flex items-center gap-1 text-xs text-gray-400 hover:text-brand-600 py-0.5 px-1 rounded hover:bg-brand-50 transition-colors"
                        onClick={() => addTask(item.id)}
                      >
                        <Plus size={11} /> Aufgabe
                      </button>
                    )}
                  </div>
                )}

                {/* Gray summary */}
                {gray && (
                  <div className="text-xs text-gray-400 pl-16 space-y-0.5">
                    {item.createdAt && (
                      <span className="flex items-center gap-1">
                        <Calendar size={10} />
                        {formatDate(item.createdAt.slice(0, 10))}
                      </span>
                    )}
                    {item.discussion && (
                      <p>
                        <span className="font-medium">Inhalt:</span>{' '}
                        {stripHtml(item.discussion)}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Add-child button */}
              {!readOnly && !gray && !q && lvl < 3 && !collapsed.has(item.id) && (
                <div className={`${s.indent} no-print`}>
                  <button
                    className="ml-[calc(1rem+4px)] mt-1 flex items-center gap-1 text-xs text-gray-400 hover:text-brand-600 transition-colors py-0.5 px-2 rounded hover:bg-brand-50"
                    onClick={() => addChild(item.id)}
                    title={lvl === 1 ? 'Unterpunkt hinzufügen' : 'Unterunterpunkt hinzufügen'}
                  >
                    <Plus size={11} />
                    {lvl === 1 ? 'Unterpunkt' : 'Unterunterpunkt'}
                  </button>
                </div>
              )}

              {/* Drop zone after this item (maps to real index + 1) */}
              <DropZone insertBeforeIdx={realIdx + 1} />
            </div>
          )
        })}
      </div>

      {/* ── Nachfrage vor dem Löschen ─────────────────────────────────────
          Nicht einfach „wirklich löschen?". Die Frage sagt, was verloren
          geht, und nennt den Weg, der fast immer der richtige ist. */}
      {loeschFrage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 no-print">
          <div className="bg-white w-full max-w-md border border-gray-200">
            <div className="px-5 py-4 border-b border-gray-200">
              <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                <Trash2 size={16} className="text-red-500" />
                {loeschFrage.aelter ? 'Älteren Punkt löschen?' : 'Punkt löschen?'}
              </h3>
            </div>

            <div className="px-5 py-4 space-y-3 text-sm text-gray-700">
              <p className="font-medium text-gray-900">
                {loeschFrage.item.no ? `${loeschFrage.item.no} – ` : ''}
                {loeschFrage.item.topic || 'Ohne Thema'}
              </p>

              {loeschFrage.aelter && (
                <p className="text-amber-800 bg-amber-50 border border-amber-200 px-3 py-2">
                  Dieser Punkt läuft seit einer früheren Besprechung mit
                  {loeschFrage.datum ? ` (seit ${formatDate(loeschFrage.datum)})` : ''}.
                  Wird er gelöscht, ist in der Protokollkette nicht mehr zu sehen, dass es ihn gab.
                </p>
              )}

              {(loeschFrage.unterpunkte > 0 || loeschFrage.aufgaben > 0) && (
                <p>
                  Mitgelöscht werden:{' '}
                  {[loeschFrage.unterpunkte > 0
                      ? `${loeschFrage.unterpunkte} Unterpunkt${loeschFrage.unterpunkte === 1 ? '' : 'e'}`
                      : null,
                    loeschFrage.aufgaben > 0
                      ? `${loeschFrage.aufgaben} Aufgabe${loeschFrage.aufgaben === 1 ? '' : 'n'}`
                      : null].filter(Boolean).join(' und ')}.
                </p>
              )}

              {loeschFrage.aelter && (
                <p className="text-gray-600">
                  Ist der Punkt erledigt, melden Sie ihn besser frei: Er bleibt dann grau im
                  Protokoll stehen und ist weiter nachvollziehbar.
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2 justify-end px-5 py-4 border-t border-gray-200">
              <button className="btn-secondary" onClick={() => setLoeschFrage(null)}>Abbrechen</button>
              {loeschFrage.aelter && (
                <button className="btn-secondary"
                        onClick={() => freimeldenStattLoeschen(loeschFrage.item.id)}>
                  Freimelden statt löschen
                </button>
              )}
              <button className="btn-danger" onClick={() => remove(loeschFrage.item.id)}>
                {loeschFrage.aelter ? 'Trotzdem löschen' : 'Löschen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
