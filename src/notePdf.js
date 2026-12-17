import { PDFDocument, rgb, StandardFonts } from 'pdf-lib'
// Umbruch in eigener Datei: nur so laesst er sich mit echten
// Schriftmassen pruefen (scripts/pruefe-notizpdf.mjs).
import { wrapText, personenZeilen, personenBloecke, pdfSafe } from './pdfText.js'
import { zeilenFuerDruck, gemeinsameFrist } from './zustaendige.js'
import { NOTE_TYPES, formatDate } from './utils.js'

function extractHtmlImages(html) {
  if (!html) return []
  const re  = /<img[^>]+src="(data:image\/([^;]+);base64,([A-Za-z0-9+/=]+))"[^>]*>/gi
  const out = []
  let m
  while ((m = re.exec(html)) !== null) {
    out.push({ mimeType: m[2].toLowerCase().replace('jpeg', 'jpg'), base64: m[3] })
  }
  return out
}

function stripHtmlForPdf(html) {
  if (!html) return ''
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}


// format: 'hoch' (alles hochkant) | 'gemischt' (Text hoch, Punkte quer) | 'quer'
export async function buildNotePdf(note, contact, projectName, logoDataUrl, clientLogoDataUrl = null, format = 'gemischt') {
  const pdfDoc = await PDFDocument.create()
  // Hoch- und Querformat im selben Dokument: der Text liest sich hochkant
  // besser, die Punktetabelle braucht quer. Deshalb sind die Maße veraenderlich
  // und werden beim Seitenwechsel neu gesetzt.
  const A4_KURZ = 595.28
  const A4_LANG = 841.89
  const MARGIN  = 42
  let PAGE_W = A4_KURZ
  let PAGE_H = A4_LANG
  let CONTENT_W = PAGE_W - MARGIN * 2

  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
  const fontReg  = await pdfDoc.embedFont(StandardFonts.Helvetica)

  const typeInfo = NOTE_TYPES.find(t => t.value === note.type) ?? NOTE_TYPES[0]
  const today    = new Date().toISOString().slice(0, 10)

  let quer = false
  let page
  let y

  const neueSeite = (alsQuer = quer) => {
    quer      = alsQuer
    PAGE_W    = quer ? A4_LANG : A4_KURZ
    PAGE_H    = quer ? A4_KURZ : A4_LANG
    CONTENT_W = PAGE_W - MARGIN * 2
    page      = pdfDoc.addPage([PAGE_W, PAGE_H])
    y         = PAGE_H - MARGIN
  }
  neueSeite(format === 'quer')

  // Unten bleibt Platz für die Fußzeile (Logos, Projekt, Seitenzahl):
  // der Text endet darüber, nicht darin.
  const FUSS_H = 20
  const ensureSpace = (needed) => {
    if (y - needed < MARGIN + FUSS_H) neueSeite()
  }

  // Logos (Büro-Logo + optionales Auftraggeber-Logo)
  const embedLogo = async (dataUrl) => {
    if (!dataUrl) return null
    try {
      const comma = dataUrl.indexOf(',')
      const isPng = dataUrl.slice(0, comma).includes('png')
      const b64   = dataUrl.slice(comma + 1)
      return isPng ? await pdfDoc.embedPng(b64) : await pdfDoc.embedJpg(b64)
    } catch { return null }
  }
  const logoImg       = await embedLogo(logoDataUrl)
  const clientLogoImg = await embedLogo(clientLogoDataUrl)

  // Die Logos stehen klein in der Fußzeile (unten, auf jeder Seite) – der Kopf
  // trägt dafür allein den Betreff und hat die ganze Breite.
  const TEXT_COL_W = PAGE_W - MARGIN * 2        // Breite für den Titel
  const typeText  = typeInfo.label.toUpperCase()
  const rawTitle  = note.subject || typeInfo.label
  const standText = `${projectName ? projectName + ' · ' : ''}Stand: ${formatDate(today)}`

  // Linksbündig wie im Ausdruck: rechtsbündig war der Titel nur, weil links das
  // Logo stand. Das steht jetzt in der Fußzeile.
  const TITLE_SIZE   = 13
  const TITLE_LINE_H = 16
  const titleLines   = wrapText(rawTitle, fontBold, TITLE_SIZE, TEXT_COL_W)

  // Dynamic header height: enough for type row (10) + all title lines + stand row (14) + padding
  const HEADER_H = Math.max(44, 10 + titleLines.length * TITLE_LINE_H + 14 + 8)

  page.drawText(pdfSafe(typeText), {
    x: MARGIN, y: y - 10, size: 7, font: fontReg, color: rgb(0.33, 0.33, 0.33),
  })
  let titleY = y - 24
  for (const line of titleLines) {
    page.drawText(pdfSafe(line), {
      x: MARGIN, y: titleY, size: TITLE_SIZE, font: fontBold, color: rgb(0, 0, 0),
    })
    titleY -= TITLE_LINE_H
  }
  page.drawText(pdfSafe(standText), {
    x: MARGIN, y: titleY + 2, size: 7, font: fontReg, color: rgb(0.33, 0.33, 0.33),
  })

  y -= HEADER_H

  // Header rule
  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 1, color: rgb(0, 0, 0) })
  y -= 12

  // Metadata
  const metaRows = []
  metaRows.push(['Datum', `${formatDate(note.date)}${note.time ? `, ${note.time} Uhr` : ''}`])
  if (projectName) metaRows.push(['Projekt', projectName])
  if (contact) {
    const label = note.type === 'telefonnotiz' ? 'Gesprächspartner' : 'Kontakt'
    const parts = [contact.name, contact.company].filter(Boolean).join(' · ')
    metaRows.push([label, parts || '–'])
    if (contact.phone) metaRows.push(['Telefon', contact.phone])
    if (contact.email) metaRows.push(['E-Mail', contact.email])
  }

  const VALUE_X = MARGIN + 72
  const ROW_H   = 14

  for (const [k, v] of metaRows) {
    // Lange Werte (Projektname, Firma mit Zusatz, Adresse) brauchen einen
    // Umbruch. Ohne ihn lief die Zeile ueber den rechten Rand hinaus und bei
    // der naechsten Zeichnung uebereinander.
    const wertBreite = PAGE_W - MARGIN - VALUE_X
    const zeilen = personenZeilen(v, fontReg, 9, wertBreite)
    const wirklich = zeilen.length ? zeilen : ['–']
    ensureSpace(Math.max(ROW_H, wirklich.length * 11 + 3))
    page.drawText(pdfSafe(k.toUpperCase()), { x: MARGIN, y, size: 6.5, font: fontReg, color: rgb(0.47, 0.47, 0.47) })
    let zy = y
    for (const z of wirklich) {
      page.drawText(pdfSafe(z), { x: VALUE_X, y: zy, size: 9, font: fontReg, color: rgb(0, 0, 0) })
      zy -= 11
    }
    y = Math.min(y - ROW_H, zy - 3)
  }

  y -= 8

  // Content divider
  ensureSpace(24)
  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 0.5, color: rgb(0.8, 0.8, 0.8) })
  y -= 10
  page.drawText(pdfSafe('INHALT'), { x: MARGIN, y, size: 6.5, font: fontReg, color: rgb(0.47, 0.47, 0.47) })
  y -= 14

  // Content
  const contentText = stripHtmlForPdf(note.content) || 'Kein Inhalt.'
  const FONT_SIZE   = 10
  const LINE_H      = 14
  const lines       = wrapText(contentText, fontReg, FONT_SIZE, CONTENT_W)

  for (const l of lines) {
    ensureSpace(LINE_H)
    if (l) page.drawText(pdfSafe(l), { x: MARGIN, y, size: FONT_SIZE, font: fontReg, color: rgb(0, 0, 0) })
    y -= LINE_H
  }

  for (const { mimeType, base64 } of extractHtmlImages(note.content)) {
    try {
      const pdfImg = mimeType === 'png'
        ? await pdfDoc.embedPng(base64)
        : await pdfDoc.embedJpg(base64)
      const d = pdfImg.scaleToFit(CONTENT_W, 280)
      ensureSpace(d.height + 10)
      page.drawImage(pdfImg, { x: MARGIN, y: y - d.height, width: d.width, height: d.height })
      y -= d.height + 10
    } catch {}
  }

  // ── Aufgaben ──────────────────────────────────────────────────────────────
  // Ohne Aufgaben kein Abschnitt: eine leere Tabelle sagt nichts.
  const aufgaben = (note.actionItems ?? []).filter(a => (a.description || a.topic || '').trim())
  if (aufgaben.length > 0) {
    const STATUS_TEXT = { offen: 'Offen', in_arbeit: 'In Arbeit', erledigt: 'Erledigt', verschoben: 'Verschoben' }
    // „gemischt“: der Text bleibt hochkant, die Tabelle bekommt eine eigene
    // Querseite. „quer“: wir stehen schon quer. „hoch“: alles bleibt hochkant,
    // dann hat die Textspalte weniger Platz – deshalb engere Spalten.
    if (format === 'gemischt') neueSeite(true)
    else { y -= 10; ensureSpace(30) }

    const SP = quer
      ? { nr: MARGIN, text: MARGIN + 14, wer: PAGE_W - MARGIN - 230, frist: PAGE_W - MARGIN - 110, status: PAGE_W - MARGIN - 52 }
      : { nr: MARGIN, text: MARGIN + 14, wer: PAGE_W - MARGIN - 150, frist: PAGE_W - MARGIN -  78, status: PAGE_W - MARGIN - 36 }
    const TEXT_W = SP.wer - SP.text - 8
    // Die Spalte „Zustaendig" endet dort, wo „Frist" beginnt. Sechs Punkte
    // Luft dazwischen, sonst kleben die Spalten aneinander.
    const WER_W  = SP.frist - SP.wer - 6

    page.drawText(pdfSafe('PUNKTE'), { x: MARGIN, y, size: 6.5, font: fontReg, color: rgb(0.47, 0.47, 0.47) })
    y -= 14

    for (const [k, x] of [['Nr.', SP.nr], ['Punkt / Ergebnis', SP.text], ['Zuständig', SP.wer], ['Frist', SP.frist], ['Status', SP.status]]) {
      page.drawText(pdfSafe(k), { x, y, size: 7, font: fontBold, color: rgb(0.3, 0.3, 0.3) })
    }
    y -= 4
    page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 0.5, color: rgb(0.3, 0.3, 0.3) })
    y -= 12

    for (const a of aufgaben) {
      // Das Thema steht fett über dem Text der Zeile – eine eigene Spalte
      // würde bei A4 und fünf weiteren Spalten zu schmal.
      const themaZeilen = (a.topic || '').trim()
        ? wrapText(a.topic.trim(), fontBold, 9, TEXT_W) : []
      const zeilen = wrapText(a.description || '', fontReg, 9, TEXT_W)
      const bloecke = personenBloecke(
        zeilenFuerDruck(a, (d) => d.split('-').reverse().join('.')), fontReg, 8, WER_W)
      const werVoraus = bloecke.reduce((n, b) => n + b.zeilen.length, 0) || 1
      ensureSpace(Math.max(14, (themaZeilen.length + zeilen.length) * 12 + 4, werVoraus * 10 + 4))
      const kopf = y
      page.drawText(pdfSafe(String(a.no || '')), { x: SP.nr, y: kopf, size: 9, font: fontReg, color: rgb(0.47, 0.47, 0.47) })
      let zy = kopf
      for (const z of themaZeilen) {
        page.drawText(pdfSafe(z), { x: SP.text, y: zy, size: 9, font: fontBold, color: rgb(0, 0, 0) })
        zy -= 12
      }
      for (const z of zeilen) {
        page.drawText(pdfSafe(z), { x: SP.text, y: zy, size: 9, font: fontReg, color: rgb(0, 0, 0) })
        zy -= 12
      }
      // Je Zustaendigem ein Block, seine Frist daneben auf derselben Zeile.
      // Ein drawText ohne Umbruch stand hier frueher - mehrere Zustaendige
      // malten sich dadurch ueber Frist und Status.
      let wy = kopf
      if (!bloecke.length) {
        page.drawText(pdfSafe('–'), { x: SP.wer, y: wy, size: 8, font: fontReg, color: rgb(0, 0, 0) })
        wy -= 10
      }
      for (const b of bloecke) {
        const obenY = wy
        for (const z of b.zeilen) {
          page.drawText(pdfSafe(b.erledigt ? z + ' ✓' : z), { x: SP.wer, y: wy, size: 8, font: fontReg,
              color: b.erledigt ? rgb(0.45, 0.45, 0.45) : rgb(0, 0, 0) })
          wy -= 10
        }
        if (b.frist) {
          page.drawText(pdfSafe(b.frist), { x: SP.frist, y: obenY, size: 8, font: fontReg,
                                   color: b.erledigt ? rgb(0.45, 0.45, 0.45) : rgb(0, 0, 0) })
        }
      }
      // Haben alle dieselbe Frist, steht sie einmal oben statt dreimal
      // untereinander.
      const eineFrist = gemeinsameFrist(a, (d) => d.split('-').reverse().join('.'))
        || (!bloecke.length && a.deadline ? a.deadline.split('-').reverse().join('.') : '')
      if (eineFrist || !bloecke.some(b => b.frist)) {
        page.drawText(pdfSafe(eineFrist || '–'), { x: SP.frist, y: kopf, size: 8, font: fontReg, color: rgb(0, 0, 0) })
      }
      page.drawText(pdfSafe(STATUS_TEXT[a.status] || a.status || ''), { x: SP.status, y: kopf, size: 8, font: fontReg, color: rgb(0, 0, 0) })
      // Die Zeile ist so hoch wie ihre hoechste Spalte - sonst schriebe die
      // naechste Zeile in die Zustaendigen der vorigen hinein.
      y = Math.min(zy, wy, kopf - 12) - 4
      page.drawLine({ start: { x: MARGIN, y: y + 8 }, end: { x: PAGE_W - MARGIN, y: y + 8 }, thickness: 0.3, color: rgb(0.9, 0.9, 0.9) })
    }
  }

  // ── Fußzeile auf jeder Seite ───────────────────────────────────────
  // Erst jetzt, weil die Zahl der Seiten vorher nicht feststeht. Gleiche Form
  // wie im Protokoll-PDF, nur mit den beiden Logos davor.
  const blaetter = pdfDoc.getPages()
  const fussText = [projectName, note.subject].filter(Boolean).join(' · ')
  blaetter.forEach((pg, i) => {
    const breite = pg.getWidth()
    pg.drawLine({
      start: { x: MARGIN, y: 44 }, end: { x: breite - MARGIN, y: 44 },
      thickness: 0.3, color: rgb(0.8, 0.8, 0.8),
    })
    let x = MARGIN
    for (const img of [logoImg, clientLogoImg]) {
      if (!img) continue
      const d = img.scaleToFit(60, 16)
      pg.drawImage(img, { x, y: 22, width: d.width, height: d.height })
      x += d.width + 10
    }
    if (fussText) {
      pg.drawText(pdfSafe(fussText), { x: x + 2, y: 26, size: 7, font: fontReg, color: rgb(0.5, 0.5, 0.5) })
    }
    const seite = `Seite ${i + 1} von ${blaetter.length}`
    pg.drawText(pdfSafe(seite), {
      x: breite - MARGIN - fontReg.widthOfTextAtSize(seite, 7),
      y: 26, size: 7, font: fontReg, color: rgb(0.5, 0.5, 0.5),
    })
  })

  return pdfDoc.saveAsBase64()
}
