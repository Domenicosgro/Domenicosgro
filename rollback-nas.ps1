# rollback-nas.ps1
# Zurueck auf eine fruehere Fassung der App auf der NAS.
#
#   .\rollback-nas.ps1                 zeigt, welche Fassungen dort liegen
#   .\rollback-nas.ps1 a807b33         schaltet auf diese Fassung zurueck
#
# **Das hier braucht kein Docker.** Das ist der Sinn der Sache: Wenn ein
# Deploy etwas kaputt gemacht hat, ist selten der Moment, in dem man erst eine
# Entwicklungsumgebung aufbauen moechte. Gebraucht werden nur SSH und der
# Zugang zum Deploy-Konto - von jedem Rechner im Haus.
#
# Wie es funktioniert: Jeder Deploy legt das Image zweimal ab, einmal als
# "latest" und einmal unter dem Git-Kurz-Hash. Die juengsten fuenf Fassungen
# bleiben auf der NAS liegen. Zurueckschalten heisst deshalb nur: den Namen
# "latest" auf eine aeltere Fassung umhaengen und den Container neu starten.
#
# Was dabei NICHT angefasst wird: die Daten. Die liegen in
# /volume1/docker/komplizen-protokolle/data ausserhalb des Containers und
# ueberleben jeden Wechsel. Eine Fassung zurueck heisst also "anderer
# Programmstand auf denselben Daten" - nicht "Stand von gestern".
#
# Achtung bei Datenbankaenderungen: Hat die neue Fassung die Datenbank
# umgebaut, kann die aeltere damit unter Umstaenden nichts anfangen. In dem
# Fall ist die Sicherung der richtige Weg, nicht dieses Skript.

param(
    [Parameter(Position = 0)]
    [string]$Fassung = ""
)

$NasIp     = "192.168.178.250"
$NasUser   = "Deploy"
$NasPath   = "/volume1/docker/komplizen-protokolle"
$ImageName = "komplizen-protokolle"

# Dieselbe lokale Konfiguration wie beim Deploy (NAS-Adresse, Konto, Pfad).
$ConfigFile = Join-Path $PSScriptRoot "deploy-nas.config.ps1"
if (Test-Path $ConfigFile) { . $ConfigFile }

$ErrorActionPreference = "Stop"
$DK = "/usr/local/bin/docker"

Write-Host ""
Write-Host "=== Komplizen Protokolle - Fassung wechseln ===" -ForegroundColor Cyan
Write-Host "  NAS:  $NasUser@$NasIp" -ForegroundColor Gray
Write-Host ""

# ── Ohne Angabe: nur zeigen, was da ist ─────────────────────────────────────
if (-not $Fassung) {
    $zeigen = @"
set -e
laeuft=`$(sudo $DK inspect --format '{{.Image}}' komplizen-protokolle 2>/dev/null || echo keiner)
anzahl=`$(sudo $DK images --format '{{.Tag}}' $ImageName 2>/dev/null | grep -cv '^latest`$' || true)
if [ "`$anzahl" = "0" ]; then
  echo 'Auf der NAS liegt bisher nur "latest", also keine benannte Fassung.'
  echo 'Der naechste Deploy legt die erste an; ab dann ist ein Rueckweg da.'
  exit 0
fi
echo 'Fassungen auf der NAS (juengste zuerst):'
sudo $DK images --format '{{.Tag}}|{{.CreatedAt}}|{{.ID}}' $ImageName 2>/dev/null | grep -v '^latest|' | sort -t'|' -k2 -r | while IFS='|' read -r tag erstellt id; do
  if echo "`$laeuft" | grep -q "`$id"; then marke='  <= laeuft gerade'; else marke=''; fi
  printf '  %-20s %s%s\n' "`$tag" "`$erstellt" "`$marke"
done
# ende - diese Kommentarzeile muss die letzte bleiben.
# Windows PowerShell haengt beim Durchreichen an ssh an die LETZTE Zeile ein
# Wagenruecklaufzeichen an. Die Zeilen davor sind durch -replace schon auf
# Unix-Enden umgestellt, diese eine nicht. Hiesse sie "done", suchte die Shell
# auf der NAS das Schleifenende vergeblich: "syntax error: unexpected end of
# file". Ein Kommentar vertraegt das Zeichen. (Gefunden am 30.11.2026.)
"@
    $zeigen = $zeigen -replace "`r`n", "`n"
    # Bewusst OHNE "2>&1": Windows PowerShell 5.1 verpackt die Fehlerausgabe
    # eines fremden Programms dann in Fehlersaetze, der Lauf bricht trotz
    # Rueckgabewert 0 ab. Die NAS schreibt beim Anmelden zwei harmlose Zeilen
    # dorthin ("Could not chdir to home directory"); die stehen jetzt mit im
    # Fenster. Lieber eine Zeile Rauschen als ein Skript, das im Ernstfall
    # nicht laeuft.
    $zeigen | ssh -T "${NasUser}@${NasIp}"
    Write-Host ""
    Write-Host "Zurueckschalten mit:  .\rollback-nas.ps1 <Fassung>" -ForegroundColor Gray
    Write-Host ""
    exit 0
}

# ── Mit Angabe: umhaengen, neu starten, nachsehen ───────────────────────────
Write-Host "Schalte auf Fassung '$Fassung'..." -ForegroundColor Yellow

$wechseln = @"
set -e
if ! sudo $DK image inspect "${ImageName}:$Fassung" >/dev/null 2>&1; then
  echo "[NAS] FEHLER: Die Fassung '$Fassung' liegt nicht auf der NAS."
  echo '[NAS] Vorhanden sind:'
  sudo $DK images --format '  {{.Tag}}  ({{.CreatedAt}})' $ImageName 2>/dev/null | grep -v '^  latest ' | sort -k2 -r
  exit 1
fi
echo '[NAS] Haenge den Namen latest um...'
sudo $DK tag "${ImageName}:$Fassung" "${ImageName}:latest"
echo '[NAS] Starte den Container neu...'
cd $NasPath && sudo $DK compose up -d --force-recreate
echo '[NAS] Warte auf den Server...'
ok=0
for i in 1 2 3 4 5 6 7 8 9 10; do
  if sudo $DK exec komplizen-protokolle node -e "require('http').get('http://127.0.0.1:3000/api/health',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))" 2>/dev/null; then
    ok=1; break
  fi
  sleep 2
done
if [ "`$ok" != "1" ]; then
  echo '[NAS] FEHLER: Auch diese Fassung antwortet nicht. Letzte Zeilen:'
  sudo $DK logs --tail 30 komplizen-protokolle 2>&1 || true
  exit 1
fi
echo "[NAS] Fassung $Fassung laeuft und antwortet."
# ende - diese Kommentarzeile muss die letzte bleiben.
# Windows PowerShell haengt beim Durchreichen an ssh an die LETZTE Zeile ein
# Wagenruecklaufzeichen an. Die Zeilen davor sind durch -replace schon auf
# Unix-Enden umgestellt, diese eine nicht. Hiesse sie "done", suchte die Shell
# auf der NAS das Schleifenende vergeblich: "syntax error: unexpected end of
# file". Ein Kommentar vertraegt das Zeichen. (Gefunden am 30.11.2026.)
"@
$wechseln = $wechseln -replace "`r`n", "`n"
$wechseln | ssh -T "${NasUser}@${NasIp}"

if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "Der Wechsel ist fehlgeschlagen." -ForegroundColor Red
    Write-Host "  Welche Fassungen liegen dort?   .\rollback-nas.ps1" -ForegroundColor Gray
    exit 1
}

Write-Host ""
Write-Host "=== Fertig ===" -ForegroundColor Cyan
Write-Host "  Jetzt laeuft: $Fassung" -ForegroundColor Green
Write-Host "  http://${NasIp}:3000" -ForegroundColor Green
Write-Host ""
Write-Host "Hinweis: Der naechste Deploy ueberschreibt 'latest' wieder mit dem" -ForegroundColor Gray
Write-Host "neuesten Stand. Wenn die Ursache noch nicht behoben ist, erst den" -ForegroundColor Gray
Write-Host "Fehler suchen, dann ausrollen." -ForegroundColor Gray
Write-Host ""
