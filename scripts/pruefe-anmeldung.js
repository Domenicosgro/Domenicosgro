#!/usr/bin/env node
'use strict'

// ── Pruefreihe: Anmeldung mit abweichend geschriebenem Benutzernamen ──────────
//
// Anlass (14.12.2026): Das Konto "MG" konnte sich nicht anmelden. In der Datenbank
// stand es als "MG " – mit einem beim Anlegen mitkopierten Leerzeichen. Da username
// PRIMARY KEY ist und SQLite TEXT bitgenau vergleicht, war das Konto damit
// unerreichbar, und die Anmeldemaske zeigte nur "Ungueltige Anmeldedaten".
//
// Geprueft wird gegen den ECHTEN Server (eigener Port, eigene Datenbank im
// Temp-Verzeichnis), nicht gegen eine Nachbildung: der Fehler lag zur Haelfte
// darin, welcher Name in der Sitzung landet, und das zeigt nur der ganze Weg.
//
// Achtung beim Erweitern: loginLimiter laesst 10 Anmeldeversuche je 15 Minuten zu.
// Diese Reihe braucht 6. Wer mehr ergaenzt, bekommt 429 statt der erwarteten Antwort.

const path    = require('path')
const fs      = require('fs')
const os      = require('os')
const { spawn } = require('child_process')

const WURZEL = path.join(__dirname, '..')
const PORT   = 3199
const BASIS  = `http://127.0.0.1:${PORT}`

let gruen = 0, rot = 0
function pruefe(name, bedingung, zusatz = '') {
  if (bedingung) { gruen++; console.log(`  ok   ${name}`) }
  else           { rot++;   console.log(`  FEHL ${name}${zusatz ? '  → ' + zusatz : ''}`) }
}

async function post(pfad, daten, token) {
  const res = await fetch(BASIS + pfad, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify(daten),
  })
  let body = null
  try { body = await res.json() } catch {}
  return { status: res.status, body }
}

async function get(pfad, token) {
  const res = await fetch(BASIS + pfad, { headers: token ? { Authorization: 'Bearer ' + token } : {} })
  let body = null
  try { body = await res.json() } catch {}
  return { status: res.status, body }
}

async function warteAufServer(kind) {
  for (let i = 0; i < 100; i++) {
    if (kind.exitCode !== null) throw new Error('Server beendet, Code ' + kind.exitCode)
    try {
      const res = await fetch(BASIS + '/api/health')
      if (res.ok) return
    } catch {}
    await new Promise(r => setTimeout(r, 200))
  }
  throw new Error('Server kam nicht hoch')
}

async function main() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kp-anmeldung-'))
  process.env.DB_PATH = tmp
  process.env.LOG_PATH = path.join(tmp, 'logs')

  // ── Ausgangslage anlegen ───────────────────────────────────────────────────
  const db   = require(path.join(WURZEL, 'server', 'db.js'))
  const auth = require(path.join(WURZEL, 'server', 'auth.js'))

  const hashMG = await auth.hashPassword('geheim-mg-1234')
  const hashSB = await auth.hashPassword('geheim-sb-1234')
  const hashsb = await auth.hashPassword('geheim-klein-99')
  const hashDS = await auth.hashPassword('geheim-ds-1234')

  // genau der Fall aus dem Bestand: Leerzeichen am Ende
  db.users.create('MG ', 'Martin G.', hashMG, 'user')
  // zwei Konten, die sich nur in der Schreibweise unterscheiden
  db.users.create('SB',  'S. B. gross', hashSB, 'user')
  db.users.create('sb',  'S. B. klein', hashsb, 'admin')
  db.users.create('DS',  'D. S.',       hashDS, 'admin')

  console.log('\n── Teil 1: Suche in der Benutzertabelle ──')
  pruefe('exakter Treffer geht vor',            db.users.get('sb')?.display_name === 'S. B. klein')
  pruefe('"MG" findet das Konto "MG "',         db.users.findLose('MG')?.username === 'MG ')
  pruefe('"mg" findet es auch',                 db.users.findLose('mg')?.username === 'MG ')
  pruefe('" MG " findet es auch',               db.users.findLose(' MG ')?.username === 'MG ')
  pruefe('mehrdeutig → kein Treffer',           db.users.findLose('Sb') === null, 'sb und SB sind zwei Konten')
  pruefe('unbekannt → kein Treffer',            db.users.findLose('XX') === null)
  pruefe('existsLose sieht die Mehrdeutigkeit', db.users.existsLose('Sb') === true)
  pruefe('existsLose sieht "MG"',               db.users.existsLose('mg') === true)
  pruefe('existsLose bei Unbekanntem',          db.users.existsLose('XX') === false)

  // ── Server starten ─────────────────────────────────────────────────────────
  const env = { ...process.env, DB_PATH: tmp, LOG_PATH: path.join(tmp, 'logs'), PORT: String(PORT), HOST: '127.0.0.1' }
  delete env.SYNOLOGY_URL   // kein DSM im Test: sonst haengt jeder Versuch 6 Sekunden
  delete env.API_KEY
  const kind = spawn(process.execPath, [path.join(WURZEL, 'server', 'index.js')], { env, stdio: ['ignore', 'pipe', 'pipe'] })
  let serverAusgabe = ''
  kind.stdout.on('data', d => { serverAusgabe += d })
  kind.stderr.on('data', d => { serverAusgabe += d })

  try {
    await warteAufServer(kind)

    console.log('\n── Teil 2: Anmeldung ueber die Schnittstelle ──')

    const a1 = await post('/api/auth/login', { username: 'MG', password: 'geheim-mg-1234' })
    pruefe('Anmeldung als "MG" gelingt', a1.status === 200, 'Status ' + a1.status + ' ' + JSON.stringify(a1.body))
    pruefe('zurueckgemeldet wird der Name aus der Datenbank', a1.body?.user?.username === 'MG ',
           JSON.stringify(a1.body?.user?.username))

    // Der eigentliche Fallstrick: die Sitzung muss auf den Namen AUS DER DATENBANK
    // lauten. Stuende dort "MG", liefe die naechste Anfrage ins Leere.
    const me = await get('/api/auth/me', a1.body?.token)
    pruefe('Sitzung traegt den Kontonamen', me.status === 200 && me.body?.username === 'MG ',
           'Status ' + me.status + ' ' + JSON.stringify(me.body))

    const a2 = await post('/api/auth/login', { username: 'MG', password: 'falsch-falsch' })
    pruefe('falsches Passwort bleibt abgewiesen', a2.status === 401)

    const a3 = await post('/api/auth/login', { username: 'Sb', password: 'geheim-klein-99' })
    pruefe('mehrdeutiger Name wird abgewiesen', a3.status === 401, 'Status ' + a3.status)

    const a4 = await post('/api/auth/login', { username: 'sb', password: 'geheim-klein-99' })
    pruefe('exakter Name trifft das richtige Konto', a4.status === 200 && a4.body?.user?.username === 'sb',
           JSON.stringify(a4.body?.user))

    const a5 = await post('/api/auth/login', { username: '  DS  ', password: 'geheim-ds-1234' })
    pruefe('Leerzeichen in der Eingabe stoeren nicht', a5.status === 200 && a5.body?.user?.username === 'DS',
           'Status ' + a5.status)
    const adminToken = a5.body?.token

    console.log('\n── Teil 3: Anlage neuer Benutzer ──')

    const n1 = await post('/api/auth/users', { username: '  XY  ', password: 'start-1234', displayName: 'X. Y.' }, adminToken)
    pruefe('Name wird beim Anlegen getrimmt', n1.status === 201 && db.users.get('XY') !== null,
           'Status ' + n1.status + ' ' + JSON.stringify(n1.body))
    pruefe('kein Konto "  XY  " entstanden', db.users.get('  XY  ') === null)

    const n2 = await post('/api/auth/users', { username: 'A B', password: 'start-1234' }, adminToken)
    pruefe('Leerzeichen im Namen wird abgewiesen', n2.status === 400, 'Status ' + n2.status)

    const n3 = await post('/api/auth/users', { username: 'mg', password: 'start-1234' }, adminToken)
    pruefe('Dublette in anderer Schreibweise wird abgewiesen', n3.status === 409,
           'Status ' + n3.status + ' ' + JSON.stringify(n3.body))

    const n4 = await post('/api/auth/users', { username: 'MG  ', password: 'start-1234' }, adminToken)
    pruefe('auch mit Leerzeichen keine Dublette', n4.status === 409, 'Status ' + n4.status)
  } finally {
    kind.kill()
    if (rot > 0) console.log('\n── Serverausgabe ──\n' + serverAusgabe.slice(-1500))
    try { fs.rmSync(tmp, { recursive: true, force: true }) } catch {}
  }

  console.log(`\n${gruen} gruen, ${rot} rot`)
  if (rot > 0) { console.log('--- NICHT in Ordnung'); process.exit(1) }
  console.log('--- alles gruen')
}

main().catch(e => { console.error(e); process.exit(1) })
