// ── Text in einem PDF umbrechen ──────────────────────────────────────────────
//
// In einem PDF gibt es keinen Textfluss. Was mit `drawText` an eine Position
// gezeichnet wird, steht dort, auch wenn es zu breit ist: Es fällt nicht ab,
// es wird nicht abgeschnitten, es wird über den Nachbarn gemalt. Genau so
// standen im Ausdruck zwei Texte übereinander.
//
// Deshalb gehört **jeder** Wert, der in eine Spalte gezeichnet wird, vorher
// durch diese Funktionen. Bewusst eine eigene Datei ohne weitere Importe:
// So lässt sie sich in einer Prüfung mit echten Schriftmaßen aufrufen
// (`scripts/pruefe-notizpdf.mjs`), und andere PDF-Bauer können sie mitnutzen.

/**
 * Ein Wort, das allein schon zu breit ist, in Stücke schneiden.
 *
 * Ohne das hilft der Zeilenumbruch nichts: Eine lange E-Mail-Adresse oder
 * „Bauunternehmung-Mustermann-und-Söhne-GmbH" bleibt sonst eine einzige,
 * zu breite Zeile.
 */
function wortBrechen(wort, font, fontSize, maxWidth) {
  const stuecke = []
  let rest = wort
  while (rest && font.widthOfTextAtSize(rest, fontSize) > maxWidth) {
    let n = 1
    while (n < rest.length
           && font.widthOfTextAtSize(rest.slice(0, n + 1), fontSize) <= maxWidth) n++
    stuecke.push(rest.slice(0, n))
    rest = rest.slice(n)
  }
  if (rest) stuecke.push(rest)
  return stuecke
}

/** Text auf `maxWidth` umbrechen. Absätze (\n) bleiben erhalten. */
export function wrapText(text, font, fontSize, maxWidth) {
  const lines = []
  for (const para of String(text ?? '').split('\n')) {
    if (!para.trim()) { lines.push(''); continue }
    const words = para.split(/\s+/)
    let line = ''
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word
      if (font.widthOfTextAtSize(candidate, fontSize) > maxWidth && line) {
        lines.push(line)
        line = word
      } else {
        line = candidate
      }
      // Steht jetzt ein einzelnes Wort da, das allein zu breit ist, wird es
      // hier zerlegt – sonst bliebe es als überbreite Zeile stehen.
      if (font.widthOfTextAtSize(line, fontSize) > maxWidth) {
        const stuecke = wortBrechen(line, font, fontSize, maxWidth)
        line = stuecke.pop()
        lines.push(...stuecke)
      }
    }
    if (line) lines.push(line)
  }
  return lines
}

/**
 * Mehrere Personen auf mehrere Zeilen.
 *
 * Seit eine Zuständigkeit mehrere Personen tragen kann (`PersonenFeld`), steht
 * dort „Peter Meier (Rohbau GmbH) · Sabine Schulz (Elektro Schulz)". An einer
 * festen Position gezeichnet lief das quer über die Spalten Frist und Status.
 * Getrennt wird deshalb zuerst an den Personen und erst danach umbrochen:
 * Eine Person je Zeile liest sich in einer Tabelle ohnehin besser als ein
 * Fließtext, der mitten im Namen umbricht.
 *
 * Für Werte ohne „·" ist das ein gewöhnlicher Umbruch – die Funktion passt
 * deshalb auch für Projektnamen, Firmen und Adressen.
 */
/**
 * Dasselbe, aber je Person ein Block -- damit die Frist DIESER Person neben
 * ihrem Namen stehen kann und nicht neben dem der naechsten.
 *
 * Ergibt [{ zeilen: ['M. Schulz'], frist: '20.12.2026' }, ...]
 */
export function personenBloecke(zustaendige, font, fontSize, maxWidth) {
  return (zustaendige || []).map(z => ({
    zeilen: wrapText(z.name, font, fontSize, maxWidth),
    frist:  z.frist || '',
    erledigt: !!z.erledigt,
  }))
}

export function personenZeilen(wert, font, fontSize, maxWidth) {
  const personen = String(wert ?? '').split('·').map(s => s.trim()).filter(Boolean)
  if (!personen.length) return []
  const zeilen = []
  for (const person of personen) {
    zeilen.push(...wrapText(person, font, fontSize, maxWidth))
  }
  return zeilen
}

// Die pdf-lib-Standardschriften nutzen WinAnsi (CP1252) und brechen bei Zeichen
// ab, die sie nicht kodieren können (Häkchen ✓, Pfeile →, Emojis, Math-Symbole …).
// pdfSafe() ersetzt gängige Symbole durch ASCII-Äquivalente und tauscht alle
// übrigen nicht kodierbaren Zeichen gegen '?' – so bricht die PDF-Erzeugung nie ab.
export const PDF_CHAR_MAP = {
  '✓': '[x]', '✔': '[x]', '☑': '[x]', '☒': '[x]', '☐': '[ ]', '✗': 'x', '✘': 'x',
  '→': '->', '←': '<-', '↑': '^', '↓': 'v', '↩': '<-', '⇒': '=>', '➔': '->', '»': '>>', '«': '<<',
  '≤': '<=', '≥': '>=', '≈': '~', '≠': '!=', '±': '+/-',
  '‣': '-', '◦': '-', '∙': '-', '●': '-', '▪': '-', '■': '-', '□': '-', '★': '*', '☆': '*',
}
export function pdfSafe(text) {
  if (text == null) return ''
  let s = String(text)
  for (const [k, v] of Object.entries(PDF_CHAR_MAP)) if (s.includes(k)) s = s.split(k).join(v)
  // CP1252 = Latin-1 (0x00–0xFF) + einige typografische Sonderzeichen. Alles andere → '?'
  // u-Flag: ganze Codepoints (auch Emojis) werden je zu EINEM '?' zusammengefasst.
  return s.replace(/[^\x00-\xFF€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/gu, '?')
}
