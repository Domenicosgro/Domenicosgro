# Komplizen Protokolle – Nutzerhandbuch

> Diese Datei ist nicht nur Dokumentation: Der Assistent im Programm
> (`server/kontext.js`) liest sie und beantwortet daraus Fragen zur Bedienung.
> Was hier falsch steht, sagt er falsch. Steht etwas hier nicht, sagt er, dass
> er es nicht weiß — das ist so gewollt.

## Was ist Komplizen Protokolle?

Komplizen Protokolle ist ein digitales Werkzeug für Besprechungsprotokolle und Projektdokumentation, entwickelt für das Büro Komplizen Industrieplanung und Architektur. Die App läuft auf einem eigenen Server im Büronetzwerk unter der Adresse http://192.168.178.250:3000 und ist für alle Mitarbeiter über den Browser erreichbar. Es gibt keine Abhängigkeit von externen Cloud-Diensten. Alle Daten werden lokal gespeichert.

---

## Anmeldung

### Anmelden: der erste Aufruf
Die App wird im Browser (Chrome oder Edge empfohlen) über die Adresse http://192.168.178.250:3000 geöffnet. Es erscheint ein Anmeldebildschirm mit den Feldern Benutzername und Passwort.

### Benutzername und Passwort
Jeder Nutzer erhält vom Administrator einen Benutzernamen und ein temporäres Passwort per E-Mail-Einladung. Nach der ersten Anmeldung sollte das Passwort geändert werden. Das Passwort kann über das Augensymbol sichtbar gemacht werden.

### Passwort vergessen oder zurücksetzen
Auf dem Anmeldebildschirm gibt es den Link „Passwort zurücksetzen". Dort kann der Nutzername eingegeben werden. Der Administrator erhält dann eine Benachrichtigung und setzt ein neues Passwort.

### Eigenes Passwort ändern
Nach der Anmeldung kann das Passwort über das Zahnrad-Symbol (oben rechts) → Tab „Passwort" geändert werden.

### Programm als App installieren (PWA, Handy, Desktop)
Die App kann wie eine Desktop-App installiert werden:
1. http://192.168.178.250:3000 in Chrome oder Edge öffnen
2. In der Adressleiste erscheint ein Installieren-Symbol (⊕)
3. Auf „Installieren" klicken
4. Die App erscheint im Startmenü und auf dem Desktop mit dem Komplizen-Logo
5. Die App öffnet sich dann ohne Browser-Rahmen wie eine normale Windows-Anwendung

---

## Startseite – Projektübersicht

Nach der Anmeldung erscheint die Startseite mit allen Projekten.

### Projekte

Die Startseite zeigt die Projekte, die **auf dem Protokoll-Dashboard liegen** —
nicht alle Projekte des Büros. Jede Karte nennt Protokolle, offene Maßnahmen,
Kontakte und das letzte Datum. Ein Klick öffnet das Projekt-Dashboard.

**Ein neues Projekt wird nicht hier angelegt, sondern in der
Projektdatenbank.** Der Knopf „Projekt hinzufügen" auf der Startseite holt
ein bereits vorhandenes Projekt aus der Projektdatenbank auf das
Protokoll-Dashboard. Der ganze Ablauf steht unter „Neues Projekt anlegen".

Mit „vom Dashboard entfernen" verschwindet ein Projekt nur von der
Startseite. **Es bleibt in der Projektdatenbank erhalten** und lässt sich
jederzeit wieder hinzufügen. Gelöscht wird dabei nichts.

### Die Kacheln oben auf der Startseite

| Kachel | Wozu |
|---|---|
| **Kontaktdatenbank** | alle Projektkontakte auf einen Blick, projektübergreifend |
| **Projektdatenbank** | die zentralen Projektstammdaten: Nummer, Kürzel, Leistungsphasen, Verträge. **Neue Projekte legt ein Admin an**, pflegen darf die Daten danach jeder, der das Projekt sehen darf |
| **Mitarbeiter & Projektteams** | die eigene Organisation pflegen (nur Admin) |
| **Learning-Plattform** | mitgelieferte Anleitungen zum Programm und hochgeladene Schulungsvideos |
| **Administration** | Benutzer, E-Mail-Vorlagen, Backup, Server-Einstellungen (nur Admin) |

### Favoriten setzen (Stern)
Jeder Nutzer kann Projekte als Favorit markieren (Stern-Symbol). Diese
Einstellung ist pro Nutzer individuell und wird auf dem Server gespeichert.

> **Achtung, häufige Stolperfalle:** Sobald man **einen** Favoriten hat, zeigt
> die Startseite **nur noch die Favoriten**. Alle übrigen Projekte sind
> ausgeblendet — auch neu hinzugekommene. Ein gelber Streifen über den Karten
> sagt, wie viele das gerade sind; der Knopf **„Alle anzeigen"** daneben (und
> oben neben dem Suchfeld) blendet sie wieder ein.

### Projekte suchen und filtern
Das Suchfeld durchsucht **Name, Bezeichnung, Projektnummer und Kürzel** — und
zwar immer **alle** Projekte der Startseite, auch wenn gerade nur Favoriten
angezeigt werden. Wer ein Projekt sucht, findet es also, ohne vorher etwas
umzustellen.

### Maßnahmen-Dashboard: offene Aufgaben über alle Projekte
Der Button „Dashboard" öffnet eine projektübergreifende Übersicht aller offenen Maßnahmen aus allen Protokollen.

### Projekt mit Passwort schützen
Projekte können mit einem Passwort geschützt werden. Geschützte Projekte sind mit einem Schloss-Symbol gekennzeichnet. Beim Öffnen wird das Passwort abgefragt. Der Inhalt wird verschlüsselt gespeichert.

---

## Protokollliste

Nach dem Klick auf ein Projekt erscheint die Liste aller Protokolle dieses Projekts.

### Protokolle in der Liste
Jedes Protokoll zeigt:
- Datum der Besprechung
- Besprechungsart (z.B. Baubesprechung, Jour Fixe)
- Protokollnummer (automatisch generiert aus Projektname, Datum und Position in der Kette)
- Ort der Besprechung
- Anzahl der Teilnehmer
- Anzahl offener Maßnahmen
- Wer das Protokoll zuletzt bearbeitet hat
- Ob das Protokoll abgeschlossen ist (Schloss-Symbol)

### Neues Protokoll anlegen oder erstellen
Der Button „Neues Protokoll" erstellt ein leeres Protokoll für das aktuelle Projekt.

### Termine: aus dem Kalender wird ein vorbereitetes Protokoll

Über der Protokollliste steht der Bereich **Termine**. Er zeigt die
Besprechungen aus Ihrem Outlook-Kalender – die der nächsten drei Wochen und die
der letzten zwei. Er erscheint nur, wenn Ihr Büro die Kalenderanbindung
eingerichtet hat und für Ihren Zugang eine E-Mail-Adresse hinterlegt ist.

**Private Termine und abgesagte erscheinen nicht.** Was in Outlook als privat
markiert ist, bleibt privat.

So wird daraus ein Protokoll:

1. Beim Termin auf **Protokoll vorbereiten** klicken.
2. Das neue Protokoll steht da – mit Datum, Uhrzeit, Ort, Besprechungsart und
   **allen Eingeladenen als Teilnehmer**.
3. Wer in den Projektkontakten steht, kommt mit Firma und Funktion. Wer nicht,
   kommt mit dem Namen aus der Einladung; in der Teilnehmerliste steht dann
   „neu".
4. Wer die Einladung abgelehnt hat, steht als **nicht anwesend** drin. Den
   Haken setzen Sie am Ende ohnehin selbst – eine Einladung ist keine
   Anwesenheit.

Mit dem Auswahlfeld rechts sagen Sie einmal, zu welchem **Projekt** ein Termin
gehört. Das bleibt gemerkt, auch für Ihre Kollegen, und eine Serie ist damit
auf Dauer zugeordnet. Über **„… weitere Termine im Kalender zeigen"** sehen Sie
die noch nicht zugeordneten.

Auf den kleinen Pfeil links klicken zeigt, wer eingeladen ist, bevor Sie das
Protokoll anlegen.

### Aktionen pro Protokoll
- **Öffnen**: Klick auf das Protokoll öffnet den Editor
- **Duplizieren**: Kopie des Protokolls erstellen (Kopiersymbol)
- **Löschen**: Protokoll unwiderruflich löschen (Papierkorb-Symbol, mit Bestätigung)

### Suche und Filter
- Protokolle können nach Stichwort durchsucht werden
- Bei mehreren Besprechungsarten erscheint ein Filter zum Einschränken

### Protokolle importieren
Protokolle können als JSON-Datei importiert werden (für Datenmigration).

---

## Protokoll-Editor

Der Editor ist das Herzstück der App. Er besteht aus mehreren Abschnitten.

### Kopfzeile (Metadaten)
- **Projektname**: Wird automatisch aus dem Projekt übernommen, kann angepasst werden
- **Besprechungsart**: z.B. Baubesprechung, Team-Besprechung, Projektbesprechung, Jour Fixe (frei wählbar)
- **Datum**: Datum der Besprechung
- **Uhrzeit**: Beginn der Besprechung
- **Ort**: Besprechungsort
- **Nächste Besprechung**: Datum und Uhrzeit des Folgetreffen
- **Erstellt von**: Name des Protokollführers
- **Vorgänger-Protokoll**: Verknüpfung mit einem vorherigen Protokoll derselben Reihe (Protokollkette)

### Protokollnummer: wie sie entsteht
Die Protokollnummer wird automatisch generiert, z.B. „2 - BB-MeinProjekt_29.04.2026". Sie setzt sich zusammen aus:
- Position in der Protokollkette (1, 2, 3, ...)
- Kürzel der Besprechungsart
- Projektname
- Datum

### Teilnehmer hinzufügen und Anwesenheit eintragen
- Teilnehmer können manuell eingegeben oder aus den Projektkontakten übernommen werden
- Pro Teilnehmer: Name, Firma, Funktion
- Anwesenheit kann mit einem Haken markiert werden (anwesend / entschuldigt / nicht erschienen)
- Die Liste kann gedruckt werden

### Tagesordnungs-Entwurf (Agenda)
- Vor der Besprechung kann eine Tagesordnung vorbereitet werden
- Punkte können hinzugefügt, bearbeitet und sortiert werden
- Die Agenda kann per E-Mail an die Teilnehmer verschickt werden (Button „Agenda senden")
- Beim Abschließen des Protokolls werden Agenda-Punkte automatisch als Protokollpunkte übernommen

### Protokollpunkte erfassen und bearbeiten
Der Hauptbereich des Protokolls enthält die Protokollpunkte.

**Struktur eines Protokollpunkts:**
- **Nummer**: Automatische oder manuelle Nummerierung (hierarchisch: 1, 1.1, 1.1.1)
- **Thema**: Überschrift des Punkts
- **Besprechungsinhalt**: Freitext mit Formatierung (Fett, Kursiv, Unterstrichen, Listen)
- **Ergebnis**: Zusammenfassung des Beschlusses oder Ergebnisses
- **Status**: Offen oder Erledigt
- **Zuständig**: Name der verantwortlichen Person
- **Ebene**: Hauptpunkt (1), Unterpunkt (2), Unter-Unterpunkt (3)
- **Anhang**: Eine Datei kann pro Punkt angehängt werden (z.B. Pläne, Fotos, Dokumente)

**Aktionen bei Protokollpunkten:**
- Neue Punkte hinzufügen (am Ende oder zwischen bestehenden Punkten)
- Punkte per Drag & Drop verschieben
- Punkte löschen (mit Bestätigung)
- Status von „Offen" auf „Erledigt" setzen
- Anhänge hochladen und herunterladen

**Übernahme aus Vorgänger-Protokoll:**
Wenn ein Vorgänger-Protokoll verknüpft ist, werden beim Öffnen automatisch alle offenen Punkte aus dem Vorgänger übernommen (Carryover). Erledigte Punkte erscheinen grau und werden ebenfalls zur Dokumentation übernommen.

### Mitschrift einlesen: aus dem Teams-Transkript werden Punkte

Über den Protokollpunkten steht **Mitschrift einlesen**. Damit wird aus der
Mitschrift einer Besprechung ein Vorschlag für die Protokollpunkte.

1. In Teams in der Besprechung **Transkript herunterladen** wählen, Format
   **.vtt**. (Word-Dateien `.docx` kann das Programm nicht lesen – in Teams
   gibt es beides.) Eine abgetippte Mitschrift geht genauso: einfach einfügen.
2. Datei in das Fenster ziehen oder auswählen.
3. Optional einen **Hinweis** mitgeben, z. B. „Nur die Punkte zum Rohbau".
4. **Punkte vorschlagen** klicken. Bei einer langen Besprechung dauert das ein
   paar Minuten; das Fenster bitte offen lassen.

Sie bekommen eine Liste zum Durchsehen. Alles ist vorangehakt – **nehmen Sie
weg, was nicht stimmt**. Bei jedem Punkt können Sie zusätzlich entscheiden, ob
daraus eine **Maßnahme** mit Zuständigem und Frist werden soll.

**Das ist ein Vorschlag, kein Protokoll.** Eine Besprechung besteht nicht aus
dem, was gesagt wurde, sondern aus dem, was gilt – und das entscheiden Sie.
Zusagen, Fristen und Zuständigkeiten stehen am Ende als verbindlich im
Protokoll, lesen Sie sie also gegen.

Die übernommenen Punkte werden **hinten angehängt** und weitergezählt. Was Sie
vorher selbst geschrieben haben, wird nicht angefasst. Sie können die Punkte
danach ganz normal bearbeiten, umsortieren und ergänzen.

Die Mitschrift geht an die KI-Rechner im eigenen Büro, nicht an einen Dienst im
Internet.

### Ein fremdes Protokoll einbinden

Sie sitzen in Ihrer Besprechung und haben das Protokoll eines anderen Büros
vor sich, etwa von der TGA-Planung. Über den Protokollpunkten steht
**„Fremdprotokoll"**.

1. Das PDF in das Fenster ziehen. Es wird in Ihrem Browser gelesen, die Datei
   verlässt den Rechner nicht.
2. Bezeichnung, Nummer, Datum und Verfasser werden aus dem Kopf des Dokuments
   übernommen, soweit sie dort stehen. Prüfen und ergänzen Sie sie.
3. **Punkte erkennen** klicken. Sie bekommen eine Liste zum Abhaken.
4. **Übernehmen.** Die Punkte hängen dann als eigener Abschnitt am Ende Ihres
   Protokolls und lassen sich wie jeder andere Punkt zuklappen.

Der Abschnitt ist **grau hinterlegt und als Fremdprotokoll gekennzeichnet**,
auch im Ausdruck, mit dem Hinweis „Wiedergabe des Protokolls eines Dritten,
keine Übernahme in die eigene Verantwortung". Das ist Absicht: Sie geben
wieder, was ein anderer protokolliert hat, Sie machen es sich nicht zu eigen.

Jeder übernommene Punkt behält seine **Nummer aus dem fremden Protokoll** (als
graues Kästchen, z. B. 4.2) und bekommt zusätzlich seine Nummer bei Ihnen. So
können Sie im Gespräch sagen „euer Punkt 4.2" und müssen nicht übersetzen.

Zwei Dinge, die nicht gehen:

- **Ein eingescanntes PDF** enthält keinen Text, nur ein Bild. Das Fenster
  sagt Ihnen das; dann hilft nur Einfügen oder Abtippen.
- **Word-Dateien** kann das Programm nicht lesen. Speichern Sie das Protokoll
  als PDF, oder fügen Sie den Inhalt in das Textfeld ein.

Die Punktnummern und Termine stammen aus dem Dokument, nicht aus der
KI-Auswertung. Lesen Sie sie trotzdem gegen, bevor Sie übernehmen.

### Fremdprotokoll: einzelne Punkte übernehmen

**Einzelne Punkte zu Ihren machen.** An jedem fremden Punkt stehen zwei kleine
Knöpfe: **als Punkt** und **als Maßnahme**. Meistens sind von einem fremden
Protokoll nur zwei oder drei Punkte für Sie wichtig; der Rest bleibt im
zugeklappten Abschnitt stehen.

Was Sie übernehmen, wird ein ganz normaler eigener Punkt beziehungsweise eine
eigene Maßnahme, mit einer Zeile dazu, woher es stammt: „Quelle: Protokoll der
TGA-Besprechung Nr. 12 vom 02.12.2026, Pkt. 4.2". Der fremde Punkt bekommt ein
grünes **✓ übernommen**, damit Sie ihn nicht zweimal holen.

### Fremdprotokoll: Folgeausgaben als Reihe

**Folgeausgaben kommen darunter.** Die TGA-Besprechung tagt alle zwei Wochen,
und beim nächsten Mal kommt Nr. 13. Damit die Ausgaben zusammenbleiben, steht
im Einlesefenster oben eine Auswahl **Einhängen**:

- *Als neues Fremdprotokoll* – es entsteht ein neuer Abschnitt.
- *Als Folgeausgabe von: …* – die Punkte kommen unter das Fremdprotokoll,
  das schon im Protokoll steht.

Danach sieht es so aus:

    2      [Fremdprotokoll]  TGA-Besprechung
    2.1      [Ausgabe]  Nr. 12 vom 02.12.2026
    2.1.1      [4.2]  Lüftungszentrale
    2.2      [Ausgabe]  Nr. 13 vom 09.12.2026
    2.2.1      [3.1]  Heizkreisverteiler

Der oberste Punkt ist die **Reihe** und trägt den Namen ohne Nummer; jede
**Ausgabe** darunter trägt Nummer und Datum. Ein Fremdprotokoll, das Sie vor
dieser Änderung eingebunden haben, wird beim ersten Anhängen von selbst zur
Reihe – die vorhandenen Punkte rücken eine Ebene ein und bleiben erhalten.

**Ein eigener Punkt lässt sich nachträglich kennzeichnen.** Nicht jedes fremde
Protokoll kommt als Datei; manches wird abgetippt oder aus einer Mail
eingefügt. Am Punkt steht dafür ein kleiner Knopf **Als Fremdprotokoll
kennzeichnen**. Derselbe Knopf nimmt die Kennzeichnung wieder zurück.

### Fremdprotokoll: nicht mitdrucken

**Nicht mitdrucken.** Am Fremdprotokoll steht ein Auge. Damit blenden Sie den
ganzen Abschnitt aus dem Ausdruck aus – im PDF, im Word-Export und in der
E-Mail ist er dann nicht enthalten. Am Bildschirm bleibt er stehen, mit dem
Hinweis **Nicht im Ausdruck**, und Sie können weiter darin arbeiten und
einzelne Punkte übernehmen. Das Auge sitzt an der Reihe und an jeder Ausgabe:
Sie können die ganze Reihe ausblenden oder nur eine einzelne Ausgabe.

Zwei Dinge dazu, die Sie wissen sollten:

- Die Nummern der übrigen Punkte bleiben, wie sie sind. Im Ausdruck entsteht
  dadurch eine Lücke (1, 3, 4). Das ist Absicht: Eine Maßnahme, die auf
  „Pkt. 2.1" verweist, und ein Punkt im Folgeprotokoll müssen dieselbe Nummer
  behalten.
- Was Sie **übernommen** haben, bleibt gedruckt. Es ist Ihr eigener Punkt, und
  die Herkunft steht in seinem Text – auch dann, wenn das Fremdprotokoll
  ausgeblendet oder später gelöscht ist.

### Einen Protokollpunkt löschen

Ein Punkt, der aus einer früheren Besprechung mitläuft, lässt sich nicht mehr
mit einem Klick löschen. Es kommt eine Rückfrage, und sie sagt Ihnen:

- **seit wann** der Punkt mitläuft
- **wie viele Unterpunkte und Aufgaben** mitgelöscht würden

Dazu bekommen Sie den Knopf **„Freimelden statt löschen"**. Das ist fast immer
der richtige Weg: Der Punkt bleibt dann grau im Protokoll stehen und ist in
der Kette weiter nachvollziehbar, statt spurlos zu verschwinden.

Ein Punkt, den Sie gerade erst angelegt haben und an dem nichts hängt, wird
weiterhin sofort gelöscht. Sonst wäre die Rückfrage nur im Weg.

### Woher eine Maßnahme kommt

Jede Maßnahme, die Sie innerhalb eines Protokollpunktes anlegen, merkt sich
diesen Punkt. Sie sehen das überall als kleine Angabe, zum Beispiel
**Pkt. 4.2 – Sprinklerzentrale**:

- in der Maßnahmenliste des Protokolls
- in der Maßnahmen-Übersicht über alle Projekte, unter der Protokollnummer
- im ausgedruckten Protokoll und im PDF, in der Zeile unter der Maßnahme
- im Word-Export in einer eigenen Spalte
- in der Aufgaben-E-Mail an den Zuständigen

Das gilt auch dann noch, wenn die Maßnahme offen bleibt und in die nächste
Sitzung übernommen wird: Der Bezug läuft mit. Eine Maßnahme, die Sie direkt
in der Maßnahmenliste anlegen, gehört zu keinem Punkt; dort steht dann nichts.

Daneben steht, **seit wann** es die Maßnahme gibt: „erstellt 25.11.2026".
Gemeint ist das Datum der Besprechung, in der sie entstanden ist — auch wenn
sie seitdem durch mehrere Sitzungen mitgelaufen ist. So sehen Sie auf einen
Blick, was schon lange offen ist.

### Maßnahmen und Aufgaben anlegen, zuweisen, Frist setzen
Unterhalb der Protokollpunkte gibt es eine Maßnahmenliste.

**Felder einer Maßnahme:**
- **Nummer**: Automatisch vergeben
- **Beschreibung**: Was ist zu tun?
- **Verantwortlich**: Wer führt die Maßnahme aus? Mehrere Personen sind möglich, jede mit eigener Frist (siehe „Mehrere Zuständige mit eigenen Fristen")
- **Frist**: Bis wann?
- **Status**: Offen / In Arbeit / Erledigt / Verschoben
- **Priorität**: Hoch / Mittel / Niedrig
- **Bemerkungen**: Zusätzliche Hinweise

Maßnahmen können aus Vorgänger-Protokollen übernommen werden (offene Maßnahmen werden automatisch weitergezogen).

### Mehrere Zuständige mit eigenen Fristen
Eine Maßnahme kann mehreren Personen zugewiesen werden, und jede bekommt ihren eigenen Termin. Das gilt für die Maßnahmen im Protokoll, für die Aufgaben direkt an einem Protokollpunkt und für die Punkte in Besprechungs-, Akten- und Telefonnotizen.

**So geht es:** Im Feld „Zuständig" einen Namen wählen oder eintippen, daneben die Frist setzen. Unter der Zeile steht **weitere Person** — ein Klick, und es kommt eine zweite Zeile mit eigenem Namen und eigener Frist dazu. Mit dem Papierkorb neben dem Namen fliegt eine Person wieder heraus. Mit nur einer Person sieht das Feld aus wie zuvor: ein Name, ein Datum.

**Abhaken je Person:** Sobald zwei oder mehr Zuständige eingetragen sind, steht hinter jedem ein Knopf **offen / erledigt**. Damit wird festgehalten, wer seinen Teil geliefert hat, ohne dass die ganze Maßnahme auf „Erledigt" gesetzt wird. Der Zustand der Maßnahme (Offen / In Arbeit / Erledigt / Verschoben) bleibt einer für alle.

**Welche Frist gilt?** Für die Maßnahme als Ganzes gilt die **früheste** Frist derjenigen, die noch nicht abgehakt sind. Danach richtet sich auch, ob sie als überfällig angezeigt wird. Sind alle abgehakt, gilt sie nicht mehr als überfällig, auch wenn ein Termin verstrichen ist. Hat eine Person ihren Termin überschritten, steht hinter ihrer Zeile **überfällig** — und zwar nur bei ihr, nicht bei den anderen.

**Im Ausdruck und im PDF** steht je Zuständigem eine Zeile, die Frist daneben in derselben Zeile. Haben alle denselben Termin, steht er einmal. Ein Haken ✓ hinter dem Namen zeigt, wer schon geliefert hat.

**In der E-Mail an den Zuständigen** bekommt jede Person nur ihre eigene Frist genannt, nicht die der anderen. Im Maßnahmen-Dashboard erscheint eine Maßnahme mit zwei Zuständigen deshalb in beiden Gruppen, und der Filter „Verantwortlich" lässt sich auf jede Person einzeln stellen. Wer abgehakt ist, wird nicht mehr angeschrieben.

**Auf der Freimeldeseite** sieht eine Firma nur die Aufgaben, die auf ihren Namen laufen, mit ihrer eigenen Frist. Was sie schon abgehakt hat, steht dort nicht mehr.

### Allgemeine Bemerkungen
Ein freier Textbereich am Ende des Protokolls für sonstige Notizen.

### Rich-Text Formatierung
In den Textfeldern (Besprechungsinhalt, Ergebnis, Bemerkungen) steht ein Texteditor zur Verfügung:
- **Fett** (Strg+B)
- **Kursiv** (Strg+I)
- **Unterstrichen** (Strg+U)
- **Durchgestrichen**
- **Aufzählungsliste**: Automatisch beim Tippen von „- " (Bindestrich + Leerzeichen)
- **Nummerierte Liste**: Automatisch beim Tippen von „1. "

---

## Protokoll abschließen

### Protokoll abschließen, schließen und sperren
Mit dem Button „Protokoll abschließen" wird das Protokoll gesperrt. Danach kann es nicht mehr bearbeitet werden. Beim Abschließen werden automatisch:
- Alle noch nicht verlinkten Agenda-Punkte als Protokollpunkte übernommen
- Das Protokoll als „Abgeschlossen" markiert (Schloss-Symbol in der Liste)

### Abgeschlossenes Protokoll wieder öffnen, aufmachen, bearbeiten
Ein abgeschlossenes Protokoll kann durch den Administrator wieder geöffnet werden.

---

## Protokollketten

### Was ist eine Protokollkette?
Protokolle derselben Besprechungsreihe (z.B. wöchentliche Baubesprechung) können als Kette verknüpft werden. Das neue Protokoll verweist dabei auf das vorherige als „Vorgänger".

### Vorteile der Protokollkette
- Automatische Nummerierung (1. Besprechung, 2. Besprechung, ...)
- Offene Punkte werden automatisch übernommen
- Das Gesamtprotokoll kann die gesamte Reihe anzeigen

### Gesamtprotokoll erzeugen
Der Button „Gesamtprotokoll" (nur sichtbar wenn das Protokoll Teil einer Kette ist) öffnet eine Druckansicht der gesamten Protokollreihe – alle Besprechungen von Beginn an auf einen Blick.

---

## Drucken und Exportieren

### Protokoll als PDF drucken oder speichern
Der Button „Drucken" (Drucker-Symbol) öffnet den Browser-Druckdialog. Das Protokoll wird als A4-Seite formatiert mit:
- Kopfzeile mit Logo und Protokolldaten
- Teilnehmerliste
- Protokollpunkte
- Maßnahmen
- Seitennummern

### Protokoll nach Word exportieren
Der Button „Word" exportiert das Protokoll als .docx-Datei, die in Microsoft Word geöffnet werden kann.

### Gesamtprotokoll drucken
Über den Button „Gesamtprotokoll" kann die gesamte Protokollreihe als PDF gedruckt werden.

---

## Projektkontakte

### Was sind Projektkontakte?
Jedes Projekt kann eine Liste von Beteiligten haben: Auftraggeber, Planer, Fachplaner, Firmen etc.

### Kontakte anlegen, bearbeiten und löschen
Der Button „Kontakte" in der Protokollliste öffnet die Kontaktverwaltung.

**Felder pro Kontakt:**
- Name
- Firma
- Gewerk (z.B. Tragwerksplanung, HLS, Elektro)
- Funktion (z.B. Bauleiter, Projektleiter)
- E-Mail
- Telefon

### Funktionen
- Kontakte hinzufügen, bearbeiten, löschen
- Sortierung nach Name, Firma oder Gewerk
- Drag & Drop zum manuellen Sortieren (wenn kein Sortierfeld aktiv)
- CSV-Export (für Excel, UTF-8 mit Semikolon-Trennung)
- CSV-Import (erkennt automatisch Semikolon oder Komma als Trennzeichen)

### Beteiligtenliste
Der Button „Beteiligte" in der Kontaktverwaltung öffnet eine druckbare und exportierbare Beteiligtenliste:
- Drucken als PDF
- Export als Word-Dokument (7 Spalten: Nr, Name, Firma, Gewerk, Funktion, E-Mail, Telefon)

### Kontakte im Protokoll nutzen
Beim Hinzufügen von Teilnehmern im Protokoll können Projektkontakte direkt ausgewählt werden.

---

## Maßnahmen-Dashboard

Das Dashboard zeigt alle offenen und laufenden Maßnahmen aus allen Projekten und Protokollen auf einen Blick.

**Ansicht:**
- Filterung nach Projekt, Protokoll, Status und Priorität
- Sortierung nach Frist, Priorität oder Status
- Klick auf eine Maßnahme öffnet das zugehörige Protokoll

---

## Server-Einstellungen (Admin)

Das Zahnrad-Symbol oben rechts öffnet die Server-Einstellungen. Diese sind in vier Tabs aufgeteilt.

### Tab: Benutzer (nur Admins)

**Nutzerverwaltung:**
- Alle Nutzer werden mit Name, Benutzername und Rolle (Admin / Nutzer) angezeigt
- Nutzer anlegen: Name, Benutzername, Rolle, Passwort festlegen
- Nutzer löschen (mit Bestätigung)
- Passwort eines Nutzers direkt zurücksetzen (Admin kann neues Passwort eingeben)

**Nutzer einladen:**
- E-Mail-Adresse hinterlegen (Stift-Symbol)
- Kontakt aus Projekten importieren (Personen-Symbol öffnet Auswahlliste)
- Einladungsmail senden (Pfeil-Symbol): Der Nutzer erhält eine E-Mail mit Zugangsdaten, Installationsanleitung und dem Komplizen-Logo

**Passwort-Rücksetzanfragen:**
- Wenn ein Nutzer über den Login-Bildschirm eine Rücksetzanfrage stellt, erscheint sie hier
- Admin kann das Passwort direkt setzen und die Anfrage schließen

**Nutzerliste exportieren:**
- PDF-Druck der Nutzerliste
- CSV-Export

### Tab: E-Mail
Zeigt den Status der SMTP-Konfiguration. Der E-Mail-Versand wird über Umgebungsvariablen beim Containerstart konfiguriert (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM). Der Button „Verbindung testen" prüft ob die SMTP-Verbindung funktioniert.

### Tab: Backup
- **Automatische Backups**: Beim Serverstart und alle 6 Stunden wird automatisch ein Backup erstellt
- **Backup erstellen**: Manuell ein Backup auf Knopfdruck erstellen
- **Backups herunterladen**: Alle vorhandenen Backups als .db-Datei herunterladen
- **Backup wiederherstellen**: Eine Backup-Datei hochladen und die Datenbank damit wiederherstellen

### Tab: Passwort
Eigenes Passwort ändern.

---

## Agenda per E-Mail versenden

Im Protokoll-Editor kann vor der Besprechung eine Tagesordnung per E-Mail an die Teilnehmer gesendet werden.

**Vorgehen:**
1. Tagesordnungs-Entwurf ausfüllen (Abschnitt „Tagesordnung")
2. Button „Agenda senden" klicken
3. Im Dialog: Empfänger auswählen (aus Teilnehmerliste oder Projektkontakten), Begrüßungstext anpassen
4. Senden

Die gesendete Agenda wird im Protokoll mit Datum gespeichert.

---

## Technische Hinweise

### Datenspeicherung
- Alle Protokolle, Projekte und Nutzer werden in einer SQLite-Datenbank auf dem Server gespeichert
- Anhänge (Bilder, PDFs etc.) werden separat gespeichert und über eine ID referenziert
- Favoriten und Benutzereinstellungen werden pro Nutzer auf dem Server gespeichert

### Backup
- Backups liegen im Verzeichnis /logs auf dem Server
- Das Format ist eine SQLite-.db-Datei mit Zeitstempel im Dateinamen
- Backups können im Admin-Panel heruntergeladen und wiederhergestellt werden

### Browser-Kompatibilität
- Empfohlen: Chrome oder Edge (aktuell)
- Firefox: funktioniert, PWA-Installation nicht unterstützt
- Safari: eingeschränkt, nicht empfohlen

### PWA (Progressive Web App)
Die App kann als Desktop-App installiert werden. Nach der Installation:
- Öffnet sich ohne Browser-Rahmen als eigenes Fenster
- Erscheint im Windows-Startmenü unter „Komplizen Protokolle"
- Hat das Komplizen-(K)-Logo als App-Icon
- Startet direkt auf der Anmeldung

---

## Das Projekt-Dashboard

Ein Klick auf eine Projektkarte öffnet das Projekt-Dashboard. Oben stehen die
Zahlen des Projekts (Protokolle, offene und freigemeldete Maßnahmen, Notizen,
Kontakte, Info-Punkte, beauftragte Leistungsphasen), darunter die Kacheln:

| Kachel | Wozu |
|---|---|
| **Protokolle** | die Besprechungsprotokolle des Projekts |
| **Maßnahmen** | alle Aufgaben des Projekts mit Zuständigen und Fristen |
| **Projektkontakte** | die Beteiligten dieses Projekts |
| **Projektdaten** | Stammdaten, Leistungsphasen, Verträge |
| **Notizen & Notizbuch** | Akten- und Telefonnotizen, dazu das projektinterne Notizbuch |
| **Info-Punkte** | Festhaltungen, die keine Aufgabe sind |
| **Baudokumentation** | das Bautagebuch |
| **Mangelverfolgung** | Mängel erfassen, verorten, anzeigen, abnehmen · die Kachel zeigt den Stand als Ring |
| **Dateiablage** | die verknüpften Projektordner auf der NAS |
| **BIM-Modell** | IFC-Modell ansehen, Issues erfassen |
| **Planungsphase / Bauphase** | schaltet um, welche Kacheln im Vordergrund stehen |
| **Administration** | Zugang und Projektadmins (nur für Admins sichtbar) |

---

## Wer darf was sehen — Zugangsbeschränkung

Standardmäßig ist ein Projekt für **alle angemeldeten Personen** sichtbar.

Soll es das nicht sein, wird es **zugangsbeschränkt** gestellt: in der
Admin-Kachel des Projekts. Dann sehen es nur noch

- System-Administratoren,
- der **Projekt-Admin** (wer es angelegt hat) und benannte Co-Admins,
- die ausdrücklich freigegebenen Personen.

Für alle anderen ist das Projekt **unsichtbar** — es steht nicht in der
Liste, und auch (K)ompl(I)ze findet nichts dazu.

Die Freigabe ist eine **Namensliste**, keine Gruppe: Jede Person wird
einzeln eingetragen. Kommt jemand ins Team, muss sie ergänzt werden.

---

## Freimeldung von Aufgaben

Eine Maßnahme kann der Zuständige selbst als erledigt melden — auch ohne
Zugang zum Programm. Dafür gibt es einen **Link ohne Anmeldung**, je
Verantwortlichem und Projekt.

Der Ablauf: Der Zuständige meldet frei und gibt eine Begründung (Anhänge
möglich). Die Aufgabe trägt danach ein Kennzeichen. **Genehmigt wird von
einem Projekt- oder System-Admin**; erst dann gilt sie als erledigt. Der
Verlauf — angefordert, genehmigt, abgelehnt — bleibt an der Aufgabe stehen.

Freitags um 15:00 geht ein Bericht über die genehmigten Freimeldungen an die
Besprechungsteilnehmer.

---

## Notizbuch

Projektintern, zwei Ebenen: **Hauptthemen**, darunter **Notizen** mit
Formatierung und einer eigenen kleinen Aufgabenliste (Haken, Zuständiger,
Frist). Es speichert selbsttätig. Drucken und per E-Mail versenden sind
möglich.

Unterschied zu den **Notizen**: Die sind Akten- und Telefonnotizen mit
Teilnehmern und Verteiler und gehen nach außen. Das Notizbuch bleibt im Team.

### Vorlagen für Notizen

Über **„Neue Notiz"** stehen Vorlagen für verschiedene Zwecke bereit; unter
jedem Namen steht, wofür man sie nimmt:

| Vorlage | Wofür |
|---|---|
| Telefonnotiz | Wer hat angerufen, worum ging es, was folgt daraus |
| Aktennotiz | Sachverhalt für die Akte festhalten |
| Besprechungsnotiz | Kurze Besprechung ohne eigenes Protokoll |
| Memo / Kurzmitteilung | Eine Seite an einen Empfänger, mit Bitte um Rückmeldung |
| Ortstermin / Begehung | Baustellenbegehung mit Feststellungen und Vereinbarungen |
| Entscheidungsvorlage | Dem Bauherrn eine Entscheidung mit Varianten vorlegen |
| Abstimmung mit Behörde | Auskunft einer Behörde festhalten, mit Verbindlichkeit |
| Punkteliste / Jour fixe | Tabelle statt Fließtext: fünf Themenzeilen (Termine, Kosten, Planung, Ausführung, Sonstiges) |
| Bemusterung / Freigabe | Muster vorgelegt, entschieden, freigegeben |

Manche Vorlagen bringen **Aufgaben** mit — die Entscheidungsvorlage zum
Beispiel „Entscheidung des Bauherrn einholen" mit einer Frist in sieben Tagen.
Die Frist rechnet sich beim Anlegen vom heutigen Tag.

**Auch für eine bestehende Notiz.** Oft merkt man erst beim Schreiben, dass aus
dem Anruf eine Entscheidungsvorlage wird. In der offenen Notiz gibt es dafür
**„Vorlage"**:

- **Anhängen** (Vorgabe) — das Gerüst kommt unter den bisherigen Inhalt, mit
  dem Namen der Vorlage als Trennzeile.
- **Ersetzen** — der bisherige Inhalt wird überschrieben, mit Rückfrage.
- **Nur Aufgaben** — der Text bleibt, nur die Aufgaben der Vorlage kommen dazu.

Ein **bereits geschriebener Betreff bleibt immer stehen**; die Vorlage schlägt
ihn nur vor, wenn das Feld leer ist.

### Eigene Vorlagen

Im selben Fenster lässt sich **die geöffnete Notiz als Vorlage speichern** —
einmal gut geschrieben, dann immer wieder verwendbar. Übernommen werden Art,
Betreff, das Gerüst des Inhalts und die **Punkte mit ihren Themen**; **ohne
Zuständige**, und die Fristen als Abstand in Tagen statt als festes Datum.

So entsteht aus einer Notiz, die sich bewährt hat, die eigene Punktetabelle des
Büros: die Themenzeilen stehen beim nächsten Mal schon da, Zuständige und
Fristen werden eingetragen.

Eigene Vorlagen stehen danach im Menü „Neue Notiz" unter *Eigene Vorlagen* und
gelten für das ganze Büro. Löschen geht im selben Fenster über das
Mülleimer-Symbol.

### Kontakte in einer Notiz

Überall, wo in einer Notiz ein Name einzutragen ist — Gesprächspartner,
Teilnehmer, Zuständige —, wird **gesucht statt gescrollt**. Tippen Sie die
ersten Buchstaben, die Vorschläge werden mit jedem Buchstaben enger.

Über der Vorschlagsliste stehen zwei Schaltflächen:

| | |
|---|---|
| **Projekt** | die Kontakte dieses Projekts — meistens die richtige Wahl |
| **Kontaktdatenbank** | alle Kontakte aus allen Projekten |

Sie müssen aber gar nicht wissen, wo jemand steht: Finden wir in der einen
Quelle nichts, steht unter der Liste **„1 weiterer Treffer in
,Kontaktdatenbank' – umschalten"**. Ein Klick, und der Kontakt ist da.

Ganz oben stehen die **häufig genutzten** Kontakte — das Tool merkt sich, mit
wem Sie oft zu tun haben. Wer gar nicht in der Datenbank steht, wird einfach
eingetippt; **Enter** übernimmt den Namen.

**Zuständig können mehrere sein.** Namen werden nacheinander eingetragen und
stehen dann als kleine Felder nebeneinander; das x daneben entfernt einen
wieder. Im Ausdruck erscheinen sie durch · getrennt.

### Notiz verschicken: die Teilnehmer sind die Empfänger

**„Per E-Mail senden"** schickt die Notiz als PDF an die Besprechungsrunde.
Dafür müssen Sie niemanden mehr zusammensuchen: Oben im Fenster stehen die
**Teilnehmer der Besprechung**, alle angehakt. Wen Sie ausnehmen wollen, haken
Sie ab.

Hat ein Teilnehmer **keine E-Mail-Adresse** hinterlegt, steht er trotzdem in
der Liste, gelb unterlegt, mit einem Feld daneben. Tragen Sie die Adresse dort
ein und klicken Sie **Übernehmen** — er bekommt die Notiz, und die Adresse
bleibt bei ihm stehen, auch für das nächste Mal und für den Ausdruck. Unter
der Liste steht, für wie viele Teilnehmer noch eine Adresse fehlt. Vorher fiel
genau dieser Fall still unter den Tisch.

Darunter:

| | |
|---|---|
| **Gesprächspartner** | bei einer Telefonnotiz die Gegenseite. **Nicht** vorangehakt: ob die Gegenseite Ihre Notiz bekommt, ist eine Entscheidung, kein Automatismus. Ein Klick genügt. |
| **Weitere aus den Projektkontakten** | wer nicht in der Besprechung war, die Notiz aber bekommen soll |
| **Aus Kontaktdatenbank ergänzen** | dasselbe projektübergreifend, über die Suche |
| **Weitere Empfänger** | eine Adresse von Hand |

**Nachricht.** Ganz oben im Fenster steht ein Feld für ein paar eigene Zeilen,
zum Beispiel „anbei wie besprochen die Notiz von heute, Rückmeldungen bitte bis
Freitag". Schreiben Sie etwas hinein, steht es in der Mail anstelle des
Standardsatzes. Anrede, Notiz und PDF-Anlage bleiben, wie sie sind. Lassen Sie
das Feld leer, ändert sich nichts gegenüber früher.

Ganz unten steht in einer Zeile, an wen die Notiz wirklich geht. Lesen Sie die
vor dem Senden.

### Eine Mitschrift in die Notiz einlesen

Unter der Notiz steht **„Einlesen"**. Damit kommt ein Besprechungstext in die
Notiz, statt abgetippt zu werden — eine Mitschrift der eigenen Besprechung
oder das Protokoll eines anderen Büros. Zwei Quellen stehen oben zur Wahl, und die
Wahl ist keine Förmlichkeit — die beiden bedeuten Verschiedenes:

| Quelle | was es ist | Dateien |
|---|---|---|
| **Mitschrift** | das Transkript der eigenen Besprechung | `.vtt` aus Teams, Textdatei, oder eingefügt |
| **Fremdes Protokoll** | das Protokoll eines anderen Büros | PDF, Textdatei, oder eingefügt |

Nach dem Auswerten steht jeder gefundene Punkt in einer Liste, und je Punkt
entscheiden Sie mit drei Knöpfen, wohin er geht:

- **Inhalt** — er wird ein Absatz im Text der Notiz.
- **Aufgabe** — er wird eine Zeile in „Punkte dieser Notiz", mit Zuständigem
  und Frist, soweit beides im Text stand.
- **Weglassen** — er kommt nicht in die Notiz.

Vorgeschlagen ist: Was jemand tun soll, wird eine Aufgabe; alles andere wird
Inhalt. Das ist ein Vorschlag und keine Entscheidung.

**Angehängt, nie ersetzt.** Was in der Notiz steht, hat jemand geschrieben —
das Einlesen schreibt darunter weiter und überschreibt nichts. Auch die
Nummern der vorhandenen Punkte laufen weiter. Zweimal einlesen geht deshalb
gefahrlos.

**Die Herkunft steht im Text.** Über dem eingelesenen Teil steht, woher er
kommt — bei einem fremden Protokoll ausdrücklich der Satz, dass es die
Wiedergabe eines Dritten ist und keine eigene Feststellung:

> **Aus: Protokoll der TGA-Besprechung, Nr. 12 vom 02.12.2026**
> *Wiedergabe des Protokolls eines Dritten, keine eigene Feststellung.
> Verfasser: A. Meyer. Eingelesen am 17.12.2026.*

Das ist kein Schmuck. Eine Aktennotiz wird gedruckt, verschickt und
abgeheftet; wer sie in zwei Jahren liest, muss sehen, was eigene Feststellung
ist und was das andere Büro protokolliert hat. Bei der eigenen Mitschrift
steht dieser Satz nicht — dort steht die Datei und das Datum des Einlesens.

Bezeichnung, Nummer, Datum und Verfasser des fremden Protokolls liest das Tool
aus dem Kopf des Dokuments und zeigt sie vor dem Auswerten zum Ändern.

**Der Text verlässt das Haus nicht.** Das PDF wird im Browser gelesen; an die
KI-Rechner im Büro geht nur der fertige Text, nicht an einen Dienst im Netz.

> **Ein eingescanntes PDF hat keine Textebene.** Dann sagt das Fenster das
> sofort, statt eine leere oder erfundene Liste zu liefern — es hilft nur,
> den Inhalt einzufügen. **Word-Dateien** kann das Tool nicht lesen; aus Teams
> passt `.vtt`, sonst als PDF speichern.

### Punkte in einer Notiz (Akten- und Telefonnotizen)

Unter dem Inhalt einer Notiz steht **„Punkte dieser Notiz"** — eine Tabelle:

| Nr. | Thema | Punkt / Ergebnis | Zuständig | Frist | Status |
|---|---|---|---|---|---|

Ein Punkt **ohne** Zuständigen und Frist ist einfach eine Feststellung; **mit**
beidem ist er eine Aufgabe. Es ist dieselbe Zeile — man muss sich vorher nicht
entscheiden. Bei der Zuständigkeit stehen die Teilnehmer der Notiz oben zur
Auswahl; wer am Telefon war, übernimmt meistens auch den Punkt. Eine
überschrittene Frist färbt die Zeile rot.

Mit den Pfeilen rechts lässt sich die Reihenfolge ändern — die Nummern laufen
mit. Das Textfeld wächst mit dem Inhalt: auch ein Punkt über fünf Zeilen ist
beim Schreiben ganz zu sehen.

Die Punkte stehen im Ausdruck, im PDF und in der E-Mail der Notiz — wer etwas
tun soll, muss es nicht im Fließtext suchen. Gedruckt werden sie als Tabelle.

**Das Format wählen Sie selbst.** Der kleine Pfeil neben „Drucken / PDF" öffnet
die Wahl:

| Format | wofür |
|---|---|
| Text hochkant, Punkte quer | Vorgabe: der Text liest sich hochkant, die Tabelle bekommt ein eigenes Querblatt |
| Alles hochkant | ein Blatt, eine Richtung — für den Ordner; die Spalten werden enger |
| Alles quer | für lange Texte in der Tabelle; der Text steht dann in einer Spalte |

Der Knopf selbst druckt sofort im zuletzt gewählten Format — Sie werden nicht
vor jedem Ausdruck gefragt. Dieselbe Wahl gilt für das PDF, das einer E-Mail
angehängt wird.

**Auf jedem Blatt steht unten eine Fußzeile:** die beiden Logos klein (Büro und
Auftraggeber), daneben Projekt und Betreff, rechts **„Seite 2 von 5"**. Oben
steht dafür nur noch der Betreff — so ist jedes einzelne Blatt zuzuordnen,
auch wenn die Heftklammer verlorengeht.

**„Punkte ins Protokoll"** übernimmt sie als Maßnahmen in ein Protokoll des
Projekts; in der Maßnahme steht dann „Thema: Punkt". Erst dort greifen
Erinnerung, Freimeldung durch die Firma und das Maßnahmen-Dashboard. Danach
führt die Maßnahme: ändert sich dort der Zustand, folgt der Punkt in der Notiz
von selbst, und an der Zeile steht, dass sie im Protokoll weiterläuft. Ein
Punkt wird nicht zweimal übernommen.

> Übernommen werden nur **ausgefüllte** Zeilen. Eine Zeile, in der nur ein
> Thema aus der Vorlage steht, bleibt in der Notiz stehen.

---

## Baudokumentation und Mangelverfolgung

**Baudokumentation** (Bautagebuch) hält den Bauablauf fest, die
**Mangelverfolgung** begleitet einen Mangel von der Aufnahme über die Anzeige
an die Firma bis zur Abnahme.

Die Kachel im Projekt zeigt den Stand auf einen Blick: **grün abgenommen,
blau behoben, rot offen**. Blau und Grün bewusst getrennt – „behoben" heißt
gemeldet, aber noch nicht abgenommen, und bei der Abnahme ist genau das der
Unterschied. Die Prozentzahl fasst beides als erledigt zusammen.

> **Achtung:** Beide speichern **nicht** von selbst. Hier muss die
> Schaltfläche zum Speichern gedrückt werden, sonst ist die Eingabe weg.
> Das ist der Unterschied zu Protokollen und Notizbuch, die beim Tippen
> sichern.

### Fotos: Original im Projektordner, kleine Fassung im Bericht

Jedes Foto wird zweimal verwahrt. Im Bericht steht eine verkleinerte Fassung —
die muss klein bleiben, sonst lässt sich die Baudokumentation nicht per E-Mail
versenden. Das **Original in voller Auflösung** legt die Anwendung beim
Speichern in den Projektordner auf der NAS, dorthin, wo das Büro
Baustellenfotos ohnehin sucht:

```
<Projektordner> › 02 Planung › 02 LP 8 › … Baustellenfotos_Bautagebuch
    › 2026-11-21
        › 2026-11-21 Foto 01 Bewehrung Achse C.jpg
        › 2026-11-21 Foto 02.jpg
```

Je Berichtstag ein Ordner, und die Nummer im Dateinamen ist die Nummer des
Fotos im Bericht — so findet man zu jedem Bild im PDF die Originaldatei und
umgekehrt. Die Bildunterschrift, die du am Foto einträgst, steht im
Dateinamen mit.

**Einmal je Projekt festzulegen:** Oben unter dem Projektnamen steht, wohin die
Originale gehen. Steht dort „Fotoordner festlegen", einmal darauf klicken — die
Anwendung sucht den Ordner im Projektordner und schlägt ihn vor, weil er in
jedem Projekt eine andere Nummer vorweg trägt (`02 Baustellenfotos_Bautagebuch`,
`04 Baustellenfotos`, …). Geraten wird er nicht. Gibt es keinen, lässt sich
einer anlegen (Projekt-Admin).

**Ohne Netz auf der Baustelle:** Der Bericht wird gespeichert wie bisher, die
Originale warten. Ein Streifen oben zählt mit, wie viele noch offen sind; sie
gehen von selbst hinaus, sobald wieder Verbindung besteht — beim nächsten
Öffnen der Baudokumentation oder über „Jetzt ablegen". Unter den Miniaturen
steht ein Haken, sobald die Originale im Projektordner liegen.

> Dafür muss das Gerät den Server erreichen, also im Büronetz oder über VPN
> sein. Ohne Fotoordner im Projekt bleiben die Originale liegen, der Bericht
> und seine Fotos sind davon nicht betroffen.

### Auf der Baustelle: die Handy-Oberfläche

Für das Handy gibt es eine **eigene, schlanke Oberfläche** unter `/baustelle`.
Sie kann genau das, was auf der Baustelle gebraucht wird: Projekt wählen,
Tagesbericht schreiben, fotografieren, Mängel erfassen und auf dem Plan
verorten. Protokolle, Kontakte, Nachträge und die Dateiablage sind dort nicht
dabei — die bleiben am Rechner.

Sie lädt ein Zwanzigstel des Protokolltools und lässt sich wie eine eigene App
auf den Home-Bildschirm legen (im Browser „Zur Startseite hinzufügen"). Oben
rechts führt ein Pfeil zurück ins Protokolltool.

Oben gibt es zwei Reiter: **Berichte** und **Mangelverfolgung**.

**Was dort geht:**

- **Neuer Tagesbericht** — Tag und Tageshälfte, Wetter (wird für den
  Projektstandort automatisch geholt, lässt sich überschreiben), Firmen vor Ort
  mit Gewerk und Zahl der Arbeitskräfte, ausgeführte Arbeiten, Bemerkungen,
  Besonderes, Baufortschritt.
- **Fotos** — direkt aus der Kamera oder aus der Galerie. Die kleine Fassung
  landet im Bericht, das Original im Projektordner (siehe oben).
- **Berichte der letzten 14 Tage** ansehen und **eigene** Berichte
  nachbearbeiten.
- **Mängel erfassen** — Kurztext, Beschreibung, Ort, Foto, Frist,
  Dringlichkeit, verantwortliche Firma. Und die Stelle **auf dem Plan**
  (siehe unten).
- **Mängel abarbeiten** — die offenen Mängel des Projekts stehen in der Liste,
  der nächstfällige oben. Mit einem Tippen wird aus „Offen" „In Arbeit" oder
  „Behoben".

> **Bei einem Mangel, den jemand anderes erfasst hat**, lassen sich der Zustand
> ändern und Fotos hinzufügen — Text, Frist und Zuständiger bleiben, wie das
> Büro sie eingetragen hat. Und **abnehmen kann man am Handy nicht**: behoben
> meldet die Baustelle, abgenommen erklärt das Büro.

### Auf der Baustelle: ohne Netz arbeiten

**Ohne Netz:** Der Bericht wird zuerst auf dem Gerät gespeichert und gesendet,
sobald wieder Verbindung besteht — von selbst, oder über „Senden" im Streifen
oben. Ein angefangener Bericht übersteht dabei auch das Schließen der App.

**Und ohne Netz lesen?** Auch das. Berichte, Mängel und die Planliste bleiben
als Abschrift auf dem Gerät. Kommt der Server nicht, steht die letzte bekannte
Fassung da, mit dem Zeitpunkt darüber:

```
Abschrift vom Gerät · Stand von heute, 08:14 Uhr
```

Diese Zeile ist wichtig: Was dort steht, ist der Stand von damals. Ein Mangel,
den das Büro vor einer Stunde geschlossen hat, steht in der Abschrift noch
offen. Sobald wieder Netz da ist, verschwindet die Zeile von selbst.

### Auf der Baustelle: Pläne mitnehmen

**Pläne mitnehmen.** In der Mangelverfolgung steht über der Liste, wie viele
Planseiten auf dem Gerät liegen. **Einmal im Büro auf „Pläne mitnehmen"** —
danach lässt sich auch in der Halle ohne Empfang auf dem Plan verorten. Mit
„Auffrischen" werden sie neu geholt, mit „Planseiten vom Gerät löschen" wieder
freigegeben. Mitgenommen wird nur, was im Büro schon für Pins aufbereitet ist.

> **Beim Abmelden** wird die Abschrift gelöscht — Berichte, Mängel, Planseiten.
> Was noch nicht gesendet ist, bleibt und geht beim nächsten Mal raus. Meldet
> sich ein anderes Konto an demselben Gerät an, wird ebenfalls gelöscht: auf
> einem geteilten Baustellenhandy soll niemand die Projekte des Vorgängers
> sehen.

> **Was dort absichtlich nicht geht:** Berichte löschen, Berichte anderer
> Leute ändern, Berichte, die älter als 30 Tage sind, und Berichte, die im Büro
> formatiert wurden (Listen, Fettschrift) — am Handy gäbe es nur Fließtext, die
> Formatierung wäre still weg. In allen Fällen steht am Bericht, warum.

> **Erreichbarkeit:** Auch diese Oberfläche liegt im Büronetz. Von der
> Baustelle aus braucht das Handy eine VPN-Verbindung. Sie ist aber so gebaut,
> dass man sie — falls das einmal gewünscht ist — getrennt vom übrigen Tool
> zugänglich machen könnte.

### Auf der Baustelle: die App aufs Handy holen

> **Aufs Handy kommt sie** über „Handy-App" auf der Startseite: dort den
> QR-Code für **Baustelle** scannen (nicht den fürs Protokolltool) und die
> Seite auf den Home-Bildschirm legen.

> Wer den Weg nicht kennt: in der **Lernplattform** steht die Anleitung
> „Die App aufs Handy holen", oder im selben Fenster auf **„Schritt für
> Schritt zeigen"**. Dort läuft ein Handy mit, auf dem genau das passiert, was im Text
> steht, getrennt für iPhone und Android. Über „Drucken" kommt dieselbe
> Anleitung als Blatt heraus, für die Bautafel oder zum Mitgeben.

> **Auf dem iPhone geht es nur mit Safari.** Chrome legt dort kein Symbol an.
> Auf Android ist es umgekehrt Chrome.

### Einen Mangel auf dem Plan verorten

Jeder Mangel kann eine Stelle im Plan haben — ein Pin, gesetzt mit dem Finger
oder der Maus. Wer später die Mängelliste liest, sieht nicht nur „EG, Achse
C/4", sondern den Ausschnitt mit dem Punkt darin.

So geht es: Im Mangel auf **„Auf Plan verorten"** tippen, Plan und Seite
wählen, auf die Stelle tippen. Fertig — der Pin lässt sich durch nochmaliges
Tippen verschieben und über das Kreuz entfernen. In der Mängelliste führt ein
Klick auf den Planhinweis zum Ausschnitt.

Die Pläne kommen aus der Plan-Ansicht des Projekts (PDF oder Bild). **PDF-Pläne
werden beim Hochladen einmal aufbereitet**, damit darauf gepinnt werden kann;
bei Plänen, die vorher hochgeladen wurden, steht im Mangel die Schaltfläche
„Jetzt aufbereiten" — das geht am Rechner, nicht am Handy.

> **Neuer Planstand:** Wird eine Plandatei ersetzt, bleiben die Pins an ihrer
> relativen Stelle. Hat der neue Plan einen anderen Zuschnitt, sitzen sie
> daneben — das kann das Programm nicht erkennen. Pins nach einem Planwechsel
> einmal durchsehen.

### Einen Plan aus der Projektablage holen

Der Plan liegt meistens längst im Projektordner auf der NAS. Ihn ein zweites
Mal hochzuladen ist unnötig: In der Mangelverfolgung steht oben **„Pläne
wählen"**, in der Planverwaltung der Knopf **„Ablage"**. Es öffnet sich der
Projektordner, durchblättern, PDF oder Bild antippen, Titel prüfen,
**„Plan übernehmen"**. Die Seiten werden gleich aufbereitet, danach lässt sich
darauf pinnen.

Dateien, aus denen sich kein Plan machen lässt (DWG, Word), stehen blass da und
sind nicht wählbar.

Der Plan wird **einmal geholt** und bleibt dann so, wie er an diesem Tag war.
Am Plan steht, woher er kommt und wann er geholt wurde. Das ist Absicht: Ein
Pin sitzt auf einem Anteil der Planfläche. Käme der Plan live aus der Ablage,
würden beim nächsten Planstand sämtliche Pins verrutschen, ohne dass es jemand
merkt — und bei der Abnahme ist der Pin ein Beweismittel.

> **„In der Ablage liegt ein neuer Stand":** Das Programm sieht nach, ob die
> Datei in der Ablage noch dieselbe ist. Ist sie es nicht, steht in der
> Planverwaltung ein Hinweis mit dem Knopf **„übernehmen"**. Der legt den
> neuen Stand als **eigenen Plan** an. Der alte bleibt stehen, mit dem
> Vermerk „Alter Stand", und **behält seine Mängel**. Neue Mängel gehören auf
> den aktuellen Stand; beim Verorten wird der alte Stand nicht mehr
> angeboten.

Damit das geht, braucht das Projekt seinen Projektordner (Dateiablage,
Feld „Projektordner").

### Mängel und Maßnahmen hängen zusammen

Ein Mangel lässt sich mit dem Pfeil-Symbol **in ein Protokoll übernehmen**.
Dort wird er zu einer Maßnahme mit Zuständigem und Frist — mit allem, was dazu
gehört: Erinnerung, Freimeldung durch die Firma, Mahnung.

**Und der Weg zurück stimmt jetzt auch:** Wird die Maßnahme erledigt oder von
der Firma freigemeldet und genehmigt, wechselt der Mangel von selbst auf
„Behoben". Wird die Freimeldung abgelehnt, steht er wieder auf „Offen". In der
Mängelliste steht dann „aus Maßnahme" neben dem Zustand, damit man sieht, dass
das nicht jemand von Hand gesetzt hat.

Zwei Dinge bleiben ausdrücklich Handarbeit:

- **„Abgenommen"** setzt nur das Büro. Behoben meldet die Baustelle oder die
  Firma — abgenommen ist eine Erklärung mit Rechtsfolgen.
- **Die Frist** läuft nicht mit. Sie steht am Mangel und an der Maßnahme und
  ist an beiden Stellen änderbar; es wäre schlimmer, wenn eine alte Frist die
  neue überschreibt.

Damit läuft die Mängelliste über die ganze Projektlaufzeit mit, ohne doppelte
Pflege — und ist am Ende das, was der Abnahme beigelegt wird.

### Die Mängelliste als PDF erzeugen (Anlage zur Abnahme)

In der Mängelverwaltung oben steht **„Mängelliste"**. Dahinter liegt das
Dokument, das man einem Abnahmeprotokoll beilegt. Zu entscheiden sind vier
Dinge:

- **Welche Mängel** — alle, nur die nicht abgenommenen oder nur die offenen.
- **Gliederung** — *nach Firma* für die Abnahme je Gewerk, *nach Plan* für die
  Begehung.
- **Abnahmedatum** (optional) — ist es gesetzt, trägt das Dokument die
  Überschrift „Anlage zur Abnahme vom …".
- **Querformat, Fotos, Planübersicht, Unterschriftenzeilen** je an oder aus.
  Querformat ist voreingestellt — die Tabelle hat sechs Spalten.

Je Plan kommt ein eigenes Blatt mit **allen Pins**, jeder mit der Nummer des
Mangels — rot für vorbehalten, blau für behoben, grün für abgenommen. Damit
lässt sich die Begehung mit dem Blatt in der Hand abgehen.

Die Spalte **„Zur Abnahme"** wird aus dem Zustand abgeleitet: abgenommen
bleibt abgenommen, behoben heißt „behoben, Abnahme offen", offen und in Arbeit
heißen „vorbehalten". Das ist eine Darstellung des Stands, keine Bewertung —
was ein wesentlicher Mangel ist und was ein Vorbehalt bedeutet, gehört ins
Abnahmeprotokoll und nicht in dieses Programm.

Ausgegeben wird über das Druckfenster des Browsers; „Als PDF speichern" macht
daraus die Datei für die Akte oder den Anhang.

---

## Info-Punkte

Ein **Info-Punkt** hält etwas fest, aus dem **keine Aufgabe** wird: eine
Feststellung, eine Randbedingung, eine Entscheidung, die niemand abarbeiten
muss. Er hat deshalb auch keinen Zuständigen und keine Frist.

Der Unterschied zur Maßnahme: Eine Maßnahme ist zu erledigen und wird
nachgehalten, ein Info-Punkt ist zu wissen. Die Kachel „Info-Punkte" im
Projekt-Dashboard zeigt sie gesammelt.

---

## Dateiablage und BIM

**Dateiablage** zeigt die **Dateien** in den Projektordnern, die auf der NAS
mit dem Projekt verknüpft sind — ansehen und herunterladen, nicht hochladen.
Wer an die Dateien eines Projekts will, findet sie dort.

**Projektordner verknüpfen (einmal je Projekt, Projekt-Admin):** Oben auf
**„Ordner wählen"** → durch die Freigaben der NAS blättern → am Projektordner
auf **„übernehmen"**. Fertig. Den Pfad muss niemand auswendig kennen.

> **Nicht der Freigabe-Link.** In DSM erzeugt „Datei freigeben" eine Adresse
> wie `https://gofile.me/…`. Die gibt fremden Leuten Zugang zu einem Ordner
> und ist **kein Pfad**. Das Tool meldet sich mit dem eigenen Dienstkonto bei
> der NAS an und braucht den Pfad, also etwas wie
> `/projekte/1234_Beispiel`. Wird trotzdem ein Link eingetragen, sagt das
> Tool jetzt, was fehlt, statt ihn stumm zu übernehmen.

Wer den Pfad kennt, kann ihn auch weiterhin eintippen und speichern.

**BIM-Modell** zeigt ein IFC-Modell im Browser. Zu Stellen im Modell lassen
sich Issues erfassen, die mit Blickpunkt gespeichert werden und sich aus dem
Protokoll heraus öffnen lassen.

## Mängel: Pläne, Ausschnitte und die Anzeige an die Firma

**Pläne wählen (mehrere auf einmal):** In der Mangelverfolgung oben auf
**„Pläne wählen"** → durch den Projektordner blättern → Pläne antippen →
Titel prüfen → übernehmen. Die Auswahl bleibt beim Wechsel in einen anderen
Ordner stehen, du kannst also quer durch die Ablage sammeln. Ein
mehrseitiges PDF wird **ein** Plan mit mehreren Seiten.

Pläne, die schon im Tool sind, stehen grau mit dem Vermerk „schon im Tool"
und lassen sich nicht ein zweites Mal holen – sonst gäbe es denselben Plan
zweimal, jeden mit eigenen Pins. Liegt in der Ablage inzwischen eine neuere
Fassung, meldet sich das Tool am Plan selbst.

Was nicht in der Ablage liegt (Handskizze, Foto), geht unten links über
**„Nicht in der Ablage? Vom Rechner hochladen"**.

**Mangel verorten:** Beim Erfassen auf **„Auf Plan verorten"** – daneben
steht, wie viele Pläne zur Wahl stehen. Oben im Bereich wählst du den Plan
und, bei mehrseitigen Plänen, die Seite; dann auf die Stelle tippen. Der Pin
sitzt danach dauerhaft dort, auch wenn später ein neuer Planstand dazukommt.

Beim nächsten Mangel ist der **zuletzt benutzte Plan** schon eingestellt –
wer ein Geschoss abgeht, muss ihn nicht jedes Mal heraussuchen.

**Planausschnitt:** Zu jedem verorteten Mangel erzeugt das Tool einen
Ausschnitt um den Pin. Er erscheint
- in der **Mängelliste** neben jeder Zeile (Schalter „Planausschnitt je
  Mangel", dazu **eng / mittel / weit**),
- im **Protokoll** neben der Maßnahme,
- in der **Mängelanzeige** an die Firma.

**Mängel im Plan (Protokoll):** Am Ende des Protokolls steht für jeden Plan
ein Blatt mit allen Markern. Die Marker tragen die **Mangelnummer** („M12"),
darunter steht, zu welcher Maßnahme sie gehören. Gefärbt wird nach dem Stand
der Maßnahme. Der Plan wird im Ausdruck nie über zwei Seiten geteilt.

### Woher das Logo im Dokument kommt

Protokolle, Notizen, Mängellisten und die Excel-Mappe tragen oben links das
**Büro-Logo**. Es wird in dieser Reihenfolge gesucht:

1. das **Projekt-Logo**, falls im Projekt eines hinterlegt ist
   (Projekt-Verwaltung → Projekt-Logos → Büro-Logo),
2. sonst die **Vorgabe des Betreibers**, die mit dem Programm ausgeliefert
   wird.

Rechts daneben steht das **Auftraggeber-Logo**, wenn im Projekt eines
hinterlegt ist. Es ist vom Büro-Logo unabhängig.

Ein Projekt-Logo lohnt sich nur, wenn dieses eine Projekt ein anderes Logo
tragen soll als der Rest, etwa bei einer Arbeitsgemeinschaft. Sonst lässt man
das Feld leer, dann gilt überall dieselbe Vorgabe.

### Die Mängelliste als Excel-Mappe erzeugen

Eine Excel-Liste der Mängel erzeugen Sie im Fenster „Mängelliste" unten
links über **„Als Excel"**.
Die Mappe hat eine Zeile je Mangel in fünfzehn Spalten, Filter in der
Kopfzeile, fixierte Überschriften und am Ende zwei leere Spalten:
„Rückmeldung der Firma" und „behoben am". Gedacht ist sie zum Hinschicken,
Ausfüllen und Zurückschicken. Fotos und Pläne sind nicht drin – dafür ist das
PDF da.

Umfang und Gliederung aus dem Fenster gelten auch für die Mappe: Es kommen
genau die Mängel hinein, die gerade in der Liste stehen, in derselben
Reihenfolge. Gruppenüberschriften gibt es bewusst nicht, weil eine
Zwischenzeile Filter und Sortierung zerschießt.

Im Kopf stehen Büro- und Auftraggeber-Logo, der Projektname, das Exportdatum
und eine **Zählung als Formel**: „12 · offen 5 · behoben 4 · abgenommen 3".
Weil sie als Formel über 500 Reservezeilen rechnet, zählt sie mit, wenn die
Firma in Excel eine Zeile nachträgt. Fristen und Daten stehen als echte
Datumswerte, auch in den leeren Zeilen darunter – sonst kann niemand danach
sortieren.

Die Spalte **„Zur Abnahme"** wird aus dem Zustand abgeleitet, nicht gepflegt:
abgenommen bleibt abgenommen, behoben heißt behoben, offen und in Arbeit
heißen **vorbehalten**. „Vorbehalten" steht rot und fett – das ist die
Spalte, auf die bei der Begehung jeder zuerst schaut. Die Bewertung, was
davon ein wesentlicher Mangel ist, bleibt dem Abnahmeprotokoll vorbehalten;
der Hinweis steht im Kopf der Mappe.

Gedruckt wird quer auf A4, eine Seite breit, die Überschriftenzeile
wiederholt sich auf jeder Seite, und in der Fußzeile stehen Projekt und
Seitenzahl. Der Dateiname trägt Projektnummer, Kürzel, Bezeichnung und das
Datum: `Maengelliste_427_VIZ_Bundeswehrapotheke_MKPK_17.12.2026.xlsx`.

**Mängelanzeige an die Firma:** Beim Mangel auf das Briefsymbol. Empfänger
kommt aus den Projektkontakten, Betreff und Text lassen sich ändern.
Planausschnitt und Fotos gehen mit. Nach dem Senden steht beim Mangel, wann
die Anzeige an wen ging – diesen Nachweis braucht die Fristsetzung.

> Ist der E-Mail-Versand (noch) nicht eingerichtet, bietet das Fenster an,
> stattdessen das eigene Mail-Programm zu öffnen. Dann fehlen allerdings die
> Bilder, und es wird nichts vermerkt.

## Prüfstation – Nachträge und Abschlagsrechnungen prüfen

Die **Prüfstation** öffnest du über die Kachel **Prüfstation** im
Projekt-Dashboard. Eine Übersicht über alle Projekte gibt es unter
`/pruefstation` bzw. über die Kachel auf der Startseite.

**Prüfordner festlegen (einmal je Projekt, Projekt-Admin):** Links oben
„Prüfordner des Projekts" → bei Nachträge bzw. Abschlagsrechnungen auf
„festlegen" → zum Ordner auf der NAS durchklicken, z. B.
`DriveShare › 01 Projekte › 427 VIZ › 08 Objektüberwachung › 02 Nachtragsprüfung`
→ „Diesen Ordner verknüpfen".

**Projektwissen festlegen (einmal je Projekt, Projekt-Admin):** Im selben
Kasten unter „Projektwissen für die Prüfung" → „Ordner hinzufügen" → Ordner mit
Vertragsunterlagen wählen (LV, Schnittstellenliste, Bieterantworten,
Klärungsliste, Schriftverkehr). Diese Ordner gehen samt Unterordnern bei jeder
Prüfung mit. Protokolle, Maßnahmen und Notizen aus dem Protokolltool sowie die
Arbeitsnotizen und Prüfvermerke der anderen Nachträge kommen automatisch dazu.
So arbeitet Claude auf derselben Grundlage wie im Projektwissen und muss
weniger nachfragen.

**Neuen Prüfvorgang anlegen:** „Neu" → Art (Nachtrag, Abschlagsrechnung,
Sonstige Prüfung), Nummer (z. B. NA 011 oder 3. AR Bau), Titel → „Anlegen".
Unter dem Prüfordner wird automatisch der Ordner angelegt („Nachtrag 011");
gibt es ihn schon, wird er verknüpft. Mit „Ordner ändern" lässt sich ein
Vorgang mit einem beliebigen anderen NAS-Ordner verknüpfen.

**Unterlagen hochladen:** Das zu prüfende Original (Nachtragsschreiben,
Kostenaufstellung, Rechnung) in „Prüfdokumente" ziehen. Einigungen,
E-Mail-Verläufe, Stellungnahmen, Protokolle und Leistungsnachweise in „Anlagen
zur Prüfung" ziehen — sie landen im Unterordner „Anlagen zur Prüfung". Einen
E-Mail-Verlauf kannst du auch als Text einfügen („E-Mail-Text einfügen").
Unter „Hinweise des Bearbeiters" steht, worauf bei diesem Vorgang zu achten ist.

**Prüfung mit Claude starten:** Im Abschnitt „Prüfung mit Claude" auf
„Prüfung starten". Claude liest Prüfdokumente, Anlagen und Hinweise und
arbeitet nach dem Skill Nachtragsprüfung bzw. Rechnungsprüfung LBIH. Das dauert
einige Minuten. Rückfragen (z. B. Leistungsstand je Position) beantwortest du im
Feld darunter und mit „Senden". Ein eigener Claude-Zugang ist nicht nötig.

**Ergebnisse freigeben:** Die erzeugten Dateien (Anschreiben, Prüfvermerk,
grün markierter Nachtrag) stehen zuerst als **Entwurf** da und lassen sich
herunterladen. Ein **Projekt-Admin** wählt sie aus und klickt „Freigeben und
ablegen" — dann liegen sie im Vorgangsordner unter „Nachtrag geprüft
JJJJ-MM-TT" bzw. „Rechnung geprüft JJJJ-MM-TT".

Gut zu wissen: Löschen lassen sich nur Dateien, die über die Prüfstation
hochgeladen wurden; Originale im Projektordner bleiben unangetastet. Die
Prüfung mit Claude läuft über die Claude API von Anthropic, die Unterlagen
verlassen dafür das Haus.

---

## Die Projektdatenbank

Die zentrale Stelle für **alle** Projekte des Büros — auch für die, an denen
gerade nicht protokolliert wird. Hier stehen Nummer, Kürzel, Bezeichnung,
Gesellschaft, Vertrag, Leistungsphasen und die Generalplanung.

**Anlegen darf nur ein Administrator.** Die Projektdaten eines bestehenden
Projekts **pflegt jeder**, der das Projekt sehen darf — Nummer, Kürzel,
Bezeichnung, Gesellschaft, Vertrag, Leistungsphasen. Sie entstehen bei der
Arbeit am Projekt und sollen nicht auf einen Admin warten müssen.

Ist für ein Projekt der **Zugang eingeschränkt** (Projektadmin, UserCog-Symbol
auf der Projektkarte), gilt das unverändert: Wer nicht freigegeben ist, sieht
das Projekt gar nicht — und kann es folglich auch nicht ändern.

Hier entstehen neue Projekte (siehe „Neues Projekt anlegen").

---

## Mitarbeiter & Projektteams

Die eigene Organisation: wer im Büro arbeitet und wer welchem Projekt
zugeordnet ist. Nur für Administratoren. Die **Wochenplanung** selbst liegt
nicht hier, sondern im Dashboard.

---

## Learning-Plattform

Über die Kachel auf der Startseite. Dort stehen zweierlei Dinge nebeneinander:
**mitgelieferte Anleitungen**, die zum Programm gehören, und **Schulungsvideos**,
die jemand hochgeladen hat.

Die Anleitungen zeigen statt zu beschreiben: Neben den Schritten läuft ein
Programmfenster (bei der Handy-Anleitung ein Telefon) mit, in dem genau das
passiert, was im Text daneben steht. Links lässt sich jeder Schritt einzeln
anwählen, der Lauf anhalten, und über **„Als Blatt drucken"** kommt dieselbe
Anleitung auf Papier — für die Bautafel oder zum Mitgeben an jemanden, der neu
anfängt.

Mitgeliefert sind zurzeit fünf:

| Anleitung | Kategorie | Worum es geht |
|---|---|---|
| **Die App aufs Handy holen** | Baustelle | Für alle, die zum ersten Mal mit dem Telefon auf die Baustelle gehen |
| **Einen Mangel aufnehmen und verorten** | Baustelle | Der Weg von der Begehung bis zum Eintrag im Protokoll |
| **Mängelliste erzeugen und die Firma anschreiben** | Baustelle | Was vor der Abnahme aus den erfassten Daten wird |
| **Ein Protokoll fortschreiben** | Protokolle | Wie aus einer Reihe von Sitzungen ein durchgehender Vorgang wird |
| **Ein fremdes Protokoll einbinden** | Protokolle | Wenn ein anderes Büro protokolliert hat und Sie davon etwas brauchen |

> Die dritte Spalte sagt bewusst nur, wofür eine Anleitung gut ist. Was das
> Programm an der Stelle kann, steht im jeweiligen Fachabschnitt — sonst
> zieht diese Übersicht jede Sachfrage auf sich.

Warum gezeichnet und nicht als Bildschirmaufnahme: Eine Aufnahme veraltet
still. Sie sieht noch richtig aus, wenn der Knopf längst woanders sitzt, und
niemand merkt es, bis jemand danebensteht. Eine mitgelieferte Anleitung wird
mit dem Programm zusammen geändert und ist nie älter als die Fassung, in der
sie läuft. Deshalb lassen sich diese Einträge auch **nicht bearbeiten und nicht
löschen** — sie sind Teil des Programms, nicht Inhalt der Datenbank.
Hochgeladene Videos dagegen kann ein Administrator ändern und entfernen.

> **Was hier steht, muss mit dem Assistenten übereinstimmen.** Die Anleitungen
> beruhen auf den Abschnitten dieses Handbuchs, und der Assistent antwortet aus
> denselben Abschnitten. Eine Prüfung sieht nach, dass jeder genannte
> Knopfname wirklich im Handbuch **und** in der Oberfläche steht — wird ein
> Knopf umbenannt, fällt sie um, statt dass Anleitung, Handbuch und Programm
> still auseinanderlaufen.

**Hinweis verschicken (nur Admin).** Ist etwas neu eingestellt, lässt sich
darauf aufmerksam machen: Eintrag wählen, **„Hinweis verschicken"**,
Kolleginnen und Kollegen anhaken, fertig. Sie bekommen eine Mail mit einem
Link, der direkt in die Lernumgebung führt; ein eigener Satz ersetzt dabei den
Standardtext. Wer keine E-Mail-Adresse hinterlegt hat, steht im Fenster mit
Namen da — nachtragen in der Benutzerverwaltung.

---

## Typische Arbeitsabläufe

### Neues Projekt anlegen

Das geschieht in **zwei Schritten** und beginnt **nicht** auf der Startseite.

**Schritt 1 — in der Projektdatenbank anlegen**

1. Startseite → Kachel **„Projektdatenbank"**
2. Dort **„Neues Projekt"**
3. Drei Pflichtfelder ausfüllen:
   - **Nummer** — vier Zeichen, z. B. `1012`
   - **Kürzel** — vier Zeichen, z. B. `BSA`. Wird ein längeres gebraucht,
     setzt man den Haken für die Ausnahme (dann bis zwölf Zeichen)
   - **Projektbezeichnung** — z. B. „Fassadensanierung Synthese A1"
4. Anlegen

Der Projektname setzt sich daraus zusammen: `1012 BSA Fassadensanierung
Synthese A1`. Diese Schreibweise ist kein Geschmack — andere Systeme im Haus
erkennen das Projekt daran wieder.

> **Anlegen darf nur ein Administrator.** Die Projektdaten eines bestehenden
> Projekts darf danach jeder pflegen, der das Projekt sehen darf.

**Schritt 2 — auf das Protokoll-Dashboard holen**

1. Zurück auf die Startseite
2. **„Projekt hinzufügen"**
3. Das eben angelegte Projekt aus der Liste wählen

Es erscheint dann als Karte auf der Startseite und öffnet sich gleich. Ab da
lassen sich Protokolle, Kontakte, Notizen und alles Weitere dazu anlegen.

**Diesen zweiten Schritt darf jeder machen**, nicht nur der Admin. Wer ein
Projekt aus der Datenbank braucht, holt es sich selbst auf die Startseite —
einmal für alle, denn die Startseite ist für das ganze Büro dieselbe.

**Warum zwei Schritte?** Die Projektdatenbank führt *alle* Projekte des
Büros. Auf der Startseite sollen nur die stehen, an denen gerade protokolliert
wird — sonst wäre die Übersicht nach einem Jahr unbrauchbar.

### Ein Projekt ist nicht zu finden

Der Knopf **„Projekt hinzufügen"** ist die eine Stelle, an der **jedes**
Projekt auftaucht. Oben stehen die, die noch nicht auf der Startseite sind
(Klick holt sie her), darunter unter „Bereits auf dem Dashboard" alle
übrigen (Klick öffnet sie). Fehlt ein Projekt auch dort, liegt es an einem
von drei Punkten:

1. **Favoritenansicht** — betrifft nur die Kartenansicht, nicht diesen Dialog.
   Der gelbe Streifen über den Karten sagt es; „Alle anzeigen" hilft.
2. **Archiviert** — dann steht es unten im Abschnitt „Archiv".
3. **Zugang eingeschränkt** — der Projektadmin hat festgelegt, wer das
   Projekt sehen darf. Dann hilft nur, ihn um die Freigabe zu bitten. Zu
   erkennen ist das am Schloss auf der Projektkarte — allerdings nur für die,
   die das Projekt ohnehin sehen.

### Besprechung protokollieren
1. Projekt öffnen → „Neues Protokoll"
2. Besprechungsart und Datum eintragen
3. Vorgänger-Protokoll verknüpfen (falls Reihe)
4. Teilnehmer hinzufügen und Anwesenheit markieren
5. Protokollpunkte erfassen
6. Maßnahmen eintragen
7. Protokoll abschließen

### Folgebesprechung
1. In der Protokollliste: „Neues Protokoll"
2. Als Vorgänger das letzte Protokoll auswählen
3. Offene Punkte werden automatisch übernommen
4. Neue Punkte hinzufügen
5. Übernahme-Punkte bei Bedarf abschließen

### Agenda vorbereiten und versenden
1. Protokoll öffnen (kann auch schon vor der Besprechung angelegt werden)
2. Im Abschnitt „Tagesordnung" die Punkte eintragen
3. „Agenda senden" klicken
4. Empfänger auswählen → Senden
5. In der Besprechung: Protokoll-Editor öffnen, Punkte ausfüllen
6. Beim Abschließen werden Agenda-Punkte automatisch als Protokollpunkte übernommen

---

## Häufige Fragen

**Kann ich ein abgeschlossenes Protokoll noch ändern?**
Nein, abgeschlossene Protokolle sind schreibgeschützt. Ein Administrator kann das Protokoll wieder öffnen.

**Was passiert mit Anhängen beim Löschen eines Protokollpunkts?**
Die Anhangsdatei wird ebenfalls gelöscht.

**Kann ich Protokolle von mehreren Projekten in einem Gesamtprotokoll sehen?**
Nein, das Gesamtprotokoll zeigt nur die Protokollkette eines Projekts.

**Wie viele Nutzer kann die App gleichzeitig verwenden?**
Es gibt keine technische Begrenzung. Die App ist für typische Bürogrößen (5–20 gleichzeitige Nutzer) ausgelegt.

**Was passiert wenn der Server neugestartet wird?**
Alle Daten bleiben erhalten (SQLite-Datei auf der Festplatte). Nach dem Neustart ist die App sofort wieder verfügbar.

**Kann ich die App von außerhalb des Büros nutzen?**
Nur wenn eine VPN-Verbindung zum Büronetzwerk besteht. Die App ist nicht über das Internet erreichbar.

**Wie sichere ich die Daten?**
Backups können im Admin-Panel manuell erstellt oder automatisch alle 6 Stunden gespeichert werden. Die Backup-Dateien können heruntergeladen und extern gesichert werden.
