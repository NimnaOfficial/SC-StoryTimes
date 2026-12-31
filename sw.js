/* ==========================================================================
   SC-StoryTimes Offline-First Service Worker (Three-Tier Cache Architecture)
   - SHELL_CACHE: App shell HTML/CSS/JS/PDF.js/icons/catalog (bumped on deploy)
   - RUNTIME_CACHE: Fonts & transient browsed covers (stable across deploys)
   - OFFLINE_STORIES_CACHE: User-saved offline comics (PERSISTENT — NEVER wiped on deploy)
   Strictly excludes story.pdf precaching, creator-kit/, sync-worker/, giscus.json & feed.xml.
   ========================================================================== */

const SHELL_CACHE = "sc-storytimes-shell-v19";
const RUNTIME_CACHE = "sc-storytimes-runtime-v1";
const OFFLINE_STORIES_CACHE = "sc-storytimes-offline-v1";

const PRESERVED_CACHES = new Set([SHELL_CACHE, RUNTIME_CACHE, OFFLINE_STORIES_CACHE]);

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./reader.html",
  "./404.html",
  "./manifest.webmanifest",
  "./assets/icons/icon-192.png",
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
  "./assets/js/search-palette.js",
  "./assets/js/menu.js",
  "./assets/js/library.js",
  "./assets/js/reader.js",
  "./assets/js/reader/state.js",
  "./assets/js/reader/pdf-stage.js",
  "./assets/js/reader/pdf-search.js",
  "./assets/js/reader/pdf-inspector.js",
  "./assets/js/reader/voice-studio.js",
  "./assets/js/reader/study-tools.js",
  "./assets/vendor/pdfjs/pdf.min.mjs",
  "./assets/vendor/pdfjs/pdf.worker.min.mjs",
  "./data/catalog.json",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) =>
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
            .filter((k) => !PRESERVED_CACHES.has(k))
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
    // Allow Google Fonts to cache gracefully for offline typography; pass giscus.app etc. straight through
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

  // Never intercept or cache isolated authoring/config/feed endpoints
  if (
    url.pathname.includes("/creator-kit/") ||
    url.pathname.includes("/sync-worker/") ||
    url.pathname.endsWith("/giscus.json") ||
    url.pathname.endsWith("/feed.xml")
  ) {
    return;
  }

  // Per-issue content.json: Network-First; refresh OFFLINE_STORIES_CACHE if explicitly saved, else RUNTIME_CACHE
  if (url.pathname.endsWith("content.json")) {
    event.respondWith(
      fetch(request)
        .then(async (resp) => {
          if (resp.ok && resp.status === 200) {
            const offlineCache = await caches.open(OFFLINE_STORIES_CACHE);
            const savedMatch = await offlineCache.match(request);
            const targetCache = savedMatch ? offlineCache : await caches.open(RUNTIME_CACHE);
            await targetCache.put(request, resp.clone());
          }
          return resp;
        })
        .catch(async () => {
          const offlineCache = await caches.open(OFFLINE_STORIES_CACHE);
          const fromOffline = await offlineCache.match(request, { ignoreSearch: true });
          if (fromOffline) return fromOffline;
          const cached = await caches.match(request, { ignoreSearch: true });
          if (cached) return cached;
          return new Response(JSON.stringify({ error: "offline" }), {
            status: 503,
            headers: { "Content-Type": "application/json" },
          });
        })
    );
    return;
  }

  // HTML navigations & catalog.json: Network-First with SHELL_CACHE fallback
  const isDocOrCatalog =
    request.mode === "navigate" ||
    url.pathname.endsWith(".html") ||
    url.pathname.endsWith("/") ||
    url.pathname.endsWith("catalog.json");

  if (isDocOrCatalog) {
    event.respondWith(
      fetch(request)
        .then(async (resp) => {
          if (resp.ok && resp.status === 200) {
            const c = await caches.open(SHELL_CACHE);
            await c.put(request, resp.clone());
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

  // Story PDFs, Covers & Cast Portraits under /stories/: check persistent OFFLINE_STORIES_CACHE first!
  if (url.pathname.includes("/stories/")) {
    event.respondWith(
      (async () => {
        const offlineCache = await caches.open(OFFLINE_STORIES_CACHE);
        const saved = await offlineCache.match(request, { ignoreSearch: false });
        const cached = saved || (await caches.match(request, { ignoreSearch: false }));

        const fetchPromise = fetch(request)
          .then(async (resp) => {
            if (resp.ok && resp.status === 200) {
              const target = saved ? offlineCache : await caches.open(RUNTIME_CACHE);
              await target.put(request, resp.clone());
            }
            return resp;
          })
          .catch(() => cached);

        return cached || fetchPromise;
      })()
    );
    return;
  }

  // Static app shell assets (CSS, JS, PDF.js, icons, shared cast): Cache-First with background refresh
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
