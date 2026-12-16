#!/usr/bin/env node
/**
 * Die Anleitung „App aufs Handy".
 *
 * Geprüft wird, dass die bewegte Darstellung im Tool und das Blatt zum
 * Ausdrucken DIESELBEN Schritte zeigen. Zwei Fassungen desselben Weges, die
 * auseinanderlaufen, wären schlimmer als gar keine Anleitung – deshalb stehen
 * die Schritte als Daten in src/handyAnleitung.js und nicht in der Oberfläche.
 *
 * Dazu die beiden Stellen, an denen eine Anleitung praktisch immer falsch
 * ist: der Browser (auf dem iPhone geht es nur mit Safari) und die
 * Voraussetzung (ohne VPN lädt von der Baustelle aus gar nichts).
 */
const path = require('path')
const { pathToFileURL } = require('url')

let gruen = 0, rot = 0
const pruefe = (name, bedingung, zusatz = '') => {
  if (bedingung) { gruen++; console.log(`  ok   ${name}`) }
  else { rot++; console.log(`  FEHL ${name}${zusatz ? ` – ${zusatz}` : ''}`) }
}
const gleich = (name, ist, soll) =>
  pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), `ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`)

;(async () => {
  const m = await import(pathToFileURL(path.join(__dirname, '..', 'src', 'handyAnleitung.js')).href)
  const { SYSTEME, schritteFuer, VORAUSSETZUNGEN, ERSTE_SCHRITTE, WENN_ES_KLEMMT,
          buildHandyAnleitungHtml } = m

  // ── Die Schrittfolge ───────────────────────────────────────────────────
  console.log('\nDie Schritte')
  gleich('zwei Systeme', SYSTEME.map(s => s.id), ['ios', 'android'])
  const ios = schritteFuer('ios')
  const android = schritteFuer('android')
  gleich('iPhone: fuenf Schritte', ios.length, 5)
  gleich('Android: fuenf Schritte', android.length, 5)
  pruefe('jeder Schritt hat Titel, Text und ein Bild',
    [...ios, ...android].every(s => s.titel && s.text && s.bild))
  // Anfang und Ende sind gleich, nur der Mittelteil nicht - sonst waere es
  // zweimal dieselbe Anleitung oder zweimal eine andere.
  gleich('gleicher Anfang', [ios[0].titel, ios[1].titel], [android[0].titel, android[1].titel])
  gleich('gleiches Ende', ios[4].titel, android[4].titel)
  pruefe('eigener Mittelteil', ios[2].titel !== android[2].titel && ios[3].titel !== android[3].titel)

  // ── Die beiden Stellen, an denen Anleitungen falsch sind ───────────────
  console.log('\nWas dranstehen muss')
  const iosText = ios.map(s => `${s.titel} ${s.text}`).join(' ')
  const androidText = android.map(s => `${s.titel} ${s.text}`).join(' ')
  // Auf dem iPhone legt Chrome kein Symbol an - das muss dastehen, sonst
  // probiert es jemand genau damit.
  pruefe('iPhone: Safari wird genannt', /Safari/.test(iosText))
  pruefe('iPhone: der Irrweg Chrome wird genannt', /Chrome/.test(iosText))
  pruefe('Android: Chrome wird genannt', /Chrome/.test(androidText))
  // Der Eintrag heisst je nach Fassung anders; beide Namen stehen da.
  pruefe('Android: beide Namen des Eintrags',
    /App installieren/.test(androidText) && /Startbildschirm/.test(androidText))
  pruefe('iPhone: der Eintrag heisst Zum Home-Bildschirm', /Home-Bildschirm/.test(iosText))

  const vorher = VORAUSSETZUNGEN.map(v => `${v.titel} ${v.text}`).join(' ')
  pruefe('VPN steht in den Voraussetzungen', /VPN/.test(vorher))
  pruefe('und dass es im Buero ohne geht', /WLAN/.test(vorher))

  const danach = ERSTE_SCHRITTE.map(x => `${x.titel} ${x.text}`).join(' ')
  pruefe('Plaene mitnehmen steht in den ersten Schritten', /Pl\u00e4ne mitnehmen/.test(danach))
  const klemmt = WENN_ES_KLEMMT.map(x => `${x.frage} ${x.antwort}`).join(' ')
  pruefe('die drei haeufigen Faelle stehen drin', WENN_ES_KLEMMT.length >= 3)
  pruefe('darunter die Abschrift', /Abschrift/.test(klemmt))

  // ── Das Blatt zum Ausdrucken ───────────────────────────────────────────
  console.log('\nDas Blatt')
  const html = buildHandyAnleitungHtml({
    url: 'http://nas.example/baustelle', qrDataUrl: 'data:image/png;base64,AAAA',
    appName: 'Baustelle', betreiber: 'Beispiel GmbH',
  })
  pruefe('ist eine vollstaendige Seite', html.startsWith('<!DOCTYPE html>') && html.includes('</html>'))
  pruefe('A4 hochkant', /@page\s*\{\s*size:\s*A4 portrait/.test(html))
  pruefe('die Adresse steht drauf', html.includes('http://nas.example/baustelle'))
  pruefe('der QR-Code auch', html.includes('data:image/png;base64,AAAA'))
  pruefe('ohne QR-Code kein leerer Rahmen',
    !buildHandyAnleitungHtml({ url: 'x', qrDataUrl: null }).includes('<img src="null"'))
  // Beide Wege auf EINEM Blatt - wer es aushaengt, weiss nicht, wer davorsteht.
  pruefe('beide Systeme stehen drauf', html.includes('iPhone') && html.includes('Android'))
  for (const s of ios) pruefe(`Blatt enthaelt: ${s.titel}`, html.includes(s.titel))
  pruefe('VPN steht auch auf dem Blatt', /VPN/.test(html))
  pruefe('der Betreiber steht im Fuss', html.includes('Beispiel GmbH'))

  // Spitze Klammern aus der Adresse duerfen das Blatt nicht zerlegen.
  const boese = buildHandyAnleitungHtml({ url: 'http://x/<script>alert(1)</script>', qrDataUrl: null })
  pruefe('die Adresse wird entschaerft',
    !boese.includes('<script>alert(1)</script>') && boese.includes('&lt;script&gt;'))

  // ── Platz in der Lernplattform ─────────────────────────────────────────
  console.log('\nIn der Lernplattform')
  const l = await import(pathToFileURL(path.join(__dirname, '..', 'src', 'lernInhalte.js')).href)
  const anleitungen = await import(pathToFileURL(path.join(__dirname, '..', 'src', 'anleitungen.js')).href)
  const videos = [
    { id: 'abc-123', title: 'Protokoll schreiben', category: 'Protokolle', hasFile: true },
    { id: 'def-456', title: 'Nachtrag pruefen',   category: 'Nachtraege',  hasFile: false },
  ]
  const liste = l.lernListe(videos)
  const anzahl = l.MITGELIEFERT.length
  gleich('Anleitungen plus Videos', liste.length, anzahl + 2)
  pruefe('die Anleitungen stehen oben',
    liste.slice(0, anzahl).every(x => x.mitgeliefert === true))
  pruefe('die Videos folgen unveraendert',
    liste[anzahl].id === 'abc-123' && liste[anzahl + 1].id === 'def-456')
  // Die Kennungen duerfen sich nie mit denen der Videos ueberschneiden -
  // sonst zeigt die Plattform die Anleitung statt des Videos oder umgekehrt.
  pruefe('eigene Kennung mit Vorsilbe', liste[0].id.startsWith('anleitung:'))
  pruefe('und keine doppelte Kennung',
    new Set(liste.map(x => x.id)).size === liste.length)
  pruefe('istMitgeliefert erkennt sie', l.istMitgeliefert(liste[0].id) === true)
  pruefe('und ein Video nicht', l.istMitgeliefert('abc-123') === false)
  pruefe('ohne Videos bleiben die Anleitungen', l.lernListe([]).length === anzahl)
  pruefe('auch bei Unfug statt Liste', l.lernListe(null).length === anzahl)
  // Sie hat alles, was die Oberflaeche zum Anzeigen braucht.
  pruefe('vollstaendig fuer die Liste',
    liste[0].title && liste[0].category && liste[0].description && liste[0].hasFile)
  // Jede mitgelieferte Anleitung muss in der Oberflaeche auch gezeichnet
  // werden koennen - eine ohne Darstellung waere ein leerer Eintrag.
  gleich('die Handy-Anleitung steht zuerst', l.MITGELIEFERT[0].id, 'anleitung:handy')
  pruefe('jede weitere hat eine Schrittfolge',
    l.MITGELIEFERT.slice(1).every(x => !!anleitungen.ANLEITUNGEN[x.id]),
    'eine Anleitung ohne Darstellung waere ein leerer Eintrag')

  // ── Hinweis aus der Lernumgebung ───────────────────────────────────────
  console.log('\nHinweis verschicken')
  const { waehleEmpfaenger } = require(path.join(__dirname, '..', 'server', 'lernHinweis.js'))
  const team = [
    { username: 'am', display_name: 'Anna Maurer',  email: 'anna@example.test' },
    { username: 'bk', display_name: 'Bert Kessler', email: 'bert@example.test' },
    { username: 'cs', display_name: 'Carla Soltau', email: '' },
    { username: 'dz', display_name: 'Dirk Zander',  email: 'ANNA@example.test' },
    { username: 'ep', display_name: 'Eva Prinz',    email: 'keine-adresse' },
  ]
  const r = waehleEmpfaenger(['am', 'bk'], team)
  gleich('zwei Empfaenger', r.empfaenger.map(e => e.email), ['anna@example.test', 'bert@example.test'])
  gleich('mit Anzeigenamen', r.empfaenger[0].name, 'Anna Maurer')

  // Der Browser schickt Namen, nicht Adressen. Eine mitgeschickte fremde
  // Adresse darf niemals angeschrieben werden - sonst verschickt das Haus
  // Post an beliebige Empfaenger.
  const fremd = waehleEmpfaenger(['am', 'fremder@beispiel.de', 'gibtsnicht'], team)
  gleich('nur bekannte Benutzer', fremd.empfaenger.map(e => e.email), ['anna@example.test'])
  gleich('der Rest wird gemeldet', fremd.unbekannt.sort(), ['fremder@beispiel.de', 'gibtsnicht'])

  const ohne = waehleEmpfaenger(['cs', 'ep'], team)
  gleich('ohne Adresse: keine Mail', ohne.empfaenger.length, 0)
  gleich('aber beide genannt', ohne.ohneAdresse, ['Carla Soltau', 'Eva Prinz'])

  // Zwei Konten, eine Adresse: eine Mail, nicht zwei gleiche.
  const doppelt = waehleEmpfaenger(['am', 'dz'], team)
  gleich('Adresse nur einmal', doppelt.empfaenger.length, 1)

  gleich('leere Auswahl', waehleEmpfaenger([], team).empfaenger.length, 0)
  gleich('Unfug statt Liste', waehleEmpfaenger(null, null).empfaenger.length, 0)
  gleich('leere Namen fliegen raus', waehleEmpfaenger(['', '  '], team).unbekannt.length, 0)

  console.log(`\n${gruen} gruen, ${rot} rot`)
  process.exit(rot ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
