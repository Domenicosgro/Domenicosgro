// ── Service Worker ───────────────────────────────────────────────────────────
//
// Hier liegt nur die Anwendung selbst: HTML, Bündel, Symbole, Manifeste.
// Damit startet sie auch ohne Netz – mehr soll sie hier nicht finden.
//
// Was hier bewusst NICHT mehr landet: Antworten aus /api/. Ein
// Zwischenspeicher kennt keine Konten und keine Abmeldung. Baustellenhandys
// werden geteilt; stünden die Projektlisten des Vorgängers noch im Speicher,
// bekäme sie der Nächste ohne Netz zu sehen. Die Baustellen-Oberfläche führt
// ihre eigene Abschrift (src/baustelle/speicher.js) – je Konto, mit Datum und
// beim Abmelden gelöscht.

const CACHE = 'kp-app-v2'

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  // Ältere Speicher mitnehmen. In 'kp-v1' liegen noch API-Antworten.
  for (const name of await caches.keys()) {
    if (name !== CACHE) await caches.delete(name)
  }
  await self.clients.claim()
})()))

/** Gehört diese Adresse zur Anwendung – und nicht zu den Daten? */
function istAnwendung(url) {
  if (url.origin !== self.location.origin) return false
  if (url.pathname.startsWith('/api/')) return false
  return url.pathname === '/'
      || /^\/(baustelle|personalplanung|pruefstation)\/?$/.test(url.pathname)
      || /\.(html|js|css|png|jpg|svg|ico|webmanifest|woff2?|wasm)$/i.test(url.pathname)
      || url.pathname === '/manifest.json'
}

// Erst der Server, dann der Speicher: ein frisch ausgerollter Stand kommt so
// beim nächsten Start an, und ohne Netz startet die Anwendung trotzdem.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return
  let url
  try { url = new URL(e.request.url) } catch { return }
  if (!istAnwendung(url)) return

  e.respondWith(
    fetch(e.request)
      .then(r => {
        if (r && r.ok) {
          const abschrift = r.clone()
          caches.open(CACHE).then(c => c.put(e.request, abschrift)).catch(() => {})
        }
        return r
      })
      .catch(async () => (await caches.match(e.request)) || Response.error())
  )
})
