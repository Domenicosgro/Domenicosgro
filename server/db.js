'use strict'

const Database = require('better-sqlite3')
const path     = require('path')
const fs       = require('fs')

const dataDir = process.env.DB_PATH
  ? path.resolve(process.env.DB_PATH)
  : path.join(__dirname, '../data')

if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true })

const db = new Database(path.join(dataDir, 'komplizen.db'))
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

// ── Schema ────────────────────────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS reset_requests (
    username     TEXT PRIMARY KEY,
    requested_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS deletion_requests (
    id               TEXT PRIMARY KEY,
    target_id        TEXT NOT NULL,
    target_name      TEXT NOT NULL,
    protocol_count   INTEGER NOT NULL DEFAULT 0,
    requested_by     TEXT NOT NULL,
    requested_by_name TEXT NOT NULL DEFAULT '',
    requested_at     TEXT NOT NULL DEFAULT (datetime('now')),
    token            TEXT NOT NULL UNIQUE,
    status           TEXT NOT NULL DEFAULT 'pending',
    resolved_at      TEXT,
    resolved_by      TEXT
  );

  CREATE TABLE IF NOT EXISTS store (
    key        TEXT PRIMARY KEY,
    value      TEXT NOT NULL DEFAULT '[]',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS protocols (
    id         TEXT    PRIMARY KEY,
    project_id TEXT,
    data       TEXT    NOT NULL,
    version    INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_by TEXT
  );

  CREATE TABLE IF NOT EXISTS notes (
    id         TEXT    PRIMARY KEY,
    project_id TEXT,
    data       TEXT    NOT NULL,
    version    INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_by TEXT
  );

  CREATE TABLE IF NOT EXISTS projects (
    id         TEXT    PRIMARY KEY,
    project_id TEXT,
    data       TEXT    NOT NULL,
    version    INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_by TEXT
  );

  CREATE TABLE IF NOT EXISTS users (
    username      TEXT PRIMARY KEY,
    display_name  TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL DEFAULT 'user',
    created_at    TEXT NOT NULL DEFAULT (datetime('now')),
    last_login    TEXT
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token      TEXT PRIMARY KEY,
    username   TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS release_tokens (
    token        TEXT PRIMARY KEY,
    project_id   TEXT NOT NULL,
    responsible  TEXT NOT NULL,
    email        TEXT NOT NULL DEFAULT '',
    created_at   TEXT NOT NULL DEFAULT (datetime('now')),
    last_used_at TEXT,
    revoked      INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS app_state (
    key        TEXT PRIMARY KEY,
    value      TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS notebooks (
    id         TEXT    PRIMARY KEY,
    project_id TEXT,
    data       TEXT    NOT NULL,
    version    INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_by TEXT
  );

  CREATE TABLE IF NOT EXISTS bim_issues (
    id         TEXT    PRIMARY KEY,
    project_id TEXT,
    data       TEXT    NOT NULL,
    version    INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_by TEXT
  );

  CREATE TABLE IF NOT EXISTS learning_videos (
    id         TEXT    PRIMARY KEY,
    project_id TEXT,
    data       TEXT    NOT NULL,
    version    INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_by TEXT
  );

  CREATE TABLE IF NOT EXISTS bim_plans (
    id         TEXT    PRIMARY KEY,
    project_id TEXT,
    data       TEXT    NOT NULL,
    version    INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_by TEXT
  );

  -- Prüfstation: ein Prüfvorgang (Nachtrag, Abschlagsrechnung …) je Zeile.
  -- Die Dateien selbst liegen im verknüpften NAS-Ordner, hier nur Metadaten.
  CREATE TABLE IF NOT EXISTS pruef_vorgaenge (
    id         TEXT    PRIMARY KEY,
    project_id TEXT,
    data       TEXT    NOT NULL,
    version    INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_by TEXT
  );

  CREATE TABLE IF NOT EXISTS plan_reviews (
    id         TEXT    PRIMARY KEY,
    project_id TEXT,
    data       TEXT    NOT NULL,
    version    INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_by TEXT
  );

  CREATE TABLE IF NOT EXISTS diary_entries (
    id         TEXT    PRIMARY KEY,
    project_id TEXT,
    data       TEXT    NOT NULL,
    version    INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_by TEXT
  );

  CREATE TABLE IF NOT EXISTS defects (
    id         TEXT    PRIMARY KEY,
    project_id TEXT,
    data       TEXT    NOT NULL,
    version    INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_by TEXT
  );

  CREATE TABLE IF NOT EXISTS staff_members (
    id         TEXT    PRIMARY KEY,
    project_id TEXT,
    data       TEXT    NOT NULL,
    version    INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_by TEXT
  );

  CREATE TABLE IF NOT EXISTS staff_plan (
    id         TEXT    PRIMARY KEY,
    project_id TEXT,
    data       TEXT    NOT NULL,
    version    INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_by TEXT
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id         TEXT PRIMARY KEY,
    username   TEXT NOT NULL,
    type       TEXT NOT NULL DEFAULT 'info',
    text       TEXT NOT NULL,
    project_id TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    read_at    TEXT
  );

  -- Unterhaltungen mit dem Assistenten. Je Person die eigenen; wer fragt,
  -- sieht nur seine. project_id merkt sich, in welchem Projekt das Gespraech
  -- begonnen hat -- die Rechte werden aber bei JEDER Frage neu geprueft, nie
  -- aus dem Gespraech uebernommen. Wird eine Freigabe entzogen, soll die alte
  -- Unterhaltung nicht zur Hintertuer werden.
  CREATE TABLE IF NOT EXISTS chats (
    id         TEXT PRIMARY KEY,
    username   TEXT NOT NULL,
    title      TEXT NOT NULL DEFAULT 'Neue Unterhaltung',
    project_id TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_chats_user ON chats (username, updated_at DESC);

  CREATE TABLE IF NOT EXISTS chat_messages (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    chat_id    TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
    role       TEXT NOT NULL,
    content    TEXT NOT NULL,
    -- Woher die Antwort kam und was dafuer gefunden wurde. Steht mit in der
    -- Zeile, damit beim Nachlesen sichtbar bleibt, worauf sie sich stuetzte.
    model      TEXT,
    node       TEXT,
    duration_s REAL,
    sources    TEXT,
    error      TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_chat_messages_chat ON chat_messages (chat_id, id);

  -- Wer welche Neuigkeit gesehen hat. Die Neuigkeiten selbst stehen in
  -- server/neuigkeiten.md -- hier steht nur, wer sie weggeklickt hat.
  -- Die Kennung kommt aus der Datei und aendert sich nie; aendert jemand
  -- sie doch, erscheint der Eintrag bei allen erneut. Das ist gewollt und
  -- in der Datei beschrieben.
  CREATE TABLE IF NOT EXISTS neuigkeit_gesehen (
    username    TEXT NOT NULL,
    kennung     TEXT NOT NULL,
    gesehen_am  TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (username, kennung)
  );
`)

// ── Migration from legacy key-value store ─────────────────────────────────────
function migrateFromStore() {
  const existing = db.prepare('SELECT COUNT(*) AS c FROM protocols').get().c
  if (existing > 0) return   // already migrated

  const getStoreRow = db.prepare('SELECT value FROM store WHERE key = ?')

  const migrate = db.transaction((tableName, storeKey) => {
    const row = getStoreRow.get(storeKey)
    if (!row) return 0
    let arr
    try { arr = JSON.parse(row.value) } catch { return 0 }
    if (!Array.isArray(arr) || arr.length === 0) return 0

    const ins = db.prepare(`
      INSERT OR IGNORE INTO ${tableName}
        (id, project_id, data, version, updated_at)
      VALUES (@id, @pid, @data, 1, @ts)
    `)
    let n = 0
    for (const item of arr) {
      if (!item?.id) continue
      ins.run({
        id:   item.id,
        pid:  item.projectId ?? null,
        data: JSON.stringify(item),
        ts:   item.updatedAt || new Date().toISOString(),
      })
      n++
    }
    return n
  })

  const np = migrate('protocols', 'protocols')
  const nj = migrate('projects',  'projects')
  if (np > 0 || nj > 0) {
    console.log(`[db] Legacy migration: ${np} Protokolle, ${nj} Projekte`)
  }
}

migrateFromStore()

// ── Row-level store factory ───────────────────────────────────────────────────
function makeStore(tableName) {
  const listStmt = db.prepare(
    `SELECT id, data, version, updated_at FROM ${tableName} ORDER BY updated_at DESC`
  )
  const getStmt = db.prepare(
    `SELECT id, data, version, updated_at FROM ${tableName} WHERE id = ?`
  )
  const insertStmt = db.prepare(`
    INSERT INTO ${tableName} (id, project_id, data, version, updated_at, updated_by)
    VALUES (@id, @pid, @data, 1, @ts, @by)
  `)
  const updateStmt = db.prepare(`
    UPDATE ${tableName}
       SET data = @data, version = version + 1, updated_at = @ts, updated_by = @by
     WHERE id = @id AND version = @ver
  `)
  const deleteStmt    = db.prepare(`DELETE FROM ${tableName} WHERE id = ?`)
  const deleteAllStmt = db.prepare(`DELETE FROM ${tableName}`)
  const upsertStmt    = db.prepare(`
    INSERT INTO ${tableName} (id, project_id, data, version, updated_at, updated_by)
    VALUES (@id, @pid, @data, 1, @ts, @by)
    ON CONFLICT(id) DO UPDATE
      SET data       = excluded.data,
          project_id = excluded.project_id,
          updated_at = excluded.updated_at,
          updated_by = excluded.updated_by
  `)

  function parseRow(row) {
    if (!row) return null
    try {
      return { ...JSON.parse(row.data), _version: row.version, _updatedAt: row.updated_at }
    } catch { return null }
  }

  return {
    list() {
      return listStmt.all().map(parseRow).filter(Boolean)
    },

    get(id) {
      return parseRow(getStmt.get(id))
    },

    create(data, by = null) {
      const ts = data.updatedAt || new Date().toISOString()
      insertStmt.run({ id: data.id, pid: data.projectId ?? null, data: JSON.stringify(data), ts, by })
      return { id: data.id, version: 1 }
    },

    update(id, data, clientVersion, by = null) {
      const row = getStmt.get(id)
      if (!row) return { notFound: true }
      if (row.version !== clientVersion) {
        return { conflict: true, serverVersion: row.version, serverData: parseRow(row) }
      }
      const ts   = data.updatedAt || new Date().toISOString()
      const info = updateStmt.run({ data: JSON.stringify(data), ts, by, id, ver: clientVersion })
      if (info.changes === 0) {
        const fresh = getStmt.get(id)
        return { conflict: true, serverVersion: fresh.version, serverData: parseRow(fresh) }
      }
      return { id, version: clientVersion + 1 }
    },

    delete(id) {
      return deleteStmt.run(id).changes > 0
    },

    replaceAll(arr, by = null) {
      db.transaction(() => {
        deleteAllStmt.run()
        const ts = new Date().toISOString()
        for (const item of arr) {
          if (!item?.id) continue
          upsertStmt.run({
            id:   item.id,
            pid:  item.projectId ?? null,
            data: JSON.stringify(item),
            ts:   item.updatedAt || ts,
            by,
          })
        }
      })()
    },
  }
}

// ── Migrations ────────────────────────────────────────────────────────────────
try { db.exec("ALTER TABLE users ADD COLUMN settings TEXT NOT NULL DEFAULT '{}'") } catch {}
try { db.exec("ALTER TABLE users ADD COLUMN password_note TEXT NOT NULL DEFAULT ''") } catch {}
try { db.exec("ALTER TABLE users ADD COLUMN email TEXT NOT NULL DEFAULT ''") } catch {}
// source: 'local' (lokaler App-Account) | 'synology' (via Synology DSM Auth)
//       | 'contact' (aus "Eigene Organisation"-Kontakt gespiegelt, login-frei)
try { db.exec("ALTER TABLE users ADD COLUMN source TEXT NOT NULL DEFAULT 'local'") } catch {}
// contact_key: Dedup-Schlüssel des Quellkontakts (nur bei source='contact')
try { db.exec("ALTER TABLE users ADD COLUMN contact_key TEXT NOT NULL DEFAULT ''") } catch {}
// invited_at: Zeitpunkt der letzten Einladungs-E-Mail (leer = noch nie eingeladen)
try { db.exec("ALTER TABLE users ADD COLUMN invited_at TEXT NOT NULL DEFAULT ''") } catch {}
// request_type: 'delete' (Projekt löschen) | 'archive' (Projekt archivieren)
try { db.exec("ALTER TABLE deletion_requests ADD COLUMN request_type TEXT NOT NULL DEFAULT 'delete'") } catch {}

// ── Users ─────────────────────────────────────────────────────────────────────
// hasAny ignoriert gespiegelte Kontakt-Einträge – nur echte Accounts (local/synology)
// entscheiden über den Auth-/Open-Mode, damit Kontakt-Mirrors nie die Anmeldung erzwingen.
const _uHasAny      = db.prepare("SELECT 1 FROM users WHERE source != 'contact' LIMIT 1")
const _uGet         = db.prepare('SELECT username, display_name, password_hash, role, settings, password_note, email, source, created_at, last_login FROM users WHERE username = ?')
const _uList        = db.prepare('SELECT username, display_name, role, password_note, email, source, invited_at, created_at, last_login FROM users ORDER BY created_at ASC')
const _uInsert      = db.prepare('INSERT INTO users (username, display_name, password_hash, role, password_note, email, source) VALUES (@username, @displayName, @hash, @role, @passwordNote, @email, @source)')
const _uLastLogin   = db.prepare("UPDATE users SET last_login = datetime('now') WHERE username = ?")
const _uMarkInvited = db.prepare("UPDATE users SET invited_at = datetime('now') WHERE username = ?")
const _uPassword    = db.prepare('UPDATE users SET password_hash = @hash WHERE username = @username')
const _uSettings    = db.prepare('UPDATE users SET settings = @settings WHERE username = @username')
const _uPwNote      = db.prepare('UPDATE users SET password_note = @note WHERE username = @username')
const _uEmail       = db.prepare('UPDATE users SET email = @email WHERE username = @username')
const _uDelete      = db.prepare('DELETE FROM users WHERE username = ?')
const _sDeleteUser  = db.prepare('DELETE FROM sessions WHERE username = ?')
// Upsert für Synology-Nutzer: legt an wenn nicht vorhanden; Rolle nur beim ersten Anlegen gesetzt
// (ON CONFLICT: Rolle bleibt erhalten, damit Admin-Zuweisungen manuell überschreibbar sind)
const _uUpsertSynology = db.prepare(`
  INSERT INTO users (username, display_name, password_hash, role, source)
  VALUES (@username, @displayName, '', @role, 'synology')
  ON CONFLICT(username) DO UPDATE
    SET display_name = excluded.display_name,
        source       = 'synology'
`)
const _uSetRole = db.prepare('UPDATE users SET role = @role WHERE username = @username')

// Sucht ein Konto auch dann, wenn der Benutzername mit anderer Gross-/Kleinschreibung
// oder mit umgebenden Leerzeichen eingegeben wurde.
//
// Hintergrund: username ist PRIMARY KEY, SQLite vergleicht TEXT bitgenau. Ein beim
// Anlegen mitkopiertes Leerzeichen ("MG ") macht das Konto damit unerreichbar, ohne
// dass es jemand sieht - die Anmeldung meldet nur "Ungueltige Anmeldedaten".
const _uFindLose = db.prepare(`
  SELECT username, display_name, password_hash, role, settings, password_note, email, source, created_at, last_login
  FROM users WHERE trim(lower(username)) = trim(lower(?))
`)

// ── Kontakt-Mirrors (login-freie Benutzer aus "Eigene Organisation"-Kontakten) ──
const _uInsertMirror = db.prepare(`
  INSERT INTO users (username, display_name, password_hash, role, email, source, contact_key)
  VALUES (@username, @displayName, '', 'user', @email, 'contact', @contactKey)
`)
const _uListMirrors  = db.prepare("SELECT username, display_name, email, contact_key FROM users WHERE source = 'contact'")
const _uUpdateMirror = db.prepare("UPDATE users SET display_name = @displayName, email = @email WHERE username = @username AND source = 'contact'")

const users = {
  hasAny()                          { return !!_uHasAny.get() },
  get(username)                     { return _uGet.get(username) || null },
  // Nur bei EINDEUTIGEM Treffer. Gibt es zwei Konten, die sich allein in Gross-/
  // Kleinschreibung unterscheiden (im Bestand z.B. "sb" und "SB"), wird bewusst
  // nichts geliefert - sonst landete die Anmeldung auf einem zufaelligen davon.
  findLose(username) {
    const treffer = _uFindLose.all(username)
    return treffer.length === 1 ? treffer[0] : null
  },
  existsLose(username)              { return _uFindLose.all(username).length > 0 },
  list()                            { return _uList.all() },
  create(username, displayName, hash, role = 'user', passwordNote = '', email = '') {
    _uInsert.run({ username, displayName, hash, role, passwordNote, email, source: 'local' })
  },
  upsertSynology(username, displayName, role = 'user') {
    _uUpsertSynology.run({ username, displayName, role })
  },
  setRole(username, role) { _uSetRole.run({ role, username }) },
  updateLastLogin(username)         { _uLastLogin.run(username) },
  markInvited(username)             { _uMarkInvited.run(username) },
  updatePassword(username, hash)    { _uPassword.run({ hash, username }) },
  updateSettings(username, settings){ _uSettings.run({ settings: JSON.stringify(settings), username }) },
  updatePasswordNote(username, note){ _uPwNote.run({ note, username }) },
  updateEmail(username, email)      { _uEmail.run({ email, username }) },
  getSettings(username) {
    const row = _uGet.get(username)
    if (!row) return {}
    try { return JSON.parse(row.settings || '{}') } catch { return {} }
  },
  delete(username)                  { _sDeleteUser.run(username); return _uDelete.run(username).changes > 0 },
  // Kontakt-Mirrors (source='contact')
  listContactMirrors()              { return _uListMirrors.all() },
  createContactMirror({ username, displayName, email = '', contactKey }) {
    _uInsertMirror.run({ username, displayName, email, contactKey })
  },
  updateContactMirror(username, { displayName, email = '' }) {
    _uUpdateMirror.run({ username, displayName, email })
  },
}

// ── Sessions ──────────────────────────────────────────────────────────────────
// WICHTIG: expires_at wird als ISO-String gespeichert ("2026-08-13T18:00:00.000Z").
// datetime('now') liefert dagegen "2026-08-13 18:00:00" (Leerzeichen statt T).
// Ein String-Vergleich beider Formate ist FALSCH: das 'T' (0x54) sortiert immer
// hinter dem Leerzeichen (0x20). Dadurch blieb eine Sitzung bis Tagesende gültig
// und war am nächsten Kalendertag schlagartig ungültig – unabhängig von der
// tatsächlichen Laufzeit. Deshalb wird auf identisches ISO-Format verglichen.
const NOW_ISO = "strftime('%Y-%m-%dT%H:%M:%fZ','now')"
const _sGet          = db.prepare(`SELECT token, username, expires_at FROM sessions WHERE token = ? AND expires_at > ${NOW_ISO}`)
const _sInsert       = db.prepare('INSERT INTO sessions (token, username, expires_at) VALUES (@token, @username, @expiresAt)')
const _sDelete       = db.prepare('DELETE FROM sessions WHERE token = ?')
const _sExpire       = db.prepare(`DELETE FROM sessions WHERE expires_at <= ${NOW_ISO}`)
// _sDeleteUser already declared above in the users section
const _sListActive   = db.prepare(`
  SELECT s.token, s.username, s.created_at, s.expires_at,
         u.display_name, u.role, u.source
  FROM sessions s
  LEFT JOIN users u ON u.username = s.username
  WHERE s.expires_at > ${NOW_ISO}
  ORDER BY s.created_at DESC
`)

const _sTouch = db.prepare('UPDATE sessions SET expires_at = @expiresAt WHERE token = @token')

const sessions = {
  get(token)                         { return _sGet.get(token) || null },
  create(token, username, expiresAt) { _sInsert.run({ token, username, expiresAt }) },
  // Gleitende Verlängerung: setzt das Ablaufdatum bei aktiver Nutzung neu.
  touch(token, expiresAt)            { _sTouch.run({ token, expiresAt }) },
  delete(token)                      { _sDelete.run(token) },
  deleteByUser(username)             { _sDeleteUser.run(username) },
  listActive()                       { return _sListActive.all() },
  deleteExpired()                    { return _sExpire.run().changes },
}

// ── Password reset requests ───────────────────────────────────────────────────
const _rrUpsert = db.prepare("INSERT INTO reset_requests (username) VALUES (?) ON CONFLICT(username) DO UPDATE SET requested_at = datetime('now')")
const _rrList   = db.prepare('SELECT username, requested_at FROM reset_requests ORDER BY requested_at ASC')
const _rrDelete = db.prepare('DELETE FROM reset_requests WHERE username = ?')

const resetRequests = {
  upsert(username) { _rrUpsert.run(username) },
  list()           { return _rrList.all() },
  delete(username) { _rrDelete.run(username) },
}

// ── Deletion requests ─────────────────────────────────────────────────────────
const _drInsert   = db.prepare(`INSERT INTO deletion_requests (id, target_id, target_name, protocol_count, requested_by, requested_by_name, token, request_type) VALUES (@id, @targetId, @targetName, @protocolCount, @requestedBy, @requestedByName, @token, @requestType)`)
const _drByToken  = db.prepare('SELECT * FROM deletion_requests WHERE token = ?')
const _drByTarget = db.prepare("SELECT * FROM deletion_requests WHERE target_id = ? AND request_type = ? AND status = 'pending' ORDER BY requested_at DESC LIMIT 1")
const _drList     = db.prepare("SELECT * FROM deletion_requests WHERE status = 'pending' ORDER BY requested_at ASC")
const _drResolve  = db.prepare("UPDATE deletion_requests SET status = @status, resolved_at = datetime('now'), resolved_by = @resolvedBy WHERE id = @id")
const _drDel      = db.prepare('DELETE FROM deletion_requests WHERE id = ?')

const deletionRequests = {
  create(data)                    { _drInsert.run({ requestType: 'delete', ...data }) },
  getByToken(token)               { return _drByToken.get(token) || null },
  getByTarget(targetId, type = 'delete') { return _drByTarget.get(targetId, type) || null },
  list()                          { return _drList.all() },
  resolve(id, status, resolvedBy) { _drResolve.run({ id, status, resolvedBy }) },
  delete(id)                      { return _drDel.run(id).changes > 0 },
}

// ── Freimelde-Tokens (Magic-Link je Verantwortlicher + Projekt) ────────────────
const _rtFind   = db.prepare("SELECT * FROM release_tokens WHERE project_id = ? AND lower(responsible) = lower(?) AND revoked = 0 ORDER BY created_at DESC LIMIT 1")
const _rtByTok  = db.prepare('SELECT * FROM release_tokens WHERE token = ? AND revoked = 0')
const _rtInsert = db.prepare('INSERT INTO release_tokens (token, project_id, responsible, email) VALUES (@token, @projectId, @responsible, @email)')
const _rtTouch  = db.prepare("UPDATE release_tokens SET last_used_at = datetime('now') WHERE token = ?")
const _rtEmail  = db.prepare('UPDATE release_tokens SET email = @email WHERE token = @token')
const _rtList   = db.prepare('SELECT * FROM release_tokens WHERE project_id = ? AND revoked = 0 ORDER BY created_at DESC')
const _rtRevoke = db.prepare('UPDATE release_tokens SET revoked = 1 WHERE token = ?')

const releaseTokens = {
  find(projectId, responsible)            { return _rtFind.get(projectId, responsible) || null },
  getByToken(token)                       { return _rtByTok.get(token) || null },
  create({ token, projectId, responsible, email = '' }) {
    _rtInsert.run({ token, projectId, responsible, email })
  },
  touch(token)                            { _rtTouch.run(token) },
  updateEmail(token, email)               { _rtEmail.run({ token, email }) },
  listByProject(projectId)                { return _rtList.all(projectId) },
  revoke(token)                           { return _rtRevoke.run(token).changes > 0 },
}

// ── Benachrichtigungen (In-App-Glocke je Benutzer) ────────────────────────────
const _nInsert  = db.prepare('INSERT INTO notifications (id, username, type, text, project_id) VALUES (@id, @username, @type, @text, @projectId)')
const _nList    = db.prepare('SELECT * FROM notifications WHERE username = ? ORDER BY created_at DESC LIMIT ?')
const _nUnread  = db.prepare('SELECT COUNT(*) AS c FROM notifications WHERE username = ? AND read_at IS NULL')
const _nReadAll = db.prepare("UPDATE notifications SET read_at = datetime('now') WHERE username = ? AND read_at IS NULL")
const _nReadOne = db.prepare("UPDATE notifications SET read_at = datetime('now') WHERE id = ? AND username = ?")
const _nPrune   = db.prepare("DELETE FROM notifications WHERE created_at < datetime('now', '-90 days')")

const notifications = {
  create({ id, username, type = 'info', text, projectId = null }) {
    _nInsert.run({ id, username, type, text, projectId })
  },
  listFor(username, limit = 30) { return _nList.all(username, limit) },
  unreadCount(username)         { return _nUnread.get(username)?.c ?? 0 },
  markAllRead(username)         { _nReadAll.run(username) },
  markRead(id, username)        { _nReadOne.run(id, username) },
  prune()                       { return _nPrune.run().changes },
}

// ── Unterhaltungen mit dem Assistenten ────────────────────────────────────────
// Jede Abfrage nimmt den Benutzernamen mit, nicht nur die chat_id. So kann es
// keine Stelle geben, an der die Prüfung „gehört das mir?" vergessen wird --
// eine fremde chat_id trifft dann einfach keine Zeile.
const _cInsert = db.prepare("INSERT INTO chats (id, username, title, project_id) VALUES (@id, @username, @title, @projectId)")
const _cMine   = db.prepare('SELECT * FROM chats WHERE username = ? ORDER BY updated_at DESC LIMIT ?')
const _cOne    = db.prepare('SELECT * FROM chats WHERE id = ? AND username = ?')
const _cTitle  = db.prepare("UPDATE chats SET title = @title, updated_at = datetime('now') WHERE id = @id AND username = @username")
const _cTouch  = db.prepare("UPDATE chats SET updated_at = datetime('now') WHERE id = ?")
const _cDel    = db.prepare('DELETE FROM chats WHERE id = ? AND username = ?')
const _cPrune  = db.prepare("DELETE FROM chats WHERE updated_at < datetime('now', '-365 days')")

const _mInsert = db.prepare(`INSERT INTO chat_messages
  (chat_id, role, content, model, node, duration_s, sources, error)
  VALUES (@chatId, @role, @content, @model, @node, @durationS, @sources, @error)`)
const _mList   = db.prepare('SELECT * FROM chat_messages WHERE chat_id = ? ORDER BY id')

const chats = {
  create({ id, username, title = 'Neue Unterhaltung', projectId = null }) {
    _cInsert.run({ id, username, title, projectId })
    return _cOne.get(id, username)
  },
  listFor(username, limit = 100) { return _cMine.all(username, limit) },
  mine(id, username)             { return _cOne.get(id, username) },
  rename(id, username, title)    { return _cTitle.run({ id, username, title }).changes > 0 },
  touch(id)                      { _cTouch.run(id) },
  remove(id, username)           { return _cDel.run(id, username).changes > 0 },
  prune()                        { return _cPrune.run().changes },

  messages(chatId) { return _mList.all(chatId) },
  addMessage({ chatId, role, content, model = null, node = null,
               durationS = null, sources = null, error = null }) {
    _mInsert.run({ chatId, role, content, model, node, durationS,
                   sources: sources ? JSON.stringify(sources) : null, error })
    _cTouch.run(chatId)
  },
}

// ── Gesehene Neuigkeiten ──────────────────────────────────────────────────────
const _ngSetzen = db.prepare("INSERT INTO neuigkeit_gesehen (username, kennung) VALUES (?, ?) ON CONFLICT(username, kennung) DO NOTHING")
const _ngListe  = db.prepare('SELECT kennung FROM neuigkeit_gesehen WHERE username = ?')

const neuigkeiten = {
  gesehenVon(username)          { return _ngListe.all(username).map(r => r.kennung) },
  merken(username, kennung)     { _ngSetzen.run(username, kennung) },
  merkenViele(username, liste)  { for (const k of liste) _ngSetzen.run(username, k) },
}

// ── App-State (kleiner Key-Value-Speicher, z.B. Reporting-Zeitstempel) ─────────
const _asGet = db.prepare('SELECT value FROM app_state WHERE key = ?')
const _asSet = db.prepare("INSERT INTO app_state (key, value, updated_at) VALUES (@key, @value, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')")

const appState = {
  get(key)        { const r = _asGet.get(key); return r ? r.value : null },
  set(key, value) { _asSet.run({ key, value: String(value) }) },
}

module.exports = {
  protocols:  makeStore('protocols'),
  projects:   makeStore('projects'),
  notes:      makeStore('notes'),
  notebooks:  makeStore('notebooks'),
  bimIssues:  makeStore('bim_issues'),
  bimPlans:   makeStore('bim_plans'),
  planReviews: makeStore('plan_reviews'),
  pruefVorgaenge: makeStore('pruef_vorgaenge'),
  learningVideos: makeStore('learning_videos'),
  diaryEntries: makeStore('diary_entries'),
  defects:      makeStore('defects'),
  staffPlan:    makeStore('staff_plan'),
  staffMembers: makeStore('staff_members'),
  users,
  sessions,
  resetRequests,
  deletionRequests,
  releaseTokens,
  notifications,
  chats,
  neuigkeiten,
  appState,
}
