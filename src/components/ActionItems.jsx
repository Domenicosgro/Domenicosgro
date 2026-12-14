import React, { useState } from 'react'
import { Plus, Trash2, CheckSquare, EyeOff, Eye, Search, X,
         CheckCircle2, Circle, User, Calendar, Flag, Box, Video, ClipboardCheck } from 'lucide-react'
import { emptyActionItem, ACTION_STATUSES, PRIORITIES, ACTION_ARTEN, artBadge, formatDate,
         isMirrorAction, punktLabel, massnahmeErstellt } from '../utils'
import FreimeldungBadge from './FreimeldungBadge'
import ContactAutocomplete from './ContactAutocomplete'

function highlight(text, query) {
  if (!query || !text) return text
  const idx = text.toLowerCase().indexOf(query.toLowerCase())
  if (idx === -1) return text
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-yellow-200 rounded px-0.5">{text.slice(idx, idx + query.length)}</mark>
      {text.slice(idx + query.length)}
    </>
  )
}

export default function ActionItems({ items, onChange, agendaItems = [], projectContacts = [],
                                      protocolId = null, protocolDate = null, protocols = [],
                                      canManageRelease = false, onOpenBimIssue = null,
                                      // Ausschnitt je Maßnahme, nur für den Druck.
                                      // Erzeugt in src/useProtokollPlanbilder.js.
                                      planAusschnitte = null }) {
  const [hideCompleted, setHideCompleted] = useState(false)
  const [search, setSearch] = useState('')

  // Reguläre Maßnahmen vs. BIM-Issues vs. Planprüfungen getrennt
  const regularItems = items.filter(it => !isMirrorAction(it))
  const bimItems     = items.filter(it =>  !!it.bimIssueId)
  const reviewItems  = items.filter(it =>  !it.bimIssueId && !!it.planReviewId)

  const add = () => {
    const no = String(items.length + 1)
    onChange([...items, {
      ...emptyActionItem(), no,
      // Datum der Besprechung, nicht der Eingabe (siehe utils.emptyActionItem).
      ...(protocolDate ? { createdAt: `${protocolDate}T12:00:00.000Z` } : {}),
    }])
  }

  const update = (id, field, value) => {
    onChange(items.map(it => {
      if (it.id !== id) return it
      const updated = { ...it, [field]: value }
      if (field === 'status') {
        updated.completedAt = value === 'erledigt' ? new Date().toISOString() : null
      }
      return updated
    }))
  }

  const toggleDone = (id) => {
    const item = items.find(it => it.id === id)
    if (!item) return
    update(id, 'status', item.status === 'erledigt' ? 'offen' : 'erledigt')
  }

  const remove = (id) => onChange(items.filter(it => it.id !== id))

  const completedCount = regularItems.filter(it => it.status === 'erledigt').length
  const openCount      = regularItems.filter(it => it.status === 'offen' || it.status === 'in_arbeit').length
  const bimOpen        = bimItems.filter(it => it.status === 'offen' || it.status === 'in_arbeit').length
  const reviewOpen     = reviewItems.filter(it => it.status === 'offen' || it.status === 'in_arbeit').length

  const q = search.trim().toLowerCase()

  const visible = regularItems.filter(it => {
    if (q) {
      return (
        it.description.toLowerCase().includes(q) ||
        it.responsible.toLowerCase().includes(q) ||
        it.remarks.toLowerCase().includes(q) ||
        it.no.toLowerCase().includes(q)
      )
    }
    return hideCompleted ? it.status !== 'erledigt' : true
  })

  const filterBySearch = (list) => list.filter(it => {
    if (q) {
      return (
        (it.description || '').toLowerCase().includes(q) ||
        (it.responsible || '').toLowerCase().includes(q)
      )
    }
    return hideCompleted ? it.status !== 'erledigt' : true
  })
  const bimVisible    = filterBySearch(bimItems)
  const reviewVisible = filterBySearch(reviewItems)

  const searchHitsCompleted = q && visible.some(it => it.status === 'erledigt')

  const renderItem = (item, kind = 'regular') => {
    const isBim     = kind === 'bim'
    const isReview  = kind === 'review'
    const done      = item.status === 'erledigt'
    const isOverdue = item.deadline && !done && new Date(item.deadline) < new Date()
    const isCarried = !!item.carriedFromId

    const borderColor = done      ? 'border-green-400'
                      : isBim     ? 'border-cyan-400'
                      : isReview  ? 'border-violet-400'
                      : isOverdue ? 'border-red-400'
                      : isCarried ? 'border-blue-400'
                      : 'border-gray-300'
    const bgColor     = done      ? 'bg-green-50'
                      : isBim     ? 'bg-cyan-50/40'
                      : isReview  ? 'bg-violet-50/40'
                      : isOverdue ? 'bg-red-50'
                      : isCarried ? 'bg-blue-50'
                      : 'bg-white'

    return (
      <div key={item.id}
        className={`print-action-item print-action-${kind} border-l-4 ${borderColor} ${bgColor} pl-3 pr-3 py-2.5 space-y-1.5 transition-all border-b border-gray-100 ${done ? 'opacity-75' : ''}`}
      >
        {/* Row 1: number + done toggle + description + delete */}
        <div className="flex items-start gap-2">
          <input
            className={`input py-0.5 text-center w-8 text-xs font-semibold flex-shrink-0 ${done ? 'line-through text-gray-400' : 'text-brand-700'}`}
            value={item.no}
            onChange={e => update(item.id, 'no', e.target.value)}
          />
          <button
            className={`flex-shrink-0 mt-0.5 no-print transition-colors ${done ? 'text-green-600 hover:text-gray-400' : 'text-gray-300 hover:text-green-500'}`}
            onClick={() => toggleDone(item.id)}
            title={done ? 'Als offen markieren' : 'Als erledigt markieren'}
          >
            {done ? <CheckCircle2 size={18} /> : <Circle size={18} />}
          </button>
          <span className={`hidden print:inline text-xs mt-0.5 flex-shrink-0 ${done ? 'text-green-700' : 'text-gray-400'}`}>
            {done ? '✓' : '○'}
          </span>
          <div className="flex-1 min-w-0 space-y-0.5">
            {(isBim || isReview || isCarried || item.protocolItemId || item.createdAt
              || item.releaseRequest || item.releaseHistory?.length > 0) && (
              <div className="flex flex-wrap gap-1 mb-0.5 items-center">
                {isBim && (
                  <span className="flex items-center gap-1">
                    <span className="badge text-xs bg-cyan-100 text-cyan-700 border border-cyan-300 flex items-center gap-0.5">
                      <Box size={9} /> BIM-Issue
                    </span>
                    {item.bimViewpoint && onOpenBimIssue && (
                      <button
                        type="button"
                        title="Im BIM-Viewer anzeigen"
                        onClick={() => onOpenBimIssue(item.bimViewpoint, item.description)}
                        className="badge text-xs bg-cyan-600 text-white border border-cyan-500 flex items-center gap-0.5 hover:bg-cyan-700 transition-colors cursor-pointer no-print"
                      >
                        <Video size={9} /> Anzeigen
                      </button>
                    )}
                  </span>
                )}
                {isReview && (
                  <span className="flex items-center gap-1">
                    <span className="badge text-xs bg-violet-100 text-violet-700 border border-violet-300 flex items-center gap-0.5">
                      <ClipboardCheck size={9} /> Planprüfung
                    </span>
                    {item.bimViewpoint && onOpenBimIssue && (
                      <button
                        type="button"
                        title="Im BIM-Viewer anzeigen"
                        onClick={() => onOpenBimIssue(item.bimViewpoint, item.description)}
                        className="badge text-xs bg-cyan-600 text-white border border-cyan-500 flex items-center gap-0.5 hover:bg-cyan-700 transition-colors cursor-pointer no-print"
                      >
                        <Video size={9} /> 3D
                      </button>
                    )}
                  </span>
                )}
                {isCarried && <span className="badge-blue text-xs">↩ Übernommen</span>}
                {(() => {
                  // Aufloesung in utils.punktLabel: findet den Punkt auch dann,
                  // wenn die Massnahme uebernommen wurde und der Punkt im
                  // Folgeprotokoll eine neue ID hat.
                  const bezug = punktLabel(item, agendaItems, 30)
                  return bezug
                    ? <span className="badge text-xs bg-gray-100 text-gray-600">{bezug}</span>
                    : null
                })()}
                {(() => {
                  // Seit wann die Massnahme dasteht. Bei uebernommenen ist das
                  // die Sitzung, in der sie entstanden ist - nicht diese hier.
                  const seit = massnahmeErstellt(item, protocols, protocolDate)
                  return seit
                    ? <span className="text-xs text-gray-400" title="Maßnahme angelegt am">
                        erstellt {formatDate(seit)}
                      </span>
                    : null
                })()}
                <FreimeldungBadge item={item} protocolId={protocolId} canManage={canManageRelease} />
              </div>
            )}
            <input
              className={`input py-0.5 text-sm font-semibold w-full ${done ? 'line-through text-gray-400' : ''}`}
              placeholder="Titel der Aufgabe…"
              value={item.title ?? ''}
              onChange={e => update(item.id, 'title', e.target.value)}
            />
            <input
              className={`input py-0.5 text-sm w-full ${done ? 'line-through text-gray-400' : ''}`}
              placeholder="Beschreibung der Maßnahme…"
              value={item.description}
              onChange={e => update(item.id, 'description', e.target.value)}
            />
            {planAusschnitte?.get(item.id) && (
              <div className="hidden print:block" style={{ marginTop: '1.5mm' }}>
                <img src={planAusschnitte.get(item.id)} alt="Lage im Plan"
                     style={{ height: '24mm', border: '0.5pt solid #ddd', display: 'block' }} />
                <span style={{ fontSize: '6.5pt', color: '#888', letterSpacing: '.04em',
                               textTransform: 'uppercase' }}>Lage im Plan</span>
              </div>
            )}
          </div>
          <button
            className="btn-ghost p-1 text-red-400 hover:text-red-600 hover:bg-red-50 no-print flex-shrink-0"
            onClick={() => remove(item.id)}
            title="Entfernen"
          >
            <Trash2 size={14} />
          </button>
        </div>

        {/* Row 2: responsible · deadline · priority · status */}
        <div className="flex items-center gap-3 pl-14 flex-wrap">
          <div className="flex items-center gap-1">
            <User size={12} className="text-gray-400 flex-shrink-0" />
            <ContactAutocomplete
              className={`input py-0.5 text-xs w-36 ${done ? 'text-gray-400' : ''}`}
              placeholder="Zuständig…"
              value={item.responsible}
              contacts={projectContacts}
              onChange={v => update(item.id, 'responsible', v)}
            />
          </div>
          <div className="flex items-center gap-1 no-print">
            <Calendar size={12} className="text-gray-400 flex-shrink-0" />
            <input
              className={`input py-0.5 text-xs w-32 ${isOverdue ? 'border-red-400' : ''} ${done ? 'text-gray-400' : ''}`}
              type="date"
              value={item.deadline}
              onChange={e => update(item.id, 'deadline', e.target.value)}
            />
            {isOverdue && <span className="text-red-500 text-xs font-medium">Überfällig</span>}
          </div>
          <div className="flex items-center gap-1 no-print">
            <Flag size={12} className="text-gray-400 flex-shrink-0" />
            <select
              className={`select py-0.5 text-xs w-24 ${done ? 'text-gray-400' : ''}`}
              value={item.priority}
              onChange={e => update(item.id, 'priority', e.target.value)}
              disabled={done}
            >
              {PRIORITIES.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </div>
          <select
            className={`select py-0.5 text-xs w-28 font-medium ${done ? 'text-green-700 bg-green-100 border-green-300' : ''}`}
            value={item.status}
            onChange={e => update(item.id, 'status', e.target.value)}
          >
            {ACTION_STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <select
            className={`select py-0.5 text-xs w-28 no-print ${done ? 'text-gray-400' : ''}`}
            value={item.art ?? ''}
            onChange={e => update(item.id, 'art', e.target.value)}
            title="Art der Aufgabe"
          >
            <option value="">Art…</option>
            {ACTION_ARTEN.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
          </select>
          {item.art && artBadge(item.art) && (
            <span className={`hidden print:inline-block badge ${artBadge(item.art).color} text-xs`}>{artBadge(item.art).label}</span>
          )}
          {done && item.completedAt && (
            <span className="text-xs text-green-600">
              Erledigt {formatDate(item.completedAt.slice(0, 10))}
            </span>
          )}
        </div>

        {/* Row 3: remarks */}
        <div className="pl-14">
          <input
            className={`input py-0.5 text-xs text-gray-500 w-full ${done ? 'line-through text-gray-300' : ''}`}
            placeholder="Bemerkungen (optional)"
            value={item.remarks}
            onChange={e => update(item.id, 'remarks', e.target.value)}
          />
        </div>

        {q && (
          <p className="pl-14 text-xs text-gray-400 italic">{highlight(item.description, q)}</p>
        )}
      </div>
    )
  }

  return (
    <div className="card p-6 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-3 flex-wrap">
          <h2 className="section-title"><CheckSquare size={16} /> Maßnahmen &amp; Aufgaben</h2>
          {openCount > 0      && <span className="badge-yellow">{openCount} offen</span>}
          {completedCount > 0 && <span className="badge-green">{completedCount} erledigt</span>}
        </div>
        <div className="flex gap-2 no-print flex-wrap">
          {(regularItems.some(it => it.status === 'erledigt') || bimItems.some(it => it.status === 'erledigt') || reviewItems.some(it => it.status === 'erledigt')) && !q && (
            <button className="btn-secondary text-xs" onClick={() => setHideCompleted(v => !v)}>
              {hideCompleted ? <Eye size={14} /> : <EyeOff size={14} />}
              {hideCompleted ? 'Erledigte einblenden' : 'Erledigte ausblenden'}
            </button>
          )}
          <button className="btn-primary" onClick={add}><Plus size={14} /> Maßnahme</button>
        </div>
      </div>

      {/* Search */}
      {items.length > 0 && (
        <div className="relative no-print">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            className="input pl-9 pr-9"
            placeholder="Maßnahmen durchsuchen (auch erledigte)…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {search && (
            <button className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              onClick={() => setSearch('')}>
              <X size={14} />
            </button>
          )}
        </div>
      )}

      {searchHitsCompleted && (
        <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded px-3 py-1.5 no-print">
          Die Suche zeigt auch erledigte Punkte.
        </p>
      )}

      {regularItems.length === 0 && bimItems.length === 0 && reviewItems.length === 0 && (
        <p className="text-sm text-gray-400 italic">Keine Maßnahmen erfasst.</p>
      )}

      {visible.length === 0 && regularItems.length > 0 && (
        <p className="text-sm text-gray-400 italic">
          {q ? 'Keine Treffer gefunden.' : 'Alle Maßnahmen erledigt – Einblenden über den Button oben.'}
        </p>
      )}

      {/* Reguläre Maßnahmen */}
      {visible.length > 0 && (
        <div className="space-y-0">
          {visible.map(item => renderItem(item, 'regular'))}
        </div>
      )}

      {/* BIM-Issues – separater Abschnitt */}
      {bimItems.length > 0 && (
        <div className={regularItems.length > 0 ? 'pt-4 border-t-2 border-dashed border-cyan-200' : ''}>
          <div className="flex items-center gap-2 mb-3">
            <Box size={14} className="text-cyan-600" />
            <span className="text-sm font-semibold text-gray-700">BIM-Issues</span>
            {bimOpen > 0 && (
              <span className="badge text-xs bg-cyan-100 text-cyan-700 border border-cyan-300">{bimOpen} offen</span>
            )}
            <span className="text-xs text-gray-400">aus dem Gebäudemodell übernommen</span>
          </div>
          <div className="space-y-0">
            {bimVisible.map(item => renderItem(item, 'bim'))}
          </div>
          {bimVisible.length === 0 && (
            <p className="text-sm text-gray-400 italic">
              {q ? 'Keine BIM-Issues gefunden.' : 'Alle BIM-Issues erledigt.'}
            </p>
          )}
        </div>
      )}

      {/* Planprüfungen – separater Abschnitt */}
      {reviewItems.length > 0 && (
        <div className={(regularItems.length > 0 || bimItems.length > 0) ? 'pt-4 border-t-2 border-dashed border-violet-200' : ''}>
          <div className="flex items-center gap-2 mb-3">
            <ClipboardCheck size={14} className="text-violet-600" />
            <span className="text-sm font-semibold text-gray-700">Planprüfungen</span>
            {reviewOpen > 0 && (
              <span className="badge text-xs bg-violet-100 text-violet-700 border border-violet-300">{reviewOpen} offen</span>
            )}
            <span className="text-xs text-gray-400">aus der 2D-Planprüfung übernommen</span>
          </div>
          <div className="space-y-0">
            {reviewVisible.map(item => renderItem(item, 'review'))}
          </div>
          {reviewVisible.length === 0 && (
            <p className="text-sm text-gray-400 italic">
              {q ? 'Keine Planprüfungen gefunden.' : 'Alle Planprüfungen erledigt.'}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
