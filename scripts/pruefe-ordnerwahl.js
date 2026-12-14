/**
 * Prueft das Verknuepfen des NAS-Projektordners (Route /ablage-browse und die
 * Eingabepruefung pfadProblem).
 *
 * Anlass (14.12.2026): In das Feld "NAS-Projektordner" wurde ein
 * DSM-Freigabe-Link (https://gofile.me/...) eingetragen. Der wurde stumm
 * gespeichert, und die Ablage blieb danach ohne erkennbaren Grund leer. Das
 * Tool meldet sich mit dem eigenen Dienstkonto bei der File Station an und
 * braucht deshalb den PFAD, nicht einen Link.
 *
 * Geprueft wird vor allem die Grenze: Die Ordnerauswahl zeigt die Freigaben
 * der ganzen NAS, nicht nur den Projektordner (den gibt es ja noch nicht).
 * Deshalb darf sie NUR fuer Projektverwalter offen sein - sonst waere sie ein
 * Verzeichnisbrowser ueber die ganze NAS fuer jeden Angemeldeten.
 *
 * Laeuft gegen den ECHTEN Server (eigener Port, eigene Datenbank im
 * Temp-Verzeichnis) und eine nachgebildete File Station.
 *
 * Aufruf:  npm run pruefe:ordnerwahl
 */
'use strict'
const path = require('path')
const fs   = require('fs')
const os   = require('os')
const http = require('http')
const { spawn } = require('child_process')
const { pathToFileURL } = require('url')

const WURZEL   = path.join(__dirname, '..')
const PORT     = 3198
const NAS_PORT = 3197
const BASIS    = `http://127.0.0.1:${PORT}`

let gruen = 0, rot = 0
const pruefe = (name, ok, extra = '') => {
  if (ok) { gruen++; console.log('  ok   ' + name) }
  else    { rot++;   console.log('  FEHL ' + name + (extra ? '  -> ' + extra : '')) }
}

// ── Nachgebildete File Station ──────────────────────────────────────────────
// Freigaben und ein paar Ordner; mehr braucht die Auswahl nicht.
const BAUM = {
  '/projekte':                  [['1234_Halle', true], ['9999_Alt', true], ['liesmich.txt', false]],
  '/projekte/1234_Halle':       [['04_Plaene', true], ['Vertrag.pdf', false], ['Notiz.docx', false]],
  '/projekte/1234_Halle/04_Plaene': [['EG.pdf', false]],
  '/buero':                     [['Vorlagen', true]],
}
const FREIGABEN = [{ name: 'projekte', path: '/projekte' }, { name: 'buero', path: '/buero' }]

const nas = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x')
  const api = url.searchParams.get('api')
  const raus = (o) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)) }
  if (api === 'SYNO.API.Auth') return raus({ success: true, data: { sid: 'pruef-sid' } })
  if (api === 'SYNO.FileStation.List') {
    if (url.searchParams.get('method') === 'list_share') {
      return raus({ success: true, data: { shares: FREIGABEN } })
    }
    const ordner = url.searchParams.get('folder_path')
    const inhalt = BAUM[ordner]
    if (!inhalt) return raus({ success: false, error: { code: 408 } })
    return raus({ success: true, data: { files: inhalt.map(([name, isdir]) => ({
      name, path: ordner + '/' + name, isdir,
      additional: { size: isdir ? 0 : 100, time: { mtime: 1700000000 } },
    })) } })
  }
  raus({ success: false, error: { code: 400 } })
})

const hole = async (pfad, token) => {
  const res = await fetch(BASIS + pfad, { headers: token ? { Authorization: 'Bearer ' + token } : {} })
  let body = null
  try { body = await res.json() } catch {}
  return { status: res.status, body }
}
const sende = async (pfad, daten, token) => {
  const res = await fetch(BASIS + pfad, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify(daten),
  })
  let body = null
  try { body = await res.json() } catch {}
  return { status: res.status, body }
}

async function warteAufServer(kind) {
  for (let i = 0; i < 100; i++) {
    if (kind.exitCode !== null) throw new Error('Server beendet, Code ' + kind.exitCode)
    try { if ((await fetch(BASIS + '/api/health')).ok) return } catch {}
    await new Promise(r => setTimeout(r, 200))
  }
  throw new Error('Server kam nicht hoch')
}

async function main() {
  // ── Eingabepruefung (ohne Server) ─────────────────────────────────────────
  console.log('\nWas offensichtlich kein NAS-Pfad ist')
  const { pfadProblem } = await import(pathToFileURL(path.join(WURZEL, 'src', 'utils.js')).href)
  const meldet = (e) => !!pfadProblem(e)
  // Erfundener Link in der Form des echten: Ein Freigabe-Link traegt seinen
  // Zugang im Pfad. Der echte gehoert deshalb nicht ins Repository.
  pruefe('der Freigabe-Link aus dem Anlass', meldet('https://gofile.me/AbCdE/fGhIjKlMn'))
  pruefe('und der Text nennt den Grund',
         /Freigabe-Link/.test(pfadProblem('https://gofile.me/x')) &&
         /\/projekte\//.test(pfadProblem('https://gofile.me/x')))
  pruefe('QuickConnect-Adresse', meldet('https://ghba1825.synology.me:5001/'))
  pruefe('blosser Hostname mit Pfad', meldet('http://192.168.178.250/projekte'))
  pruefe('Windows-Pfad', meldet('C:\\Projekte\\1234'))
  pruefe('UNC-Pfad', meldet('\\\\nas\\projekte'))
  pruefe('relativer Pfad', meldet('projekte/1234_Halle'))
  pruefe('gueltiger Pfad geht durch', !meldet('/projekte/1234_Halle'))
  pruefe('leer ist kein Fehler (loescht die Verknuepfung)', !meldet('   '))

  // ── Server und NAS hochfahren ─────────────────────────────────────────────
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kp-ordnerwahl-'))
  await new Promise(r => nas.listen(NAS_PORT, '127.0.0.1', r))

  // ERST die Umgebung setzen, DANN db.js laden: das Modul oeffnet die Datenbank
  // beim Laden. Umgekehrt landen die Pruefkonten in der echten Datenbank.
  process.env.DB_PATH  = tmp
  process.env.LOG_PATH = path.join(tmp, 'logs')
  const db   = require(path.join(WURZEL, 'server', 'db.js'))
  const auth = require(path.join(WURZEL, 'server', 'auth.js'))

  db.users.create('chefin', 'Chefin',  await auth.hashPassword('geheim-chefin-1'), 'user')
  db.users.create('bauleiter', 'Bauleiter', await auth.hashPassword('geheim-bl-12'), 'user')

  const kind = spawn(process.execPath, [path.join(WURZEL, 'server', 'index.js')], {
    cwd: WURZEL, stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, PORT: String(PORT), DB_PATH: tmp, LOG_PATH: path.join(tmp, 'logs'),
           SYNOLOGY_URL: `http://127.0.0.1:${NAS_PORT}`,
           SYNOLOGY_FS_USER: 'dienst', SYNOLOGY_FS_PASS: 'egal' },
  })
  kind.stdout.resume(); kind.stderr.resume()

  try {
    await warteAufServer(kind)

    const an = async (name, pw) => (await sende('/api/auth/login', { username: name, password: pw })).body?.token
    const tChefin = await an('chefin', 'geheim-chefin-1')
    const tBl     = await an('bauleiter', 'geheim-bl-12')

    // Projekt mit Zugangsschutz: chefin ist Projektadmin, bauleiter nur Teilnehmer
    await sende('/api/projects', {
      id: 'p1', name: 'Halle', isAccessControlled: true,
      allowedUsers: ['bauleiter'],
      createdAt: '2026-12-14T08:00:00.000Z', updatedAt: '2026-12-14T08:00:00.000Z',
    }, tChefin)

    console.log('\nOrdnerauswahl')
    const wurzel = await hole('/api/projects/p1/ablage-browse', tChefin)
    pruefe('ohne Pfad kommen die Freigaben', wurzel.status === 200 && wurzel.body.ordner?.length === 2,
           JSON.stringify(wurzel.body))
    pruefe('Freigaben mit Namen und Pfad',
           wurzel.body.ordner?.[0]?.name === 'projekte' && wurzel.body.ordner?.[0]?.path === '/projekte')
    pruefe('auf der Wurzel gibt es kein "hoeher"', wurzel.body.parent === null)

    const frei = await hole('/api/projects/p1/ablage-browse?path=%2Fprojekte', tChefin)
    pruefe('Unterordner werden gezeigt', frei.body.ordner?.length === 2, JSON.stringify(frei.body.ordner))
    pruefe('Dateien NICHT als Ordner', !frei.body.ordner?.some(o => o.name === 'liesmich.txt'))
    pruefe('aber als Anzahl genannt', frei.body.dateien === 1, String(frei.body.dateien))
    pruefe('von der Freigabe geht es zurueck zur Freigabenliste', frei.body.parent === '')

    const tief = await hole('/api/projects/p1/ablage-browse?path=%2Fprojekte%2F1234_Halle', tChefin)
    pruefe('zweite Ebene', tief.body.ordner?.length === 1 && tief.body.dateien === 2)
    pruefe('Elternpfad stimmt', tief.body.parent === '/projekte', tief.body.parent)

    console.log('\nWas abgewiesen wird')
    const raus = await hole('/api/projects/p1/ablage-browse?path=%2Fprojekte%2F..%2Fetc', tChefin)
    pruefe('.. im Pfad', raus.status === 400, String(raus.status))
    const bs = await hole('/api/projects/p1/ablage-browse?path=%2Fprojekte%5Cx', tChefin)
    pruefe('Backslash im Pfad', bs.status === 400, String(bs.status))
    const rel = await hole('/api/projects/p1/ablage-browse?path=projekte', tChefin)
    pruefe('relativer Pfad', rel.status === 400, String(rel.status))
    const weg = await hole('/api/projects/p1/ablage-browse?path=%2Fgibtsnicht', tChefin)
    pruefe('Ordner gibt es nicht', weg.status === 502, String(weg.status))

    // Das ist die wichtigste Pruefung dieser Reihe.
    const fremd = await hole('/api/projects/p1/ablage-browse', tBl)
    pruefe('Projektteilnehmer ohne Verwaltungsrecht: 403', fremd.status === 403,
           `${fremd.status} ${JSON.stringify(fremd.body)}`)
    pruefe('und er bekommt keine Freigaben zu sehen', !fremd.body?.ordner)
    const ohne = await hole('/api/projects/p1/ablage-browse')
    pruefe('ohne Anmeldung: 401', ohne.status === 401, String(ohne.status))
    const fremdesProjekt = await hole('/api/projects/gibtsnicht/ablage-browse', tChefin)
    pruefe('unbekanntes Projekt', [403, 404].includes(fremdesProjekt.status), String(fremdesProjekt.status))

  } catch (e) {
    console.log('\nABBRUCH: ' + e.stack)
    rot++
  } finally {
    kind.kill()
    nas.close()
    try { fs.rmSync(tmp, { recursive: true, force: true }) } catch {}
    console.log(`\n${gruen} gruen, ${rot} rot`)
    process.exit(rot ? 1 : 0)
  }
}

main()
