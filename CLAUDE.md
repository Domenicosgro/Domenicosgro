# Komplizen Protokolle – Projektdokumentation

> **Besprechungsprotokoll-Tool für Bauprojekte.**
> Eigenständige Web-App, die als **eine Anwendung innerhalb eines Synology-Dashboards**
> (mehrere Einzelanwendungen unter einem Dach) betrieben wird.

---

## 0. Einordnung in das Synology-Dashboard (Zielarchitektur)

Die NAS hostet künftig **mehrere unabhängige Container-Anwendungen** hinter einem
zentralen Dashboard/Reverse-Proxy. Das Protokolltool (`komplizen-protokolle`) ist
**eine dieser Anwendungen** – vollständig in sich geschlossen, mit eigener
Datenbank, eigenem Container und eigenem Volume.

```
                          ┌─────────────────────────────┐
   Browser / PWA  ───────▶│  Synology Reverse Proxy      │   (DSM > Anmeldeportal >
   (LAN / VPN)            │  bzw. Dashboard-Container     │    Reverse Proxy, Port 443)
                          └──────────────┬──────────────┘
                                         │  routet nach Host/Pfad
              ┌──────────────────────────┼──────────────────────────┐
              ▼                          ▼                          ▼
   ┌────────────────────┐    ┌────────────────────┐    ┌────────────────────┐
   │ komplizen-protokolle│    │  app-zwei          │    │  app-drei          │
   │  :3000             │    │  :3001             │    │  :3002             │
   │  /data /logs       │    │  …                 │    │  …                 │
   └────────────────────┘    └────────────────────┘    └────────────────────┘
        (dieses Repo)            (eigenes Repo)            (eigenes Repo)
```

**Designprinzipien für das Dashboard-Ökosystem:**

| Prinzip | Umsetzung im Protokolltool |
|---|---|
| **Ein Container pro App** | Eigenes Image `komplizen-protokolle:latest`, eigener Container-Name |
| **Eigenes Datenvolumen** | `/volume1/docker/komplizen-protokolle/{data,logs}` – keine Überschneidung mit anderen Apps |
| **Fester interner Port** | 3000 (jede App bekommt einen eigenen Port; Reverse-Proxy mappt nach außen) |
| **Health-Endpunkt** | `GET /api/health` → vom Dashboard/Reverse-Proxy für Statusanzeige nutzbar |
| **Einheitliche Anmeldung** | **Synology-DSM-Login** (siehe §6) → ein Benutzerverzeichnis für alle Apps |
| **Einheitliches Branding** | System-E-Mails/öffentliche Seiten = **KOMPLIZEN** (CI-übergreifend) |

> **Wichtig für neue Apps im selben Dashboard:** Diesem Muster folgen –
> eigener Ordner unter `/volume1/docker/<app>/`, eigenes `docker-compose.yml`,
> eigener Port, `GET /api/health`, DSM-Login über die Synology Web-API.

---

## 1. Projekt-Überblick

**App:** Besprechungsprotokoll-Tool für Bauprojekte
**Stack:** React 18 · Vite · Tailwind CSS v3 · Express 5 / better-sqlite3 (Server-Modus) · Electron (optional) · localStorage / IndexedDB / Electron-IPC
**Branch:** `claude/protocol-tool-meetings-tIoZX`
**Push:** immer `git push -u origin claude/protocol-tool-meetings-tIoZX`

**Update/Deploy (Standard-Ablauf):**
```powershell
git fetch origin
git checkout claude/protocol-tool-meetings-tIoZX
git pull origin claude/protocol-tool-meetings-tIoZX
.\deploy-nas.ps1
```

### Betriebsmodi

| Modus | Datenhaltung | Authentifizierung |
|---|---|---|
| **Web/Docker (NAS)** | SQLite via REST-API | **Synology-DSM-Login** + Session-Token (8h TTL) |
| **Electron** | JSON-Dateien via IPC | Microsoft MSAL (optional) |
| **Local-Dev** | localStorage / IndexedDB | keine |

Erkennung im Frontend: `window.__SERVER_MODE__` (von Express injiziert),
`window.electronAPI` (Electron-Preload).

### Die Oberflächen – ein Backend

| Anwendung | Einstieg | URL | Bundle |
|---|---|---|---|
| **Protokolltool** | `index.html` → `src/main.jsx` → `App.jsx` | `/` | `assets/index-*.js` |
| **Personalplanung** | `personalplanung.html` → `src/personalplanung/main.jsx` → `PersonalplanungApp.jsx` | `/personalplanung` | `assets/personalplanung-*.js` |
| **Gelände (Dashboard)** | `gelaende.html` → `src/gelaendeEntry.jsx` | `/gelaende?token=…` | `assets/gelaende-*.js` |
| **Prüfstation** | `pruefstation.html` → `src/pruefstation/main.jsx` → `PruefstationApp.jsx` | `/pruefstation` | `assets/pruefstation-*.js` |
| **Baustelle** (Handy) | `baustelle.html` → `src/baustelle/main.jsx` → `BaustelleApp.jsx` | `/baustelle` | `assets/baustelle-*.js` |

Die Personalplanung ist seit 2026-09-11 eine **eigenständige Oberfläche**
(eigene URL, eigene Kopfzeile, eigener Login-Titel, nur Admins), läuft aber
gegen **denselben Server und dieselbe SQLite-Datenbank**. Projektdaten sind
damit ohne Abgleich synchron – `useProjects` inkl. SSE wird geteilt. Sitzung
(`kp_session_token`) und Benutzer sind identisch; die Kachel im Protokolltool
verlinkt nur noch (`window.location.href = '/personalplanung'`).

- Vite baut alle Einstiege (`build.rollupOptions.input` in `vite.config.mjs`);
  ein Deploy, ein Container.
- Express: Route `/personalplanung` (und `.html`) liefert `personalplanung.html`
  mit injizierten Server-Variablen, ein Schrägstrich am Ende wird umgeleitet
  (relative Assets). Die Route steht vor `express.static` und vor dem
  SPA-Fallback.
- Live-Updates: `serverEvents.js` baut die SSE-Verbindung bei `kp-auth-changed`
  neu auf (Token in der URL). Ohne das blieb eine vor dem Login geöffnete
  Verbindung ohne Nutzerzuordnung – Projektereignisse kamen bis zum Neuladen
  nicht an (betraf auch das Protokolltool).
- Im Electron-/Local-Modus gibt es die Personalplanung nicht (sie braucht die
  Staff-API); die Kachel ist dort ausgeblendet.
- Für das Synology-Dashboard: eigenes Modul, Reverse-Proxy-Ziel
  `http://localhost:3000/personalplanung` (gleicher Container).

**Prüfstation (seit 2026-11-11, Arbeitstitel)** – Nachträge und Abschlagsrechnungen
prüfen. Gleiches Muster wie die Personalplanung (eigene URL, gleicher Server,
gleiche Projekte), aber für alle Angemeldeten mit Projektzugriff. Jeder Prüfvorgang
wird **individuell mit einem NAS-Ordner verknüpft** (Ordnerauswahl über die
File Station, `SYNOLOGY_FS_USER`/`SYNOLOGY_FS_PASS`, Service-Konto mit
**Schreibrecht**). Prüfdokumente liegen im Vorgangsordner, Anlagen (Einigungen,
E-Mail-Verläufe, Stellungnahmen) im Unterordner „Anlagen zur Prüfung". Stufe 2:
Prüfung mit Claude über die Skills `nachtragspruefung`/`rechnungspruefung`.
Details: `docs/PRUEFSTATION.md`, Server: `server/pruefstation.js`.

**Baustelle (seit 2026-11-25)** – die schlanke Oberfläche für das Handy:
Projekt wählen, Tagesbericht der Baudokumentation schreiben, fotografieren.
Mehr nicht. Sie deckt bewusst nicht das ganze Tool ab (§10, „Baustelle").
Entscheidend ist nicht die Maske, sondern die **eigene Schnittstelle**
`/api/baustelle/*` (`server/baustelle.js`) – eine Fassade mit acht Routen vor
denselben Daten. Prüflauf: `npm run pruefe:baustelle`.

---

## 2. Dateistruktur (Repository)

```
Domenicosgro/
├── Dockerfile                     # Zweistufig: Vite-Build → schlankes Express-Produktionsimage
├── docker-compose.yml             # NAS-Deployment (/data, /logs als Volumes + ENV-Block)
├── deploy-nas.ps1                 # Ein-Befehl-Deploy auf Synology via SSH (build→save→scp→swap)
├── deploy-nas.config.example.ps1  # Vorlage für NAS-Zugangsdaten (real: .config.ps1, nie committen)
├── start-local.ps1                # Windows-Start: baut Image, startet Container, setzt PUBLIC_URL
├── start-local.config.example.ps1 # Vorlage für lokale SMTP/Graph-Zugangsdaten
├── build-deploy.ps1               # Optionaler Deploy-Build
├── package.json                   # Frontend + Electron-Abhängigkeiten
├── index.html                     # PWA-Einstieg (manifest, sw.js, apple-touch-icon)
├── gelaende.html                  # Vite-Einstieg: einbettbare Gelände-Seite (Dashboard)
├── baustelle.html                 # Vite-Einstieg: schlanke Handy-Oberfläche (/baustelle)
├── vite.config.mjs                # erzeugt BUILD_ID → __BUILD_ID__ + dist/version.json
├── tailwind.config.mjs            # borderRadius: 0 (Flat Design)
├── postcss.config.mjs
│
├── public/
│   ├── logo.png                   # Dunkles (K)-Logo → Wasserzeichen, PWA-Icon, Favicon
│   ├── icon.png  · favicon.png
│   ├── manifest.json              # PWA-Manifest (display: standalone)
│   ├── baustelle.webmanifest      # PWA-Manifest der Baustellen-Oberfläche (start_url /baustelle)
│   ├── sw.js                      # Service Worker (network-first, Cache-Fallback)
│   ├── de.aff / de.dic            # Deutsche Wörterbücher für nspell
│
├── src/                           # Frontend (React)
│   ├── App.jsx                    # Routing über view-State (home|protocols|editor|…)
│   ├── main.jsx                   # React-Einstieg
│   ├── index.css                  # Design-System (Tailwind-Components + Print-CSS + Wasserzeichen)
│   ├── utils.js                   # Datenmodelle, Helper
│   ├── crypto.js                  # AES-GCM Verschlüsselung für Projektkontakte
│   ├── attachmentStore.js         # Anhang-Abstraktion: IndexedDB (Web) / userData (Electron)
│   ├── serverEvents.js            # SSE-Client für Live-Updates
│   ├── exportDocx.js              # Word-Export einzelne Protokolle
│   ├── exportParticipantsList.js  # Word-Export Beteiligtenliste (7 Spalten)
│   ├── spellcheck.worker.js       # nspell Deutsch (Web Worker)
│   ├── gelaendeEntry.jsx          # Einstieg der eingebetteten Gelände-Seite (/gelaende)
│   │
│   ├── gelaende/                  # Gelände-Darstellung (Muster des Komplizen-Dashboards)
│   │   ├── hex.js                 # Hex-Mathematik, Auto-Platzierung, BFS-Wegfindung
│   │   ├── layout.js              # Quartiere, Farbfamilien, Parzellen, Deko, Zielwaben
│   │   └── engine.js              # Three.js: Waben, Bauzustände, Figuren, Agenten, Kamera
│   │
│   ├── baustelle/                 # Handy-Oberfläche: Projektwahl, Tagesbericht, Mängel, Warteschlange
│   │   ├── main.jsx · api.js · warteschlange.js
│   │   └── BaustelleApp.jsx · BerichtForm.jsx · Maengel.jsx · speicher.js (Abschrift)
│   ├── planHelfer.js              # reine Plan-Auskünfte (ohne pdfjs – auch fürs Handy)
│   ├── planVorschau.js            # PDF → PNG im Browser, pdfjs wird nachgeladen
│   ├── maengelliste.js            # Mängelliste als Dokument (Anlage zur Abnahme)
│   ├── components/PlanAusAblage.jsx  # Plan aus dem NAS-Projektordner wählen
│   ├── components/OrdnerWaehlen.jsx  # Projektordner auf der NAS wählen
│   ├── xlsx.js                       # .xlsx schreiben (ZIP + OOXML, ohne Bibliothek)
│   ├── maengelExcel.js               # Mängelliste als Arbeitsblatt für die Firma
│   ├── planAusschnitt.js             # Ausschnitt/Übersicht aus dem Planbild (Canvas)
│   ├── planUpload.js                 # Plan anlegen + Datei + Seiten aufbereiten
│   ├── protokollPlan.js              # Stelle einer Maßnahme, Blätter, Marker
│   ├── useProtokollPlanbilder.js     # erzeugt die Planbilder für den Ausdruck
│   ├── components/PlaeneHochladen.jsx    # mehrere Pläne auf einmal
│   ├── components/MaengelImPlan.jsx      # Übersicht am Ende des Protokolls
│   ├── components/MangelanzeigeModal.jsx # Anzeige an die Firma, mit Ausschnitt
│   ├── druckSeiten.js             # Seitenumbruch von Hand: Fußzeile mit Logos und „Seite x von y“
│   ├── pdfText.js                 # Zeilenumbruch fürs PDF – ohne ihn malt Text über den Nachbarn
│   ├── fremdProtokollText.js      # aus Koordinaten wieder Zeilen und Spalten (ohne Importe, prüfbar)
│   ├── fremdLesen.js              # fremdes Protokoll aus PDF/Text lesen (pdfjs, nachgeladen)
│   ├── contactUsage.jsx           # wie oft ein Kontakt genutzt wird → Reihenfolge der Vorschläge
│   │
│   ├── components/
│   │   ├── ProjectsHome.jsx       # Startseite: Projektliste, Favoriten, PWA-Install, Import, Admin-Kachel
│   │   ├── ProjectAdminPanel.jsx  # Projekt-Admin-Panel (Co-Admins, Autoren, Freimelde-Links) – wiederverwendbar
│   │   ├── ProjectManager.jsx     # Kontaktverwaltung (Gewerk-Spalte, Sort, Drag & Drop, CSV)
│   │   ├── ProjectDashboard.jsx   # Projekt-Übersicht (Kacheln: Phasen, Kontakte, Notizen, Maßnahmen, Admin)
│   │   ├── ContactDatabase.jsx    # Projektübergreifende Kontaktdatenbank
│   │   ├── TileSidebar.jsx        # Schnellzugriff-Kacheln (Dokument-/URL-Links) im Editor
│   │   ├── BeteiligtenModal.jsx   # Projektbeteiligtenliste (Druck, Excel, Word)
│   │   ├── ProtocolList.jsx       # Protokollliste eines Projekts (+ updatedBy, Projekt-Export)
│   │   ├── ProtocolEditor.jsx     # Protokoll-Editor (Hauptkomponente)
│   │   ├── MeetingHeader.jsx      # Metadaten (Datum, Ort, Vorgänger, Projektlink)
│   │   ├── ParticipantsList.jsx   # Teilnehmerliste im Protokoll (ein-/ausblendbar)
│   │   ├── AgendaDraft.jsx        # Tagesordnungs-Entwurf (hierarchisch)
│   │   ├── AgendaEmailModal.jsx   # Agenda per E-Mail versenden
│   │   ├── AgendaItems.jsx        # Agenda-Punkte-Liste
│   │   ├── ProtocolItems.jsx      # Protokollpunkte (rich text, Drag & Drop, Anhänge)
│   │   ├── TerminePanel.jsx       # Termine aus dem Kalender → Protokoll vorbereiten (§16)
│   │   ├── MitschriftModal.jsx    # Transkript einlesen → Vorschlag für Protokollpunkte (§16)
│   │   ├── ActionItems.jsx        # Maßnahmen/Aufgaben-Liste (+ Freimeldung-Badge)
│   │   ├── PersonenFeld.jsx       # Zuständigkeit für mehrere Personen (Chips, ein Textfeld dahinter)
│   │   ├── kontaktQuellen.js      # Projektkontakte oder Kontaktdatenbank – Quellen für die Suche
│   │   ├── FreimeldungBadge.jsx   # Badge + Modal für Aufgaben-Freimeldungen (Server-Modus)
│   │   ├── MassnahmenDashboard.jsx# Projektübergreifende Maßnahmen + Aufgaben-E-Mail-Versand
│   │   ├── PersonalplanungView.jsx# Personalplanung (Wochenraster, Mitarbeiter, Teams, Gelände)
│   │   ├── PersonalplanungGelaende.jsx # Gelände-Ansicht: Karte + Liste + Wochenregler
│   │   ├── NotesSection.jsx       # Allgemeine Bemerkungen (rich text) im Protokoll
│   │   ├── NotesList.jsx          # Akten- und Telefonnotizen (projektbezogen)
│   │   ├── RichTextEditor.jsx     # Tiptap-Editor (Bold/Italic/Underline/Strike/Listen)
│   │   ├── SpellCheckTextarea.jsx # Textarea mit Rechtschreibprüfung
│   │   ├── GesamtprotokollModal.jsx # Gesamtprotokoll-Druck über Vorgänger-Kette
│   │   ├── ProtocolEmailModal.jsx # Protokoll als PDF-Anhang versenden
│   │   ├── LogoUpload.jsx         # Logo hochladen/löschen
│   │   ├── LoginScreen.jsx        # Login-Maske (Server-Modus, DSM-Login)
│   │   └── AdminPanel.jsx         # Benutzerverwaltung, Synology-Import, E-Mail-Status, Backups
│   │
│   └── hooks/
│       ├── useProtocols.js        # CRUD + syncProjectName + refetchProtocols
│       ├── useProjects.js         # CRUD Projekte + importProject + refetchProjects
│       ├── useNotes.js            # CRUD Aktennotizen
│       ├── useLogo.js             # Logo (localStorage / Electron)
│       ├── useSpellCheck.js       # Rechtschreibprüfung (Web Worker)
│       └── useUserSettings.js     # Benutzereinstellungen + Favoriten (Server-Modus)
│
├── server/                        # Backend (Express 5)
│   ├── index.js                   # REST-API, Auth, E-Mail, SSE, Scheduler, statische Auslieferung
│   ├── db.js                      # better-sqlite3 Setup + Migrationen (DB_PATH-aware)
│   ├── auth.js                    # Session-Token-Authentifizierung (opak, 8h TTL), Token-Generator
│   ├── synologyAuth.js            # Synology-DSM Web-API: Login + Admin-Gruppen-Check + User-Liste
│   ├── graph.js                   # Microsoft Graph: Zugangsdaten, Token, Anfrage (für Mail UND Kalender)
│   ├── mailer.js                  # E-Mail-Abstraktion: Microsoft Graph (OAuth2) + SMTP-Fallback
│   ├── attachments.js             # Anhang-Endpunkte (Datei-Upload/-Download im /data-Volume)
│   ├── gelaende.js                # Gelände-Daten je Kalenderwoche (Dashboard-Integration)
│   ├── fileStation.js             # Synology File Station (Service-Konto): list/download/upload/mkdir/delete
│   ├── pruefstation.js            # Prüfstation: Prüfvorgänge + verknüpfte NAS-Ordner (/api/pruefstation/*)
│   ├── bautagebuchFotos.js        # Baudokumentation: Originalfotos in den Projektordner
│   ├── baustelle.js               # Baustellen-Fassade: schmale Schnittstelle fürs Handy (/api/baustelle/*)
│   ├── maengel.js                 # Rückkanal: Mangel- und Notizaufgaben-Status folgen der Maßnahme
│   ├── planVorschau.js            # PDF-Seiten als PNG, damit Mängel auf dem Plan pinnbar sind
│   ├── assistent.js               # Assistent: Routen, Verlauf, SSE zum Browser (§15)
│   ├── kontext.js                 # Rückgriff: Systemkopf aus dem, was die Person sehen darf
│   ├── ki.js                      # Einzige Stelle, die das Dashboard kennt (Weg zur KI-Farm)
│   ├── termine.js                 # Kalender lesen, Mitschrift → Protokollpunkte (§16)
│   ├── handbuch.md                # Nutzerhandbuch – Laufzeitdatei, der Assistent liest sie
│   ├── pm2.config.js              # PM2-Konfiguration für direkten Linux-Betrieb (ohne Docker)
│   └── package.json               # Nur Server-Abhängigkeiten (kein Electron, kein Vite)
│
├── pruefungen/                    # Prüfskripte (nicht im Produktionsabbild)
│   └── pruefung-assistent.js      # 75 Prüfungen: Rechtegrenze, Rückgriff, Strom, Fehlerwege
│
├── scripts/                       # Prüfläufe, über npm run pruefe:* aufrufbar
│   ├── pruefe-marke.mjs           # kein harter Name des Betreibers im Code
│   ├── pruefe-fotoablage.js       # 30 Prüfungen der Fotoablage (ohne NAS)
│   ├── pruefe-baustelle.js        # 93 Prüfungen der Baustellen-Fassade (ohne NAS, ohne Browser)
│   ├── pruefe-offline.js          # 42 Prüfungen: Abschrift aufs Gerät, Planseiten, Fehlertext
│   ├── pruefe-anleitung.js        # 53 Prüfungen: „App aufs Handy", Druckblatt, Hinweis-Empfänger
│   ├── pruefe-notizimport.js     # 72 Prüfungen: Mitschrift/Fremdprotokoll in eine Notiz
│   ├── pruefe-zustaendige.js    # 107 Prüfungen: mehrere Zuständige mit je eigener Frist
│   ├── pruefe-excel.js          # 100 Prüfungen: die Excel-Mappe, mit fremdem Leser gegengelesen
│   ├── pruefe-logo.mjs          # 15 Prüfungen: Büro-Logo, Vorgabe und PDF-Einbettung
│   ├── logo-einbetten.mjs       # erzeugt src/assets/logoBuero.js aus dem PNG
│   ├── pruefe-lernen.js          # 124 Prüfungen: die mitgelieferten Anleitungen UND ihre
│   │                             #   Übereinstimmung mit dem Handbuch (= dem KI-Assistenten)
│   └── pruefe-maengel.js          # 37 Prüfungen des Rückkanals (Mängel und Notizaufgaben)
│
└── electron/                      # Desktop-Variante (optional)
    ├── main.js                    # Electron-Hauptprozess
    ├── preload.js                 # IPC-Bridge
    ├── msalAuth.js                # Microsoft-Login (MSAL)
    ├── graphClient.js             # Microsoft Graph API
    ├── icon.ico / icon.icns / icon.svg
    └── make_icons.py
```

---

## 3. Synology-Struktur (NAS-seitig)

### 3.1 Verzeichnislayout auf der NAS

Jede Dashboard-Anwendung bekommt **einen eigenen Ordner** unter `/volume1/docker/`.
Für das Protokolltool:

```
/volume1/docker/
└── komplizen-protokolle/                 # ← App-Wurzel (vom Deploy-Skript adressiert)
    ├── docker-compose.yml                # Container-Definition + ENV (Secrets nur hier, NICHT in Git)
    ├── data/                             # Persistentes Volume → Container /data
    │   ├── komplizen.db                  # SQLite-Hauptdatei
    │   ├── komplizen.db-shm              # SQLite Shared-Memory (WAL-Modus)
    │   ├── komplizen.db-wal              # SQLite Write-Ahead-Log (WAL-Modus)
    │   ├── attachments/                  # Datei-Anhänge der Protokollpunkte (binär)
    │   └── backups/                      # JSON-Backups (über AdminPanel erzeugt)
    └── logs/                             # Persistentes Volume → Container /logs
        └── access-YYYY-MM-DD.log         # Zugriffslog (tagesrotiert)
```

> **Datenmigration PC → NAS / NAS → NAS:** Container stoppen, kompletten
> `data/`-Ordner kopieren (`komplizen.db` **inkl.** `-shm`/`-wal` + `attachments/`),
> Container neu starten. Die WAL-Dateien gehören zwingend mit.

### 3.2 docker-compose.yml (auf der NAS)

```yaml
services:
  komplizen-protokolle:
    image: komplizen-protokolle:latest
    container_name: komplizen-protokolle
    restart: unless-stopped
    ports:
      - "3000:3000"                       # extern:intern – pro App eindeutiger Außenport wählen
    volumes:
      - /volume1/docker/komplizen-protokolle/data:/data
      - /volume1/docker/komplizen-protokolle/logs:/logs
    environment:
      PORT: "3000"
      HOST: "0.0.0.0"
      PUBLIC_URL: "http://192.168.178.250:3000"   # echte LAN-IP/Reverse-Proxy-URL
      DB_PATH: "/data"
      LOG_PATH: "/logs"
      # ── Synology-Anmeldung (gemeinsames Benutzerverzeichnis für alle Dashboard-Apps) ──
      SYNOLOGY_URL: "http://192.168.178.250:5000"  # DSM HTTP=5000, HTTPS=5001
      # SYNOLOGY_ADMIN_GROUP: "administrators"     # DSM-Gruppe → App-Admin
      # SYNOLOGY_ADMIN_USERS: ""                   # Fallback-Adminliste (Komma)
      # SYNOLOGY_USER_GROUPS: "users,Domain Users" # Gruppen für Benutzer-Import
      # ── E-Mail via Microsoft Graph (bevorzugt) – Secrets NUR hier, nie in Git ──
      GRAPH_TENANT_ID:     "…"
      GRAPH_CLIENT_ID:     "…"
      GRAPH_CLIENT_SECRET: "…"
      GRAPH_SENDER:        "Protokoll@ghbarchitekten.de"
      SMTP_FROM:           "Protokoll@ghbarchitekten.de"
      # ── SMTP-Fallback (nur ohne GRAPH_*; mit M365-Sicherheitsstandards gesperrt) ──
      # SMTP_HOST / SMTP_PORT / SMTP_SECURE / SMTP_USER / SMTP_PASS
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://localhost:3000/api/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 15s
```

> ⚠ **ENV-Änderung:** Container muss **gelöscht und neu erstellt** werden
> („Starten" allein übernimmt neue Variablen nicht).

### 3.3 Reverse-Proxy / Dashboard-Anbindung

Damit alle Apps unter **einer** Adresse erreichbar sind, läuft vor den Containern
der **Synology Reverse Proxy** (DSM → Anmeldeportal → Anwendungsportal → Reverse Proxy):

| Quelle (extern) | Ziel (intern) |
|---|---|
| `https://apps.example.de/protokolle` → | `http://localhost:3000` |
| `https://apps.example.de/<app-zwei>` → | `http://localhost:3001` |

Alternativ Subdomains (`protokolle.example.de` → `:3000`). Das Dashboard selbst
kann eine simple Landing-Page (eigener Container oder statische Seite) sein, die
auf die Einzel-Apps verlinkt und den `/api/health`-Status je App anzeigt.

### 3.4 Deployment-Skript `deploy-nas.ps1`

Ein-Befehl-Deploy, komplett passwortlos via SSH-Key:

```
[1/4] docker build  → komplizen-protokolle:latest
[2/4] docker save   → komplizen-protokolle-deploy.tar
[3/4] scp -O        → /tmp auf der NAS  (Synology hat KEIN SFTP-Subsystem → -O erzwingt klassisches SCP)
[4/4] ssh           → stop · rm · load · image prune · compose up -d · cleanup
```

**NAS-Voraussetzungen (einmalig):**
- Lokaler Benutzer `Deploy` in Gruppe `administrators`, SSH aktiviert
- SSH-Key hinterlegt (`ssh-copy-id`)
- Passwortloses sudo nur für docker:
  `/etc/sudoers.d/deploy-docker` → `Deploy ALL=(ALL) NOPASSWD: /usr/local/bin/docker`
- NAS-Werte (IP/User/Pfad) in `deploy-nas.config.ps1` (nicht in Git)

**Bereits gelöste Stolpersteine (Kommentare im Skript):**
- `scp -O` erzwingt klassisches SCP (kein SFTP auf Synology)
- Here-String per `-replace "\r\n","\n"` von CRLF auf LF (sonst stolpert bash)
- Remote-Befehle nutzen **vollen Pfad** `/usr/local/bin/docker` (non-interaktives
  SSH hat `/usr/local/bin` nicht im PATH → sonst greift NOPASSWD-Regel nicht)
- Skript ist **reines ASCII** (PowerShell 5.1 ANSI-Encoding verträgt keine Umlaute)
- Selbstheilung: fehlt `SYNOLOGY_URL` in der NAS-`docker-compose.yml`, fügt das
  Skript sie automatisch hinter `PUBLIC_URL` ein

### 3.5 Lokaler Test `start-local.ps1`

```powershell
.\start-local.ps1   # ermittelt Windows-LAN-IP, übergibt sie als PUBLIC_URL an den Container
```

> **Warum PUBLIC_URL?** `os.networkInterfaces()` im Container sieht nur die interne
> Bridge-IP (172.17.0.2), **nicht** die Windows-/NAS-LAN-IP. Einladungs-/Freimelde-Links
> brauchen aber die echte Adresse. `getAppUrl(req)` nutzt daher `PUBLIC_URL` vorrangig.

### 3.6 Dockerfile (zweistufig)

1. **Builder** (`node:20-alpine`): `npm ci` → `npm run build` (Vite → `dist/`).
   Build-Tools (`python3 make g++`) für das native `better-sqlite3`.
2. **Produktion** (`node:20-alpine`): nur `server/package.json`-Deps (`--omit=dev`),
   `better-sqlite3` kompiliert, Build-Tools danach entfernt; `server/` + `dist/`
   kopiert; `/data` + `/logs` angelegt; `HEALTHCHECK` auf `/api/health`.

---

## 4. Datenmodelle (utils.js + DB)

### 4.1 SQLite-Tabellen (server/db.js)

| Tabelle | Zweck |
|---|---|
| `protocols` | Protokolle (JSON-Dokument je Zeile, versioniert) |
| `projects` | Projekte inkl. Kontakte/Zugriffsrechte (JSON) |
| `notes` | Akten- und Telefonnotizen |
| `notebooks` | Projekt-Notizbuch (Hauptthemen + Notizen, je Projekt eine Zeile) |
| `users` | Benutzer (bcrypt-Hash, Rolle, E-Mail, Anzeigename, Settings) |
| `sessions` | Opake Session-Token, 8h TTL |
| `reset_requests` | Passwort-Zurücksetzen-Anfragen |
| `deletion_requests` | Projekt-Löschanfragen (Admin-Freigabe per Link) |
| `release_tokens` | Login-freie Freimelde-Links je Verantwortlicher + Projekt |
| `pruef_vorgaenge` | Prüfstation: Prüfvorgänge (Ordnerverknüpfung, Datei-Metadaten, Hinweise) |
| `app_state` | Key-Value-Speicher (z.B. Scheduler-Zeitstempel) |
| `store` | Generischer Key-Value-Store (Logo etc.) |
| `chats` | Unterhaltungen mit dem Assistenten (je Benutzer) |
| `chat_messages` | deren Nachrichten inkl. Knoten, Dauer und Fundstellen (`ON DELETE CASCADE`) |

Persistenz im WAL-Modus; `makeStore()` kapselt CRUD + optimistische Versionierung.

### 4.2 Projekt
```js
{
  id, name, contacts: [...],
  passwordHash,                   // Legacy: SHA-256 (vor Verschlüsselung)
  isEncrypted, encryptedContacts, // AES-GCM
  cryptoSalt, cryptoIv,           // PBKDF2-Salt + AES-IV
  projectAdminUser,               // Ersteller (Projekt-Admin, unveränderlich)
  projectAdmins: [...],           // benannte Co-Admins
  isAccessControlled,             // true → nur allowedUsers + Admins
  allowedUsers: [...],            // freigegebene Autoren
  hoaiServices: [...],            // HOAI-Leistungsbilder (optional)
  linkedFolders: [...],           // verknüpfte Synology-Freigabe-Links
  fsPath,                         // NAS-Projektordner (absolut), Dateiablage
  fsFotoPath,                     // Fotoordner der Baudokumentation, RELATIV zu fsPath
  tiles: [...],                   // Schnellzugriff-Kacheln (Editor-Sidebar)
  logo,                           // Büro-/Eigen-Logo (base64) – Fallback auf globales Logo
  clientLogo,                     // Auftraggeber-Logo (base64)
  createdAt, updatedAt
}
```

> **Logos pro Projekt:** Büro- und Auftraggeber-Logo werden im **Projekt-Dashboard**
> (Kachel „Logos") gesetzt – nicht mehr im Protokoll. Auflösung: `project.logo ||`
> globales Logo (`useLogo`); `project.clientLogo` erscheint zusätzlich daneben.
> Beide Logos durchlaufen alle Ausgaben: Protokoll-Kopf, Druck, PDF
> (`protocolPdf.js`/`notePdf.js`), Word-Export (`exportDocx.js`), Gesamtprotokoll
> und Notiz-Druck/-PDF. Signaturen erhielten dafür ein zusätzliches
> `clientLogoDataUrl`-Argument.

### 4.3 Kontakt
```js
{ id, name, company, gewerk, role, email, phone }
```

### 4.4 Protokoll
```js
{
  id, meetingType, projectName, projectId, phase ('planung'|'bau'|null),
  date, time, location, nextMeeting, nextMeetingTime,
  preparedBy, notes,
  predecessorId, itemCarriedFrom, isClosed, closedAt,
  updatedBy,                      // Anzeigename letzter Bearbeiter (Server-Modus)
  participants: [...],
  agenda: [...],                  // Tagesordnungs-Entwurf
  agendaSentAt, agendaGreeting,
  agendaItems: [...],             // Protokollpunkte
  actionItems: [...],
  createdAt, updatedAt
}
```

### 4.5 Protokollpunkt (agendaItem)
```js
{
  id, no, topic, discussion, result, level (1|2|3),
  status ('offen'|'erledigt'),
  assignedTo, carriedGray, carriedFromId,
  linkedFromAgendaId,             // Link auf Agenda-Entwurfspunkt
  createdAt, attachment: { name, mimeType, size, id }   // nur id wird gespeichert
}
```
Anhänge liegen **nicht** im Protokoll-Objekt: Web → IndexedDB `bb_attachments_v1`,
Electron → `userData/attachments/{id}`, **Server → `/data/attachments/{id}`**.
Abstraktion: `src/attachmentStore.js`.

### 4.6 Maßnahme (actionItem)
```js
{
  id, no, description, responsible, deadline,
  status ('offen'|'in_arbeit'|'erledigt'|'verschoben'),
  priority ('hoch'|'mittel'|'niedrig'),
  remarks, carriedFromId, completedAt, protocolItemId,
  releaseRequest,                 // aktuelle Freimeldung (Begründung, Anhänge, Zeit)
  releaseHistory: [...]           // Verlauf: angefordert/genehmigt/abgelehnt
}
```

---

## 5. REST-API (server/index.js)

> Alle `/api/*`-Routen sind rate-limitiert; Schreiboperationen zusätzlich über
> `writeLimiter`. Auth via `Authorization: Bearer <token>` oder `X-API-Key`.

**System / Auth**
```
GET  /api/health                          Statuscheck (Dashboard/Reverse-Proxy/Healthcheck)
GET  /api/version                          BUILD_ID (Auto-Update-Banner)
POST /api/auth/login                        DSM-Login → Session-Token
POST /api/auth/logout
GET  /api/auth/me                           aktueller Benutzer
POST /api/auth/reset-request                Passwort-Reset anfragen
```

**Projekte / Protokolle / Notizen**
```
GET/POST/PATCH/DELETE  /api/projects[/:id]
GET                    /api/projects/:id/access            Zugriffs-/Admin-Konfiguration
PATCH                  /api/projects/:id/access            isAccessControlled, allowedUsers, projectAdmins
POST                   /api/projects/:id/request-delete    Löschanfrage (Admin-Freigabe nötig)
GET/POST/PATCH/DELETE  /api/protocols[/:id]
GET/POST/PATCH/DELETE  /api/notes[/:id]
POST                   /api/protocols/:id/send-email       Protokoll als PDF
POST                   /api/notes/:id/send-email
GET/PUT                /api/notebooks/:projectId           Projekt-Notizbuch (Hauptthemen + Notizen)
GET/POST/DELETE        /api/note-templates[/:id]           eigene Notizvorlagen des Büros
POST                   /api/notebooks/:projectId/send-email
```

**Maßnahmen / Freimeldung (login-freie Magic-Links)**
```
POST /api/actions/send-email                          Aufgaben-E-Mail je Verantwortlicher
                                                      → erzeugt/holt Freimelde-Link
                                                      → Bestätigungs-E-Mail an Projektadmin(s)
POST /api/actions/release-link                         Token holen/erzeugen
GET  /api/freimeldung/:token                           offene Aufgaben (JSON, ohne Login)
POST /api/freimeldung/:token                           Freimeldung absenden (Begründung + Anhänge)
GET  /freimeldung/:token                               eigenständige HTML-Seite (KOMPLIZEN, Arial, kein Login)
POST /api/actions/:protocolId/:actionId/approve        Freimeldung genehmigen (Admin)
POST /api/actions/:protocolId/:actionId/reject         ablehnen + Notiz
GET  /api/projects/:id/release-tokens                  aktive Links (Manager)
POST /api/projects/:id/release-tokens/:token/revoke    Link widerrufen
```

**Personalplanung / Gelände (Dashboard-Integration)**
```
GET  /api/staff  ·  /api/staff-plan/:week  ·  /api/staff-plan-settings
GET  /api/gelaende/personalplanung/:week          Gelände-Daten (angemeldet)
GET  /api/gelaende/public/:token/:week            dieselben Daten, login-frei
GET  /api/gelaende/public/:token/agents           Kurzmeldungen für meta.agent_says
GET  /gelaende?token=…&week=…                     einbettbare Vollbildseite (iframe)
```
> Token = veröffentlichter Team-Link der Personalplanung. Einbettung nur, wenn
> `EMBED_FRAME_ANCESTORS` das Dashboard nennt (sonst `frame-ancestors 'self'`).
> Details: `docs/DASHBOARD-INTEGRATION-PERSONALPLANUNG.md`.

**Anhänge / Live-Updates**
```
GET/POST/DELETE  /api/attachments[/:id]      base64 ↔ /data/attachments/{id}
GET              /api/events                  Server-Sent Events (protocol/project/note)
```

**Admin (Rolle `admin`)**
```
GET   /api/users  ·  /api/auth/users[/:username]            Benutzerverwaltung
PUT   /api/auth/users/:username/{email,role,password,password-note,settings}
POST  /api/auth/users/:username/{invite,password}
GET   /api/admin/synology-status                            DSM-Verbindung
POST  /api/admin/synology-list  ·  /api/admin/synology-bulk-invite   Benutzer-Import aus DSM
GET   /api/admin/smtp-status  ·  POST /api/admin/smtp-test          E-Mail-Status/Test
POST  /api/admin/backup  ·  /api/admin/restore                       JSON-Backups
GET   /api/admin/backups[/:filename]
GET   /api/admin/sessions  ·  DELETE /api/admin/sessions/:username
GET   /api/admin/deletion-requests  ·  POST …/:id/{approve,reject}
POST  /api/admin/release-report-test                        wöchentlichen Report manuell auslösen
```

**Assistent** (`server/assistent.js`, siehe §15)
```
GET    /api/assistent/status                 ist eine KI da, wie viele Projekte freigegeben
GET    /api/assistent/chats                  eigene Unterhaltungen
POST   /api/assistent/chats                  neue Unterhaltung  {projektId?}
GET    /api/assistent/chats/:id              Unterhaltung mit Nachrichten
POST   /api/assistent/chats/:id/titel        umbenennen
DELETE /api/assistent/chats/:id              löschen (Nachrichten per CASCADE)
POST   /api/assistent/chats/:id/fragen       fragen → SSE: quellen, text…, fertig | fehler
```
Fremde Unterhaltungen ergeben **404, nicht 403** – ein 403 würde bestätigen,
dass es sie gibt. Ein Dienstschlüssel (`X-API-Key` → `__apikey__`) bekommt hier
**403**: Er gehört zu keinem Menschen und sieht in `canAccessProject` jedes
Projekt; ein Assistent darauf hätte keine Rechtegrenze.

**Baustelle** (`server/baustelle.js`, siehe §10 „Baustelle")
```
GET   /api/baustelle/projekte                      eigene Projekte, schmal
GET   /api/baustelle/projekte/:id/berichte?tage=   Berichte im Fenster, als Fließtext
POST  /api/baustelle/projekte/:id/berichte         anlegen  {clientId, …}
PATCH …/berichte/:entryId                          nur eigene, frische, unformatierte
POST  …/berichte/:entryId/fotos                    Original (Rohdaten) → Projektordner
POST  /api/baustelle/projekte/:id/anhang           kleine Fassung  {id, data}
GET   …/anhang/:anhangId                           nur Bilder an Berichten dieses Projekts
GET   /api/baustelle/projekte/:id/wetter           wie im Büro
GET   /api/baustelle/projekte/:id/maengel          offene Mängel + frisch geschlossene
POST  /api/baustelle/projekte/:id/maengel          erfassen  {clientId, …, position}
PATCH …/maengel/:mangelId                          eigene: alles · fremde: Zustand + Fotos
GET   /api/baustelle/projekte/:id/plaene           Planliste, schmal
GET   …/plaene/:planId/bild?seite=                 Vorschaubild der Seite (kein PDF)
```
Diese **dreizehn** Routen sind die gesamte Fläche der Handy-Oberfläche. Wer
hier etwas hinzufügt, vergrößert genau das, was eines Tages nach außen gehen
könnte — also mit Absicht, nicht aus Bequemlichkeit. Der Prüflauf
`npm run pruefe:baustelle` hat dafür einen eigenen Abschnitt („die Fassade hat
keine weiteren Routen"): Löschen und die Plandatei selbst gehören nicht dazu.

**Planvorschau** (`server/planVorschau.js`)
```
POST /api/projects/:id/plans/:planId/vorschau?seite=&seiten=   PNG-Rohdaten
GET  /api/projects/:id/plans/:planId/vorschau?seite=           PNG (auch ?token=)
```

**Statische Auslieferung**
```
GET  /manifest.json  ·  /baustelle.webmanifest   mit dem Namen des Betreibers
GET  /personalplanung  ·  /pruefstation  ·  /baustelle   eigene Oberflächen
GET  /shortcut         Desktop-Verknüpfung (.url)
GET  /{*path}          SPA-Fallback → dist/index.html
```

---

## 6. Authentifizierung – Synology-DSM (server/synologyAuth.js)

**Aktiv, sobald `SYNOLOGY_URL` gesetzt ist** – das gemeinsame Benutzerverzeichnis
für alle Dashboard-Apps.

- **Login** (`synologyAuth`): `SYNO.API.Auth` (login → ggf. Admin-Gruppen-Check
  via `SYNO.Core.Group/member_list` → logout). Rückgabe `{ isAdmin, displayName }`.
  - App-Admin = Mitglied von `SYNOLOGY_ADMIN_GROUP` (Standard `administrators`)
    **oder** in `SYNOLOGY_ADMIN_USERS` gelistet.
- **Benutzer-Import** (`listSynologyUsers`, Admin-Zugangsdaten): kombiniert lokale
  DSM-Benutzer (`SYNO.Core.User` inkl. `email`/`fullname`) **und** Gruppenmitglieder
  (`SYNOLOGY_USER_GROUPS`, Standard `users,Domain Users` → auch LDAP/Domäne).
  System-/Dienstkonten (`guest`, `admin`) werden gefiltert.
- DSM-Ports: **5000 (HTTP)**, **5001 (HTTPS)**.

> Beim ersten erfolgreichen DSM-Login wird lokal ein Benutzersatz angelegt;
> Sessions sind opake Token mit 8h TTL (`server/auth.js`), überleben Container-Neustart.

---

## 7. E-Mail-Versand (server/mailer.js + index.js)

> Einrichtung, Anbindung weiterer Server (Planserver) und Fehlerbilder:
> siehe **[MAILSERVER.md](MAILSERVER.md)**.

Zwei Wege, gekapselt (`mailerStatus`, `verifyMailer`, `sendMail`):

1. **Microsoft Graph (OAuth2, bevorzugt)** – aktiv, sobald `GRAPH_TENANT_ID`,
   `GRAPH_CLIENT_ID`, `GRAPH_CLIENT_SECRET`, `GRAPH_SENDER` gesetzt sind.
   Client-Credentials-Flow → Token gecacht → `POST /v1.0/users/{sender}/sendMail`.
   **Kein Passwort, keine MFA** → funktioniert trotz M365-Sicherheitsstandards.
2. **SMTP (nodemailer, Fallback)** – nur ohne `GRAPH_*` und mit `SMTP_HOST`.
   ⚠ Mit aktiven Sicherheitsstandards gesperrt (Basic-Auth deaktiviert).

**Branding aller System-E-Mails/öffentlichen Seiten: `KOMPLIZEN`, Schriftart Arial.**
Die App-Oberfläche bleibt „Komplizen" (neue CI noch nicht offiziell).

- App-/Link-Adressen via `getAppUrl(req)` → `PUBLIC_URL` oder Request-Host.
- Aufgaben-E-Mail: **From** = zentrale Adresse, **Reply-To** = E-Mail des
  eingeloggten Nutzers, Anzeigename `"… (KOMPLIZEN)"`; enthält Freimelde-Button und
  löst eine **Bestätigungs-E-Mail an alle Projektadministratoren** aus.

**Microsoft-Graph-Einrichtung (einmalig, Admin):** Entra → App-Registrierung →
Client-Secret → API-Berechtigungen `Mail.Send` **und** `Mail.ReadWrite` (beide
Anwendung) + Admin-Zustimmung → Werte in `docker-compose.yml`, Container neu
erstellen, Test über AdminPanel.
`Mail.ReadWrite` ist seit dem Versand großer Anhänge nötig (Baudokumentation
mit Fotos, Protokolle mit Bildanlagen): Anhänge über 3 MB gehen nicht mehr
über `sendMail`, sondern über Entwurf + Upload-Session – das läuft über die
Postfach-API. Fehlt die Berechtigung, meldet Graph 403 „Access is denied";
die App nennt dann im Fehlertext die fehlende Berechtigung.

---

## 8. PWA (Progressive Web App)

- `public/manifest.json` (display: standalone), `public/sw.js` (network-first),
  `index.html` registriert SW + `apple-touch-icon`.
- Zweites Manifest `public/baustelle.webmanifest` (`start_url: /baustelle`):
  die Baustellen-Oberfläche liegt als **eigene** App auf dem Home-Bildschirm,
  neben dem Protokolltool. Beide Manifeste liefert der Server aus und setzt den
  Namen des Betreibers ein (sonst heißt die App auf jedem fremden Handy nach
  uns); `sw.js` ist für beide dasselbe.
- Install-Prompt in `ProjectsHome.jsx` via `beforeinstallprompt`.
- **Edge:** Installation auch ohne HTTPS (LAN). **Chrome:** braucht HTTPS/`localhost`
  (oder Flag `chrome://flags/#unsafely-treat-insecure-origin-as-secure`).
- **Auto-Update:** `vite.config.mjs` backt `__BUILD_ID__` ein **und** liefert
  `dist/version.json`. `App.jsx` pollt (60 s + Tab-Fokus); bei Abweichung erscheint
  der `WebUpdateBanner` „Neue Version verfügbar". DB im `/data`-Volume überlebt den
  Container-Tausch, Sessions überleben den Neustart → einfaches Neuladen genügt.

---

## 9. Design-System

**Flat Design:** `borderRadius: 0` (theme-Ebene), keine Schatten
(`.card` → `border border-gray-200`), Body `bg-gray-100`.

**Wasserzeichen (index.css):** fixiertes `body::after` mit `logo.png`,
`opacity: 0.12`, sky-blau gefiltert, im Druck ausgeblendet.

**Komponenten-Klassen:** `.btn-primary` (brand-600), `.btn-secondary`,
`.btn-ghost`, `.btn-danger`, `.input`, `.select`, `.card`, `.badge-{blue|green|yellow|red|gray}`.
**Farben:** `brand` (Blautöne), `night`, `sky`, `concrete`, `light`.

### Name und Marke des Betreibers — nie hart eintragen

`server/betreiber.js` (Server) und `src/brand.js` (Oberfläche) halten alles,
was beim Wechsel auf ein anderes Büro anders ist: Name der Anwendung, Kürzel
des Betreibers, Büroname für den Assistenten, Logodatei und die vier Farben
der System-E-Mails. Alles kommt aus Umgebungsvariablen, Voreinstellung ist
Komplizen — ohne gesetzte Variablen ändert sich nichts.

```
Server       const betreiber = require('./betreiber')
             MARKE = betreiber.name        in jeder System-Mail
             FARBE = betreiber.colors      Kopfband, Hintergrund
Oberfläche   import brand from '../brand'
             brand.appName                 Fenstertitel, Anmeldung, Kopfzeile
             brand.name                    Grusszeile unter Mail-Entwürfen
```

Den Weg dazwischen geht `sendHtml`: Es ersetzt beim Ausliefern den `<title>`
und speist `window.__BRAND__` ein. Ohne Server (lokal, Electron) greifen die
Vorgaben in `src/brand.js`.

> **Regel:** Kein harter Name des Betreibers im Code – weder „KOMPLIZEN" noch
> der alte „KOMPLIZEN", den es bis November 2026 gab. Wer einen
> Namen hart einträgt, macht die Anwendung für jedes andere Büro unbrauchbar —
> und findet ihn beim nächsten Mal nicht wieder. Die Probe dafür:
>
> ```
> npm run pruefe:marke
> ```
>
> Sie meldet jede Zeile, die den Namen hart enthält, und gibt 1 zurück.
> Kommentare sind ausgenommen – die erscheinen nirgends. Ausgenommen sind
> auch sechs technische Kennungen, an denen Datenbestand und
> Schnittstellen hängen: der Dateiname der Datenbank (`komplizen.db` –
> Umbenennen legt eine neue, leere an), die Kennung Richtung Dashboard,
> der Sitzungsname der DSM-Anmeldung, der Prozessname. Sie stehen mit
> Begründung in `scripts/pruefe-marke.mjs`. Wer eine weitere Ausnahme
> braucht, trägt sie dort ein – mit Begründung, nicht stillschweigend.
>
> Ein reines `grep` reicht nicht: es übersieht Kleinschreibung oder meldet
> mit `-i` die begründeten Kennungen mit – und eine Probe mit Fehlalarm
> wird beim dritten Mal ignoriert.

---

## 10. Wichtige Muster & Logik

### Daten-Refresh ohne Navigationsverlust
Hooks exportieren `refetch*`; `App.handleRefresh` kombiniert sie und reicht
`onRefresh` weiter. **Niemals `window.location.reload()`** in Komponenten – das
setzt den view-State zurück.

### Server-Modus: Daten-Race beim Start (gelöst)
`handleLogin` **und** der erfolgreiche `/api/auth/me`-Pfad rufen `handleRefresh()` →
Daten werden mit gültigem Token frisch geladen (sonst 401 beim ersten Fetch).

### Live-Updates via SSE
`src/serverEvents.js` abonniert `/api/events`; Hooks aktualisieren gezielt
einzelne Einträge ohne Komplett-Reload.

### Projekt-Admin-Konzept (mehrstufig)
- `projectAdminUser` (Ersteller, unveränderlich) + `projectAdmins[]` (Co-Admins).
- Server-Helfer `isProjectAdmin(project, username)` prüft beide; davon abgeleitet
  `canAccessProject`, `isProjectManager`, `canManageRelease`.
- **Admin-Kachel** an zwei Stellen: Startseite (`ProjectsHome`, übergreifend) und
  im jeweiligen Projekt (`ProjectDashboard`). Öffnet das wiederverwendbare
  `ProjectAdminPanel.jsx` (Co-Admins, Autoren, Freimelde-Links + Widerruf).
- Sichtbar nur für System-Admins und Projekt-Admins.

### Freimeldung (Aufgaben-Sign-off)
- Login-freier Magic-Link je Verantwortlicher + Projekt (`release_tokens`).
- Daten direkt am `actionItem` (`releaseRequest`, `releaseHistory`).
- Badge + Modal in `ActionItems`/`MassnahmenDashboard`; Genehmigung durch
  Projekt-/System-Admins mit SSE-Live-Update.
- Wöchentlicher Report (Freitags 15:00) genehmigter Freimeldungen an die
  Besprechungsteilnehmer; Scheduler via `setInterval` + Minutencheck, Dedup über
  `app_state.weekly_report_last_run`.

### Aufgaben-E-Mail: automatische Empfänger-Adresse
`MassnahmenDashboard` füllt die E-Mail aus Projektkontakten vor; Zuständige werden
als `"Name (Firma)"` gespeichert → Lookup schneidet das `"(Firma)"`-Suffix ab und
prüft zusätzlich das Vollformat, Fallback über Protokoll-Teilnehmer.

### Teilnehmer-Panel ein-/ausblendbar
`ProtocolEditor` hat einen Toggle (Persistenz in `localStorage`,
`kp_show_participants`).

### Baudokumentation: Originalfotos im Projektordner
Zwei Fassungen je Foto. Im Bericht steht die verkleinerte (`photoUtils.js`,
1200 px / 120 KB – sonst sprengt der Fotoanhang die 3-MB-Grenze des
Mailversands), das **Original** geht in den Projektordner auf der NAS.

- **Ablageort:** `{project.fsPath}/{project.fsFotoPath}/JJJJ-MM-TT/` mit
  Dateiname `2026-11-21 Foto 03 Bildunterschrift.jpg`. Die Nummer ist die
  Stelle des Fotos **im Bericht** – damit ist PDF ↔ Datei eindeutig.
  Ein vorhandener Tagesordner wird wiederverwendet, auch mit Zusatz im Namen
  („2026-11-21 Spatenstich").
- **`fsFotoPath` wird nie geraten.** Der Ordner heißt in allen Projekten
  „… Baustellenfotos_Bautagebuch" unter `02 Planung/02 LP 8`, aber die
  vorangestellte Nummer wechselt (01–04). `GET …/bautagebuch/fotoordner`
  sucht bis zur 3. Ebene (max. 40 List-Aufrufe), der Mensch bestätigt im
  `FotoOrdnerDialog`; hinterlegt wird über die Projektdaten wie `fsPath`.
- **Rohdaten-Upload**, nicht base64 in JSON: `POST …/bautagebuch/:entryId/fotos`
  mit `express.raw`, Query `fotoId`+`name`. Datum, Nummer und Bildunterschrift
  kommen aus dem Bericht, nicht vom Client – die Ablage kann nicht abweichen.
- **Warteschlange** `src/fotoOriginale.js` (IndexedDB, Blob statt base64).
  Das Speichern wartet nicht auf den Upload; Durchlauf nach dem Speichern,
  beim Öffnen, bei `online` und von Hand. Ein Schloss je Projekt verhindert
  Doppeldateien; der Server meldet ein bereits abgelegtes Foto mit
  `{ bereits: true }` statt es zweimal zu schreiben.
- Ergebnis steht am Foto im Bericht (`fsPath`, `fsStatus`, `originalSize`),
  geschrieben vom **Server**. Bei Versionskonflikt bleibt die Datei liegen und
  nur der Vermerk fehlt (Log `BTB_FOTO_VERMERK`) – nie ein zweiter Upload.
- Server: `server/bautagebuchFotos.js`. Testlauf ohne NAS:
  `npm run pruefe:fotoablage` (30 Prüfungen – Ordnersuche, Tagesordner,
  Dateiname, Vermerk, Doppelsendung, Pfadausbruch).

### Baustelle: die schmale Fläche für das Handy
`/baustelle` (`src/baustelle/`) und `/api/baustelle/*` (`server/baustelle.js`).

**Warum eine eigene Fassade und nicht nur eine schlanke Maske.** Die Maske
spart Ladezeit (271 kB statt 5,4 MB), aber nichts an Zugriff: wer angemeldet
ist, holt sich mit `curl` über die alten Routen das Protokollarchiv. Die
Fassade ist der Teil, der eines Tages nach außen gelegt werden kann, ohne die
übrigen rund 125 Routen mitzunehmen. Dasselbe Muster wie
`server/stammdaten.js`. **Der Port ist nicht offen – das bleibt eine eigene
Entscheidung** (Weg C in `FEATURE-KONZEPT-Fotos-Baudokumentation.md`).

Die Routen, mehr gibt es nicht:

| Route | Was sie tut |
|---|---|
| `GET /projekte` | eigene, nicht archivierte Projekte: Name, Nummer, Ort, `fotoordner`, letzter Bericht. **Kein** Bauherr, keine Kontakte, kein Vertrag, kein Team |
| `GET /projekte/:id/berichte?tage=14` | Berichte im Fenster (max. 60 Tage), als **Fließtext** statt HTML. Behinderungen/Abnahmen gehen nicht mit hinaus |
| `POST /projekte/:id/berichte` | Bericht anlegen, `source: 'baustelle'` |
| `PATCH …/berichte/:entryId` | nur eigene, nur bis 30 Tage, nur unformatierte (`nurBuero`: `fremd`/`alt`/`formatiert`) |
| `POST …/berichte/:entryId/fotos` | Original – derselbe Griff wie im Büro (`deps.fotoPfade` in `bautagebuchFotos.js`) |
| `POST/GET …/anhang[/:id]` | kleine Fassung; Lesen nur für Bilder, die an einem Bericht **dieses** Projekts hängen |
| `GET …/wetter` | derselbe `wetterHandler` wie im Büro |

Worauf es beim Schreiben ankommt:

- **Feld-Weißliste.** Was das Handy nicht kennt (`obstructions`, `inspections`,
  `inspectedBy`), bleibt beim `PATCH` unberührt. Eine schlanke Oberfläche darf
  nie leeren, was sie nicht anzeigt.
- **Fotos werden gemischt, nicht ersetzt.** Der Ablagevermerk des Originals
  (`fsPath`) bleibt stehen, auch wenn das Handy eine ältere Liste schickt.
- **Fließtext → Absätze** wie der Rechteditor sie ablegt (`zuHtml`), damit
  Ausdruck, PDF und `workDone` unverändert weiterlaufen. Tiptap wird **nicht**
  mitgebaut; ein im Büro formatierter Bericht ist auf dem Handy gesperrt,
  statt die Formatierung still zu verlieren.
- **Wetter nur die vier bekannten Werte** (`sonnig`/`bewoelkt`/`regen`/
  `schnee`), sonst steht im Ausdruck ein Wort, das er nicht kennt.
- **`clientId` je Bericht.** Bricht die Verbindung ab, nachdem der Server
  angelegt hat, bekommt der zweite Versuch denselben Bericht (200 statt 201).

Im Browser: gespeichert wird **immer** in die Warteschlange
(`src/baustelle/warteschlange.js`, IndexedDB `kp_baustelle_v1`), gesendet wird,
sobald es geht – ein Weg mit und ohne Netz. Zwei Speicher: Bericht + kleine
Fassungen in `berichte`, Rohdaten je Foto in `originale` (sonst würde bei jedem
Tippen ein Satz von 100 MB neu geschrieben). Nach dem Senden wandern die
Originale in `src/fotoOriginale.js` – die kennt den Bericht erst, wenn er eine
Kennung hat.

Testlauf ohne NAS und Browser: `npm run pruefe:baustelle` (93 Prüfungen –
Datensparsamkeit von Projekt- und Planliste, Fenster, Sperrgründe,
Feld-Weißliste, Fotomischung, Doppelsendung, Anhanggrenzen, Projektgrenze,
Mängelrechte, Pin-Grenzen, „keine weiteren Routen").

### Hinweis aus der Lernumgebung (16.12.2026)
Knopf **„Hinweis verschicken"** an jedem Eintrag der Lernplattform (nur
Administratoren). Route `POST /api/learning-videos/:id/hinweis`,
Empfängerauswahl in `server/lernHinweis.js`.

Kein Zugang, keine Freischaltung, kein Fortschritt: eine Nachricht, dass es
dieses Thema gibt. Empfänger sind die Leute mit einem Konto – nur die können
den Link überhaupt öffnen.

**Der Browser schickt Benutzernamen, keine Adressen.** Die Adresse holt der
Server aus der Benutzerverwaltung. Säße sie im Aufruf, könnte ein
manipulierter Aufruf jede beliebige Adresse anschreiben lassen – mit dem
Postfach des Hauses als Absender. Deshalb steht die Auswahl in einem eigenen
Modul und wird geprüft.

Wer keine Adresse hinterlegt hat, wird **genannt** statt stillschweigend
weggelassen. Sonst glaubt der Absender, alle hätten den Hinweis.

Titel und Beschreibung mitgelieferter Anleitungen kommen vom Client: sie
stehen in `src/lernInhalte.js` und damit **nicht im Server-Image** (das
enthält nur `server/` und `dist/`). Bei hochgeladenen Videos gewinnt der
Datensatz – was in der Datenbank steht, ist stärker als was der Browser
schickt.

Der Link in der Mail endet auf `#lernen`; `App.jsx` öffnet damit direkt die
Lernplattform und räumt den Anker wieder weg (sonst springt ein Neuladen
erneut dorthin).

### Anleitung „App aufs Handy" (16.12.2026)
`src/handyAnleitung.js` (Schritte + Blatt), `src/components/HandyAnleitung.jsx`
(bewegte Darstellung), Prüflauf `npm run pruefe:anleitung` (53 Prüfungen).
Erreichbar an zwei Stellen: „Handy-App" auf der Startseite → „Schritt für
Schritt zeigen", und als **mitgelieferte Anleitung in der Lernplattform**
(`src/lernInhalte.js`), dort als Vorauswahl ganz oben.

**Mitgeliefert heißt: kein Datensatz.** Die Lernplattform hält sonst
hochgeladene Videos. Anleitungen gehören zum Programm, werden mit ihm geändert
und lassen sich nicht bearbeiten oder löschen. Ihre Kennung trägt die Vorsilbe
`anleitung:`, damit sie nie mit der eines Videos zusammenfällt. Ein Video
würde hier still veralten – es sieht noch richtig aus, wenn der Knopf längst
woanders sitzt.

Der Inhalt liegt in `AnleitungInhalt`, die Dialoghülle in `HandyAnleitung`:
dieselbe Darstellung im Dialog und in der Lernplattform, ohne Zweitfassung.

**Die Schritte stehen als Daten, nicht in der Oberfläche.** Dieselbe Folge
treibt die bewegte Darstellung im Tool UND das Blatt zum Ausdrucken. Zwei
Fassungen desselben Weges, die auseinanderlaufen, wären schlimmer als gar
keine Anleitung – der Prüflauf vergleicht beide.

**Gezeichnet, nicht aufgenommen.** Die Menüs von iOS und Android ändern sich
mit jeder Fassung, ein Video veraltet still. Ein Schema zeigt, WO getippt
wird, und bleibt richtig, auch wenn der Eintrag eines Tages anders heißt – der
Text nennt ohnehin beide Namen („App installieren" / „Zum Startbildschirm
hinzufügen").

Schritt 3 und 4 zeigen **denselben** Schirm, erst der Knopf, dann was er
öffnet. Zwei verschiedene Bilder hintereinander zerreißen den Zusammenhang.

Die Bewegungen stehen als `kp-hoch`, `kp-auf`, `kp-pop`, `kp-rein` in
`src/index.css` und sind bei `prefers-reduced-motion` abgeschaltet: Die
Anleitung soll lesbar sein, nicht beeindrucken.

Zwei Stellen, an denen eine Anleitung fast immer falsch ist, und die der
Prüflauf deshalb festhält:
- **Auf dem iPhone nur Safari.** Chrome legt dort kein Symbol an.
- **Ohne VPN lädt von der Baustelle aus gar nichts.** Steht ganz oben, nicht
  als Fußnote.

### Büro-Logo: Vorgabe statt localStorage (17.12.2026)
`src/assets/logo-buero.png` (Quelle), `src/assets/logoBuero.js` (erzeugt),
`src/hooks/useLogo.js`, `npm run logo:einbetten`, `npm run pruefe:logo`.

**Der Befund, der dahinter steckt:** Das Büro-Logo lag ausschließlich im
`localStorage` jedes einzelnen Browsers, unter `bb_logo_v1` – und es gab
**keine Oberfläche, um es zu ändern**. `updateLogo` und `clearLogo` wurden in
`App.jsx` zwar herausgezogen, aber an keine Komponente weitergereicht. Wer
dort noch das alte GHBA-Logo stehen hatte, bekam es in jedem Projekt ohne
eigenes Logo gedruckt, ohne Möglichkeit, das abzustellen. Auf der NAS traf
das 20 von 23 Projekten.

Jetzt gilt: nichts hinterlegt → **Vorgabe des Betreibers**, eigenes Logo →
dieses, ausdrücklich leer → keins. Die Regel steht als `logoAus()` getrennt
von React, damit sie prüfbar ist.

**Warum ein erzeugtes Modul und kein Import:** Die Vorgabe muss eine
`data:`-Adresse sein, denn die PDF-Erzeugung braucht die Bytes – `pdf-lib`
bettet ein Bild nur aus base64 ein, eine gewöhnliche Adresse könnte es nicht
lesen. **Vite 5 kennt `?inline` für Bilder noch nicht** (erst Vite 6), und
`assetsInlineLimit` hochzusetzen würde auch alles andere einbetten. Ein
Import aus `public/` bleibt ohnehin eine Adresse. Also erzeugt
`npm run logo:einbetten` das Modul, und der Prüflauf vergleicht es mit dem
PNG – sonst fällt ein vergessenes Neuerzeugen erst auf, wenn ein Protokoll
das alte Logo trägt.

**Der Schlüssel heißt `bb_logo_v2`.** Ein neuer Schlüssel lässt jeden Browser
einmal bei der Vorgabe anfangen; sonst hätte jeder Einzelne sein altes Logo
behalten, und abstellen kann es niemand. Wer ein eigenes Logo hinterlegt
hatte, legt es einmal neu an.

**Das Logo selbst:** der offizielle Komplizen-Schriftzug mit Zusatz, aus
`public/Logo_Komplizen_sky1.png` in die Markenfarbe Night umgefärbt (#1A1B39,
verlustfrei aus `komplizen_primary_night_transparent.png` der Marken-CI
nachgemessen), durchsichtiger Hintergrund, 1200 px breit, 60 KB. Die Vorgaben
sind die von Komplizen, wie bei `brand.js` auch – ein anderes Büro lädt sein
eigenes hoch.

**In der Datenbank** tragen jetzt alle drei Projekte mit eigenem Büro-Logo
dasselbe Bild (vorher: zwei GHBA-Logos und ein 1,4 MB großes JPEG).
Auftraggeber-Logos (`clientLogo`) wurden nicht angefasst.

### Die Mängelliste als Excel-Mappe (17.12.2026)
`server/maengelExcel.js` (die Mappe), Route `POST /api/projects/:id/maengelliste.xlsx`,
Prüflauf `npm run pruefe:excel` (100 Prüfungen). Vorgabe: die Spezifikation
aus `Maengelliste-Excel-Export.md`.

Die Mappe löst den handgeschriebenen Schreiber ab (`src/xlsx.js` und
`src/maengelExcel.js` sind entfallen). Sie trägt jetzt Logos, eine Zählformel,
bedingte Formatierung, fixierte Überschriften, Autofilter, Drucklayout und
Fußzeile. **Das von Hand als OOXML zu schreiben ist die eine Sache, es in
jedem Excel ohne Reparaturhinweis zu öffnen die andere** — deshalb `exceljs`,
und deshalb auf dem Server statt im Browser (die Bibliothek wiegt im Bündel
rund ein Megabyte).

**Drei Dinge, die man wissen sollte:**

1. **`exceljs` muss in `server/package.json` stehen, nicht nur in der
   Wurzel.** Das Docker-Abbild installiert aus `server/package.json`
   (Dockerfile, Zeile 37). Was dort fehlt, fällt erst nach dem Deploy auf, und
   dann startet der Server gar nicht. Eine Wache im Prüflauf geht jetzt alle
   `require()` der Serverdateien durch.
2. **`exceljs` schleppt `unzipper` mit**, das eine bekannte Lücke hat
   (Zip-Slip beim Entpacken, GHSA-2756-j7rr-9464). Wir **schreiben** nur,
   lesen nie eine fremde Mappe — der Pfad wird also nicht betreten. Trotzdem
   im Blick behalten.
3. **Die Route ist POST, nicht GET.** Der Browser schickt nur die
   **Kennungen** der Mängel, die gerade in der Liste stehen; die Inhalte holt
   der Server aus seiner eigenen Datenbank. So bekommt die Mappe genau das,
   was der Bearbeiter sieht, und über den Aufruf lässt sich nichts
   hineinschreiben, was nicht im Projekt steht.

**Projektname statt drei neuer Felder:** Die Vorgabe will Nummer, Kürzel und
Bezeichnung getrennt. `projektTeile()` zerlegt stattdessen den vorhandenen
Namen („427 VIZ Bundeswehrapotheke MKPK"). Drei Felder anzulegen hieße, sie in
über hundert Projekten nachzupflegen. Folgt ein Name dem Muster nicht, steht
er vollständig als Bezeichnung da, statt dass geraten wird.

**Bildmaße ohne Abhängigkeit:** Die Vorgabe nennt `image-size`. Gebraucht wird
nur das Seitenverhältnis, und hochgeladen wird, was ein Browser erzeugt — also
liest `bildMasse()` PNG-IHDR und JPEG-SOF selbst. Ein Logo, das weder das eine
noch das andere ist, wird **weggelassen**; ein verzerrtes Bild im Kopf wäre
schlimmer als keines, und eine zerbrochene Mappe erst recht.

**Das Büro-Logo liegt im Browser**, nicht auf dem Server (`useLogo`,
localStorage). Deshalb darf es im Aufruf mitkommen — es landet ausschließlich
in der Datei, die derselbe Browser gleich wieder herunterlädt. Ein
Projekt-Logo schlägt es, wie überall sonst im Tool.

**Zwei Wortlaute, die auseinandergehen:** In der Mappe heißt „Zur Abnahme" bei
einem behobenen Mangel schlicht `behoben` (so die Vorgabe), im PDF steht
`behoben, Abnahme offen`. Die Mappe erklärt es in der Legende im Kopf.

Nebenbei im Handbuch aufgeräumt: Die Tabelle der mitgelieferten Anleitungen
wiederholte in der Spalte „Worum es geht" die Fachwörter aller fünf Themen und
zog damit **jede** Sachfrage auf den Abschnitt „Learning-Plattform" — auch
„Wie erzeuge ich eine Excel-Liste?". Die Spalte sagt jetzt nur noch, wofür
eine Anleitung gut ist. Sieben Fragen stehen als Prüfung fest.

### Mehrere Zuständige mit je eigener Frist (17.12.2026)
`src/zustaendige.js` (Modell und alle Regeln), `src/components/ZustaendigeFeld.jsx`
(das Eingabefeld), Prüflauf `npm run pruefe:zustaendige` (107 Prüfungen).

Eine Maßnahme im Protokoll und ein Punkt in einer Notiz können beliebig viele
Zuständige tragen, **jeder mit eigener Frist**, und jeder lässt sich einzeln
abhaken. Der Zustand der Maßnahme (offen / in Arbeit / erledigt) bleibt einer.
Mängel sind bewusst **nicht** dabei: Die Mängelliste gruppiert nach Firma und
die Mängelanzeige geht an eine Firma.

**Das Feld `zustaendige` ist die Wahrheit, `responsible` und `deadline` sind
Spiegel.** Beide werden bei jeder Änderung mitgeschrieben, weil rund zwanzig
Stellen sie lesen (Ausdruck, PDF, Word, Excel, E-Mail, Freimeldung, Suche,
Dashboard, Assistent). Alte Datensätze ohne Liste leiten sie beim Lesen aus
`responsible` ab – **es musste nichts migriert werden**, und es darf auch
künftig nichts migriert werden.

Die Regeln stehen alle in `src/zustaendige.js`, nicht in der Oberfläche, damit
sie prüfbar sind:

| Funktion | Regel |
|---|---|
| `massgeblicheFrist` | die **früheste der noch offenen**; sind alle abgehakt, die späteste |
| `istUeberfaellig` | falsch, sobald alle Personen abgehakt sind |
| `trifftName` | vergleicht **je Name**, nicht den ganzen Feldtext |
| `fristFuer` / `offenFuer` | die eigene Frist einer Person, und ob sie noch offen ist |
| `zeilenFuerDruck` | eine Zeile je Person; die Frist bleibt leer, wenn alle dieselbe haben |
| `fristAngabe` | „Frist: …" bei einer gemeinsamen, sonst „Fristen: A … · B … ✓" |

**Ein Fehler, der vorher schon drin war:** `matchResponsible` in
`server/index.js` verglich den **ganzen** Feldtext. Bei zwei Namen („A · B")
wäre die Freimeldungsseite für **beide** leer gewesen. Vergleicht jetzt je
Name; die Gegenprobe steht im Prüflauf.

**PDF: jeder gezeichnete Text geht durch `pdfSafe()`.** Die Standardschriften
von pdf-lib können nur WinAnsi und `drawText` wirft bei jedem anderen Zeichen
eine Ausnahme – erst zur Laufzeit, mitten im Erzeugen. Der Haken hinter einem
abgehakten Zuständigen hat genau das ausgelöst: Die Notiz ließ sich gar nicht
mehr als PDF verschicken. `pdfSafe` wohnt jetzt in `src/pdfText.js` (vorher nur
in `protocolPdf.js`), macht aus „✓" ein „[x]" und aus allem Unbekannten ein
„?". `npm run pruefe:notizpdf` erzeugt dafür ein echtes PDF und liest den Text
wieder heraus.

### In eine Notiz einlesen: Mitschrift und fremdes Protokoll (17.12.2026)
`src/notizImport.js` (die Umwandlung), `src/components/NotizImportModal.jsx`
(der Dialog), Prüflauf `npm run pruefe:notizimport` (72 Prüfungen).

Der Knopf **„Einlesen"** steht in der Fußzeile der Notiz, neben „Vorlage".
Zwei Quellen, oben zur Wahl:

| Quelle | Route | Dateien |
|---|---|---|
| Mitschrift | `/api/termine/mitschrift` | .vtt, .txt, eingefügt |
| Fremdes Protokoll | `/api/fremdprotokoll/lesen` | PDF (pdfjs im Browser), .txt, eingefügt |

**Beide Serverwege waren schon da** – vom Protokoll. Neu ist allein das Ziel:
Eine Notiz hat keine Punkteliste, sondern einen Inhalt (HTML) und Aufgaben.
Je Punkt wird deshalb entschieden: **Inhalt**, **Aufgabe** oder **Weglassen**.
Vorgeschlagen ist Maßnahme → Aufgabe, alles andere → Inhalt.

Drei Entscheidungen, die man sehen sollte:

1. **Die Herkunft steht im Text, nicht in einer Verknüpfung.** Eine Notiz wird
   gedruckt, verschickt und abgeheftet; wer sie in zwei Jahren liest, muss
   sehen, was eigene Feststellung ist. Beim fremden Protokoll steht deshalb
   ausdrücklich „Wiedergabe des Protokolls eines Dritten, keine eigene
   Feststellung" – bei der eigenen Mitschrift wäre dieser Satz falsch, dort
   stehen Datei und Datum des Einlesens.

2. **Angehängt, nie ersetzt.** Was in der Notiz steht, hat jemand geschrieben.
   Auch die Aufgabennummern laufen weiter. Zweimal einlesen geht gefahrlos,
   jedes Mal mit eigener Herkunftszeile.

3. **Alles aus dem Dokument wird entschärft** (`escapeHtml`), auch die
   Kopfdaten. Der Inhalt einer Notiz ist HTML; ein `<script>` aus einem
   fremden PDF darf dort kein Skript werden.

**Zwei Fehler, die erst der Durchlauf im Browser gezeigt hat** (beide stehen
jetzt als Prüfung fest):

- **Die beiden Routen benennen die Maßnahme verschieden.** Die Mitschrift gibt
  `art: 'massnahme'`, das fremde Protokoll `massnahme: true`
  (`server/fremdprotokoll.js`). Gelesen wurde nur `art` – eine Maßnahme aus
  einem fremden Protokoll war damit als Fließtext vorgeschlagen statt als
  Aufgabe. Die Prüfungen auf der eigenen Datenform hätten das nie gefunden.
- **Die Nummer stand doppelt.** Die aus dem Dokument gelesene Bezeichnung
  enthält sie oft schon („Protokoll der TGA-Besprechung Nr. 12"), dahinter kam
  noch einmal „Nr. 12". Steht sie schon drin, entfällt sie; das Komma steht nur
  vor einer Nummer, nicht vor einem alleinstehenden Datum.

**Die Überschrift im Handbuch musste zweimal geschrieben werden.** Die erste
Fassung hieß „In die Notiz einlesen: Mitschrift oder fremdes Protokoll" – und
gewann damit die Frage „Wie binde ich ein fremdes Protokoll ein?" gegen das
Kapitel über das Protokoll selbst. Gefunden hat das `pruefe:lernen`, einen Tag
nachdem es gebaut wurde. Sie heißt jetzt „Eine Mitschrift in die Notiz
einlesen"; vier Fragen stehen als Prüfung fest, zwei davon solche, die dieser
Abschnitt NICHT bekommen darf.

### Vier weitere Anleitungen in der Lernumgebung (16.12.2026)
`src/anleitungen.js` (Schritte + Blatt), `src/components/AnleitungSpieler.jsx`
(Programmfenster + 24 Schirme), Prüflauf `npm run pruefe:lernen` (124 Prüfungen).

Neben „Die App aufs Handy holen" stehen jetzt:

| Kennung | Kategorie |
|---|---|
| `anleitung:mangel` – Einen Mangel aufnehmen und verorten | Baustelle |
| `anleitung:maengelliste` – Mängelliste erzeugen und die Firma anschreiben | Baustelle |
| `anleitung:fortschreiben` – Ein Protokoll fortschreiben | Protokolle |
| `anleitung:fremdprotokoll` – Ein fremdes Protokoll einbinden | Protokolle |

Die Handy-Anleitung hat ein mitlaufendes **Telefon** (`HandyAnleitung.jsx`),
diese vier ein mitlaufendes **Programmfenster** (`AnleitungSpieler.jsx`). Die
Liste in `src/lernInhalte.js` entsteht aus `ANLEITUNGEN`, nicht aus einer
zweiten Aufzählung: Zwei Listen hießen, dass irgendwann eine Anleitung in der
Plattform steht, die es nicht gibt.

**Der Kern: Übereinstimmung mit dem KI-Assistenten.** Der Assistent beantwortet
Bedienfragen aus `server/handbuch.md`. Sagt eine Anleitung etwas anderes, ist
eines von beidem falsch, und niemand weiß welches. Jede Anleitung trägt deshalb
zwei Felder, die der Prüflauf nachrechnet:

- `handbuch`: die Abschnitte, auf denen sie beruht. Jeder muss im Handbuch
  wirklich stehen, zerlegt wie in `server/kontext.js` (nach `##` und `###`).
- `knoepfe`: die Knopfbeschriftungen aus dem Text. Jede muss im Handbuch
  **und** im Quelltext der Oberfläche stehen. Wird ein Knopf umbenannt, fällt
  der Prüflauf um, statt dass Anleitung, Handbuch und Programm auseinanderlaufen.
  Die Anleitungsdateien selbst sind von dieser Suche ausgenommen – ein Schema,
  das sich selbst bestätigt, prüft nichts.

Dazu prüft der Lauf mit **derselben Suche, die der Assistent benutzt**, ob zu
einer Frage auch wirklich der richtige Abschnitt herauskommt.

**Was dabei herauskam** (drei Fehler, die vorher niemand sehen konnte):

1. **Zwei Kapitel waren für den Assistenten unsichtbar.** `BUDGET_HANDBUCH` ist
   3000 Zeichen; ein längerer Abschnitt wird beim Einsetzen übersprungen.
   „Ein fremdes Protokoll einbinden" (4302) gewann die Bewertung mit Abstand
   und fiel danach still heraus – der Assistent sagte „weiß ich nicht" zum
   ausführlichsten Kapitel des Handbuchs. Dasselbe bei „Auf der Baustelle: die
   Handy-Oberfläche" (4751). Beide sind jetzt in Abschnitte geteilt, und der
   Prüflauf hält fest, dass kein Abschnitt mehr über dem Budget liegt.

2. **Abdeckung schlägt Punktzahl.** Auf „Wie schicke ich einen Hinweis auf ein
   neues Thema in der Lernumgebung?" gewann „Neues Protokoll anlegen" – mit dem
   einzigen Wort „neues". Ein Wort in der Überschrift qualifiziert einen
   Abschnitt allein und wiegt doppelt. `handbuchTeile()` sortiert jetzt zuerst
   nach der Zahl getroffener Wörter, dann nach Punkten; ein Fachwort zählt dabei
   wie zwei, damit „Protokollkette" weiter seinen einen Abschnitt holt.

3. **Zwei veraltete Stellen im Handbuch.** „Mängel sind am Handy nicht dabei"
   (sind sie seit dem 13.12.) und „Plan aus Ablage" (heißt seit dem 15.12.
   „Pläne wählen"). Beides hätte der Assistent so weitergesagt.

Der Abschnitt „Learning-Plattform" im Handbuch nennt jetzt alle fünf
Anleitungen – sonst antwortet der Assistent „Schulungsvideos", während in der
Lernumgebung fünf Anleitungen stehen.

### Baustelle ohne Netz: die Abschrift auf dem Gerät (16.12.2026)
`src/baustelle/speicher.js`, Prüflauf `npm run pruefe:offline` (42 Prüfungen).

Schreiben ging auf der Baustelle schon immer ohne Netz (Warteschlange),
**Lesen nicht**. Wer ohne Empfang in die Halle ging, stand vor einer leeren
Mängelliste und konnte nicht verorten. Jetzt gibt es neben der Warteschlange
einen zweiten Speicher: eine Abschrift dessen, was der Server zuletzt
geliefert hat.

| | |
|---|---|
| Warteschlange `kp_baustelle_v1` | was noch nicht gesendet ist. **Bleibt beim Abmelden** |
| Abschrift `kp_baustelle_stand_v1` | Projekte, Berichte, Mängel, Planliste, Planseiten. **Geht beim Abmelden** |

Zwei Datenbanken, damit dieser Unterschied unverwechselbar ist: ungesendete
Arbeit darf eine Abmeldung nie löschen.

Worauf es ankommt:

- **`frisch(art, projektId, holen)`** fragt immer erst den Server. Gefragt wird
  auch bei `navigator.onLine === false` – das sagt nur, ob ein Netz anliegt,
  nicht, ob es trägt.
- **Zurückgefallen wird nur ohne Antwort** (`darfAusSpeicher`: kein `status`).
  Eine abgelaufene Sitzung (401) oder ein entzogener Zugang (403) sind
  Antworten; dann die alten Daten zu zeigen wäre das Gegenteil dessen, was der
  Server gerade gesagt hat.
- **Jede Abschrift trägt ihren Zeitpunkt** und zeigt ihn an („Abschrift vom
  Gerät · Stand von heute, 08:14 Uhr"). Ohne ihn sähe eine zwei Wochen alte
  Mängelliste aus wie die von heute Morgen.
- **Kontowechsel löscht.** Baustellenhandys werden geteilt (`nutzerPruefen`).
- **GET bekommt eine Frist** (12 s, `api()` in `api.js`). POST nicht: ein
  abgebrochenes POST wüsste nicht, ob der Server es schon angelegt hat.
- **„Failed to fetch" steht nicht mehr auf dem Gerüst** (`lesbar` in `api.js`).

**Planseiten mitnehmen.** In der Mangelverfolgung legt „Pläne mitnehmen" die
aufbereiteten Seiten als Blobs ins Gerät (`seitenZumLaden` – ein Bildplan ist
EINE Seite, ein PDF nur seine `vorschauSeiten`; das Handy wandelt kein PDF).
Vorrang haben sie auch mit Netz: eine Planseite ändert sich nicht, ein neuer
Planstand ist im Tool ein neuer Plan mit eigener Kennung.

**Der Service Worker speichert seit 16.12.2026 nur noch die Anwendung**
(`public/sw.js`, Speicher `kp-app-v2`, alte werden beim Start gelöscht). Vorher
landete jede GET-Antwort dort, auch `/api/baustelle/*` – ein Zwischenspeicher
kennt aber keine Konten und keine Abmeldung. Auf einem geteilten Handy bekam
der Nächste ohne Netz die Projektliste des Vorgängers zu sehen.

Mängel sind dort **anders geregelt als Tagesberichte**, weil sie gemeinsames
Arbeitsmaterial sind: wer auf der Baustelle nachsieht, muss den Zustand setzen
können, auch bei einem Mangel aus dem Büro. Deshalb zwei Stufen — eigener
Mangel: alles; fremder Mangel: Zustand und zusätzliche Fotos, kein Text, keine
Frist, kein Foto weniger. **„Abgenommen" gibt es vom Handy aus nicht**, in
keiner Stufe: behoben meldet die Baustelle, abgenommen erklärt das Büro.

### Mängel: Status folgt der Maßnahme (Rückkanal)
`server/maengel.js`. Ein Mangel wird über „in Protokoll übernehmen" zur
Maßnahme (`handleAddDefectToProtocol` in `App.jsx`), die dabei `defectId`
trägt. **Diese Kennung wurde bis zum 26.11.2026 geschrieben und nie gelesen** —
meldete die Firma die Maßnahme frei, blieb der Mangel auf „offen", und die
Mängelliste, die bis zur Abnahme geführt wird, lief unbemerkt auseinander.

```
Maßnahme „erledigt"   → Mangel „behoben"
Maßnahme „in Arbeit"  → Mangel „in Arbeit"
Maßnahme „offen"      → Mangel „offen"    (auch zurück: abgelehnte Freimeldung)
Maßnahme „verschoben" → keine Änderung    (eine Frist, kein Zustand)
```

- **Eine Richtung, ein Feld.** Nur der Status. Die Frist steht an beiden
  Stellen und bleibt an beiden von Hand änderbar — liefe sie mit, würde die
  alte Frist der Maßnahme die neue am Mangel überschreiben.
- **„Abgenommen" ist tabu.** Ein Mangel in diesem Zustand wird nie wieder
  angefasst.
- Mehrere Maßnahmen zu einem Mangel: es gilt die **am wenigsten
  fortgeschrittene** — behoben ist er erst, wenn alle erledigt sind.
- Angehängt an zwei Stellen: in `mutateActionItem` (Freimeldung, Genehmigung,
  Ablehnung laufen alle dort durch) und als `nachUpdate`-Haken am generischen
  Protokoll-PATCH (der Editor speichert das ganze Protokoll). Die Spiegelung
  bricht früh ab, wenn kein `defectId` im Protokoll steht — das ist der
  Normalfall und sie läuft bei jedem Zwischenspeichern.
- Am Mangel steht danach `statusQuelle: 'massnahme'` (plus `statusAm`,
  `statusDurch`); die Mängelliste zeigt „aus Maßnahme". Setzt jemand den
  Zustand selbst, wird daraus `'hand'`.
- Ein Fehler in der Spiegelung darf das Speichern eines Protokolls nie
  aufhalten: alles in einem `try`, im Zweifel bleibt der Mangel, wie er war.
- Prüflauf: `npm run pruefe:maengel` (37 Prüfungen, ohne Datenbank) – deckt
  Mängel **und** Notizaufgaben ab (siehe „Notizen: Aufgaben").

### Mängel auf dem Plan verorten – auch auf PDF
Die Verortung liegt **am Mangel**, nicht in einem zweiten Datentyp:
`planId`, `planSeite`, `planTitel`, `position: { x, y }`. Die Stelle ist ein
**Anteil der Bildkante (0…1)**, also maßstabs- und bildschirmunabhängig.

Der Haken war: Pins brauchen ein Bild, Pläne sind PDF (im Planviewer stand
`canPin = !isPdf`). Gelöst wird das einmal pro Planseite:

```
Hochladen (Büro)  →  pdfjs im Browser rendert jede Seite  →  PNG auf den Server
                                                              (PLANS_DIR/<planId>.s<n>.png)
Pin setzen (überall)  →  nur noch das PNG
```

- **pdfjs wird nachgeladen** (`await import('pdfjs-dist')` in
  `src/planVorschau.js`), nie mitgebaut. Das Bündel der Baustellen-Oberfläche
  bleibt bei ~295 kB; der pdf-Brocken (500 kB + 1,3 MB Worker) liegt in
  eigenen Chunks und wird nur im Büro geladen.
- **Der Server rendert nichts.** Poppler oder Ghostscript im Abbild wären eine
  Abhängigkeit, die bei jedem Umzug Arbeit macht.
- Die reinen Auskünfte stehen in `src/planHelfer.js` – ohne jeden Bezug auf
  pdfjs, damit das Handy sie benutzen kann.
- Gemeinsame Oberfläche: `src/components/PlanPin.jsx` (Büro und Handy), mit
  `bildUrl`-Haken, weil die Baustellen-Oberfläche ihre Bilder über die Fassade
  holt. Pins anderer Mängel sind zur Orientierung eingeblendet, nach
  Zustand gefärbt.
- Pläne, die vor dieser Fassung hochgeladen wurden, haben keine Vorschau. Die
  Mängelliste bietet dann „Jetzt aufbereiten" an (nur am Rechner).
- **Neuer Planstand:** Beim Austausch der Plandatei werden die Vorschauen
  gelöscht (`vorschauWeg`), die Pins bleiben an ihrem Anteil stehen. Ändert
  der neue Stand den Zuschnitt, sitzen sie daneben — das kann keine Anwendung
  erkennen, der Hinweis steht in der Oberfläche.
- Grenzen, die der Server zieht: der Plan muss zum Projekt gehören, die Stelle
  muss zwischen 0 und 1 liegen, `position: null` löscht die Verortung.

### Mangelverfolgung: Stand auf der Kachel (14.12.2026)

Die Kachel heißt jetzt **Mangelverfolgung** (auch die Überschrift der
Ansicht) und zeigt den Stand als Ring, wie die Maßnahmen – nur mit DREI
Lagern statt zwei:

| Farbe | Bedeutung |
|---|---|
| grün | abgenommen |
| blau | behoben, Abnahme offen |
| rot | offen (einschließlich „in Arbeit") |

Blau und Grün sind bewusst getrennt. „Behoben" heißt gemeldet, nicht
abgenommen; bei den Maßnahmen genügt erledigt/offen, bei einem Mangel ist
genau dieser Unterschied der Grund, warum man zur Abnahme noch einmal
hinfährt. Die Prozentzahl fasst beides als „vom Tisch" zusammen.

Gezählt wird in `src/maengelStand.js`, nicht in der Kachel: Auf der Kachel
darf nichts anderes stehen als in der Ansicht. Ein Mangel mit unbekanntem
Zustand zählt als offen, statt aus der Zählung zu fallen. Geprüft in
`pruefe:planmarker`.

### Welcher Plan? Die Wahl sichtbar machen (14.12.2026)

Den Plan konnte man beim Erfassen eines Mangels schon immer wechseln – nur
war es eine **nackte Liste ohne Beschriftung**, direkt über der Warnung
„noch nicht aufbereitet". Das liest sich wie Zierat, und dann sucht man es
nicht, wenn man es braucht. Jetzt: Beschriftung „Plan – 3 zur Wahl",
daneben „Seite 1 von 2", und am zugeklappten Bereich steht, wie viele Pläne
es gibt.

`src/planWahl.js` (bewusst außerhalb der Komponente, damit prüfbar) regelt,
welcher Plan beim Öffnen dran ist:
1. der des vorhandenen Pins – sonst sähe man ihn nicht, und niemand wüsste,
   warum der Mangel plötzlich woanders sitzt,
2. der **zuletzt benutzte** (im Browser gemerkt, je Projekt),
3. der erste.

Punkt 2 ist der eigentliche Gewinn: Wer zwanzig Mängel im Erdgeschoss
aufnimmt, soll nicht zwanzig Mal den Plan heraussuchen. Ein inzwischen
gelöschter gemerkter Plan fällt zurück, statt eine leere Auswahl zu
hinterlassen.

### Ein Weg zum Plan: die Ablage (14.12.2026)

Nebeneinander standen „Plan aus Ablage" und „Pläne hochladen" – zwei
gleichwertige Knöpfe für dieselbe Sache. Das ist keine Wahl, das ist eine
Frage an den Benutzer, die er nicht beantworten kann. Die Pläne liegen im
Projektordner, also ist DAS der Weg. Hochladen steht jetzt als Ausnahme
unten links im Fenster (Handskizze, Foto, Projekt ohne verknüpften Ordner).
Gleiches in der Planverwaltung: „Stapel" ist weg, der Weg führt über die
Ablage.

`PlanAusAblage.jsx` wählt **mehrere** Pläne, auch über Ordner hinweg – die
Auswahl liegt in einem eigenen Zustand und überlebt das Blättern. Geholt
wird nacheinander (das Aufbereiten rechnet im Browser), und ein Fehler
beendet den Lauf NICHT: Dass der dritte Plan klemmt, ist kein Grund, die
anderen drei noch einmal holen zu lassen. Gab es Probleme, bleibt das
Fenster offen und zählt sie auf; sonst schließt es.

`schonImTool()` (in `src/planHelfer.js`, damit es prüfbar bleibt) merkt am
Herkunftspfad, welche Datei schon drin ist. Zweimal geholt wäre derselbe
Plan zweimal, jeder mit eigenen Pins, und niemand sähe mehr, welcher gilt.
Für eine NEUERE Fassung gibt es den Hinweis am Plan selbst.

### Mängelliste als Excel-Mappe (14.12.2026)

`src/xlsx.js` schreibt eine .xlsx **ohne Bibliothek**: Die Datei ist ein ZIP
mit ein paar XML-Dateien, gespeichert ohne Komprimierung („store"). Das
spart eine Abhängigkeit, die im Browser mitgeladen und auf der NAS
mitgebaut werden müsste – gebraucht wird hier eine Liste mit Kopfzeile,
Breiten, Filter und ein paar Zahlen, nicht Formeln oder Diagramme.

Zwei Dinge, die Excel unversöhnlich sieht: ein **rohes Steuerzeichen** im
Text (dann meldet es die Mappe als beschädigt, nicht als fehlerhaft) und
eine **falsche Prüfsumme** im ZIP. Beides deckt `xmlText()` bzw. `crc32()`
ab, beides ist geprüft.

`src/maengelExcel.js` baut daraus die Mängelliste. Die Arbeitsteilung:
- **PDF** ist die Anlage zur Abnahme – unveränderlich, mit Fotos und Plänen.
- **Excel** ist das Arbeitsblatt – es geht an die Firma, wird ausgefüllt und
  kommt zurück. Deshalb die zwei leeren Spalten am Ende („Rückmeldung der
  Firma", „behoben am") und deshalb stehen Fristen als **echte Datumswerte**
  in der Zelle; sonst kann niemand danach sortieren.

Keine Gruppenüberschriften in der Tabelle: Eine Zwischenzeile zerschießt
Filter und Sortierung, und genau dafür will jemand eine Tabelle. Die
gewählte Gliederung bestimmt stattdessen die Sortierung. Bilder bleiben
draußen – zweihundert eingebettete Fotos bringen Excel ins Stolpern, und
die Bilder stehen im PDF.

Prüfreihe: `npm run pruefe:excel`. Sie prüft **zweimal**: die Rechnung in
Node, und das fertige Paket mit einem FREMDEN Leser (Pythons `zipfile` und
`expat`). Der prüft die Prüfsummen des Archivs und ob jedes XML wohlgeformt
ist, ohne unseren eigenen Code dafür zu benutzen.

### Planausschnitt und Mängel im Plan (14.12.2026)

Drei Dinge, eine Grundlage: `src/planAusschnitt.js` schneidet im Browser aus
dem Seitenbild eines Plans ein Fenster um den Pin (`ausschnittErzeugen`) oder
zeichnet das ganze Blatt mit allen Pins (`uebersichtErzeugen`). Ergebnis ist
immer eine **data:-URL**. Das ist kein Komfort, sondern Notwendigkeit: Das
Protokoll-PDF rendert ein Chrome auf dem Server **ohne Sitzung**; eine
Bildadresse mit Anmeldung bliebe dort leer.

- **Mehrere Pläne auf einmal** – `src/planUpload.js` (Plan anlegen, Datei
  senden, Seiten aufbereiten) und `PlaeneHochladen.jsx`. Hochgeladen wird
  **nacheinander**: Das Aufbereiten rechnet im Browser (pdfjs), fünf PDF
  gleichzeitig machen die Oberfläche unbenutzbar und sind nicht schneller.
- **Ausschnitt je Mangel** – in der Mängelliste (Schalter plus eng/mittel/
  weit), neben der Maßnahme im Protokoll-Ausdruck und in der Mängelanzeige.
  `ausschnittFenster()` ist rein rechnerisch und damit prüfbar. Am Blattrand
  wird das Fenster **verschoben, nicht beschnitten** – ein halber Ausschnitt
  mit dem Pin am Bildrand sagt nicht, wo oben ist.
- **Übersicht am Ende des Protokolls** – `MaengelImPlan.jsx`, gespeist von
  `useProtokollPlanbilder.js`. Der Druck wartet in `buildServerPdf` auf
  `planbilder.warten()`, sonst zieht er den DOM-Klon, bevor die Bilder da
  sind.

**Der Pin wird beim Übernehmen eingefroren** (`stelleEinfrieren` in
`src/protokollPlan.js`, angewandt in `App.jsx`): `defectNo`, `planId`,
`planSeite`, `planTitel`, `position` wandern in die Maßnahme. Ein Protokoll
ist eine Urkunde – wird der Pin des Mangels später verschoben, darf sich das
Protokoll von damals nicht rückwirkend ändern. Für Altbestand greift
`stelleAus()` auf den Mangel zurück und vermerkt das im Ausdruck.

**Beschriftung:** die **Mangelnummer** mit M davor (`markerText`), weil der
Leser den Mangel sucht; die Maßnahmennummer steht in der Liste daneben.
Ohne Mangelbezug bleibt die Maßnahmennummer – eine erfundene Mangelnummer
wäre schlimmer. **Farbe** folgt dem Stand der MASSNAHME, nicht dem des
Mangels: Im Protokoll geht es darum, was noch offen ist.

**Ein Plan gehört auf EINE Seite** (ausdrücklicher Wunsch). Dafür braucht es
zweierlei, eins allein genügt nicht:
- `max-height` am Bild (Mängelliste `160mm` quer / `240mm` hoch, Protokoll
  `195mm`), sonst läuft ein hochformatiger Plan über den Seitenfuß.
- `page-break-inside: avoid` **nur um Überschrift und Bild**, nicht um die
  Legende. Ein Blatt mit dreißig Pins würde die Regel sonst sprengen, und
  Chrome schnitte doch mitten durch den Plan.
Der Rahmen um das Bild bleibt `inline-block` und umschließt es genau – die
Pins sitzen im ANTEIL des Rahmens, ein größerer Rahmen verschiebt sie.

Prüfreihe: `npm run pruefe:planmarker` (Fenster, Randfälle, Stelle,
Beschriftung, Blätter, Druckregeln der Mängelliste).

### Mängelanzeige: Mail statt `mailto` (14.12.2026)

`server/mangelanzeige.js`, `POST /api/projects/:id/defects/:defectId/anzeige`.
Das alte `mailto` hatte zwei Löcher, die bei der Abnahme teuer werden: Ein
`mailto` kann **keinen Anhang** tragen (der Ausschnitt blieb grundsätzlich
draußen), und es bleibt **kein Nachweis**. Die Fristsetzung lebt davon, dass
die Aufforderung nachweisbar zugegangen ist.

- Ausschnitt und Fotos gehen **inline** (cid) mit, zusammen höchstens 6 MB.
  Reicht es nicht, fliegen Fotos raus, **nicht** der Ausschnitt.
- Der Mangel merkt sich jede Anzeige (`anzeigen[]`, `angezeigtAm`). Gesendet
  wird vor dem Vermerk – ein Vermerk ohne Mail wäre schlimmer als keiner.
- Ist der Versand nicht eingerichtet, sagt die Route das, und die Oberfläche
  bietet den alten `mailto`-Weg als Rückfalltür an (ohne Bilder).

Prüfreihe: `npm run pruefe:mangelanzeige`.

### Projektordner verknüpfen: wählen statt tippen (14.12.2026)

`project.fsPath` musste von Hand eingetippt werden. Das ging regelmäßig
schief, und zwar auf eine Art, die niemand erkennen konnte: In DSM erzeugt
man mit zwei Klicks einen **Freigabe-Link** (`https://gofile.me/…`) und hält
ihn für die Verknüpfung. Der wurde stumm gespeichert, und die Ablage blieb
danach ohne erkennbaren Grund leer.

- `GET /api/projects/:id/ablage-browse?path=` (in `server/index.js` bei den
  Dateiablage-Routen): ohne `path` die **Freigaben** der NAS, sonst die
  Unterordner plus die Anzahl der Dateien darin. **Nur für
  `isProjectManager`** — die Auswahl zeigt die ganze NAS, nicht nur den
  Projektordner (den gibt es ja noch nicht). Ohne diese Grenze wäre es ein
  Verzeichnisbrowser über die ganze NAS für jeden Angemeldeten.
- `req.user` ist im Server der **Benutzername als Zeichenkette**, kein
  Objekt. `req.user.username` ist `undefined` und ergibt stillschweigend ein
  403; genau das ist beim Bauen passiert.
- `pfadProblem()` in `src/utils.js` erkennt Freigabe-Links, QuickConnect- und
  http-Adressen, Windows- und UNC-Pfade sowie relative Pfade und sagt im
  Klartext, was stattdessen gebraucht wird. Leer bleibt erlaubt: Das löst die
  Verknüpfung.
- `src/components/OrdnerWaehlen.jsx` blättert; „Diesen Ordner nehmen"
  übernimmt den gerade offenen Ordner, weil nicht jeder Projektordner
  Unterordner hat.
- **Kein Timer nach dem Speichern.** `updateProject` ändert nur den lokalen
  Stand, der Server bekommt ihn gesammelt kurz darauf. Ein festes
  `setTimeout(400)` zeigte deshalb „Kein Projektordner hinterlegt" — also
  genau die Meldung, die man eben beseitigt hat. Jetzt löst der Effekt auf
  `project.fsPath` das Neuladen aus, und `load()` fasst bei dieser einen
  Meldung bis zu dreimal nach (0,5 s, 1 s, 1,5 s).
- Prüfreihe: `npm run pruefe:ordnerwahl` (gegen den echten Server mit
  nachgebildeter File Station). Wichtigste Prüfung: Ein Projektteilnehmer
  **ohne** Verwaltungsrecht bekommt 403 und keine Freigabenliste.

### Pläne aus der Projektablage (`server/planAblage.js`, 14.12.2026)

Der Plan liegt meistens längst im Projektordner auf der NAS. Das Fenster
`src/components/PlanAusAblage.jsx` blättert darin (über die vorhandene Route
`/api/projects/:id/files`) und holt ihn ins Tool. Erreichbar aus der
Planverwaltung (`BimPlansPanel`, Knopf „Ablage") und aus dem
Mangelverfolgung (Knopf „Pläne wählen").

- **Kopie, nicht Verweis.** Der Server holt die Datei EINMAL in den
  Planspeicher. Grund ist der Pin: Er ist ein Anteil der Planfläche, kein
  Maß. Tauscht jemand in der Ablage den Plan gegen den nächsten Stand mit
  anderem Zuschnitt, sitzen alle Pins woanders, und niemand merkt es. Bei der
  Abnahme ist der Pin ein Beweismittel.
- **Herkunft** (`plan.herkunft`): Pfad, Dateiname, Größe, `mtime`, wann und
  von wem geholt, dazu die halbe SHA-256. Im Streitfall mehr wert als die
  Datei.
- **Standvergleich** über Größe und `mtime`:
  `gleich | neuer | geaendert | fehlt | unbekannt`. Eine zurückgespielte
  ältere Fassung ist `geaendert`, nicht `neuer` — sonst steht in der
  Oberfläche eine Behauptung, die nicht stimmt. Altdaten ohne Maße sind
  `unbekannt`, nicht `geaendert`.
- **Neuer Planstand legt einen NEUEN Plan an** (`vorgaengerId`), der alte
  bekommt `abgeloestVon`/`abgeloestAm` und behält seine Mängel. `PlanPin`
  bietet abgelöste Pläne für NEUE Pins nicht mehr an, zeigt sie aber weiter,
  solange der bearbeitete Mangel auf ihnen sitzt — sonst ließe sich ein
  vorhandener Pin nicht mehr anzeigen.
- **Pfadprüfung** (`pfadPruefen`) ist die Stelle, an der ein Dateidienst
  gefährlich wird: Nur unterhalb von `project.fsPath`, kein `..`, kein
  Backslash, kein Nullbyte, und der Präfix-Trick (`/projekte/1234_Halle2`
  neben `/projekte/1234_Halle`) wird abgewiesen. Nur PDF und Bild — aus einer
  DWG lässt sich ohne Zeichenprogramm kein Plan zum Pinnen machen.
- Eine nicht erreichbare NAS darf die Planliste nicht lahmlegen: Die
  Standabfrage antwortet dann mit `unbekannt` statt mit einem Fehler.
- Die Seitenbilder erzeugt wie immer der Browser (`vorschauErzeugen`), direkt
  nach dem Holen. Schlägt das fehl, ist der Plan trotzdem da.
- Prüfreihe: `npm run pruefe:planablage`.

### Mängelliste als Dokument (Anlage zur Abnahme)
`src/maengelliste.js` + Dialog `ListeDialog` in `MaengelView.jsx`.
Druck-HTML wie Protokoll und Notiz, **nicht** mit pdf-lib gezeichnet: so lassen
sich Fotos und Planseiten ohne Verrenkungen einbetten, und der Browser macht
daraus das PDF.

- **Zwei Gliederungen**, weil es zwei Anlässe gibt: nach Firma (Abnahme je
  Gewerk) und nach Plan (Begehung).
- **Planübersicht** je Plan und Seite: der ganze Plan mit allen Pins, jeder mit
  der Nummer des Mangels und in der Farbe seines Standes. Ein Ausschnitt je
  Mangel wäre schöner, bräuchte aber Zuschnitt im Bild – die Übersicht leistet
  für die Begehung mehr.
- **Die Spalte „Zur Abnahme" wird abgeleitet, nicht geraten:** abgenommen →
  abgenommen, behoben → behoben und noch nicht abgenommen, offen/in Arbeit →
  vorbehalten. Die Bewertung der Mängel steht nicht im Programm; der Hinweis
  dazu steht im Dokument.
- Fotos werden **vor** dem Öffnen des Druckfensters als Daten-URLs geladen
  (`loadPhotoUrl`) – im neuen Fenster gibt es keinen Zugriff auf den
  Anhangspeicher, dort müssen die Bilder schon drinstehen.
- Planbilder kommen über `planBildUrl(...token)`; ein zwischenzeitlich
  gelöschter Plan lässt sein Blatt weg, statt einen leeren Rahmen zu drucken.

### Notizvorlagen: mitgeliefert und eigene
`NOTE_TEMPLATES` in `src/utils.js` (mitgeliefert) · `/api/note-templates`
(eigene, im Key-Value-Speicher `appState` unter `note_templates`).

Eine Vorlage ist ein Gerüst für einen **Zweck**: Art, Betreffvorschlag,
Überschriften im Inhalt – und die Aufgaben, die aus so einer Notiz üblicherweise
folgen (`tasks` mit `fristTage` als Abstand zum heutigen Tag, nicht als Datum:
sonst schleppt die Vorlage ein fremdes Datum mit).

Mitgeliefert: Telefonnotiz, Aktennotiz, Besprechungsnotiz, Memo/Kurzmitteilung,
Ortstermin/Begehung, Entscheidungsvorlage, Abstimmung mit Behörde,
**Punkteliste/Jour fixe** (gibt fünf Themenzeilen vor: Termine, Kosten,
Planung, Ausführung, Sonstiges) und Bemusterung/Freigabe. Das Menü zeigt den `zweck` als zweite Zeile – eine Liste
aus acht Namen ohne Erklärung wäre nicht benutzbar.

- **Anwenden auch auf eine bestehende Notiz** (`applyNoteTemplate`,
  `VorlagenDialog` in `NotesList.jsx`). Oft merkt man erst beim Schreiben, dass
  aus dem Anruf eine Entscheidungsvorlage wird. Drei Arten: Inhalt **anhängen**
  (Vorgabe, mit dem Namen der Vorlage als Trennzeile), **ersetzen** (nur auf
  Wahl, mit Rückfrage) oder **nur die Aufgaben**.
- **Ein geschriebener Betreff wird nie überschrieben** – er ist eine
  Entscheidung, die Vorlage nur ein Vorschlag.
- **Eigene Vorlagen entstehen aus einer Notiz** („Als Vorlage speichern"), nicht
  in einem Formular – so bildet ein Büro seine Formulare wirklich. Übernommen
  werden Art, Betreff, Gerüst und Aufgaben, **ohne Zuständige** und mit den
  Fristen als Tagesabstand (`noteToTemplate`).
- Schreiben darf **jeder Angemeldete**: es sind Büroformulare, keine Einstellung
  mit Folgen, und wer eine anlegt, stand gerade vor der Notiz, für die sie
  gebraucht wird. Jede Änderung steht im Protokoll (`NOTIZVORLAGE`). Grenzen:
  60 Vorlagen, 20 kB Inhalt, 20 Aufgaben – der Speicher ist keine Dateiablage.
- Ohne Server (Electron/lokal) liegen die eigenen Vorlagen im Gerätespeicher
  (`kp_note_templates`), damit die Oberfläche überall dieselbe ist.
- **`<hr>` als Trenner überlebt den Rechteditor nicht** (Tiptap wirft es weg);
  deshalb eine Textzeile mit dem Namen der Vorlage – die sagt ohnehin mehr.

### Notizen: Punktetabelle mit Zuständigem und Frist
`src/components/NoteTasks.jsx`, Datenfeld `note.actionItems`.

Eine Notiz endet selten mit einem Fließtext, sondern mit Punkten. Jeder Punkt
hat Thema, Text, Zuständigen, Frist und Zustand:

```
Nr. · Thema · Punkt / Ergebnis · Zuständig · Frist · Status
```

**Eingabe wie im Protokoll, Ausgabe als Tabelle.** Eingegeben wird
untereinander in ganzer Breite, im Zuschnitt von `ActionItems.jsx` (Nummer,
Haken, Thema fett, Text, darunter Zuständig · Frist · Dringlichkeit · Zustand).
Eine Eingabetabelle mit sechs Spalten sieht geordnet aus, aber man schreibt in
briefmarkengroße Felder und sieht den eigenen Satz nicht; das Textfeld wächst
deshalb mit dem Inhalt (`WachsendesFeld`). **Gedruckt** wird als Tabelle.

### Druckformat der Notiz
`DRUCKFORMATE` in `src/components/NotesList.jsx`, drei Werte:

| id | Ausdruck | PDF |
|----|----------|-----|
| `gemischt` (Vorgabe) | Text hochkant, Punkte auf benannter Querseite (`@page quer`) | `neueSeite(true)` vor der Tabelle |
| `hoch` | alles hochkant, engere Spalten | eine Richtung, Tabelle fließend |
| `quer` | alles quer, Text auf `max-width: 190mm` | alle Seiten quer |

- Gewählt wird am **geteilten Knopf** „Drucken / PDF" (Pfeil daneben); der
  erste Klick druckt im zuletzt gewählten Format, niemand wird vor jedem
  Ausdruck gefragt. Die Wahl liegt in `localStorage` unter
  `kp_note_druckformat` und gilt auch für das PDF im E-Mail-Anhang
  (`gemerktesFormat()`).
- Benannte Seiten kennen Chrome und Edge; ein Browser ohne sie druckt die
  Tabelle hochkant weiter – unschöner, aber lesbar.
- Im PDF sind die Seitenmaße deshalb veränderlich (`neueSeite(quer)` setzt
  `PAGE_W`, `PAGE_H`, `CONTENT_W` neu); die Spaltenpositionen hängen an
  `PAGE_W` und werden **nach** dem Seitenwechsel berechnet. Bilder aus dem
  Inhalt werden vor der Tabelle gezeichnet, sonst landen sie im gemischten
  Format hinter der Querseite.
- `buildNotePrintHtml` ist exportiert, damit die drei Formate ohne Browser
  geprüft werden können.

### Kontakte in den Notizen: zwei Quellen, eine Bedienung
`src/components/kontaktQuellen.js` + `quellen`-Prop von `ContactAutocomplete`.

Zwei Töpfe stehen zur Wahl: die Kontakte **dieses Projekts** und die
projektübergreifende **Kontaktdatenbank** (`allContacts` aus `App.jsx`).
Vorgabe ist das Projekt; die Wahl bleibt in `localStorage` unter
`kp_kontaktquelle`.

- Der entscheidende Teil ist nicht die Umschaltung, sondern: **wer in der einen
  Quelle sucht und nichts findet, bekommt die Treffer der anderen angeboten**
  („1 weiterer Treffer in ‚Kontaktdatenbank' – umschalten"). Niemand soll
  raten müssen, in welcher Schublade jemand steckt.
- Die Reihenfolge der Vorschläge kommt weiterhin aus `contactUsage.jsx`:
  „★ Häufig genutzt" vor „Weitere Kontakte", pro Nutzer gezählt.
- Ist ein Topf leer, fällt er weg – eine Umschaltung mit einer Seite wäre nur
  ein Knopf, der nichts tut.
- Neue Props an `ContactAutocomplete`: `quellen`, `quelleKey`, `onPick(label,
  option)` (ein Eintrag wurde **gewählt**, nicht getippt), `onSubmit(text)`
  (Enter ohne hervorgehobenen Vorschlag → Freitext übernehmen).
- Betroffen: Gesprächspartner und Teilnehmer der Notiz (statt der alten
  Auswahllisten – eine Liste mit 300 Kontakten ist keine Bedienung), die
  Zuständigkeit der Notizpunkte und die Aufgaben im Notizbuch. Der
  verknüpfte Kontakt wird deshalb in **beiden** Töpfen gesucht, sonst wäre ein
  Kontakt aus der Datenbank nach dem Neuladen wieder namenlos.

### Die Teilnehmer sind die Empfänger der Notiz
`NoteEmailModal` in `NotesList.jsx`.

Wer am Tisch saß, steht schon in der Notiz. Dieselbe Liste im Versandfenster
noch einmal zusammenzuklicken ist die Art Fleißarbeit, bei der jedes Mal
jemand vergessen wird. Vorangehakt waren die Teilnehmer schon länger, **nur
sah man es nicht**: Das Fenster zeigte zwei Kontaktlisten und nirgends die
Teilnehmer.

- Oben ein eigener Abschnitt **Teilnehmer der Besprechung**, alle mit Adresse
  angehakt.
- **Ohne Adresse fällt niemand mehr still heraus.** Diese Teilnehmer stehen
  gelb unterlegt in derselben Liste, mit einem Feld zum Nachtragen.
  `adresseNachtragen` schreibt die Adresse über `onUpdate` **in die Notiz
  zurück** – sie ist damit beim nächsten Mal da und steht im Ausdruck. Darunter
  zählt eine Zeile, für wie viele noch eine fehlt.
- Der **Gesprächspartner** steht in einem eigenen Abschnitt und ist bewusst
  **nicht** vorangehakt: Bei einer Telefonnotiz ist er die Gegenseite, und sie
  zu beschicken ist eine Entscheidung.
- `schonOben` hält die Adressen zusammen, die oben schon stehen; die Listen
  darunter lassen sie weg. Sonst stünde derselbe Mensch zweimal im Fenster,
  einmal angehakt und einmal nicht, und man traut der Anzeige nicht mehr.

Die Maßnahmen-E-Mail des Protokolls (`ProtocolEmailModal`) ist davon
unberührt; dort entscheidet weiterhin der Verteiler.

**Eigener Text beim Versand.** Das Feld „Nachricht" geht als `message` an
`POST /api/notes/:id/send-email`. Steht etwas darin, **ersetzt** es den
Vorlagensatz (`noteTpl.intro`) – ein persönlicher Satz und darunter noch „Im
Anhang finden Sie die Notiz" liest sich wie ein Serienbrief. Anrede, Inhalt,
Punkte und PDF-Anlage bleiben unverändert. Der Text wird mit `esc()`
entschärft und Zeilenumbrüche werden zu `<br>`: Er kommt aus einem einfachen
Eingabefeld, nicht aus einem Editor, und darf kein HTML in die Mail tragen.
Im lokalen Betrieb (ohne Server) steht er oben im `mailto:`-Entwurf.

### Zuständigkeit für mehrere Personen
`src/components/PersonenFeld.jsx` – Chips statt eines einzelnen Namens.

**Gespeichert wird weiterhin ein Text**, die Namen mit `·` verbunden
(`TRENNER`). Das ist Absicht: Zuständigkeiten stehen im Ausdruck, im PDF, in
der E-Mail, in der Maßnahme im Protokoll und in der Freimeldung durch die
Firma – ein eigenes Datenformat hätte jede dieser Stellen angefasst, und alte
Notizen hätten umziehen müssen. Ein einzelner Name bleibt genau das, was er
vorher war. Der Mittelpunkt steht in Namen nicht, anders als das Komma
(„Müller, Meier & Co").

Verwendet in `NoteTasks.jsx` (Punkte der Notiz) und `NotizbuchView.jsx`
(Aufgaben). Die Maßnahmen im Protokoll (`ActionItems.jsx`) haben weiterhin
einen Zuständigen – dort hängen Erinnerung und Freimeldung an genau einer
Adresse.

### Fußzeile und Seitenzählung
`src/druckSeiten.js` – **Seitenumbruch von Hand.**

Die Fußzeile trägt die beiden Logos (klein, 8 mm), Projekt · Betreff und
„Seite x von y". Der Kopf trägt dafür allein den Betreff, linksbündig – im
Ausdruck und im PDF gleich.

**Warum von Hand:** eine Fußzeile auf jeder Seite kann ein Browser
(`components/PrintSheet.jsx` macht das mit `<tfoot>`), eine *Seitenzahl* nicht:
die CSS-Zähler dafür (`@bottom-center`, `counter(pages)`) kennt keine der
Druckmaschinen von Chrome, Edge und Firefox, und eine wiederholte Fußzeile
steht auf jeder Seite gleich da. Bei einem Dokument, das unterschrieben und
abgeheftet wird, ist die Zahl aber der Punkt.

Das Druck-HTML ist dazu gegliedert:

```html
<div class="gruppe" data-quer="0" data-schmal="0">
  <div class="atom">…</div>             <!-- bleibt am Stück -->
  <div class="fliess">…</div>           <!-- Kinder werden einzeln zu Atomen -->
  <table class="atom teilbar">…</table> <!-- wird zeilenweise getrennt -->
</div>
```

- Jede Gruppe hat ihre eigene Ausrichtung, weil im Format „gemischt" der Text
  hochkant und die Punktetabelle quer steht.
- **Gemessen wird in der Breite, in der gedruckt wird** (Seite minus Ränder);
  `printNote` stellt die Iframe-Breite je Gruppe um. Eine Regel, die nur im
  fertigen Blatt gilt (etwa die schmale Textspalte im Querformat), muss auch
  beim Messen gelten – sonst wird in voller Breite gemessen und in halber
  gesetzt, und der Text läuft in die Fußzeile.
- Gemessen wird **erst, wenn alle Bilder geladen sind**; ein leeres Bild ist
  0 hoch und verfälscht die Seitenzahl.
- Eine getrennte Tabelle bekommt auf jedem Blatt ihren Kopf wieder (`<thead>`
  wird geklont).
- Ein Stück, das allein höher ist als eine Seite, bekommt sein eigenes Blatt
  und läuft notfalls über – abschneiden wäre schlimmer.
- Schlägt der Umbruch fehl, wird **ohne** Fußzeile gedruckt statt gar nicht
  (`try/catch` in `printNote`).
- Im PDF ist es einfacher: die Fußzeile wird am Ende über `getPages()`
  gezeichnet, wenn die Zahl der Seiten feststeht – wie im Protokoll-PDF.
  `ensureSpace` lässt dafür unten `FUSS_H` frei.
- Die Mängelliste hat ihren eigenen Schalter im Dialog, Vorgabe quer.

- **Ein Punkt ohne Zuständigen und Frist ist eine Feststellung, mit beidem eine
  Aufgabe** – derselbe Datensatz, dieselben Felder wie eine Maßnahme
  (`emptyActionItem` plus `topic`).
- Reihenfolge änderbar (Pfeile); die Nummern laufen mit, sonst stimmt der
  Verweis „Punkt 3" aus dem Protokoll nach dem Verschieben nicht mehr.
- Unter `md` wird aus der Tabelle eine gestapelte Liste – sechs Spalten sind
  auf einem Telefon nicht zu bedienen.
- **Nur ausgefüllte Zeilen gehen ins Protokoll.** Eine Zeile mit bloßem Thema
  aus einer Vorlage („Termine", ohne Text, ohne Zuständigen, ohne Frist) ist
  ein leeres Gerüst; daraus darf keine Maßnahme werden.
- In der Maßnahme steht `Thema: Text` (ohne Text bleibt der Doppelpunkt weg).
- Im Ausdruck fällt die Spalte „Thema" weg, wenn keine Zeile eine hat; im PDF
  steht das Thema fett über dem Text der Zeile (eine eigene Spalte wäre bei A4
  und fünf weiteren Spalten zu schmal).


Eine Aktennotiz oder ein Telefonat endet oft mit „X kümmert sich bis Freitag".
Bisher stand das im Fließtext und damit nirgends, wo jemand nachsieht. Das
**Notizbuch** hatte schon eine Aufgabenliste (`tasks` mit `assignedTo`,
`dueDate`), die **Notizen** (`notes`) nicht.

- Die Felder sind die der Maßnahme (`emptyActionItem`), nicht eigene: so ist
  die Übernahme ins Protokoll eine Kopie und keine Übersetzung.
- **Übernahme ins Protokoll** (`handleAddNoteTasksToProtocol` in `App.jsx`) –
  derselbe Weg wie beim Mangel. Die Maßnahme trägt `noteId` + `noteTaskId`, die
  Notizaufgabe merkt sich `protocolRef` und wird nicht zweimal übernommen.
  Erst dort hängen Mahnwesen, Freimeldung und Maßnahmen-Dashboard.
- **Rückkanal** (`notizSpiegel` in `server/maengel.js`): ab der Übernahme führt
  die Maßnahme, der Zustand der Notizaufgabe folgt ihr – alle vier Zustände,
  ohne Umbenennung. Zuständiger und Frist laufen **nicht** mit, aus demselben
  Grund wie beim Mangel.
- Ausgabe: Aufgabentabelle im Ausdruck (`buildNotePrintHtml`), im PDF
  (`src/notePdf.js`) und in der Notiz-E-Mail (`/api/notes/:id/send-email`).
- **Bewusst nicht gebaut:** eigene Freimelde-Links für Notizaufgaben. Die
  Token-Tabelle hängt an `protocolId`; wer eine Notizaufgabe freimelden lassen
  will, übernimmt sie ins Protokoll – dafür ist die Übernahme da.

### Notizbuch (projektintern, 2 Ebenen)
Projekt-Dashboard-Kachel „Notizbuch" → `NotizbuchView.jsx`. Ebene 1 = Hauptthema,
Ebene 2 = Notizen mit Rich-Text + interner Aufgabenliste (Checkbox, Zuständiger,
Frist). Datenhaltung `useNotebook.js`: Server `notebooks`-Tabelle
(`GET/PUT /api/notebooks/:projectId`, Auto-Save), lokal `localStorage`.
Drucken via `window.print()`, E-Mail über `/api/notebooks/:projectId/send-email`.

### Notiz-Teilnehmer & Verteiler aus Kontakten
`NotesList`: Notizen haben `participants[]` (aus Projektkontakten **und**
projektübergreifender Kontaktdatenbank `allContacts`, dedupliziert per E-Mail bzw.
Name+Firma). Der E-Mail-Verteiler ist mit den Teilnehmern vorbelegt und lässt sich
per Suchfeld um beliebige Datenbankkontakte ergänzen. Teilnehmer erscheinen in
Druck/PDF und in der server-seitigen Notiz-E-Mail.

### Kontaktdatenbank bearbeitbar
`ContactDatabase`: „Neuer Kontakt" + Bearbeiten-Stift je Zeile. Speichern
synchronisiert in **alle zugeordneten Projekte** (Abgleich per E-Mail- oder
Name+Firma-Key); Projektzuordnung per Checkboxen (hinzufügen/entfernen).
Felder Firma/Gewerk/Funktion mit `<datalist>`-Autovervollständigung aus
bisherigen Einträgen.

### RichTextEditor: Tab = Unterpunkt
Eigene Extension `SmartIndent` (in `RichTextEditor.jsx`): Tab rückt den Listenpunkt
ein; liegt der Cursor in einer **nummerierten** Liste, wird die neu erzeugte
Unterebene automatisch in eine **Punkt-Aufzählung** umgewandelt (1. → •).
Shift-Tab rückt aus.

### Vorgänger-Kette / Carryover
`predecessorId` → `getChainNo()` → `buildProtocolNo()`. Carryover via `useEffect`,
Guard über `carriedForRef` + persistentem `itemCarriedFrom` (verhindert
Doppelübernahme in React Strict Mode bzw. nach Wieder-Öffnen).

### Agenda-Entwurf (hierarchisch)
Hauptpunkte des Vorgängers (level 1, ohne `linkedFromAgendaId`) erscheinen als
unveränderbare Abschnitte; neue Punkte hängen über `linkedProtocolItemId` darunter.
`promoteAgenda()` übernimmt beim Abschließen nur ungelinkte Punkte (Dedup über
`existingLinkedIds`).

### Projektkontakte-Verschlüsselung (crypto.js)
PBKDF2 → AES-GCM; Salt/IV im Projekt, entschlüsselte Kontakte nur im
`decryptedContacts`-State (nie persistiert), Schlüssel pro Projekt im Speicher.

### Projekt-Export / -Import
Export = JSON `{ exportType:'project', project, protocols }`, Kontakte
**entschlüsselt**, Crypto-/Passwortfelder geleert, **ohne Anhänge**. Import vergibt
neue IDs und remappt `predecessorId` über eine `idMap`.

### Export-Formate
Word (`exportDocx.js`, `exportParticipantsList.js`), CSV (Semikolon + UTF-8 BOM),
Print/PDF (`window.print()`, `@page A4`).

---

### Jede Maßnahme zeigt ihren Protokollpunkt
`punktZuMassnahme`, `punktLabel`, `massnahmenZuPunkt` in `src/utils.js`.
Prüfung: `npm run pruefe:punktbezug`.

Eine Maßnahme, die in einem Punkt entsteht, trägt dessen ID in
`protocolItemId`. Das reicht im Protokoll, in dem sie entstanden ist.

**Im Folgeprotokoll reichte es nicht.** Der Punkt wird beim Übernehmen
kopiert und bekommt eine neue ID (`carryProtocolItems`), die Maßnahme zeigte
aber weiter auf die alte. Der Bezug war damit genau dort verloren, wo man ihn
braucht: Offene Maßnahmen laufen von Sitzung zu Sitzung mit, der Fall ist der
Normalfall. Sichtbare Folgen: kein „Pkt. …"-Hinweis mehr, und die Maßnahme
stand im Ausdruck nicht mehr unter ihrem Punkt.

Zwei Vorkehrungen:
1. `handleActionCarryover` zieht den Verweis beim Übernehmen mit. Damit trägt
   die Kette über beliebig viele Sitzungen.
2. `punktZuMassnahme` sucht zweistufig: erst die ID selbst, dann der Punkt,
   der von ihr abstammt (`carriedFromId`). Das fängt die Altdaten ab, in denen
   Punkt 1 noch nicht gegriffen hat.

**Nie die rohe ID vergleichen.** Wer `t.protocolItemId === item.id` schreibt,
verliert die Übernahmen wieder. Dafür gibt es `massnahmenZuPunkt`; benutzt in
`ProtocolItems.jsx`, `protocolPdf.js` und `exportDocx.js`. Beim Löschen eines
Punktes zählen auch dessen `carriedFromId`, sonst bleiben die Aufgaben einer
übernommenen Gruppe als Waisen stehen.

Gezeigt wird der Bezug in: Maßnahmenliste im Editor (Badge), Maßnahmen-
Übersicht über alle Projekte (unter der Protokollnummer), Protokoll-PDF
(erste Angabe der Metazeile), Word-Export (eigene Spalte „Punkt") und in der
Aufgaben-E-Mail an den Zuständigen.

### Seit wann es eine Maßnahme gibt
`emptyActionItem().createdAt` und `massnahmeErstellt` in `src/utils.js`.

Maßnahmen hatten **kein Datumsfeld**. Neu angelegte bekommen seit Dezember
2026 `createdAt` — und zwar, wie der Protokollpunkt, das Datum der
**Besprechung**, nicht den Zeitpunkt der Eingabe. Bei Vor- und Nachbereitung
stünde sonst ein Tag da, an dem niemand darüber gesprochen hat. Beim
Übernehmen bleibt es stehen: Die Frage lautet „seit wann steht das drin",
nicht „wann wurde es zuletzt kopiert".

**Für Altdaten wird hergeleitet.** `massnahmeErstellt` verfolgt die
Übernahmekette über `carriedFromId` zurück bis zu dem Protokoll, in dem die
Maßnahme zuerst stand, und nimmt dessen Besprechungsdatum. Ohne das stünde
bei jeder übernommenen Altmaßnahme das Datum der aktuellen Sitzung — also
gerade bei denen falsch, die am längsten mitlaufen und bei denen die Frage am
häufigsten aufkommt. Die Suche hat einen Ringschutz; eine abgerissene Kette
endet beim letzten bekannten Datum.

Gezeigt in der Maßnahmenliste (Editor und seitliches Panel) und in der
Maßnahmen-Übersicht, jeweils als „erstellt TT.MM.JJJJ", sowie in der
Aufgaben-E-Mail.

### Fremdes Protokoll einlesen
`src/fremdProtokollText.js`, `src/fremdLesen.js`, `server/fremdprotokoll.js`,
`FremdprotokollModal.jsx`. Prüfung: `npm run pruefe:fremdprotokoll`.

Das Protokoll eines anderen Büros wird als **Fremdabschnitt** ins laufende
Protokoll gehängt. Damit greift alles Vorhandene: ein- und ausklappen,
verschieben, den ganzen Abschnitt in einem Zug löschen.

**Zwei Behälter-Ebenen, weil ein fremdes Protokoll selten ein Einzelstück ist**
(`fremdAnhaengen`, `fremdKontext`, `fremdZiele` in `src/utils.js`):

    2      fremd.rolle 'reihe'     TGA-Besprechung
    2.1      fremd.rolle 'ausgabe' Nr. 12 vom 02.12.2026
    2.1.1      fremdNr '4.2'       Lüftungszentrale
    2.2      fremd.rolle 'ausgabe' Nr. 13 vom 09.12.2026

Die **Reihe** heißt ohne Nummer (`fremdReiheTitel` streicht ein „Nr. 12" am
Ende der Bezeichnung) — sonst hieße sie für immer nach ihrer ersten Ausgabe.
Drei Ebenen sind das Maximum von `renumberItems`; das trägt, weil die
Gliederung des fremden Protokolls in `fremdNr` steckt und nicht in der eigenen
Einrückung.

Fehlt `fremd.rolle`, ist es eine **Ausgabe** — so lesen sich die Altdaten aus
der Zeit vor den Reihen. Hängt man an ein solches Einzelstück eine
Folgeausgabe, baut `fremdAnhaengen` die Reihe darüber und rückt den Bestand
eine Ebene ein (Fall 3; über Ebene 3 hinaus wird geklemmt statt verschoben).
`renumberItems` liegt deshalb seit Dezember 2026 in `utils.js` und nicht mehr
in `ProtocolItems.jsx`: Das Einhängen muss selbst neu nummerieren.

**Die Regel, die alles andere bestimmt: Nummern und Fristen kommen aus dem
Dokument, nicht aus dem Modell.** Ein fremdes Protokoll ist die Aussage eines
Dritten; steht darin „Pkt. 4.2, Frist 15.01.", muss genau das herauskommen.
Deshalb:

1. **Der Browser liest zuerst**, mit `pdfjs` (liegt wegen der Planvorschauen
   ohnehin im Projekt, wird nachgeladen). Entscheidend sind die
   **Koordinaten**: Gleiche Höhe ist eine Zeile, ein Abstand über 11 Punkt ist
   ein Spaltensprung. Ohne das ergibt ein Protokoll in Tabellenform
   Buchstabensalat über die Spalten hinweg.
2. `punkteAusZeilen` liest die Nummern aus der ersten Spalte. Ein Datum dort
   ist ein Termin, kein Punkt (sonst entsteht an jeder Terminzeile ein
   Phantompunkt).
3. **Erst dann die KI**, und sie bekommt die gefundenen Nummern vorgegeben.
   `punkteAus` auf dem Server verwirft jede Nummer, die nicht im Dokument
   stand, und übernimmt den Punkt lieber ohne Nummer.
4. Fristen laufen durch `fristAus` (gemeinsam mit der Mitschrift in
   `server/kiText.js`): nur ein echtes ISO-Datum in sinnvoller Nähe.

**Ein Scan hat keine Textebene.** `istScan` schlägt unter 80 Zeichen je Seite
an; das Fenster sagt das dann sofort, statt eine leere oder erfundene Liste zu
liefern. Texterkennung gibt es nicht.

**Kennzeichnung, und zwar bis in den Ausdruck.** Die Behälter tragen
`fremd: { rolle, bezeichnung, nummer, datum, verfasser, eingebundenAm,
ausgeblendet }` und im Text
den Satz „Wiedergabe des Protokolls eines Dritten, keine Übernahme in die
eigene Verantwortung". Die Punkte tragen `fremdNr`, ihre Nummer im fremden
Protokoll. Beides ist grau hinterlegt und wird **mitgedruckt**: Ein fremdes
Protokoll darf nicht aussehen wie eine eigene Feststellung.

`fremdNr` steht bewusst **nicht** in `no`: `renumberItems` schreibt alle
Nummern neu, sobald irgendwo ein Punkt gelöscht wird, und dann wäre gerade die
Nummer weg, die man im Gespräch mit dem anderen Büro braucht.

Word-Dateien kann das Tool nicht lesen (an Bord ist nur ein Word-Schreiber);
das Fenster sagt es und bietet das Einfügen an.

**Von Hand kennzeichnen.** Nicht jedes fremde Protokoll kommt als Datei;
manches wird abgetippt oder aus einer Mail eingefügt. `alsFremdKennzeichnen`
in `ProtocolItems.jsx` setzt `fremd` an einem vorhandenen Punkt, derselbe Knopf
nimmt es zurück. Angeboten wird es nur an Punkten, die nicht schon in einem
fremden Abschnitt stehen.

**Ausblenden heißt: nicht mitdrucken.** `fremd.ausgeblendet` am obersten
Behälter; `fremdAusgeblendet` und `sichtbareItems` (`src/utils.js`) filtern
PDF (`protocolPdf.js`), Word (`exportDocx.js`), Gesamtprotokoll und — über
`no-print` an der Zeile — den Ausdruck. Am Bildschirm bleibt der Abschnitt
erreichbar: Man muss darin arbeiten können, auch wenn er nicht in den Umlauf
geht.

Die Nummern der übrigen Punkte bleiben dabei stehen, im Ausdruck entsteht also
eine Lücke. Das ist die richtige Seite des Tauschs: Eine Maßnahme, die auf
„Pkt. 2.1" verweist, und der Punkt im Folgeprotokoll müssen dieselbe Nummer
behalten; eine Nummerierung nur für den Druck wäre eine zweite Wahrheit.

**Einzelne Punkte übernehmen.** An jedem fremden Punkt stehen „als Punkt" und
„als Maßnahme" (`fremdUebernehmen` in `ProtocolItems.jsx`). Von einem fremden
Protokoll sind meistens zwei oder drei Punkte relevant, nicht alle vierzig;
der Fremdabschnitt ist die Arbeitsgrundlage, das Übernommene ist das Eigene.

Die **Quelle steht im Text**, nicht nur in einer Verknüpfung: „Quelle:
Protokoll der TGA-Besprechung Nr. 12 vom 02.12.2026, Pkt. 4.2". Wer den
Fremdabschnitt später löscht, soll an der übernommenen Stelle immer noch
lesen können, woher sie stammt. Aus demselben Grund bekommt die übernommene
Maßnahme **keine** `protocolItemId` auf den fremden Punkt: Sie würde beim
Löschen des Abschnitts mitverschwinden.

Die Herkunft kommt aus den **Titeln der Behälter** (Reihe und Ausgabe, mit
Komma verbunden), nicht aus ihren Einzelteilen. Der Titel wurde beim Einhängen zusammengesetzt und ist seitdem
womöglich korrigiert worden; ihn neu zu bauen hieße, eine zweite Wahrheit zu
führen, und stand beim ersten Versuch prompt als „Nr. 12 Nr. 12" da.

### Einen älteren Protokollpunkt löscht man nicht mit einem Klick
`loeschFolgen`, `removeFragen` in `ProtocolItems.jsx`.

Der Löschknopf hat vorher **ohne jede Rückfrage** gelöscht, und zwar den
ganzen Teilbaum samt der Aufgaben, die an den Punkten hingen. Bei einem Punkt,
der seit Wochen mitläuft, ist das ein stiller Verlust: In der Protokollkette
klafft danach eine Lücke, und sie fällt erst auf, wenn jemand nachfragt.

Gefragt wird jetzt **abgestuft**, damit die Rückfrage nicht zur Gewohnheit
wird, die man wegklickt:

| Punkt | Verhalten |
|---|---|
| frisch angelegt, ohne Unterpunkte und Aufgaben | wird sofort gelöscht |
| mit Unterpunkten oder Aufgaben | Rückfrage, die beides **zählt** |
| **älter** (`carriedFromId`, oder `createdAt` vor dem Protokolldatum) | Rückfrage mit dem Datum, seit dem er mitläuft, **und** dem Angebot „Freimelden statt löschen" |

„Freimelden statt löschen" setzt `status: 'erledigt'` und `carriedGray: true`:
Der Punkt bleibt grau stehen und ist weiter nachvollziehbar. Das ist in fast
allen Fällen der richtige Weg, deshalb steht er als eigener Knopf da und nicht
nur als Hinweis.

## 11. Bekannte Fallstricke

### Im PDF fällt kein Text ab (gefunden 07.12.2026)
`src/pdfText.js`, Prüfung `npm run pruefe:notizpdf`.

**Symptom:** Im Ausdruck standen zwei Texte übereinander, als hätte jemand
zweimal auf dieselbe Zeile geschrieben.

**Ursache:** In einem PDF gibt es keinen Textfluss. Was `drawText` an eine
Position zeichnet, steht dort – auch wenn es zu breit ist. Es fällt nicht ab,
es wird nicht abgeschnitten, es wird **über den Nachbarn gemalt**. Die Spalte
„Zuständig" der Punktetabelle wurde ohne Umbruch gezeichnet; seit eine
Zuständigkeit mehrere Personen tragen kann (`PersonenFeld`, Werte wie
`A (Firma) · B (Firma)`), lief sie regelmäßig quer über Frist und Status.
Dieselbe Lücke in den Kopfzeilen (Projekt, Kontakt, E-Mail).

**Regel:** Jeder Wert, der in eine Spalte gezeichnet wird, geht vorher durch
`wrapText` oder `personenZeilen` aus `src/pdfText.js`, und die Zeilenhöhe
richtet sich nach der **höchsten** Spalte der Zeile, nicht nach der ersten.

- `wrapText` bricht auch ein einzelnes Wort, das allein zu breit ist (lange
  E-Mail-Adresse, „Bauunternehmung-Mustermann-und-Söhne-GmbH"). Ohne das hilft
  der Umbruch nichts.
- `personenZeilen` trennt zuerst an den Personen (`·`) und bricht erst dann
  um: Eine Person je Zeile liest sich in einer Tabelle besser als ein
  Fließtext, der mitten im Namen umbricht. Für Werte ohne `·` ist es ein
  gewöhnlicher Umbruch, deshalb passt es auch für Projektnamen und Firmen.
- `src/pdfText.js` hat **bewusst keine weiteren Importe**: nur so lässt sich
  der Umbruch in einer Prüfung mit den echten Schriftmaßen aufrufen
  (`scripts/pruefe-notizpdf.mjs` misst mit `widthOfTextAtSize`, ob jede
  erzeugte Zeile in ihre Spalte passt – auch der Fall aus dem Ausdruck).

Im HTML-Ausdruck gibt es das Problem nicht, dort fließt der Text. Die
Wertzellen haben trotzdem `overflow-wrap:anywhere` bekommen, damit auch ein
überlanges Wort nicht aus der Zelle läuft.


### Das eigene SSE-Echo (gefunden 07.12.2026)
`src/hooks/selbstEcho.js`, benutzt von `useNotes`, `useProtocols`, `useProjects`.

**Symptom:** Beim Tippen hakt die Oberfläche, und der Cursor springt ans Ende
des Eingabefeldes. Vereinzelt fehlen die zuletzt getippten Zeichen.

**Ursache:** Jede Änderung geht nach 400 ms Schreibpause an den Server, der
sie über SSE an **alle** Browser zurückruft, auch an den Absender. Erkannt
wurde das eigene Echo an `_st`, dem Zeitstempel des zuletzt **bestätigten**
Schreibvorgangs. Der steht aber erst fest, wenn die Antwort da ist, und das
Echo ist schneller: Der Server sendet es, bevor er antwortet.

```
t0  Schreibpause → PATCH mit Stand A geht raus
t1  Echo für A trifft ein; _st steht noch auf dem Stand davor → Vergleich daneben
t2  der Browser holt die Notiz und bekommt A
t3  inzwischen wurde weitergetippt, lokal steht B
t4  A ersetzt B  →  Zeichen weg, Cursor ans Ende
```

**Gemessen** an einem echten Server, zehn Zeichen mit je 450 ms Abstand:
vorher **12** Rückholungen der eigenen Notiz, nachher **0**.

**Zwei Vorkehrungen, beide nötig:**
1. `merkeEigenen` wird aufgerufen, **bevor** geschrieben wird – damit ist das
   Echo erkennbar, egal wie schnell es zurückkommt.
2. `istAelter` verhindert grundsätzlich, dass ein älterer Stand einen neueren
   überschreibt. Das deckt auch die Fälle ab, die durch Punkt 1 fallen.

`_st` bleibt, wofür es da ist: zu entscheiden, **ob** gespeichert werden muss.
Es vorab zu setzen wäre der naheliegende, aber falsche Weg – eine
fehlgeschlagene Anfrage würde dann nie wiederholt.

Der Rich-Text-Editor fing den Fall schon länger ab (`RichTextEditor.jsx` setzt
nichts von außen, solange er den Fokus hat). Deshalb fiel es vor allem in den
einfachen Eingabefeldern auf – während der Editor im selben Moment still die
letzten Zeichen verlor.


### `server/node_modules` darf nie ins Abbild (26.11.2026)
`.dockerignore` enthielt `node_modules/`. **Dieses Muster trifft nur den Ordner
ganz oben.** Ein `server/node_modules`, das beim lokalen Testen entsteht, wurde
von `COPY server/ ./server/` ins Abbild kopiert – mit den **Windows**-Binär-
dateien von `better-sqlite3`. Im Container gewinnt `/app/server/node_modules`
gegen `/app/node_modules`, und der Server stirbt beim Start:

```
Error loading shared library .../better_sqlite3.node: Exec format error
```

Der Deploy meldete trotzdem „Fertig" – `compose up -d` ist zufrieden, sobald
der Container **läuft**. Sichtbar wurde es erst als
`ERR_CONNECTION_REFUSED` im Browser.

Zwei Lehren, beide eingebaut:
- `.dockerignore` ignoriert jetzt `**/node_modules/` – auf jeder Ebene. Der
  Deploy baut aus der **Arbeitskopie**, nicht aus Git: was lokal herumliegt,
  landet im Abbild.
- `deploy-nas.ps1` prüft nach dem Start, ob der Server wirklich antwortet
  (zehn Versuche, `/api/health` im Container), und zeigt sonst die letzten 30
  Zeilen des Containerprotokolls und bricht mit Fehler ab.

**Reproduzieren ohne NAS:** `docker build -t kp:test .` und
`docker run --rm -p 3991:3000 kp:test` – der Absturz zeigt sich in den ersten
Sekunden.


1. **React Strict Mode** doppelt → `carriedForRef`/`itemCarriedFrom`-Guards.
2. **Tiptap controlled input:** `lastEmittedRef` trennt eigene von externen Änderungen.
3. **`window.location.reload()`** in SPA = zurück zur Startseite → `onRefresh`/`refetch*` nutzen.
4. **Docker-interne IP** (172.17.0.2) ≠ LAN-IP → `PUBLIC_URL` setzen (lokal: `start-local.ps1`, NAS: compose).
5. **ENV-Änderung an docker-compose.yml:** Container **löschen + neu erstellen**.
6. **NAS-Deploy:** `scp -O` (kein SFTP), CRLF→LF im SSH-Befehl, voller docker-Pfad für NOPASSWD-sudo, Skript reines ASCII.
7. **SQLite-Migration:** `komplizen.db` **inkl.** `-shm`/`-wal` + `attachments/` kopieren.
8. **Projekt-Export** enthält **keine Anhänge** (nur Metadaten).
9. **`promoteAgenda()`** prüft `existingLinkedIds` vor Erstellung – sonst Duplikate.
10. **Synology kein SFTP-Subsystem** → Uploads immer über klassisches SCP (`-O`).
11. **DSM-Login braucht erreichbares `SYNOLOGY_URL`** (Port 5000/5001); fällt die NAS-API aus, schlägt der Login fehl.
12. **SMTP Microsoft 365** mit Sicherheitsstandards gesperrt → Graph nutzen.
13. **ParticipantsList** (Teilnehmer im Protokoll) ≠ **BeteiligtenModal** (Projektbeteiligtenliste).
14. **Marke nie hart eintragen** → `betreiber.js` / `brand.js` (siehe §9). Platzhalter
    wie `${MARKE}` wirken nur in Template-Literalen — in einem einfachen String
    stehen sie wörtlich in der E-Mail.

---

## 12. Neue App ins Dashboard aufnehmen (Checkliste)

Für jede weitere Anwendung im Synology-Dashboard analog zu dieser App:

1. Eigenes Repo + zweistufiges `Dockerfile` (Build → schlankes Prod-Image).
2. Ordner `/volume1/docker/<app>/` mit `docker-compose.yml`, `data/`, `logs/`.
3. **Eindeutiger Außenport** (3001, 3002, …); intern frei wählbar.
4. `GET /api/health` bereitstellen (Healthcheck + Dashboard-Status).
5. **DSM-Login** über `SYNOLOGY_URL` (gemeinsames Benutzerverzeichnis).
6. Reverse-Proxy-Eintrag (Pfad oder Subdomain) in DSM ergänzen.
7. System-E-Mails/öffentliche Seiten im **KOMPLIZEN**-Branding (Arial).
8. Deploy-Skript nach Vorbild `deploy-nas.ps1` (build → save → `scp -O` → ssh-swap).
9. Secrets nur in der NAS-`docker-compose.yml`, **niemals in Git**.

---

## 13. Git-Workflow

```bash
git add <files>
git commit -m "Beschreibung

https://claude.ai/code/session_01XnNnKskcg4ceXSVgJcGC9U"
git push -u origin claude/protocol-tool-meetings-tIoZX
```
Bei Push-Fehlern: bis zu 4 Retries mit exponential backoff (2s, 4s, 8s, 16s).

**Update/Deploy auf die NAS (Kurzform – ein Befehl):**
```powershell
.\update.ps1
```

**Update/Deploy auf die NAS (Langform – falls update.ps1 nicht verfügbar):**
```powershell
git fetch origin
git checkout claude/protocol-tool-meetings-tIoZX
git pull origin claude/protocol-tool-meetings-tIoZX
.\deploy-nas.ps1
```

**WICHTIG für Claude:** Am Ende jeder abgeschlossenen Aufgabe immer den Deploy-Befehl anfügen:
```powershell
.\update.ps1
```

**Zurückschalten, wenn ein Deploy etwas kaputt gemacht hat:**
```powershell
.\rollback-nas.ps1
```
```powershell
.\rollback-nas.ps1 a807b33
```
Ohne Angabe zeigt das Skript die Fassungen auf der NAS und welche gerade
läuft; mit Angabe schaltet es auf diese zurück und prüft danach, ob der Server
antwortet.

Jeder Deploy legt das Image zweimal ab: als `latest` und unter dem
Git-Kurz-Hash (ein Bau aus ungesichertem Arbeitsstand heißt `<hash>-offen`).
Die jüngsten fünf Fassungen bleiben auf der NAS liegen. Zurückschalten hängt
nur den Namen `latest` um und startet den Container neu, **braucht also kein
Docker** und geht von jedem Rechner aus.

Bis zum 30.11.2026 stand im Deploy ein `docker image prune -f`. Das warf genau
das Image weg, das man im Fehlerfall braucht: Das vorige verlor beim Laden
seinen Namen und galt damit als unbenutzt. Ging ein Deploy schief, gab es
keinen Weg zurück, nur einen neuen Bau aus einem älteren Stand, und der
braucht wieder Docker auf dem Arbeitsplatzrechner.

**Fallstrick beim Ändern der Skripte:** Windows PowerShell hängt beim
Durchreichen an `ssh` an die **letzte** Zeile ein Wagenrücklaufzeichen. Die
Zeilen davor stellt das vorhandene `-replace` auf Unix-Enden um, diese eine
nicht. Hieße sie `done`, suchte die Shell auf der NAS das Schleifenende
vergeblich (`syntax error: unexpected end of file`). Beide Skripte enden
deshalb auf eine Kommentarzeile.

Was bei Ausfall von Rechner oder NAS zu tun ist, steht in
[docs/NOTFALL.md](docs/NOTFALL.md).

---

## 14. Aktueller Stand

> Stand: 2026-08-28 · Branch `claude/protocol-tool-meetings-tIoZX` · letzter Commit `271089e`

### Deployment (PowerShell)
- `update.ps1` = `git fetch/checkout/pull` + Aufruf von `deploy-nas.ps1`.
- `deploy-nas.ps1`: `docker build` → `docker save` (.tar) → `scp -O` auf die NAS → per SSH `docker load` + `compose up -d`; .tar wird lokal wieder gelöscht.
- **Kein** `Start-Process`, **keine** Stderr-Umleitung im Deployskript. Die Datenbank liegt im NAS-Volume und wird beim Deploy nicht angefasst; nur der Container wird getauscht.

### Lokales Verifikationsmuster (nur für Claude-Testläufe)
- Test-Server: `Start-Process node -ArgumentList "server/index.js" -PassThru -NoNewWindow -RedirectStandardOutput <scratch>\srvN.log -RedirectStandardError <scratch>\srvN.err`, eigener `DB_PATH`/`LOG_PATH` im Scratchpad, freier Port (3475–3482 genutzt).
- PID in `srvN.pid` merken; nach dem Test Prozess stoppen und Scratch-Dateien löschen (`srvq2.err` etc. sind temporäre Testartefakte, gehören **nicht** zum Projekt).
- Pipe an `Select-Object` beendet den Server sofort → Start immer ohne Pipe.
- `node -e "require('better-sqlite3')(...)"` nur aus dem Projektverzeichnis (node_modules).
- Der Server braucht Abhängigkeiten, die **nicht** in der Wurzel liegen
  (`nodemailer`, `puppeteer-core`, …). Für einen lokalen Lauf einmal
  `cd server && npm ci --omit=dev`. Das legt `server/node_modules` an – das ist
  in Ordnung (Git und Docker ignorieren es), siehe aber den Fallstrick unten.

### Zuletzt behobene Fehler (Ursache → Lösung)
- **Ein Freigabe-Link im Feld „NAS-Projektordner"** (14.12.2026) → in das Feld wurde `https://gofile.me/…` eingetragen, der Link aus „Datei freigeben" in DSM. Das Tool meldet sich mit dem eigenen Dienstkonto bei der File Station an und braucht den **Pfad**, nicht einen Link, der fremden Leuten Zugang gibt. Gespeichert wurde er trotzdem, und die Ablage blieb ohne erkennbaren Grund leer. **Ein Feld, das jede Eingabe annimmt, erzeugt Fehler, die niemand sieht.** Jetzt: `pfadProblem()` weist Links, Windows-Pfade und relative Pfade mit Begründung ab, und daneben steht „Ordner wählen" — blättern statt tippen. Prüfreihe: `npm run pruefe:ordnerwahl`.
- **Ein Konto konnte sich nie anmelden** (`MG`, 14.12.2026) → in der Datenbank stand `"MG "` – beim Anlegen war ein Leerzeichen mitkopiert worden. `username` ist PRIMARY KEY, SQLite vergleicht TEXT bitgenau, also fand `db.users.get('MG')` nichts, und die Maske zeigte nur „Ungültige Anmeldedaten“. **Ein unsichtbares Zeichen macht ein Konto unerreichbar, ohne dass es irgendwo auffällt.** Jetzt: Eingabe wird beim Anmelden und beim Anlegen getrimmt, Leerzeichen im Namen werden abgewiesen, und findet der exakte Vergleich nichts, greift `db.users.findLose()` – Treffer ohne Rücksicht auf Schreibweise und Leerzeichen, **nur wenn er eindeutig ist** (im Bestand gibt es `sb` und `SB` als zwei Konten; mehrdeutig heißt abgewiesen). Die Sitzung trägt ab jetzt den Namen **aus der Datenbank**, nicht den getippten – sonst läuft die nächste Anfrage ins Leere. Prüfreihe: `npm run pruefe:anmeldung` (gegen den echten Server; `loginLimiter` lässt nur 10 Versuche je 15 Minuten zu, die Reihe braucht 6).
- **„Zu viele Anfragen" (429) beim Tippen** → Rate-Limits waren 300/15 min global und 120 Schreibvorgänge/min, geteilt pro IP. Jetzt 6000/15 min bzw. 600/min, gezählt **pro Nutzer** (Token, `ipKeyGenerator` als Fallback).
- **Arbeitsverlust bei 401/429** → Server-Antworten wurden im Sync still verworfen (`console.warn`). Jetzt `assertSaveOk()` (`src/serverSaveError.js`) + **automatischer Wiederholungsversuch** (3 s → 30 s) in `useProjects`/`useProtocols`; Auto-Save-Debounce 400 → 900 ms; `beforeunload`-Warnung bei ungespeichertem Stand.
- **Abmeldung über Nacht** → `expires_at` (ISO mit „T") wurde gegen `datetime('now')` (Leerzeichen) verglichen; Sitzung galt bis Tagesende und war am Folgetag ungültig. Jetzt identisches ISO-Format (`strftime('%Y-%m-%dT%H:%M:%fZ')`), `SESSION_HOURS` = 14 Tage **Inaktivität** + gleitende Verlängerung in `resolveToken()`.
- **Wetter-Geocoding** → PLZ liefert keine Treffer (nur Ort verwenden); „Duesseldorf" wird nicht gefunden, „Düsseldorf" schon → Umlaut-Varianten werden probiert, Ergebnis gecacht.
- **Sprung zum neuen Protokollpunkt** → `focus()` scrollt selbst und überstimmte `scrollIntoView`; jetzt `focus({ preventScroll: true })` zuerst. `behavior: 'smooth'` entfällt (wird bei „Bewegung reduzieren" unterdrückt), stattdessen `'auto'`.
- **Ein blosses „nochmal" holte eine Fundstelle** (`kontext.js`, 27.11.2026) → `noch`, `mal` und `wieder` standen einzeln in den Füllwörtern, zusammengeschrieben fehlte es. Solange „nochmal" überall stand, fing die Häufigkeitsregel es ab; als im Handbuch genau **ein** „nochmaliges" stand, wurde daraus ein seltenes – also schwer wiegendes – Suchwort. **Seltenheit misst Trennschärfe nur bei Wörtern, die überhaupt etwas bedeuten.** Jetzt in `FUELLWOERTER`: `nochmal`, `nochmals`, `erneut`.
- **`pruefung-assistent.js` brach im Neuigkeiten-Teil ab** (27.11.2026) → `offenFuer` zeigt nichts, was vor der eigenen Anmeldung liegt. Anna und Bert wurden im Lauf frisch angelegt, also sahen sie ab dem Tag keine Neuigkeit mehr, an dem der jüngste Eintrag in `neuigkeiten.md` älter war als heute – der Lauf scheiterte an einem Kalenderblatt, nicht an einem Fehler. Die Prüfung datiert beide jetzt direkt in der Prüf-Datenbank zurück (`created_at = 2020-01-01`). Über die Schnittstelle geht das nicht, und das soll so bleiben.
- **Ein Beispielwort im Handbuch kippte eine Prüfung** (`pruefung-assistent.js`, 12.12.2026) → Die Prüfung „ein seltenes Wort findet genau seine Stelle" suchte nach `Sprinklerzentrale`. Seit `e42f028` steht genau dieses Wort als Beispiel im Handbuch, der Assistent fand es dort zu Recht mit – und die Prüfung maß nicht mehr, was sie messen wollte. **Ein Suchwort in einer Prüfung muss im ganzen Abbild einmal vorkommen, das Handbuch eingeschlossen.** Die Prüfung nimmt jetzt `Löschwasserbehälter`.

### Getroffene Entscheidungen
- **Protokoll vs. Agenda:** Protokoll übernimmt **alle** offenen Punkte des Vorgängers inkl. Inhalten; die **Agenda zeigt nur Hauptpunkte** als Abschnitte (Unterpunkt nur, wenn ihm ein Agendapunkt zugeordnet ist). Das „Zuordnen zu"-Dropdown listet **alle** Ebenen.
- **Verteiler:** Empfänger der Wochen-/Statusberichte kommen ausschließlich aus dem Projekt-Verteiler; **ohne Verteiler wird nichts versendet**.
- **Maßnahmen-Zählung:** eine gemeinsame Definition (`liveActionItems`, `isMirrorAction`, `supersededActionIds`) – ohne BIM-/Planprüfungs-Spiegel und ohne ins Folgeprotokoll übernommene Vorgänger.
- **Protokollpunkt-Datum** = Besprechungsdatum (nicht Eingabezeitpunkt).
- **Wetter** über Open-Meteo, serverseitig, Standort = Ort der Bauherren-Anschrift, Zeitraum nach Tageshälfte (Vormittag 6–12, Nachmittag 12–18 Uhr).
- **Sitzungsablauf** wird per Overlay (`SessionExpiredModal`) abgefangen – **nicht** über den Login-Screen, damit ungespeicherte Eingaben erhalten bleiben.

### Personalplanung im Dashboard (Gelände)
- Die Personalplanung bleibt im Protokolltool; das Dashboard bindet die Ansicht
  per iframe ein (Registry-Zeile, keine zweite Datenhaltung).
- Reiter „Gelände" in der Personalplanung (`/personalplanung`) zeigt dieselbe
  Ansicht angemeldet; die Einbettseite `/gelaende` ist login-frei über das Token.
- Bauzustand aus den Projektdaten: nichts beauftragt → Hologramm, beauftragt und
  ruhend → Fundament, diese Woche geplant → Rohbau mit Kran, zuletzt bearbeitet →
  fertiges Gebäude. Soll aus dem Projektteam (Anteil × Kapazität).
- Three.js liegt als npm-Abhängigkeit bei und wird erst beim Öffnen geladen.

### Offene Aufgaben
- **Entscheidung ausstehend:** Konzept „Agenda = Ansicht auf die Protokollpunkte" (eine Datenquelle statt zwei Listen) – große Lösung vs. kleinere Variante; siehe Vorschlag im Verlauf.
- `ENTWICKLUNG.md` ist auf Stand 2026-07-26 und deckt die seitdem erfolgten Änderungen nicht ab.
- Freimelde-Seite (`openTasksFor`) filtert Spiegel-Einträge inzwischen, aber die Auswirkung auf bestehende Freimelde-Links ist nicht praktisch geprüft.
- `ACTION_ARTEN` (Planung/Ausführung/AG/GP) noch fest im Code – konfigurierbar machen wurde angeboten, nicht beauftragt.
- Baudokumentation/Mängel: kein Auto-Save (Speichern nur über Schaltfläche).
- Docker-Image ohne Liberation-Fonts → PDF-Metrik weicht minimal von Arial ab.
- Wetterabruf setzt Internetzugang der NAS und einen gepflegten **Ort** in den Projektdaten voraus.
- Gelände: Zuteilung per Drag (Person auf Projekt ziehen) ist noch nicht gebaut – Phase 2 des Musters.
- Gelände: ob die Embed-Shell des Dashboards eine externe `meta.embed_src` akzeptiert, ist noch nicht praktisch geprüft (Rückfall: `embed_mode = 'link'`).

---

## 15. (K)ompl(I)ze — der Assistent auf den Projektdaten

> Seit 04.11.2026. Erste von mehreren Integrationen, die je einen eigenen
> Assistenten bekommen. Das Papier dazu:
> `komplizen-dashboard/docs/ARCHITEKTUR_ASSISTENTEN.md`.

Beantwortet zwei Arten von Fragen: zu den Bauprojekten dieses Büros und zur
Bedienung des Programms. **Er liest nur** – anlegen, speichern und versenden
bleibt bei den Menschen.

### 15.0 Wie er heißt

In der Oberfläche heißt er **(K)ompl(I)ze**. Die Klammern greifen das
(K)-Logo des Hauses auf, und die beiden eingeklammerten Buchstaben ergeben
zusammen „KI" – das Wort steckt also im Namen, ohne dass es jemand
hinschreiben müsste. Dargestellt wird es in `Assistent.jsx` über die kleine
Komponente `Name`; die Klammerbuchstaben stehen in Sky (`#8FBEFF`).

**Nur die Anzeige trägt diesen Namen.** Die Routen heißen weiter
`/api/assistent/*`, die Dateien ebenso. Ein Name, der sich nach außen ändern
darf, soll nicht an Pfaden hängen, die danach alle mitwandern müssten.

Dieselbe Überlegung gilt auf der anderen Seite: Die KI-Rechner heißen seit
dem 04.11.2026 **`Komplize <letzte Stelle der IP>`** (`Komplize 54`,
`Komplize 190`), weil ihr Name unter jeder Antwort steht. Vorher standen dort
das Kürzel eines Kollegen und eine Kartenbezeichnung.

### 15.1 Die zwei Entscheidungen, auf denen alles steht

**Der Bot lebt hier, nicht im Dashboard.** Naheliegend wäre das Gegenteil
gewesen: Dort steht schon ein Assistent, dort steht die KI-Farm, und die
Leitung zu den Projektdaten gibt es seit September (`/api/stammdaten/*`).
Dagegen steht eine Zeile in `canAccessProject`:

```js
if (username === '__apikey__') return true
```

Der Dienstschlüssel des Dashboards sieht **jedes** Projekt, auch die
zugangsbeschränkten. Für die Personalplanung ist das richtig; ein Chatbot
darauf hätte genau die Grenze aufgehoben, um die es geht. Hier dagegen liegt
die Sitzung des Menschen, und `server/kontext.js` bekommt `canAccessProject`
hereingereicht – dieselbe Funktion, die auch die Oberfläche benutzt.

**Mit den KI-Rechnern spricht trotzdem nur das Dashboard.** Dort entscheidet
`ki._reservieren` nach Rang, gemeldeter GPU-Last und dem Schalter „nur leicht",
welche Karte eine Anfrage bekommt – das ist der Schutz für den Menschen, der an
der Maschine sitzt. Eine eigene Leitung zu LM Studio liefe daran vorbei.

### 15.2 Die Dateien

| Datei | Aufgabe |
|---|---|
| `server/ki.js` | Einzige Stelle, die das Dashboard kennt. Schickt `POST /api/ki/dienst/unterhalten` mit `X-KI-Key`, liest den SSE-Strom zurück. Wirft nie – jeder Fehlschlag kommt als `fehler`-Ereignis. |
| `server/kontext.js` | Der Rückgriff: baut den Systemkopf aus dem, was die Person sehen darf. Stichwortsuche, Zeichenbudget, Quellenangaben. |
| `server/assistent.js` | Die Routen, der Verlauf, das Strömen zum Browser. |
| `server/handbuch.md` | Das Nutzerhandbuch – **Laufzeitdatei**, keine reine Doku. Lag vorher als `Komplizen_Protokolle_Quelldokument.md` oben; das Produktionsabbild kopiert nur `server/` und `dist/`, dort wäre es nie angekommen. |
| `src/components/Assistent.jsx` | Das Fenster. Hängt in `wrap()` in `App.jsx`, also in jeder Ansicht. |
| `server/neuigkeiten.md` | Die Neuigkeiten selbst – **Laufzeitdatei**, von Menschen geschrieben (§15.3b) |
| `server/neuigkeiten.js` | Liest sie, merkt sich Gesehenes |
| `pruefungen/pruefung-assistent.js` | 111 Einzelprüfungen gegen echten Server und Attrappe. |

### 15.3 Wie der Systemkopf entsteht (`kontext.js`)

1. **Projekte filtern** mit `canAccessProject`. Protokolle und Notizen ohne
   Projektbezug bleiben sichtbar – genau wie in `GET /api/protocols`.
2. **Schwerpunkt bestimmen**: das offene Projekt, sonst ein in der Frage
   genanntes – aber nur bei **genau einem** Treffer. Bei zweien wäre die Wahl
   geraten, und eine geratene Mappe verdrängt echte Fundstellen.
3. **Stücke bewerten**: Protokollpunkte, Aufgaben, Bemerkungen, Notizen.
   Abdeckung zählt mehr als Häufigkeit – sonst gewinnt immer der längste Text.
4. **Füllen bis zum Budget.** **Weggelassen wird, nicht abgeschnitten**: Ein
   mitten im Satz gekappter Protokollpunkt sieht für das Modell aus wie ein
   vollständiger. Was nicht mehr hineinpasste, wird gezählt und mitgeteilt.

### 15.3a Zwei Fehler des ersten Betriebstags (04.11.2026)

Beide fielen erst im Echtbetrieb auf, beide sind gemessen.

**Das Fenster lief über.** Das Budget stand auf 17 000 Zeichen, gegriffen aus
dem Limit des Dashboards (`KI_MAX_INPUT` = 24 000). Maßgeblich ist aber das
Fenster des Modells, und LM Studio lädt `qwen3-14b` mit **8192 Token**:

```
Kopf 17000 + Verlauf 6000 + Antwort 1500 Token  ->  0 Zeichen Antwort
Kopf  9000 + Verlauf 3000 + Antwort  900 Token  ->  561 Zeichen, 3,2 s
```

Die erste Frage einer Unterhaltung passte noch, die zweite nicht mehr — dann
kam **gar nichts**. Ein übergelaufenes Fenster meldet keinen Fehler. Genau das
war der „abgerissen"-Fehler im Betrieb.

Zeichen je Token, gemessen am Handbuch über `usage.prompt_tokens`: 3,47 / 3,43
/ 3,38 / 3,40. Gerechnet wird mit **3,2**. Das Budget leitet sich jetzt aus
`KI_FENSTER_TOKEN` ab (Vorgabe 8192) — wird LM Studio größer geladen, gehört
die Zahl dort angepasst.

**„Irgendein Wort getroffen" war kein Auswahlkriterium.** Gemessen an den
ersten echten Fragen:

| Frage | Fundstellen vorher |
|---|---|
| „Hallo Test!" | 44 |
| „nochmal" | 29 |
| „wie kann ich ein neues projekt anlagen?" | 42 |

„Projekt" und „Protokoll" stehen in jedem Protokoll — wer danach sucht, findet
alles, und alles finden ist dasselbe wie nichts finden. Bei der Bedienfrage
verdrängten 42 Protokollschnipsel genau den Handbuchabschnitt mit der Antwort.

Drei Regeln dagegen:

1. **Seltenheit statt Vorkommen.** Jedes Suchwort wiegt `log(N/df)`. Wörter in
   mehr als 40 % aller Stellen (`ALLERWELT_AB`) fliegen ganz heraus — und
   stehen danach auch nicht mehr in der Quellenangabe, sonst behauptete die
   Oberfläche, danach sei gesucht worden.
2. **Abstand zur besten Stelle.** Mindestens 35 % ihrer Punkte
   (`STELLEN_SCHWELLE`), höchstens 10 Stellen (`STELLEN_HOECHSTENS`).
3. **Wortanfang statt Teilzeichenkette.** Vorher traf „hin" das Wort
   „Hinweis" und „test" das Wort „Testlauf". Das Wortende bleibt frei, damit
   „Projekt" auch „Projekte" trifft — im Deutschen hängt an jedem Wort etwas
   dran.

Dazu drei Regeln für die Art, wie Menschen wirklich tippen — alle drei
stammen aus echten Fehlschlägen am 04.11.2026, bei denen der Bot mangels
Fundstelle eine Oberfläche **erfunden** hat:

4. **Schreibweisen angleichen** (`angleichen`): `ß`→`ss`, `ä`→`ae`, `ö`→`oe`,
   `ü`→`ue`, auf beiden Seiten. „Wie schliesse ich ab?" fand „abschließen"
   nicht und erfand eine Schaltfläche „Freigeben", die es nicht gibt.
5. **Zusammengesetzte Wörter rückwärts** — der deutscheste Fall: Jemand fragt
   nach dem „Maßnahmenpunkt", im Handbuch steht „Maßnahmen". Das Fragewort ist
   **länger** als das Wort im Text. Gilt **nur** für Wörter, die wörtlich
   nirgends vorkommen. Die erste Fassung ließ die Regel immer gelten — mit der
   Folge, dass „Protokollkette" auf jeden Abschnitt mit „Protokoll" passte,
   dadurch als Allerweltswort galt und ganz herausfiel. Die Hilfsregel begrub
   genau die Stelle, die sie finden sollte.
6. **Fachwörter tragen allein.** Ein Wort ab sechs Zeichen, das in höchstens
   zwei Abschnitten steht, genügt für sich: „Info-Punkt", „Projektordner".
   Kurze nicht — „Test" steht auch in „E-Mail-Test", und ein Gruß soll keinen
   Handbuchabschnitt holen.

Das Handbuch braucht ansonsten **zwei** tragende Wörter oder eines ab vier
Zeichen in der Überschrift. Es ist die Nebenquelle: Bei einer Frage nach der
Sprinklerzentrale soll es nicht mitkommen, nur weil dort irgendwo „hin"
vorkommt.

Ein Wort, das **nirgends** vorkommt, gilt dabei nicht als nichtssagend,
sondern als erfolglos gesucht — „Reykjavik" wird in der Quellenangabe genannt.
Dass sich das von einem bloßen „nochmal" nicht unterscheiden lässt, ist kein
Mangel: Für die Antwort gilt in beiden Fällen dasselbe, nämlich sich an die
Unterhaltung zu halten und nichts zu erfinden.

**Was bewusst nicht in den Kopf kommt:** E-Mail-Adressen und Telefonnummern der
Kontakte. Für „wer macht die Statik?" braucht das Modell sie nicht, und was
nicht im Kopf steht, kann in keiner weitergeleiteten Antwort auftauchen.
Verschlüsselte Kontakte bleiben ohnehin draußen – der Schlüssel liegt im
Browser.

Gesucht wird mit Stichwörtern, nicht nach Bedeutung. Bei 66 Protokollen in 21
Projekten reicht das und ist nachprüfbar: Man kann sehen, **warum** etwas
gefunden wurde. Der Preis sind Synonyme – deshalb sagt die Anweisung dem Modell
ausdrücklich, es soll das Fehlen von Material benennen statt es zu überbrücken,
und: *„Behaupte nie, etwas existiere nicht – sage, dass du es nicht findest."*
Was fehlt, kann auch hinter einer fehlenden Freigabe liegen.

### 15.3b Neuigkeiten: die Sprechblase beim Anmelden

Seit 04.11.2026 begrüßt (K)ompl(I)ze jeden mit Namen und zeigt, was sich im
Programm geändert hat — als Sprechblase über seinem Knopf. Ein Klick auf
„Mehr dazu" öffnet den Chat, der Text steht dort als erste Nachricht, und ab
da lässt sich nachfragen.

**Der Text kommt aus `server/neuigkeiten.md`, nicht aus dem Modell.** Wer
eine Verbesserung baut, schreibt sie im selben Commit dort hinein —
versioniert, gegengelesen, nicht erfindbar. Dieselbe Rollenteilung wie bei
den Fundstellen: Die Wahrheit ist von Menschen, die Erläuterung vom Modell.
(`BUILD_ID` taugt dafür nicht: Das ist ein Zeitstempel.)

| Stück | Wo |
|---|---|
| Die Texte | `server/neuigkeiten.md`, Überschrift `## <kennung> \| <Titel>` |
| Das Lesen | `server/neuigkeiten.js` |
| Wer was gesehen hat | Tabelle `neuigkeit_gesehen` |
| Die Sprechblase | `Assistent.jsx`, Komponente `Blase` |

Vier Entscheidungen, die man an der Umsetzung sieht:

1. **Die Kennung darf sich nie ändern**, der Titel schon. Die Kennung merkt
   sich, wer den Eintrag gesehen hat — wird sie geändert, erscheint er bei
   allen erneut.
2. **Nichts von vor der eigenen Anmeldung, höchstens drei auf einmal.** Wer
   heute dazukommt, soll nicht die Versionsgeschichte eines Jahres vorgesetzt
   bekommen; wer drei Wochen weg war, keine Wand.
3. **Der Text wird beim Öffnen wirklich gespeichert**, nicht nur angezeigt.
   Sonst stünde er auf dem Schirm, aber nicht im Verlauf — und die erste
   Nachfrage („wie meinst du das?") ginge ins Leere.
4. **Bilder als `<img>` mit `data:`-URL, nie als eingebettetes SVG.** In einem
   `<img>` führt ein SVG keine Skripte aus. Die Dateien stammen aus dem
   eigenen Projekt und sind gegengelesen — die Oberfläche soll aber nicht
   davon abhängen, dass das so bleibt.

**Die Begrüßung steht an zwei Stellen**, und das ist Absicht:

* in der **Sprechblase**, wenn es etwas Neues gibt,
* im **Fenster selbst**, bei jedem Öffnen.

Die erste Fassung hatte sie nur in der Sprechblase — und die erscheint nur
an Tagen mit Neuigkeiten, also fast nie. Wer den Assistenten öffnet, soll
immer begrüßt werden; eine tägliche Blase nur zum Grüßen wäre dagegen
Belästigung.

**Sie kostet keinen KI-Aufruf.** „Guten Morgen, Anna" ist ein `if` über die
Uhrzeit. Dafür belegt niemand einen Platz auf einer Grafikkarte.

### 15.3c Bilder: SVG statt Bildmodell

Gemessen am 04.11.2026: Das 35B schreibt ein brauchbares Erklärbild als
**SVG** in rund 22 Sekunden, in den Hausfarben. Ein Bildmodell gibt es in
der Farm nicht (nachgesehen: ein LLM, ein VLM, ein Einbettungsmodell — das
VLM *liest* Bilder, es malt keine).

Das ist kein Mangel, sondern die bessere Wahl:

- **SVG ist Text.** Man sieht vor dem Ausliefern, ob es stimmt.
- **Ein Diffusionsmodell malt überzeugende Bildschirmfotos von einer
  Oberfläche, die es nicht gibt.** Im Hilfetext ist das schlimmer als gar
  kein Bild — genauso wie eine erfundene Antwort mit Quellenangabe.
- Geht es wirklich um „wo ist der neue Knopf", ist ein **echtes
  Bildschirmfoto** jedem erzeugten überlegen. Dann gehört ein PNG daneben.

22 Sekunden sind zu lang für eine Sprechblase. Das Bild entsteht deshalb
**beim Schreiben der Neuigkeit**, wird angesehen und mit ausgeliefert — nicht
beim Anzeigen.

### 15.3d Das Handbuch ist die Wahrheit über die Bedienung

`server/handbuch.md` ist **keine Dokumentation, sondern eine Laufzeitdatei.**
Was dort falsch steht, sagt der Bot falsch; was fehlt, erfindet er im
Zweifel. Am 04.11.2026 fiel auf, dass es den Stand von vor etlichen
Versionen beschrieb:

* **Falsch:** „Neues Projekt → Projektname eingeben". In Wahrheit entsteht ein
  Projekt in der **Projektdatenbank** (Nummer, Kürzel, Bezeichnung, nur
  Admins) und wird danach über „Projekt hinzufügen" auf das
  Protokoll-Dashboard geholt. `NewProjectModal` wird **nur** von
  `ProjektdatenbankView` benutzt — daran ist es nachzusehen.
* **Fehlend:** Projektdatenbank, Projekt-Dashboard, Zugangsbeschränkung,
  Freimeldung, Notizbuch, Baudokumentation, Mängel, Dateiablage, BIM,
  Info-Punkte, Mitarbeiter, Learning-Plattform.

**Zwei Regeln für künftige Änderungen:**

1. **Wer eine Funktion ändert, ändert das Handbuch mit** — im selben Commit,
   wie bei `neuigkeiten.md`. Sonst erklärt der Bot eine Oberfläche, die es
   nicht mehr gibt.
2. **Überschriften enthalten die Wörter, mit denen gefragt wird.** Nicht
   „Abschließen", sondern „Protokoll abschließen, schließen und sperren".
   Nicht „Import", sondern „Protokolle importieren". Die Überschrift ist die
   stärkste Spur für die Suche; ein Hauptwort allein genügt nicht, weil es in
   jedem zweiten Abschnitt steht.

Geprüft wird das: `pruefung-assistent.js` hält fest, dass die Abschnitte zu
Projektdatenbank, Zugangsbeschränkung, Freimeldung, Notizbuch,
Baudokumentation und Projekt-Dashboard da sind, dass „Neues Projekt anlegen"
die Projektdatenbank, die drei Pflichtfelder und die Adminrechte nennt — und
dass die alte, falsche Anleitung **nicht mehr** darin steht.

### 15.4 Die Fundstellen stehen über der Antwort

Sie kommen auch zuerst an: Der Server schickt das `quellen`-Ereignis, bevor das
Modell das erste Wort geschrieben hat. Wer liest, worauf sich eine Antwort
stützt, **bevor** er die Antwort liest, glaubt ihr so weit, wie sie es verdient.
Steht dort „Keine Fundstellen", ist das die wichtigste Zeile auf dem Schirm.

### 15.5 Einrichten

```
KI_DASHBOARD_URL=http://192.168.178.250:5050
KI_DASHBOARD_KEY=<derselbe wie KI_DIENST_SCHLUESSEL im Dashboard>
KI_TIMEOUT_MS=180000
```

Fehlt eines von beiden, **erscheint der Knopf gar nicht**. Ein Chatfenster, das
auf jede Frage mit einem Verbindungsfehler antwortet, sieht nach einem kaputten
Programm aus statt nach einer Funktion, die hier nicht eingeschaltet ist.

### 15.6 Prüfen

```bash
node pruefungen/pruefung-assistent.js
```

Startet einen echten Server mit leerer Datenbank im Temp-Verzeichnis und eine
Attrappe des Dashboards, die **jede Anfrage mitschreibt**. Das ist die Naht, an
der sich nachlesen lässt, was der Systemkopf wirklich enthielt – die Rechtegrenze
lässt sich nicht behaupten, nur messen.

Mit `--vorschau` bleibt am Ende alles stehen (Anmeldung `anna` sieht beide
Projekte, `bert` nur eines), um die Oberfläche anzusehen. Portblock: 3477
Anwendung, 3478 Attrappe.

---

## 16. Termine und Mitschriften

Zwei Dinge, die am selben Termin hängen: `server/termine.js`,
`src/components/TerminePanel.jsx`, `src/components/MitschriftModal.jsx`.
Prüfung: `npm run pruefe:termine`.

### 16.1 Stufe 1 – der Kalender

`GET /api/termine` liest `calendarView` über Microsoft Graph. Dieselbe in Entra
registrierte App wie der Mailversand; Token und Zugangsdaten liegen seit diesem
Umbau in `server/graph.js`, damit beide Wege **einen** Token teilen. Zusätzlich
nötig: Anwendungsberechtigung **`Calendars.Read`**.

Aus einem Termin wird ein vorbereitetes Protokoll: Datum, Uhrzeit, Ort,
Besprechungsart (nur wenn sie im Betreff steht – sonst leer, ein falscher
Vorschlag würde mitgedruckt), Untertitel und die **Teilnehmer**. Letzteres ist
der eigentliche Gewinn: die Eingeladenen werden über die E-Mail gegen die
Kontakte abgeglichen, Treffer kommen mit Firma und Rolle. Wer abgelehnt hat,
steht als abwesend drin statt zu fehlen – eine Einladung ist keine Anwesenheit,
der Haken bleibt beim Menschen.

Die Zuordnung Termin → Projekt macht die Anwendung **nicht** automatisch.
Betreffzeilen sehen in jedem Büro anders aus. Stattdessen ordnet man einmal zu
(`PUT /api/termine/zuordnung`, Schlüssel ist die `iCalUId`, Ablage im
`appState`); die Zuordnung gilt für alle, nicht nur für den, der sie gesetzt
hat.

### 16.2 Welche Postfächer gelesen werden – und warum das eine Sicherheitsfrage ist

Anwendungsberechtigungen in Graph gelten **tenantweit**: mit `Calendars.Read`
könnte diese Anwendung jeden Kalender im Haus lesen. Deshalb entscheidet nicht
die Nutzung, welches Postfach gelesen wird, sondern `postfaecherFuer`:

- das **eigene** Postfach – die Adresse aus der Benutzerverwaltung, die nur ein
  Administrator setzen kann
- die gemeinsamen Kalender aus **`TERMINE_KALENDER`** (Kommaliste, z. B. ein
  Projektkalender) – ebenfalls eine Entscheidung des Betriebs

Ein Eingabefeld „fremdes Postfach" gibt es absichtlich nicht. Sonst liest der
Erste, der es ausprobiert, den Kalender der Geschäftsführung. Zweite Mauer:
eine **Application Access Policy** in Exchange Online, die die App tenantseitig
auf diese Postfächer beschränkt. Die Anwendung verlässt sich nicht darauf, aber
haben will man sie.

Termine mit `sensitivity: 'private'` und abgesagte werden nie ausgeliefert. Ein
Zahnarzttermin hat in einem Bautagebuch nichts zu suchen.

### 16.3 Stufe 2 – aus der Mitschrift werden Punkte

`POST /api/termine/mitschrift` nimmt den Text einer `.vtt` (Teams: „Transkript
herunterladen"), `.srt`, `.txt` oder eine abgetippte Mitschrift.

- `redeAus()` wirft Zeitstempel, Block-IDs und Anmerkungen weg und fasst
  aufeinanderfolgende Sätze desselben Sprechers zusammen. Das halbiert die
  Zeichenzahl – und verhindert, dass das Modell Uhrzeiten als Fristen liest.
- `abschnitte()` teilt in Stücke von ~6 000 Zeichen, **ohne einen Wortbeitrag
  zu zerschneiden** (sonst entstehen zwei halbe Punkte an der Grenze). Deckel:
  8 Abschnitte; darüber sagt die Antwort `gekuerzt: true`, und die Oberfläche
  sagt es weiter.
- Die Abschnitte gehen **nacheinander** an die KI-Farm, nicht gleichzeitig: Je
  Anfrage wird dort eine Karte belegt, auch eine, an der jemand sitzt.
- `punkteAus()` prüft, was zurückkommt. Kein Thema → kein Punkt. Eine Frist nur
  als ISO-Datum in sinnvoller Nähe; „nächste Woche" ist kein Datum und wird
  verworfen, statt geraten zu werden.
- `jsonAus()` nimmt das JSON aus der Antwort, auch mit Zaun oder Gerede
  drumherum. **Die Reihenfolge der Versuche richtet sich nach der Position der
  öffnenden Klammer** – wer bei `[{…},{…}]` die geschweifte zuerst nimmt,
  bekommt den ersten Punkt und verliert still alle anderen.

Übernommen wird im Editor (`mitschriftUebernehmen`): Die Punkte werden
**angehängt**, nie eingemischt, und die Nummerierung läuft hinter dem letzten
Hauptpunkt weiter. Was schon im Protokoll steht, hat ein Mensch geschrieben.
Ein angehakter Punkt mit Zuständigem und Frist wird zusätzlich eine Maßnahme
(`protocolItemId` verknüpft beide): Der Punkt dokumentiert die Besprechung, die
Maßnahme trägt den Auftrag – an ihr hängen Erinnerung und Freimeldung.

Die Mitschrift geht an die **eigenen KI-Rechner** (`server/ki.js`), nicht an
einen Dienst im Netz. Bei einem Wortprotokoll mit Nachunternehmern, Preisen und
Namen ist das kein Feinheitsunterschied.

### 16.4 Was bewusst fehlt

**Das Transkript selbst abholen.** Graph könnte das
(`/onlineMeetings/{id}/transcripts`, `OnlineMeetingTranscript.Read.All`), es
hätte aber drei Haken: Es greift nur, wenn wirklich transkribiert wurde (ohne
Teams-Richtlinie, die das automatisch startet, ist die Hälfte der Termine
leer); Microsoft rechnet das Abholen der Inhalte über ein Azure-Abo nach
Nutzung ab; und es geht nur für Besprechungen, deren Organisator im eigenen
Tenant sitzt. Der Umweg über die heruntergeladene Datei kostet einen Handgriff,
dafür nichts weiter – und er funktioniert auch mit Zoom und Webex.

**Aufnehmen.** Der Mitschnitt einer Besprechung im Baucontainer wäre der
eigentliche Hebel, ist aber ohne Zustimmung **jedes** Anwesenden eine Straftat
(§ 201 StGB) – kein Datenschutzverstoß, eine Straftat. Solange nicht geklärt
ist, wie diese Zustimmung in der Praxis eingeholt und nachgewiesen wird, gehört
dafür kein Knopf in die Oberfläche.

**`.docx`-Transkripte.** Auf dem Server liegt kein Zip-/Word-Leser, und für
diesen einen Zweck lohnt keiner: Teams bietet neben `.docx` auch `.vtt` an. Das
Hochladen einer `.docx` sagt genau das.

### 16.5 Einrichten

```yaml
# docker-compose.yml auf der NAS – die Secrets gehören NICHT in Git
GRAPH_TENANT_ID:     …        # wie für den Mailversand
GRAPH_CLIENT_ID:     …
GRAPH_CLIENT_SECRET: …
TERMINE_KALENDER:    "projekte@…"   # optional: gemeinsame Kalender
TERMINE_ZEITZONE:    "W. Europe Standard Time"   # Vorgabe
```

Dazu in Entra die Anwendungsberechtigung `Calendars.Read` erteilen (Admin-
Zustimmung) und in der Benutzerverwaltung bei jedem Zugang die E-Mail-Adresse
eintragen – ohne sie kennt die Anwendung kein Postfach und zeigt den Bereich
gar nicht. Stufe 2 braucht zusätzlich nichts: sie hängt an derselben
KI-Verbindung wie der Assistent (`KI_DASHBOARD_URL`, `KI_DASHBOARD_KEY`).

Fehlt eines davon, **erscheint der Terminbereich gar nicht**. Ein leerer Kasten
mit „nicht eingerichtet" stünde in jedem Projekt im Weg.
