# Wenn etwas ausfällt

Kurz und praktisch. Was wo läuft, was passiert, wenn es nicht mehr läuft, und
was dann zu tun ist.

---

## Was läuft wo

| | |
|---|---|
| **Synology NAS** (192.168.178.250) | Der Betrieb. Protokolltool, Dashboard, Empfangsdisplay, Lernkomplize, Controlling, Terminplaner, Projektarchiv, PLANserver. Alle Anwendungen **und alle Daten**. |
| **Arbeitsplatzrechner** | Werkbank. Quelltext, Entwicklungskopien, und der Bau der Docker-Images. Kein Betrieb. |

Das Protokolltool läuft als Container `komplizen-protokolle` auf Port 3000.
Seine Daten liegen in `/volume1/docker/komplizen-protokolle/data` **außerhalb**
des Containers (rund 440 MB). Ein Container-Tausch fasst sie nicht an.

---

## Fall 1: Der Arbeitsplatzrechner fällt aus

**Die Anwendungen laufen weiter.** Im Büro merkt niemand etwas. Was fehlt, ist
die Möglichkeit, etwas zu ändern.

Was ein neuer Rechner braucht, um wieder ausrollen zu können:

1. **Git** und das Repository (`git clone`, Branch `claude/protocol-tool-meetings-tIoZX`).
2. **Docker Desktop**, nur für den Bau.
3. **Den SSH-Schlüssel** für das Deploy-Konto der NAS (`~/.ssh/id_ed25519`).
   Ist er weg: in DSM unter dem Benutzer `Deploy` einen neuen öffentlichen
   Schlüssel in `~/.ssh/authorized_keys` hinterlegen. Ohne Schlüssel fragt der
   Deploy zweimal nach dem Passwort des Kontos, geht also auch.
4. **`deploy-nas.config.ps1`** (NAS-Adresse, Konto, Pfad). Steht bewusst nicht
   in Git. Fehlt sie, gelten die Vorgabewerte oben in `deploy-nas.ps1`, die
   für den heutigen Stand richtig sind.

**Darum gehören Schlüssel und Konfigurationsdatei in den Passwortmanager.**
Beides existiert sonst genau einmal, nämlich auf einem Rechner.

Ein Rückschalten auf eine frühere Fassung (Fall 2) geht auch ohne das alles:
dafür reicht SSH.

---

## Fall 2: Ein Deploy hat etwas kaputt gemacht

```powershell
.\rollback-nas.ps1
```

zeigt, welche Fassungen auf der NAS liegen und welche gerade läuft.

```powershell
.\rollback-nas.ps1 a807b33
```

schaltet auf diese zurück, prüft danach, ob der Server antwortet, und meldet
sich. **Das braucht kein Docker**, nur SSH, und geht von jedem Rechner im Haus.

Wie das funktioniert: Jeder Deploy legt das Image zweimal ab, einmal als
`latest` und einmal unter dem Git-Kurz-Hash. Die jüngsten fünf Fassungen
bleiben liegen. Zurückschalten heißt nur, den Namen `latest` umzuhängen und
den Container neu zu starten.

**Was das nicht ist: eine Rückkehr zum Stand von gestern.** Die Daten bleiben,
wie sie sind. Eine Fassung zurück bedeutet „anderer Programmstand auf
denselben Daten". Hat die neue Fassung die Datenbank umgebaut, kann die ältere
damit unter Umständen nichts anfangen; dann ist die Sicherung der Weg, nicht
dieses Skript.

Der nächste Deploy überschreibt `latest` wieder. Also erst die Ursache
beheben, dann ausrollen.

---

## Fall 3: Die NAS fällt aus

Das ist der Fall, der wehtut: dort liegen alle Anwendungen und alle Daten.

**Sicherung:** HyperBackup schreibt täglich nachts gegen 03:00 auf die
USB-Platte (`/volumeUSB1/usbshare/GHBA-NAS_1.hbk`). Geprüft am 30.11.2026:
Lauf von 03:03 bis 03:15, sauber beendet.

Zwei Dinge, die in DSM nachzusehen sind und nicht von hier aus:

1. **Ist die Freigabe `docker` in der Sicherung enthalten?** Dort liegen alle
   Anwendungsdaten. Wenn nicht, sichert die Aufgabe Dateien, aber nicht das,
   was die Anwendungen ausmacht.
2. **Wurde schon einmal zurückgespielt?** Eine Sicherung, die nie geprüft
   wurde, ist eine Vermutung. Einmal eine einzelne Datei aus der Sicherung
   zurückholen genügt als Probe.

Die USB-Platte hängt an derselben NAS, im selben Raum. Gegen einen Ausfall der
Platte hilft das, gegen Feuer oder Diebstahl nicht. Ein zweites Ziel außer
Haus wäre der nächste Schritt.

---

## Was in den Passwortmanager gehört

- `~/.ssh/id_ed25519` (privater Schlüssel) und `.pub`
- `deploy-nas.config.ps1`
- Passwort des NAS-Kontos `Deploy`
- die Werte aus der `docker-compose.yml` **auf der NAS**: `GRAPH_CLIENT_SECRET`,
  `ANTHROPIC_API_KEY`, `SYNOLOGY_FS_PASS`, `KI_DASHBOARD_KEY`,
  `STAMMDATEN_KEY`. Die stehen nirgends in Git, aus gutem Grund, und existieren
  damit ebenfalls nur an einer Stelle.
