const CACHE_NAME = "ublav-games-v10";
const PRECACHE_URLS = [
  "/",
  "/style.css",
  "/manifest.json",
  "/icon.svg",
  "/smack-the-grinch/",
  "/smack-the-grinch/style.css?v=4",
  "/smack-the-grinch/game.js?v=5",
  "/elf-sling/",
  "/elf-sling/style.css?v=4",
  "/elf-sling/game.js?v=4",
  "/reindeer-dash/",
  "/reindeer-dash/style.css?v=4",
  "/reindeer-dash/game.js?v=5",
  "/jingle-sleigh/",
  "/jingle-sleigh/style.css?v=4",
  "/jingle-sleigh/game.js?v=4",
  "/nutcracker/",
  "/nutcracker/style.css?v=3",
  "/nutcracker/game.js?v=3",
  "/elf-jump/",
  "/elf-jump/style.css?v=1",
  "/elf-jump/game.js?v=1",
  "/rudolph-run/",
  "/rudolph-run/style.css?v=1",
  "/rudolph-run/game.js?v=1",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network-first with offline cache fallback so updates always land cleanly online
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
