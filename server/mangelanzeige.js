// ── Mängelanzeige an die Firma ──────────────────────────────────────────────
//
// Bisher öffnete das Tool nur das Mail-Programm (`mailto:`) mit einer
// Textvorlage. Das hat zwei Löcher, die bei der Abnahme teuer werden:
//
//   1. Ein `mailto` kann KEINEN Anhang tragen. Der Planausschnitt, der die
//      Stelle zeigt, blieb damit grundsätzlich draußen.
//   2. Es bleibt kein Nachweis. Ob die Anzeige je hinausging, wusste das
//      Tool nicht – und die Fristsetzung lebt davon, dass die Aufforderung
//      nachweisbar zugegangen ist.
//
// Deshalb geht die Anzeige jetzt über den Versand des Tools, mit dem
// Ausschnitt und den Fotos INLINE (cid), und der Mangel merkt sich, wann sie
// an wen gegangen ist.
const BILD_GRENZE = 6 * 1024 * 1024   // alle Bilder zusammen

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

const datumDe = (iso) => {
  if (!iso) return ''
  const d = new Date(String(iso).length <= 10 ? `${iso}T12:00:00` : iso)
  return isNaN(d) ? '' : d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

/** data:-URL in einen Anhang wandeln. Gibt null, wenn nichts Brauchbares kommt. */
function ausDataUrl(dataUrl, name, cid) {
  const m = /^data:(image\/[a-z+]+);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || '').trim())
  if (!m) return null
  const content = Buffer.from(m[2], 'base64')
  if (!content.length) return null
  return { filename: name, content, contentType: m[1], cid }
}

/**
 * Bilder aus der Anfrage: Ausschnitt zuerst, dann Fotos, bis die Grenze
 * erreicht ist. Lieber ein Foto weniger als eine Mail, die der Empfänger
 * nicht bekommt.
 */
function bilderAus({ ausschnitt, fotos = [] }) {
  const anhaenge = []
  let summe = 0

  const nimm = (dataUrl, name, cid) => {
    const att = ausDataUrl(dataUrl, name, cid)
    if (!att) return false
    if (summe + att.content.length > BILD_GRENZE) return false
    summe += att.content.length
    anhaenge.push(att)
    return true
  }

  const mitAusschnitt = ausschnitt ? nimm(ausschnitt, 'Planausschnitt.jpg', 'ausschnitt@mangel') : false
  const fotoCids = []
  ;(Array.isArray(fotos) ? fotos : []).slice(0, 10).forEach((f, i) => {
    const cid = `foto${i}@mangel`
    if (nimm(f, `Foto-${i + 1}.jpg`, cid)) fotoCids.push(cid)
  })

  return { anhaenge, mitAusschnitt, fotoCids, bytes: summe }
}

function htmlBauen({ mangel, projektName, text, absender, marke, farbe, mitAusschnitt, fotoCids }) {
  const zeile = (k, v) => v ? `
    <tr>
      <td style="padding:2px 14px 2px 0;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#777;white-space:nowrap;vertical-align:top;">${esc(k)}</td>
      <td style="padding:2px 0;font-size:13px;color:#1F2937;vertical-align:top;">${esc(v)}</td>
    </tr>` : ''

  const eigenerText = String(text || '').trim().slice(0, 4000)
  const einleitung = eigenerText
    ? esc(eigenerText).replace(/\r?\n/g, '<br>')
    : `hiermit zeigen wir Ihnen den folgenden Mangel im Projekt ${esc(projektName || '')} an und bitten um fristgerechte Behebung und Rückmeldung.`

  const bildBlock = (!mitAusschnitt && fotoCids.length === 0) ? '' : `
    <tr><td style="padding:4px 36px 18px 36px;">
      ${mitAusschnitt ? `
      <p style="margin:0 0 6px 0;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#777;">Lage im Plan</p>
      <img src="cid:ausschnitt@mangel" alt="Planausschnitt"
           style="max-width:100%;border:1px solid #E5E7EB;display:block;margin-bottom:14px;">` : ''}
      ${fotoCids.length ? `
      <p style="margin:0 0 6px 0;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#777;">Fotos</p>
      ${fotoCids.map(cid => `<img src="cid:${cid}" alt="Foto"
           style="max-width:100%;border:1px solid #E5E7EB;display:block;margin-bottom:8px;">`).join('')}` : ''}
    </td></tr>`

  return `<!DOCTYPE html>
<html><body style="margin:0;padding:0;background:${farbe.page};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:${farbe.page};padding:24px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#fff;border:1px solid #E5E7EB;">
        <tr><td style="padding:24px 36px 8px 36px;">
          <p style="margin:0;font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#9CA3AF;">${esc(marke)}</p>
          <h1 style="margin:4px 0 0 0;font-size:20px;color:#111827;">Mängelanzeige Nr. ${esc(mangel.no ?? '')}</h1>
          <p style="margin:2px 0 0 0;font-size:13px;color:#6B7280;">${esc(projektName || '')}</p>
        </td></tr>

        <tr><td style="padding:14px 36px 6px 36px;">
          <p style="margin:0 0 10px 0;font-size:14px;color:#1F2937;">Sehr geehrte Damen und Herren,</p>
          <p style="margin:0;font-size:14px;color:#1F2937;line-height:1.6;">${einleitung}</p>
        </td></tr>

        <tr><td style="padding:14px 36px 6px 36px;">
          <table cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
            ${zeile('Mangel', `Nr. ${mangel.no ?? ''} – ${mangel.title || ''}`)}
            ${zeile('Ort/Bauteil', mangel.location)}
            ${zeile('Plan', mangel.planTitel ? `${mangel.planTitel}${mangel.planSeite > 1 ? `, Seite ${mangel.planSeite}` : ''}` : '')}
            ${zeile('Beschreibung', mangel.description)}
            ${zeile('Frist zur Behebung', datumDe(mangel.dueDate))}
          </table>
        </td></tr>

        ${bildBlock}

        <tr><td style="padding:16px 36px;border-top:1px solid #E5E7EB;background:${farbe.page};text-align:center;">
          <p style="margin:0;color:#9CA3AF;font-size:12px;">
            ${esc(marke)}${absender ? ` · Gesendet von ${esc(absender)}` : ''} · ${datumDe(new Date().toISOString())}
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`
}

/**
 * Registriert die Anzeige.
 *
 * deps: { db, mailer, requireAuth, writeLimiter, getAccessibleProject,
 *         planDisplayName, marke, farbe, absenderAdresse }
 */
function registerMangelanzeige(app, deps) {
  const { db, mailer, requireAuth, writeLimiter, getAccessibleProject,
          planDisplayName, marke = 'Protokolltool', farbe = { page: '#F5F5F4' },
          absenderAdresse } = deps

  app.post('/api/projects/:id/defects/:defectId/anzeige', requireAuth, writeLimiter, async (req, res) => {
    try {
      const projekt = getAccessibleProject(req, res)
      if (!projekt) return

      const mangel = db.defects.get(req.params.defectId)
      if (!mangel || mangel.projectId !== req.params.id) {
        return res.status(404).json({ error: 'Mangel nicht gefunden.' })
      }
      const { to, cc, subject, text, ausschnitt, fotos } = req.body || {}
      if (!String(to || '').trim()) return res.status(400).json({ error: '"to" erwartet.' })
      if (!mailer.mailerStatus().configured) {
        return res.status(400).json({ error: 'E-Mail-Versand nicht konfiguriert.' })
      }

      const { anhaenge, mitAusschnitt, fotoCids } = bilderAus({ ausschnitt, fotos })

      const absender = req.user !== '__apikey__' && req.user !== '__anonymous__'
        ? db.users.get(req.user) : null
      const from = absenderAdresse()
      const html = htmlBauen({
        mangel, projektName: projekt.name, text, marke, farbe,
        absender: absender?.display_name || null, mitAusschnitt, fotoCids,
      })

      await mailer.sendMail({
        from: absender?.display_name ? `"${absender.display_name} (${marke})" <${from}>` : from,
        to, cc: cc || undefined, replyTo: absender?.email || null,
        subject: String(subject || '').trim() || `Mängelanzeige Nr. ${mangel.no ?? ''} – ${projekt.name || ''}`,
        html, attachments: anhaenge,
      })

      // Nachweis am Mangel. Die Fristsetzung lebt davon, dass die Anzeige
      // nachweisbar hinausgegangen ist – deshalb steht sie beim Mangel und
      // nicht nur im Postausgang des Absenders.
      const eintrag = {
        am:  new Date().toISOString(),
        an:  String(to).trim(),
        cc:  String(cc || '').trim() || undefined,
        von: planDisplayName(req.user),
        mitAusschnitt, fotos: fotoCids.length,
      }
      const verlauf = Array.isArray(mangel.anzeigen) ? mangel.anzeigen : []
      db.defects.update(req.params.defectId, {
        ...mangel,
        anzeigen:  [...verlauf, eintrag],
        angezeigtAm: eintrag.am,
        updatedAt: eintrag.am,
      }, mangel._version || 1, req.user)

      res.json({ ok: true, anzeige: eintrag })
    } catch (e) {
      res.status(500).json({ error: e.message })
    }
  })
}

module.exports = { registerMangelanzeige, bilderAus, htmlBauen, ausDataUrl, BILD_GRENZE }
