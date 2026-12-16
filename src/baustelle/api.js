// ── Zugriff der Baustellen-Oberfläche ────────────────────────────────────────
// Alles läuft über /api/baustelle/* – die schmale Fassade (server/baustelle.js).
// Bewusst keine andere Route: wenn diese Oberfläche eines Tages von außen
// erreichbar sein soll, ist genau das die Fläche, die dann offen steht.

export const tokenOf = () => (typeof localStorage !== 'undefined' ? localStorage.getItem('kp_session_token') : null)

export const authHeaders = () => {
  const t = tokenOf()
  return t ? { Authorization: `Bearer ${t}` } : {}
}

/** Pfadanfang aller Projektrouten der Fassade. */
export const B = (projectId) => `/api/baustelle/projekte/${encodeURIComponent(projectId)}`

/** Wohin die Originalfotos gehen – wird an originaleSenden() übergeben. */
export const fotoPfad = (projectId, satz) =>
  `${B(projectId)}/berichte/${encodeURIComponent(satz.entryId)}/fotos`

/**
 * Was dem Bauleiter angezeigt wird. „Failed to fetch“ ist die Meldung des
 * Browsers an einen Programmierer, nicht die an jemanden auf dem Geruest –
 * und sie kommt genau dann, wenn ein Netz anliegt, aber nichts trägt.
 */
export function lesbar(e) {
  const text = typeof e === 'string' ? e : (e?.message || '')
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(text))
    return 'Server nicht erreichbar – kein oder zu schwaches Netz.'
  return text || 'Unbekannter Fehler'
}

async function handle(res) {
  if (res.status === 401) {
    window.dispatchEvent(new Event('kp-auth-expired'))
    throw new Error('Sitzung abgelaufen – bitte neu anmelden.')
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const e = new Error(data.error || `Fehler ${res.status}`)
    e.status = res.status
    e.grund  = data.grund || null
    throw e
  }
  return data
}

export async function api(path, { method = 'GET', body, frist = 12000 } = {}) {
  // Eine Frist bekommt nur GET. Auf der Baustelle ist der Empfang oft nicht
  // weg, sondern schlecht – ohne Frist hängt die Oberfläche Minuten an einer
  // Abfrage, statt die Abschrift vom Gerät zu zeigen. Ein abgebrochenes POST
  // dagegen wüsste nicht, ob der Server es schon angelegt hat; dagegen hilft
  // die clientId, aber eine Frist mitten im Hochladen von Fotos wäre trotzdem
  // falsch.
  const ctrl = method === 'GET' && typeof AbortController !== 'undefined' ? new AbortController() : null
  const uhr  = ctrl ? setTimeout(() => ctrl.abort(), frist) : null
  try {
    const res = await fetch(path, {
      method,
      headers: { ...authHeaders(), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: ctrl ? ctrl.signal : undefined,
    })
    return await handle(res)
  } catch (e) {
    // Kein `status`: damit fällt der Aufrufer auf die Abschrift zurück
    // (darfAusSpeicher in speicher.js).
    if (e?.name === 'AbortError') throw new Error('Keine Antwort vom Server – kein oder zu schwaches Netz.')
    throw e
  } finally { if (uhr) clearTimeout(uhr) }
}

/** Eine Planseite als Blob holen – zum Mitnehmen aufs Gerät. */
export async function planbildHolen(projectId, planId, seite = 1) {
  const res = await fetch(`${B(projectId)}/plaene/${encodeURIComponent(planId)}/bild?seite=${seite}`,
                          { headers: authHeaders() })
  if (!res.ok) {
    const e = new Error(res.status === 404 ? 'Diese Seite ist im Büro noch nicht aufbereitet.' : `Fehler ${res.status}`)
    e.status = res.status
    throw e
  }
  return res.blob()
}

export const projekteLaden = () => api('/api/baustelle/projekte')

export const berichteLaden = (projectId, tage = 14) =>
  api(`${B(projectId)}/berichte?tage=${encodeURIComponent(tage)}`)

export const berichtAnlegen = (projectId, daten) =>
  api(`${B(projectId)}/berichte`, { method: 'POST', body: daten })

export const berichtAendern = (projectId, entryId, daten) =>
  api(`${B(projectId)}/berichte/${encodeURIComponent(entryId)}`, { method: 'PATCH', body: daten })

/** Kleine Fassung eines Fotos ablegen (base64, ohne Präfix). */
export const anhangSpeichern = (projectId, id, data) =>
  api(`${B(projectId)}/anhang`, { method: 'POST', body: { id, data } })

/** Kleine Fassung eines Fotos holen – für die Miniaturen älterer Berichte. */
export async function anhangLaden(projectId, id) {
  try {
    const d = await api(`${B(projectId)}/anhang/${encodeURIComponent(id)}`)
    return d?.data ? `data:image/jpeg;base64,${d.data}` : null
  } catch { return null }
}

// ── Mängel ──────────────────────────────────────────────────────────────────
export const maengelLaden = (projectId) => api(`${B(projectId)}/maengel`)

export const mangelAnlegen = (projectId, daten) =>
  api(`${B(projectId)}/maengel`, { method: 'POST', body: daten })

export const mangelAendern = (projectId, mangelId, daten) =>
  api(`${B(projectId)}/maengel/${encodeURIComponent(mangelId)}`, { method: 'PATCH', body: daten })

// ── Pläne ───────────────────────────────────────────────────────────────────
export const plaeneLaden = (projectId) => api(`${B(projectId)}/plaene`)

/** Adresse des Planbildes – beim PDF die im Büro erzeugte Vorschau. */
export const planBildUrl = (projectId, planId, seite = 1) => {
  const t = tokenOf()
  return `${B(projectId)}/plaene/${encodeURIComponent(planId)}/bild?seite=${seite}`
       + (t ? `&token=${encodeURIComponent(t)}` : '')
}

export const MANGEL_STATUS = [
  { value: 'offen',     label: 'Offen',     farbe: 'bg-red-100 text-red-700 border-red-300' },
  { value: 'in_arbeit', label: 'In Arbeit', farbe: 'bg-amber-100 text-amber-800 border-amber-300' },
  { value: 'behoben',   label: 'Behoben',   farbe: 'bg-blue-100 text-blue-700 border-blue-300' },
]
// „Abgenommen" steht hier nicht: die Abnahme erklärt das Büro.
export const MANGEL_PRIO = [
  { value: 'hoch',    label: 'Hoch'    },
  { value: 'mittel',  label: 'Mittel'  },
  { value: 'niedrig', label: 'Niedrig' },
]

export const wetterHolen = (projectId, date, half) =>
  api(`${B(projectId)}/wetter?date=${encodeURIComponent(date)}&half=${encodeURIComponent(half)}`)

// ── Beschriftungen ──────────────────────────────────────────────────────────
// Dieselben vier Werte wie im Protokolltool (WEATHER in BautagebuchView.jsx)
// und wie die automatische Abfrage sie liefert (wmoToWeather im Server). Hier
// noch einmal, damit die Oberfläche nichts aus dem großen Bündel nachlädt –
// aber NICHT erweitern, sonst steht im Büro ein Wert, den der Ausdruck nicht
// kennt.
export const WETTER = [
  { value: 'sonnig',   label: 'Sonnig'        },
  { value: 'bewoelkt', label: 'Bewölkt'       },
  { value: 'regen',    label: 'Regen'         },
  { value: 'schnee',   label: 'Schnee/Frost'  },
]

export const GRUND_TEXT = {
  fremd:      'Von jemand anderem angelegt – Änderungen im Büro.',
  alt:        'Älter als 30 Tage – Änderungen im Büro.',
  formatiert: 'Im Büro formatiert – Änderungen am Rechner, sonst wäre die Formatierung weg.',
}
