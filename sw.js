/* ==========================================================================
   SC-StoryTimes Offline-First Service Worker
   Keeps Library, Student PDF Studio, Comics, Transcripts & Quizzes working
   seamlessly even if the internet suddenly disconnects.
   ========================================================================== */

const CACHE_VERSION = "sc-storytimes-v3";
const RUNTIME_CACHE = "sc-storytimes-runtime-v3";

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./reader.html",
  "./404.html",
  "./manifest.webmanifest",
  "./assets/css/tokens.css",
  "./assets/css/main.css",
  "./assets/css/reader.css",
  "./assets/js/prefs.js",
  "./assets/js/net.js",
  "./assets/js/library.js",
  "./assets/js/reader.js",
  "./assets/vendor/pdfjs/pdf.min.mjs",
  "./assets/vendor/pdfjs/pdf.worker.min.mjs",
  "./data/stories.json",
  "./stories/from-messy-receipts-to-smart-decisions/cover.webp",
  "./stories/from-messy-receipts-to-smart-decisions/cover.jpg",
  "./stories/from-messy-receipts-to-smart-decisions/cast-nima.webp",
  "./stories/from-messy-receipts-to-smart-decisions/cast-gimi.webp",
  "./stories/from-messy-receipts-to-smart-decisions/cast-doctor.webp",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(async (cache) => {
      // Cache core app shell reliably; tolerate individual failures gracefully
      await Promise.allSettled(
        CORE_ASSETS.map((url) =>
          cache.add(new Request(url, { cache: "reload" })).catch(() => {})
        )
      );
      // Warm Story #1 PDF in background so offline reading works immediately
      cache
        .add(new Request("./stories/from-messy-receipts-to-smart-decisions/story.pdf"))
        .catch(() => {});
    })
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

  // HTML navigations & stories.json: Network-First with immediate Cache fallback
  const isDocOrData =
    request.mode === "navigate" ||
    url.pathname.endsWith(".html") ||
    url.pathname.endsWith("/") ||
    url.pathname.endsWith("stories.json");

  if (isDocOrData) {
    event.respondWith(
      fetch(request)
        .then((resp) => {
          if (resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_VERSION).then((c) => c.put(request, copy));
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

  // Static assets, PDF.js modules, Covers & Story PDFs: Cache-First with background update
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
