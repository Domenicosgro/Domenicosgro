// ── Empfänger eines Hinweises aus der Lernumgebung ───────────────────────────
//
// Der Browser schickt Benutzernamen, keine E-Mail-Adressen. Die Adresse holt
// der Server aus der Benutzerverwaltung. Sonst könnte ein manipulierter
// Aufruf eine beliebige fremde Adresse anschreiben lassen, mit dem Postfach
// des Hauses als Absender.
//
// Eigene Datei, damit diese Entscheidung geprüft werden kann, ohne den
// Server zu starten.

/**
 * @param {string[]} gewuenscht  Benutzernamen aus dem Browser
 * @param {Array}    alle        db.users.list()
 * @returns {{empfaenger: {name,email}[], ohneAdresse: string[], unbekannt: string[]}}
 */
function waehleEmpfaenger(gewuenscht, alle) {
  const namen = Array.isArray(gewuenscht) ? gewuenscht : []
  const liste = Array.isArray(alle) ? alle : []

  const empfaenger  = []
  const ohneAdresse = []
  const unbekannt   = []
  const gesehen     = new Set()

  for (const roh of namen) {
    const name = String(roh ?? '').trim()
    if (!name) continue

    const u = liste.find(x => x && x.username === name)
    if (!u) { unbekannt.push(name); continue }

    const mail = String(u.email || '').trim()
    // Eine Adresse ohne @ ist keine. Lieber melden als stillschweigend
    // weglassen - sonst glaubt der Absender, alle hätten den Hinweis.
    if (!mail.includes('@')) { ohneAdresse.push(u.display_name || u.username); continue }

    // Zwei Konten mit derselben Adresse bekämen sonst zwei gleiche Mails.
    const schluessel = mail.toLowerCase()
    if (gesehen.has(schluessel)) continue
    gesehen.add(schluessel)

    empfaenger.push({ name: u.display_name || u.username, email: mail })
  }

  return { empfaenger, ohneAdresse, unbekannt }
}

module.exports = { waehleEmpfaenger }
