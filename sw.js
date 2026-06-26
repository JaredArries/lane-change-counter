/* Lane-Change Counter — service worker (offline app shell).
   Strategy: cache-first for the static shell so the app opens instantly and
   works with no signal. Counting data lives in localStorage (not here), so a
   cache update never touches the user's data.

   To push an app update: change the files AND bump CACHE_VERSION below. The new
   worker installs in the background and takes over the next time the app is
   fully closed and reopened (existing sessions are never disrupted mid-count). */

const CACHE_VERSION = "lane-counter-v1";

// Paths are relative to this worker's location, so it works under any
// GitHub Pages subpath (e.g. /<repo>/).
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(SHELL))
  );
});

self.addEventListener("activate", (event) => {
  // Remove caches from older versions.
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;            // never cache POST/etc.

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req)
        .then((res) => {
          // Cache same-origin successful responses for next time (offline).
          if (res && res.ok && new URL(req.url).origin === self.location.origin) {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => {
          // Offline and not cached: fall back to the app shell for navigations.
          if (req.mode === "navigate") return caches.match("./index.html");
        });
    })
  );
});
