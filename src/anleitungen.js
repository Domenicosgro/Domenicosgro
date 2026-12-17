// ── Mitgelieferte Anleitungen: die Schritte als Daten ────────────────────────
//
// Jede Anleitung steht hier als Datensatz, nicht in der Oberfläche. Derselbe
// Datensatz treibt die bewegte Darstellung in der Lernplattform UND das Blatt
// zum Ausdrucken. Zwei Fassungen desselben Weges, die auseinanderlaufen,
// wären schlimmer als gar keine Anleitung.
//
// Warum gezeichnet und nicht als Bildschirmaufnahme: Eine Aufnahme veraltet
// still. Sie sieht noch richtig aus, wenn der Knopf längst woanders sitzt,
// und niemand merkt es. Ein Schema zeigt, WO etwas steht, und der Text daneben
// nennt den Knopf beim Namen.
//
// ── Und der Punkt, auf den es ankommt ───────────────────────────────────────
//
// Der KI-Assistent beantwortet Bedienfragen aus server/handbuch.md. Sagt eine
// Anleitung etwas anderes als der Assistent, ist eines von beidem falsch, und
// niemand weiss welches. Deshalb trägt jede Anleitung zwei Felder:
//
//   handbuch: Die Abschnitte des Handbuchs, auf denen sie beruht. Jeder muss
//             es wirklich geben - sonst beruht die Anleitung auf nichts.
//   knoepfe:  Die Knopfbeschriftungen, die im Text vorkommen. Jede muss im
//             Handbuch UND im Quelltext stehen. Wird ein Knopf umbenannt,
//             fällt die Prüfung um, statt dass drei Stellen auseinanderlaufen.
//
// Geprüft wird das in scripts/pruefe-anleitung.js.

/** Einen Mangel aufnehmen und auf dem Plan verorten. */
const MANGEL = {
  id: 'anleitung:mangel',
  titel: 'Einen Mangel aufnehmen und verorten',
  kategorie: 'Baustelle',
  dauer: '3 Minuten',
  beschreibung:
    'Von der Planauswahl bis zum Pin: Pläne aus dem Projektordner holen, Mangel erfassen, '
    + 'die Stelle im Plan antippen, fotografieren. Dazu der Weg ins Protokoll, wo aus dem '
    + 'Mangel eine Maßnahme mit Zuständigem und Frist wird.',
  einleitung:
    'Ein Mangel ohne Stelle im Plan ist eine Suchaufgabe für den, der ihn beheben soll. '
    + 'Mit Pin steht in der Mängelliste nicht nur „EG, Achse C/4“, sondern der Ausschnitt mit '
    + 'dem Punkt darin.',
  hinweise: [
    {
      art: 'achtung',
      titel: 'Die Mangelverfolgung speichert nicht von selbst',
      text: 'Anders als Protokolle und Notizbuch sichert sie nicht beim Tippen. Am Ende die '
          + 'Schaltfläche zum Speichern drücken, sonst ist die Eingabe weg.',
    },
    {
      art: 'hinweis',
      titel: 'Pläne gehören ins Büro-WLAN',
      text: 'Das Aufbereiten der Planseiten rechnet im Browser und braucht die Verbindung. '
          + 'Einmal im Büro erledigt, lässt sich danach auch in der Halle ohne Empfang verorten.',
    },
  ],
  schritte: [
    {
      bild: 'plaeneWaehlen',
      titel: 'Pläne wählen',
      text: 'In der Mangelverfolgung oben auf „Pläne wählen“. Es öffnet sich der Projektordner: '
          + 'durchblättern, PDF oder Bild antippen, Titel prüfen, übernehmen. Die Auswahl bleibt '
          + 'beim Ordnerwechsel stehen, du kannst also quer durch die Ablage sammeln.',
    },
    {
      bild: 'schonImTool',
      titel: 'Was schon da ist, bleibt grau',
      text: 'Pläne, die das Tool schon hat, stehen blass mit dem Vermerk „schon im Tool“. Ein '
          + 'zweites Mal holen ginge nicht gut: Es gäbe denselben Plan zweimal, jeden mit eigenen '
          + 'Pins. Eine Handskizze, die gar nicht in der Ablage liegt, geht unten links vom Rechner hoch.',
    },
    {
      bild: 'erfassen',
      titel: 'Mangel erfassen',
      text: 'Kurztext, Beschreibung, Ort, Frist, Dringlichkeit und die verantwortliche Firma. '
          + 'Fotos kommen direkt aus der Kamera oder aus der Galerie.',
    },
    {
      bild: 'verorten',
      titel: 'Auf Plan verorten',
      text: 'Auf „Auf Plan verorten“ tippen - daneben steht, wie viele Pläne zur Wahl stehen. '
          + 'Oben Plan und Seite wählen, dann auf die Stelle tippen. Nochmaliges Tippen verschiebt '
          + 'den Pin, das Kreuz entfernt ihn.',
    },
    {
      bild: 'zuletzt',
      titel: 'Der nächste Mangel kennt den Plan schon',
      text: 'Beim nächsten Mal ist der zuletzt benutzte Plan eingestellt. Wer ein Geschoss abgeht, '
          + 'muss ihn nicht zwanzigmal heraussuchen.',
    },
    {
      bild: 'inProtokoll',
      titel: 'In ein Protokoll übernehmen',
      text: 'Das Pfeil-Symbol macht aus dem Mangel eine Maßnahme im Protokoll, mit Zuständigem und '
          + 'Frist - und allem, was daran hängt: Erinnerung, Freimeldung, Mahnung. Wird die Maßnahme '
          + 'erledigt, wechselt der Mangel von selbst auf „Behoben“.',
    },
  ],
  danach: [
    {
      titel: 'Abgenommen setzt nur das Büro',
      text: 'Behoben meldet die Baustelle oder die Firma. Abgenommen ist eine Erklärung mit '
          + 'Rechtsfolgen und wird nicht nebenbei getippt - am Handy geht es gar nicht.',
    },
    {
      titel: 'Die Frist läuft nicht mit',
      text: 'Sie steht am Mangel und an der Maßnahme und ist an beiden Stellen änderbar. Es wäre '
          + 'schlimmer, wenn eine alte Frist die neue überschreibt.',
    },
    {
      titel: 'Neuer Planstand',
      text: 'Pins bleiben an ihrer relativen Stelle. Hat der neue Plan einen anderen Zuschnitt, '
          + 'sitzen sie daneben - das kann das Programm nicht erkennen. Nach einem Planwechsel '
          + 'einmal durchsehen.',
    },
  ],
  klemmt: [
    {
      frage: 'Es stehen keine Pläne zur Wahl',
      antwort: 'Dann hat das Projekt noch keinen. Ueber „Pläne wählen“ holen. Fehlt dem Projekt der '
             + 'Projektordner, muss der zuerst in der Dateiablage eingetragen werden.',
    },
    {
      frage: 'Beim Plan steht „Jetzt aufbereiten“',
      antwort: 'Ein PDF muss einmal in Seitenbilder umgesetzt werden, bevor darauf gepinnt werden '
             + 'kann. Das geht am Rechner, nicht am Handy.',
    },
    {
      frage: 'Am Handy fehlt der Plan',
      antwort: 'Einmal im Büro auf „Pläne mitnehmen“. Mitgenommen wird nur, was schon für Pins '
             + 'aufbereitet ist.',
    },
  ],
  handbuch: [
    'Auf der Baustelle: die Handy-Oberfläche',
    'Einen Mangel auf dem Plan verorten',
    'Einen Plan aus der Projektablage holen',
    'Mängel und Maßnahmen hängen zusammen',
  ],
  knoepfe: ['Pläne wählen', 'Auf Plan verorten', 'Pläne mitnehmen', 'Jetzt aufbereiten'],
}

/** Aus den Mängeln ein Dokument machen - und die Firma anschreiben. */
const MAENGELLISTE = {
  id: 'anleitung:maengelliste',
  titel: 'Mängelliste erzeugen und die Firma anschreiben',
  kategorie: 'Baustelle',
  dauer: '3 Minuten',
  beschreibung:
    'Die Anlage zur Abnahme: Umfang und Gliederung wählen, Planausschnitte und Planübersicht '
    + 'zuschalten, als PDF oder Excel ausgeben. Dazu die Mängelanzeige an die Firma, die den '
    + 'Nachweis für die Fristsetzung hinterlässt.',
  einleitung:
    'Die Mängelliste ist das Dokument, das dem Abnahmeprotokoll beiliegt. Sie entsteht aus den '
    + 'Mängeln, die über die Projektlaufzeit zusammengekommen sind - ohne zweite Pflege.',
  hinweise: [
    {
      art: 'hinweis',
      titel: 'Gliederung nach Zweck',
      text: 'Nach Firma für die Abnahme je Gewerk, nach Plan für die Begehung. Dieselben Mängel, '
          + 'zwei Sortierungen - es lohnt sich, beides einmal anzusehen.',
    },
    {
      art: 'achtung',
      titel: 'Das Dokument bewertet nicht',
      text: 'Die Spalte „Zur Abnahme“ gibt den Zustand wieder: offen und in Arbeit heißen '
          + '„vorbehalten“, behoben heißt „behoben, Abnahme offen“. Was ein wesentlicher Mangel ist, '
          + 'gehört ins Abnahmeprotokoll und nicht in dieses Programm.',
    },
  ],
  schritte: [
    {
      bild: 'listeDialog',
      titel: 'Mängelliste öffnen',
      text: 'In der Mangelverfolgung oben auf „Mängelliste“. Zu entscheiden sind vier Dinge: welche '
          + 'Mängel, die Gliederung, ein Abnahmedatum und was mitgedruckt wird.',
    },
    {
      bild: 'umfang',
      titel: 'Umfang und Gliederung',
      text: 'Alle Mängel, nur die nicht abgenommenen oder nur die offenen. Ist ein Abnahmedatum '
          + 'gesetzt, trägt das Dokument die Ueberschrift „Anlage zur Abnahme vom …“.',
    },
    {
      bild: 'ausschnitt',
      titel: 'Planausschnitt je Mangel',
      text: 'Zu jedem verorteten Mangel erzeugt das Tool einen Ausschnitt um den Pin, wahlweise eng, '
          + 'mittel oder weit. Er steht neben der Zeile in der Liste, neben der Maßnahme im Protokoll '
          + 'und in der Anzeige an die Firma.',
    },
    {
      bild: 'blatt',
      titel: 'Planübersicht',
      text: 'Je Plan ein eigenes Blatt mit allen Pins, jeder mit der Nummer des Mangels: rot für '
          + 'vorbehalten, blau für behoben, grün für abgenommen. Damit lässt sich die Begehung '
          + 'mit dem Blatt in der Hand abgehen. Der Plan wird im Ausdruck nie über zwei Seiten geteilt.',
    },
    {
      bild: 'excel',
      titel: 'Als Excel',
      text: 'Unten links. Eine Zeile je Mangel, Filter in der Kopfzeile und am Ende zwei leere '
          + 'Spalten: „Rückmeldung der Firma“ und „behoben am“. Gedacht zum Hinschicken, Ausfüllen '
          + 'und Zurückschicken. Fotos und Pläne sind nicht drin - dafür ist das PDF da.',
    },
    {
      bild: 'anzeige',
      titel: 'Mängelanzeige an die Firma',
      text: 'Beim Mangel auf das Briefsymbol. Der Empfänger kommt aus den Projektkontakten, Betreff '
          + 'und Text lassen sich ändern, Planausschnitt und Fotos gehen mit. Nach dem Senden steht '
          + 'beim Mangel, wann die Anzeige an wen ging.',
    },
  ],
  danach: [
    {
      titel: 'Der Nachweis ist der halbe Zweck',
      text: 'Die Fristsetzung lebt davon, dass die Aufforderung nachweisbar heraus ist. Deshalb wird '
          + 'am Mangel vermerkt, wann sie an wen ging.',
    },
    {
      titel: 'Querformat ist voreingestellt',
      text: 'Die Tabelle hat sechs Spalten. Hochkant wird es eng, geht aber - der Schalter steht im '
          + 'selben Fenster.',
    },
    {
      titel: 'Ausgegeben wird über den Browser',
      text: 'Das Druckfenster öffnet sich, „Als PDF speichern“ macht daraus die Datei für die Akte '
          + 'oder den Anhang.',
    },
  ],
  klemmt: [
    {
      frage: 'Die Liste hat keine Ausschnitte',
      antwort: 'Ausschnitte gibt es nur zu Mängeln, die auf einem Plan verortet sind. Ohne Pin '
             + 'bleibt die Spalte leer.',
    },
    {
      frage: 'Die Anzeige lässt sich nicht verschicken',
      antwort: 'Dann ist der E-Mail-Versand noch nicht eingerichtet. Das Fenster bietet an, '
             + 'stattdessen das eigene Mail-Programm zu öffnen - dann fehlen allerdings die Bilder, '
             + 'und es wird nichts vermerkt.',
    },
    {
      frage: 'Eine Firma steht zweimal in der Liste',
      antwort: 'Dann ist sie an einem Mangel von Hand getippt und an einem anderen aus den '
             + 'Projektkontakten gewählt. Beide Schreibweisen angleichen, dann fallen die Gruppen '
             + 'wieder zusammen.',
    },
  ],
  handbuch: [
    'Die Mängelliste als PDF erzeugen (Anlage zur Abnahme)',
    'Die Mängelliste als Excel-Mappe erzeugen',
    'Mängel: Pläne, Ausschnitte und die Anzeige an die Firma',
  ],
  knoepfe: ['Mängelliste', 'Als Excel'],
}

/** Die nächste Besprechung derselben Reihe. */
const FORTSCHREIBEN = {
  id: 'anleitung:fortschreiben',
  titel: 'Ein Protokoll fortschreiben',
  kategorie: 'Protokolle',
  dauer: '3 Minuten',
  beschreibung:
    'Die Folgebesprechung: Vorgänger verknüpfen, offene Punkte laufen mit, Nummern bleiben '
    + 'stehen. Dazu, warum ein mitlaufender Punkt nicht mehr mit einem Klick zu löschen ist und '
    + 'was „Freimelden statt löschen“ besser macht.',
  einleitung:
    'Protokolle derselben Besprechungsreihe werden als Kette verknüpft. Das neue Protokoll '
    + 'verweist auf das vorherige als Vorgänger - und übernimmt von dort, was offen ist.',
  hinweise: [
    {
      art: 'hinweis',
      titel: 'Die Nummer eines Punktes ist ein Versprechen',
      text: 'Eine Maßnahme verweist auf „Pkt. 4.2“, und im Folgeprotokoll muss derselbe Punkt '
          + 'dieselbe Nummer tragen. Deshalb wird nicht umnummeriert, auch wenn dadurch im Ausdruck '
          + 'eine Lücke entsteht.',
    },
  ],
  schritte: [
    {
      bild: 'neuesProtokoll',
      titel: 'Neues Protokoll anlegen',
      text: 'In der Protokollliste auf „Neues Protokoll“. Besprechungsart und Datum eintragen.',
    },
    {
      bild: 'vorgaenger',
      titel: 'Vorgänger auswählen',
      text: 'Das letzte Protokoll der Reihe als Vorgänger wählen. Damit entsteht die Kette, und '
          + 'die Nummerierung läuft von selbst weiter: 1. Besprechung, 2. Besprechung, …',
    },
    {
      bild: 'uebernommen',
      titel: 'Offene Punkte laufen mit',
      text: 'Was offen war, steht im neuen Protokoll wieder da - mit seiner Nummer und seiner '
          + 'Vorgeschichte. Erledigtes bleibt im alten Protokoll zurück.',
    },
    {
      bild: 'freimelden',
      titel: 'Freimelden statt löschen',
      text: 'Ein mitlaufender Punkt lässt sich nicht mehr mit einem Klick löschen. Die Rückfrage '
          + 'sagt, seit wann er mitläuft und wie viele Unterpunkte und Aufgaben mitgingen - und '
          + 'bietet „Freimelden statt löschen“ an. Der Punkt bleibt dann grau stehen und ist in der '
          + 'Kette nachvollziehbar, statt spurlos zu verschwinden.',
    },
    {
      bild: 'gesamt',
      titel: 'Gesamtprotokoll',
      text: 'Ist ein Protokoll Teil einer Kette, gibt es den Knopf „Gesamtprotokoll“: die ganze '
          + 'Reihe von Beginn an in einer Druckansicht.',
    },
  ],
  danach: [
    {
      titel: 'Ein frischer Punkt wird weiter sofort gelöscht',
      text: 'Die Rückfrage kommt nur bei Punkten, die aus einer früheren Besprechung mitlaufen '
          + 'oder an denen etwas hängt. Sonst wäre sie nur im Weg.',
    },
    {
      titel: 'Agenda-Punkte werden Protokollpunkte',
      text: 'Wurde vorab eine Tagesordnung verschickt, übernimmt das Protokoll die Punkte beim '
          + 'Abschließen von selbst.',
    },
    {
      titel: 'Abgeschlossen heißt schreibgeschützt',
      text: 'Ein abgeschlossenes Protokoll lässt sich nicht mehr ändern. Wieder öffnen kann es '
          + 'ein Administrator.',
    },
  ],
  klemmt: [
    {
      frage: 'Es wurden keine Punkte übernommen',
      antwort: 'Dann ist kein Vorgänger verknüpft, oder im Vorgänger war nichts mehr offen. Der '
             + 'Vorgänger lässt sich in der Kopfzeile nachtragen.',
    },
    {
      frage: 'Im Ausdruck fehlt eine Nummer',
      antwort: 'Das ist Absicht. Ein ausgeblendeter oder gelöschter Punkt gibt seine Nummer nicht '
             + 'frei, damit Verweise aus Maßnahmen und Folgeprotokollen stimmen bleiben.',
    },
    {
      frage: 'Der Knopf „Gesamtprotokoll“ fehlt',
      antwort: 'Er erscheint nur, wenn das Protokoll zu einer Kette gehört. Ein einzelnes Protokoll '
             + 'ohne Vorgänger hat keine Reihe zum Drucken.',
    },
  ],
  handbuch: [
    'Was ist eine Protokollkette?',
    'Vorteile der Protokollkette',
    'Gesamtprotokoll erzeugen',
    'Einen Protokollpunkt löschen',
    'Folgebesprechung',
  ],
  knoepfe: ['Neues Protokoll', 'Freimelden statt löschen', 'Gesamtprotokoll'],
}

/** Das Protokoll eines anderen Büros einbinden. */
const FREMDPROTOKOLL = {
  id: 'anleitung:fremdprotokoll',
  titel: 'Ein fremdes Protokoll einbinden',
  kategorie: 'Protokolle',
  dauer: '4 Minuten',
  beschreibung:
    'Das Protokoll der TGA-Planung in das eigene holen: PDF einlesen, Punkte erkennen lassen, als '
    + 'gekennzeichneten Abschnitt einhängen. Dazu das Uebernehmen einzelner Punkte, Folgeausgaben '
    + 'als Reihe und das Auge, mit dem der Abschnitt aus dem Ausdruck verschwindet.',
  einleitung:
    'Ein fremdes Protokoll darf nicht aussehen wie die eigene Feststellung. Wer es liest, soll '
    + 'sehen: Hier wird wiedergegeben, was ein anderer protokolliert hat.',
  hinweise: [
    {
      art: 'achtung',
      titel: 'Nummern und Termine stammen aus dem Dokument',
      text: 'Nicht aus der KI-Auswertung. Was die KI trotzdem erfindet, fällt heraus - dann steht '
          + 'am Punkt „ohne Nr.“ statt einer falschen Nummer. Lies sie trotzdem gegen, bevor du '
          + 'übernimmst.',
    },
    {
      art: 'hinweis',
      titel: 'Die Datei verlässt den Rechner nicht',
      text: 'Das PDF wird im Browser gelesen. An die KI im Haus geht nur der aufbereitete Text.',
    },
  ],
  schritte: [
    {
      bild: 'ziehen',
      titel: 'PDF in das Fenster ziehen',
      text: 'Ueber den Protokollpunkten steht „Fremdprotokoll“. Die Datei hineinziehen - oder den '
          + 'Inhalt einfügen, wenn das Protokoll abgetippt vorliegt.',
    },
    {
      bild: 'kopf',
      titel: 'Kopfdaten prüfen',
      text: 'Bezeichnung, Nummer, Datum und Verfasser kommen aus dem Kopf des Dokuments, soweit sie '
          + 'dort stehen. Prüfen und ergänzen.',
    },
    {
      bild: 'erkennen',
      titel: 'Punkte erkennen',
      text: 'Du bekommst eine Liste zum Abhaken. Danach „Übernehmen“: Die Punkte hängen als eigener '
          + 'Abschnitt am Protokoll und lassen sich wie jeder andere Punkt zuklappen.',
    },
    {
      bild: 'abschnitt',
      titel: 'Grau und gekennzeichnet',
      text: 'Der Abschnitt ist grau hinterlegt und trägt den Hinweis „Wiedergabe des Protokolls '
          + 'eines Dritten, keine Uebernahme in die eigene Verantwortung“ - auch im Ausdruck. Jeder '
          + 'Punkt behält seine Nummer aus dem fremden Protokoll als graues Kästchen.',
    },
    {
      bild: 'uebernehmenPunkt',
      titel: 'Einzelne Punkte zu deinen machen',
      text: 'An jedem fremden Punkt stehen zwei kleine Knöpfe: „als Punkt“ und „als Maßnahme“. '
          + 'Daraus wird ein ganz normaler eigener Eintrag mit einer Zeile zur Herkunft. Der fremde '
          + 'Punkt bekommt ein grünes Häkchen, damit du ihn nicht zweimal holst.',
    },
    {
      bild: 'reihe',
      titel: 'Folgeausgaben kommen darunter',
      text: 'Die TGA-Besprechung tagt weiter, und beim nächsten Mal kommt Nr. 13. Im Einlesefenster '
          + 'steht dafür die Auswahl „Einhängen“: als neues Fremdprotokoll oder als Folgeausgabe '
          + 'eines vorhandenen. Oben steht dann die Reihe, darunter jede Ausgabe mit Nummer und Datum.',
    },
    {
      bild: 'auge',
      titel: 'Nicht mitdrucken',
      text: 'Am Fremdprotokoll steht ein Auge. Damit verschwindet der Abschnitt aus PDF, Word-Export '
          + 'und E-Mail. Am Bildschirm bleibt er stehen, mit dem Hinweis „Nicht im Ausdruck“, und du '
          + 'kannst weiter darin arbeiten. Was du übernommen hast, bleibt gedruckt - es ist dein '
          + 'eigener Punkt.',
    },
  ],
  danach: [
    {
      titel: 'Ein eigener Punkt lässt sich nachträglich kennzeichnen',
      text: 'Nicht jedes fremde Protokoll kommt als Datei. Am Punkt steht dafür „Als Fremdprotokoll '
          + 'kennzeichnen“ - derselbe Knopf nimmt es wieder zurück.',
    },
    {
      titel: 'Die Lücke im Ausdruck ist Absicht',
      text: 'Wird ein Abschnitt ausgeblendet, bleiben die Nummern der übrigen Punkte stehen. Eine '
          + 'Maßnahme, die auf „Pkt. 2.1“ verweist, muss ihren Punkt wiederfinden.',
    },
  ],
  klemmt: [
    {
      frage: 'Es wird kein Text gefunden',
      antwort: 'Dann ist das PDF ein Scan und enthält nur ein Bild. Das Fenster sagt es; dann hilft '
             + 'nur Einfügen oder Abtippen.',
    },
    {
      frage: 'Es ist eine Word-Datei',
      antwort: 'Die kann das Programm nicht lesen. Als PDF speichern, oder den Inhalt in das Textfeld '
             + 'einfügen.',
    },
    {
      frage: 'Am Punkt steht „ohne Nr.“',
      antwort: 'Dann stand im Dokument an dieser Stelle keine Nummer, die sich sicher lesen ließ. '
             + 'Eine erfundene Nummer im Protokoll eines Dritten wäre schlimmer.',
    },
  ],
  handbuch: ['Ein fremdes Protokoll einbinden'],
  knoepfe: ['Fremdprotokoll', 'Punkte erkennen', 'Als Fremdprotokoll kennzeichnen'],
}

/**
 * Alle mitgelieferten Anleitungen mit Schrittfolge, nach Kennung.
 * „Die App aufs Handy holen“ steht nicht hier: Sie hat ein mitlaufendes
 * Telefon statt eines Programmfensters und deshalb eine eigene Darstellung.
 */
export const ANLEITUNGEN = {
  [MANGEL.id]:        MANGEL,
  [MAENGELLISTE.id]:  MAENGELLISTE,
  [FORTSCHREIBEN.id]: FORTSCHREIBEN,
  [FREMDPROTOKOLL.id]: FREMDPROTOKOLL,
}

export const anleitung = (id) => ANLEITUNGEN[id] || null

const schutz = (s = '') => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Ein Blatt zum Mitgeben - A4, ohne Bewegung, derselbe Inhalt. */
export function buildAnleitungHtml(a, { betreiber = '' } = {}) {
  if (!a) return ''
  const liste = (xs, schluessel = 'titel', wert = 'text') => xs.length
    ? `<ul>${xs.map(x => `<li><strong>${schutz(x[schluessel])}:</strong> ${schutz(x[wert])}</li>`).join('')}</ul>`
    : ''

  return `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8">
<title>${schutz(a.titel)}</title>
<style>
  @page { size: A4 portrait; margin: 14mm; }
  body { font-family: "Segoe UI", Arial, sans-serif; font-size: 9.5pt; color: #1f2937; line-height: 1.45; }
  h1 { font-size: 16pt; margin: 0 0 1mm; color: #000040; }
  h2 { font-size: 11pt; margin: 6mm 0 2mm; color: #000040; border-bottom: 1px solid #d1d5db; padding-bottom: 1mm; }
  ol { margin: 0; padding-left: 5mm; }
  ol li { margin-bottom: 2mm; }
  ul { margin: 0; padding-left: 5mm; }
  ul li { margin-bottom: 1.5mm; }
  .hinweis { background: #fffbeb; border: 1px solid #fde68a; padding: 2.5mm 3mm; margin: 3mm 0; }
  .fuss { margin-top: 6mm; border-top: 1px solid #d1d5db; padding-top: 2mm; font-size: 8pt; color: #6b7280; }
</style></head><body>

<h1>${schutz(a.titel)}</h1>
<p style="margin:0 0 3mm">${schutz(a.einleitung)}</p>
${a.hinweise.map(h => `<div class="hinweis"><strong>${schutz(h.titel)}:</strong> ${schutz(h.text)}</div>`).join('')}

<h2>Schritt für Schritt</h2>
<ol>${a.schritte.map(s => `<li><strong>${schutz(s.titel)}</strong><br>${schutz(s.text)}</li>`).join('')}</ol>

<h2>Gut zu wissen</h2>
${liste(a.danach)}

<h2>Wenn etwas klemmt</h2>
${liste(a.klemmt, 'frage', 'antwort')}

<div class="fuss">${schutz(betreiber)}${betreiber ? ' · ' : ''}Stand: ${new Date().toLocaleDateString('de-DE')}</div>
</body></html>`
}

/** Oeffnet das Blatt im Druckfenster des Browsers. */
export function druckeAnleitung(a, optionen) {
  const html = buildAnleitungHtml(a, optionen)
  if (!html) return false
  const w = window.open('', '_blank')
  if (!w) return false
  w.document.write(html)
  w.document.close()
  setTimeout(() => { try { w.focus(); w.print() } catch {} }, 150)
  return true
}
