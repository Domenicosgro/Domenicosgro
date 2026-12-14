/**
 * Prueft die Maengelanzeige an die Firma (server/mangelanzeige.js).
 *
 * Anlass (14.12.2026): Die Anzeige war ein blosses "mailto". Ein mailto kann
 * keinen Anhang tragen - der Planausschnitt, der die Stelle zeigt, blieb
 * grundsaetzlich draussen -, und es bleibt kein Nachweis, ob die Anzeige je
 * hinausging. Die Fristsetzung lebt aber davon.
 *
 * Geprueft wird vor allem:
 *   · die Bildgrenze: lieber ein Foto weniger als eine Mail, die nicht ankommt
 *   · dass Text aus der Eingabe nicht als HTML in die Mail rutscht
 *   · dass die Route fremde Maengel nicht anzeigt
 *
 * Laeuft gegen den ECHTEN Server (eigener Port, eigene Datenbank im
 * Temp-Verzeichnis). Der Mailversand ist dabei NICHT eingerichtet - das ist
 * Absicht: So wird geprueft, dass die Route das sauber sagt, statt zu
 * behaupten, sie haette gesendet.
 *
 * Aufruf:  npm run pruefe:mangelanzeige
 */
'use strict'
const path = require('path')
const fs   = require('fs')
const os   = require('os')
const { spawn } = require('child_process')

const WURZEL = path.join(__dirname, '..')
const PORT   = 3196
const BASIS  = `http://127.0.0.1:${PORT}`

let gruen = 0, rot = 0
const pruefe = (name, ok, extra = '') => {
  if (ok) { gruen++; console.log('  ok   ' + name) }
  else    { rot++;   console.log('  FEHL ' + name + (extra ? '  -> ' + extra : '')) }
}

const sende = async (pfad, daten, token, methode = 'POST') => {
  const res = await fetch(BASIS + pfad, {
    method: methode,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify(daten),
  })
  let body = null
  try { body = await res.json() } catch {}
  return { status: res.status, body }
}

/** Ein winziges, gueltiges JPEG als data:-URL, in gewuenschter Groesse. */
const bild = (bytes = 100) =>
  'data:image/jpeg;base64,' + Buffer.alloc(bytes, 7).toString('base64')

async function warteAufServer(kind) {
  for (let i = 0; i < 100; i++) {
    if (kind.exitCode !== null) throw new Error('Server beendet, Code ' + kind.exitCode)
    try { if ((await fetch(BASIS + '/api/health')).ok) return } catch {}
    await new Promise(r => setTimeout(r, 200))
  }
  throw new Error('Server kam nicht hoch')
}

async function main() {
  const { bilderAus, htmlBauen, ausDataUrl, BILD_GRENZE } =
    require(path.join(WURZEL, 'server', 'mangelanzeige.js'))

  // ── Bilder ────────────────────────────────────────────────────────────────
  console.log('\nBilder der Anzeige')
  pruefe('data:-URL wird zum Anhang', !!ausDataUrl(bild(10), 'x.jpg', 'c@d'))
  pruefe('kein Bild: kein Anhang', ausDataUrl('https://example.org/x.jpg', 'x', 'c') === null)
  pruefe('leeres Feld: kein Anhang', ausDataUrl('', 'x', 'c') === null)
  pruefe('fremdes Format wird abgewiesen',
    ausDataUrl('data:application/pdf;base64,AAAA', 'x', 'c') === null)
  {
    const r = bilderAus({ ausschnitt: bild(50), fotos: [bild(50), bild(50)] })
    pruefe('Ausschnitt und Fotos kommen mit', r.anhaenge.length === 3 && r.mitAusschnitt)
    pruefe('jedes Foto bekommt eine eigene Kennung',
      new Set(r.fotoCids).size === 2, JSON.stringify(r.fotoCids))
    pruefe('der Ausschnitt steht zuerst', r.anhaenge[0].cid === 'ausschnitt@mangel')
  }
  {
    // Die Grenze ist der Punkt: lieber ein Foto weniger als eine Mail, die
    // der Empfaenger nie sieht.
    const gross = bild(Math.round(BILD_GRENZE * 0.6))
    const r = bilderAus({ ausschnitt: gross, fotos: [gross, gross] })
    pruefe('ueber der Grenze wird abgeschnitten', r.bytes <= BILD_GRENZE, String(r.bytes))
    pruefe('und der Ausschnitt ueberlebt, nicht die Fotos',
      r.mitAusschnitt && r.fotoCids.length === 0)
  }
  pruefe('ohne Bilder geht es auch',
    bilderAus({}).anhaenge.length === 0 && bilderAus({}).mitAusschnitt === false)
  pruefe('mehr als zehn Fotos werden nicht genommen',
    bilderAus({ fotos: Array.from({ length: 20 }, () => bild(10)) }).fotoCids.length === 10)

  // ── HTML ──────────────────────────────────────────────────────────────────
  console.log('\nDer Text der Mail')
  const mangel = {
    no: 12, title: 'Riss <b>gross</b>', location: 'Achse C/4',
    description: 'Bodenplatte', dueDate: '2026-12-20', planTitel: 'EG', planSeite: 2,
  }
  {
    const html = htmlBauen({
      mangel, projektName: 'Halle & Co', text: '', marke: 'Pruef',
      farbe: { page: '#fff' }, absender: 'Chefin', mitAusschnitt: true, fotoCids: ['foto0@mangel'],
    })
    pruefe('Eingaben werden entschaerft',
      html.includes('Riss &lt;b&gt;gross&lt;/b&gt;') && !html.includes('<b>gross</b>'))
    pruefe('auch der Projektname', html.includes('Halle &amp; Co'))
    pruefe('Ausschnitt wird eingebunden', html.includes('cid:ausschnitt@mangel'))
    pruefe('Foto wird eingebunden', html.includes('cid:foto0@mangel'))
    pruefe('Frist steht als deutsches Datum drin', html.includes('20.12.2026'))
    pruefe('Plan und Seite stehen drin', html.includes('EG, Seite 2'))
  }
  {
    const html = htmlBauen({
      mangel, projektName: 'P', text: 'Bitte bis Freitag.\nDanke.', marke: 'M',
      farbe: { page: '#fff' }, mitAusschnitt: false, fotoCids: [],
    })
    pruefe('eigener Text ersetzt den Standardsatz',
      html.includes('Bitte bis Freitag.') && !html.includes('hiermit zeigen wir'))
    pruefe('Absaetze bleiben', html.includes('Bitte bis Freitag.<br>Danke.'))
    pruefe('ohne Bilder kein leerer Bildblock', !html.includes('Lage im Plan'))
  }

  // ── Route ─────────────────────────────────────────────────────────────────
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kp-anzeige-'))
  process.env.DB_PATH  = tmp
  process.env.LOG_PATH = path.join(tmp, 'logs')
  const db   = require(path.join(WURZEL, 'server', 'db.js'))
  const auth = require(path.join(WURZEL, 'server', 'auth.js'))
  db.users.create('chefin', 'Chefin', await auth.hashPassword('geheim-chefin-1'), 'user')
  db.users.create('fremd',  'Fremd',  await auth.hashPassword('geheim-fremd-12'), 'user')

  const kind = spawn(process.execPath, [path.join(WURZEL, 'server', 'index.js')], {
    cwd: WURZEL, stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, PORT: String(PORT), DB_PATH: tmp, LOG_PATH: path.join(tmp, 'logs') },
  })
  kind.stdout.resume(); kind.stderr.resume()

  try {
    await warteAufServer(kind)
    const an = async (n, p) => (await sende('/api/auth/login', { username: n, password: p })).body?.token
    const tChefin = await an('chefin', 'geheim-chefin-1')
    const tFremd  = await an('fremd', 'geheim-fremd-12')

    await sende('/api/projects', {
      id: 'p1', name: 'Halle', isAccessControlled: true, allowedUsers: [],
      createdAt: '2026-12-14T08:00:00.000Z', updatedAt: '2026-12-14T08:00:00.000Z',
    }, tChefin)
    const mangelAnlegen = await sende('/api/projects/p1/defects', {
      no: 12, title: 'Riss', status: 'offen', responsible: 'Rohbau Meier',
    }, tChefin)
    const mId = mangelAnlegen.body?.id
    pruefe('Mangel angelegt', !!mId, JSON.stringify(mangelAnlegen.body))

    console.log('\nWas die Route abweist')
    const ohneEmpf = await sende(`/api/projects/p1/defects/${mId}/anzeige`, { to: '  ' }, tChefin)
    pruefe('ohne Empfaenger: 400', ohneEmpf.status === 400, String(ohneEmpf.status))

    const ohneAnmeldung = await sende(`/api/projects/p1/defects/${mId}/anzeige`, { to: 'a@b.de' })
    pruefe('ohne Anmeldung: 401', ohneAnmeldung.status === 401, String(ohneAnmeldung.status))

    const fremdesProjekt = await sende(`/api/projects/p1/defects/${mId}/anzeige`, { to: 'a@b.de' }, tFremd)
    pruefe('fremdes Projekt: kein Zugriff', [403, 404].includes(fremdesProjekt.status),
      String(fremdesProjekt.status))

    const falscherMangel = await sende('/api/projects/p1/defects/gibtsnicht/anzeige', { to: 'a@b.de' }, tChefin)
    pruefe('unbekannter Mangel: 404', falscherMangel.status === 404, String(falscherMangel.status))

    // Hier ist der Versand bewusst nicht eingerichtet. Entscheidend ist, dass
    // die Route das SAGT und nichts am Mangel vermerkt - ein Vermerk ohne
    // Mail waere schlimmer als gar keiner.
    const ohneVersand = await sende(`/api/projects/p1/defects/${mId}/anzeige`,
      { to: 'firma@example.de', ausschnitt: bild(20) }, tChefin)
    pruefe('ohne eingerichteten Versand: 400', ohneVersand.status === 400, String(ohneVersand.status))
    pruefe('und die Begruendung steht drin',
      /konfiguriert/i.test(ohneVersand.body?.error || ''), ohneVersand.body?.error)

    const danach = await fetch(BASIS + '/api/projects/p1/defects', {
      headers: { Authorization: 'Bearer ' + tChefin },
    }).then(r => r.json())
    pruefe('kein Vermerk am Mangel, wenn nichts gesendet wurde',
      !danach[0]?.angezeigtAm && !danach[0]?.anzeigen, JSON.stringify(danach[0]?.anzeigen))

  } catch (e) {
    console.log('\nABBRUCH: ' + e.stack)
    rot++
  } finally {
    kind.kill()
    try { fs.rmSync(tmp, { recursive: true, force: true }) } catch {}
    console.log(`\n${gruen} gruen, ${rot} rot`)
    process.exit(rot ? 1 : 0)
  }
}

main()
