/* ==========================================================================
   SC-StoryTimes Offline-First Service Worker (Scalable Multi-Issue Edition)
   Precaches only the slim app shell & catalog.json; caches opened or saved
   story PDFs, content.json, and covers on demand into RUNTIME_CACHE.
   ========================================================================== */

const CACHE_VERSION = "sc-storytimes-v11";
const RUNTIME_CACHE = "sc-storytimes-runtime-v11";

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./reader.html",
  "./404.html",
  "./manifest.webmanifest",
  "./assets/cast/nima.webp",
  "./assets/cast/gimi-v2.webp",
  "./assets/css/tokens.css",
  "./assets/css/main.css",
  "./assets/css/reader.css",
  "./assets/js/prefs.js",
  "./assets/js/memory.js",
  "./assets/js/net.js",
  "./assets/js/vault.js",
  "./assets/js/notice.js",
  "./assets/js/discussions.js",
  "./assets/js/library.js",
  "./assets/js/reader.js",
  "./assets/js/reader/state.js",
  "./assets/js/reader/pdf-stage.js",
  "./assets/js/reader/voice-studio.js",
  "./assets/js/reader/study-tools.js",
  "./assets/vendor/pdfjs/pdf.min.mjs",
  "./assets/vendor/pdfjs/pdf.worker.min.mjs",
  "./data/catalog.json",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) =>
      Promise.allSettled(
        CORE_ASSETS.map((url) =>
          cache.add(new Request(url, { cache: "reload" })).catch(() => {})
        )
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_VERSION && k !== RUNTIME_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    // Allow Google Fonts to cache gracefully for offline typography
    if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
      event.respondWith(
        caches.match(request).then(
          (cached) =>
            cached ||
            fetch(request)
              .then((resp) => {
                if (resp.ok) {
                  const copy = resp.clone();
                  caches.open(RUNTIME_CACHE).then((c) => c.put(request, copy));
                }
                return resp;
              })
              .catch(() => cached || new Response("", { status: 204 }))
        )
      );
    }
    return;
  }

  // HTML navigations, catalog.json & per-issue content.json: Network-First with Cache fallback
  const isDocOrData =
    request.mode === "navigate" ||
    url.pathname.endsWith(".html") ||
    url.pathname.endsWith("/") ||
    url.pathname.endsWith("catalog.json") ||
    url.pathname.endsWith("content.json");

  if (isDocOrData) {
    const targetCache = url.pathname.endsWith("content.json") ? RUNTIME_CACHE : CACHE_VERSION;
    event.respondWith(
      fetch(request)
        .then(async (resp) => {
          if (resp.ok && resp.status === 200) {
            const copy = resp.clone();
            const c = await caches.open(targetCache);
            await c.put(request, copy);
          }
          return resp;
        })
        .catch(async () => {
          const cached = await caches.match(request, { ignoreSearch: true });
          if (cached) return cached;
          if (request.mode === "navigate") {
            return (await caches.match("./index.html")) || (await caches.match("./404.html"));
          }
          return new Response(JSON.stringify({ error: "offline" }), {
            status: 503,
            headers: { "Content-Type": "application/json" },
          });
        })
    );
    return;
  }

  // Static assets, PDF.js modules, Covers, Cast Portraits & Story PDFs: Cache-First with background refresh
  event.respondWith(
    caches.match(request, { ignoreSearch: false }).then((cached) => {
      const fetchPromise = fetch(request)
        .then((resp) => {
          if (resp.ok && resp.status === 200) {
            const copy = resp.clone();
            caches.open(RUNTIME_CACHE).then((c) => c.put(request, copy));
          }
          return resp;
        })
        .catch(() => cached);

      return cached || fetchPromise;
    })
  );
});
