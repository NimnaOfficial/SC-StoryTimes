/* ==========================================================================
   SC-StoryTimes — Offline Engine, Split Catalog/Content Fetchers & Rollback
   ========================================================================== */

import { announce } from "./prefs.js";
import {
  clearSavedOfflineSlugs,
  markIssueSavedOffline,
  unmarkIssueSavedOffline,
} from "./memory.js";

export const OFFLINE_STORIES_CACHE = "sc-storytimes-offline-v1";
const RUNTIME_CACHE = "sc-storytimes-runtime-v1";
const CATALOG_CACHE_KEY = "sc_storytimes_catalog_backup_v2";
const OUTBOX_KEY = "sc_storytimes_feedback_outbox_v1";

/**
 * Convert technical JS/network/PDF exceptions into warm, clear, actionable human messages.
 */
export function friendlyErrorMessage(err, context = "general") {
  const raw = String(err?.message || err || "").toLowerCase();
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;

  if (offline || raw.includes("failed to fetch") || raw.includes("networkerror") || raw.includes("load failed")) {
    if (context === "feedback") {
      return "Looks like your internet dropped for a second! Don't worry—we safely saved your note on this device and will send it automatically when you're back online.";
    }
    if (context === "pdf") {
      return "Your internet disconnected before this PDF finished downloading. Previously opened or saved stories still work offline, or you can preview any PDF saved on your device.";
    }
    return "You appear to be offline right now. Cached stories, notes, and quizzes still work—check your connection and tap Retry when ready.";
  }

  if (context === "pdf") {
    if (raw.includes("password")) {
      return "This PDF is password-protected. Please unlock it first before opening it in SC-StoryTimes Studio.";
    }
    if (raw.includes("invalid pdf") || raw.includes("corrupt") || raw.includes("missing")) {
      return "Hmm, this file doesn't look like a valid PDF (it may be incomplete or renamed). Try choosing another .pdf file.";
    }
    if (raw.includes("404") || raw.includes("not found")) {
      return "We couldn't find that comic PDF at its expected address. Tap below to open the latest published issue instead.";
    }
  }

  if (context === "storage") {
    return "Your browser storage is nearly full, so this note couldn't be saved automatically. Try exporting your Study Sheet (.md) as a backup.";
  }

  return "Something hiccupped for a moment, but your progress is safe. Try that action again or refresh once you're connected.";
}

/**
 * Fetch lightweight data/catalog.json with localStorage backup rollback if offline.
 */
export async function fetchCatalogResilient() {
  try {
    const resp = await fetch("data/catalog.json", { cache: "no-cache" });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    try {
      localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify({ data, savedAt: Date.now() }));
    } catch {}
    return { data, fromCache: false };
  } catch (err) {
    try {
      const raw = localStorage.getItem(CATALOG_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.data?.stories) {
          return { data: parsed.data, fromCache: true };
        }
      }
    } catch {}
    throw err;
  }
}

/**
 * Fetch per-issue heavy study content (stories/<slug>/content.json) with
 * per-story localStorage fallback and graceful empty default for fresh issues.
 */
export async function fetchStoryContentResilient(slug) {
  const empty = { slug, cast: [], keyTakeaways: [], quiz: [], pages: [] };
  if (!slug) return { data: empty, fromCache: false };

  const storageKey = `sc_storytimes_content_${slug}_v1`;
  try {
    const resp = await fetch(`stories/${encodeURIComponent(slug)}/content.json`, { cache: "no-cache" });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const raw = await resp.json();
    const data = { ...empty, ...raw };
    try {
      localStorage.setItem(storageKey, JSON.stringify({ data, savedAt: Date.now() }));
    } catch {}
    return { data, fromCache: false };
  } catch {
    try {
      const cached = localStorage.getItem(storageKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed?.data) {
          return { data: { ...empty, ...parsed.data }, fromCache: true };
        }
      }
    } catch {}
    return { data: empty, fromCache: true };
  }
}

/**
 * On-Demand Persistent Offline Issue Caching (OFFLINE_STORIES_CACHE — survives SW deploys)
 */
export function getIssueCacheUrls(story, content = null) {
  if (!story?.slug) return [];
  const contentUrl = `stories/${encodeURIComponent(story.slug)}/content.json`;
  const urls = new Set([story.pdfPath, contentUrl, story.coverWebp, story.coverJpg].filter(Boolean));
  (content?.cast || []).forEach((c) => {
    if (c?.avatar) urls.add(c.avatar);
  });
  return Array.from(urls).map((u) => new URL(u, window.location.href).href);
}

export async function isIssueCachedOffline(story) {
  if (!story?.pdfPath || !("caches" in window)) return false;
  try {
    const absPdfUrl = new URL(story.pdfPath, window.location.href).href;
    const offlineCache = await window.caches.open(OFFLINE_STORIES_CACHE);
    const saved = await offlineCache.match(absPdfUrl);
    if (saved) return true;
    const anyMatch = await window.caches.match(absPdfUrl);
    return Boolean(anyMatch);
  } catch {
    return false;
  }
}

export async function isIssueSavedOffline(slugOrStory, storyMaybe = null) {
  const story = typeof slugOrStory === "object" && slugOrStory ? slugOrStory : storyMaybe;
  return isIssueCachedOffline(story);
}

export async function saveIssueOffline(story, { onProgress = null } = {}) {
  if (!story?.slug || !story?.pdfPath) {
    return { ok: false, reason: "Missing issue metadata." };
  }
  if (!("caches" in window)) {
    return { ok: false, reason: "Offline storage requires HTTPS or localhost in a modern browser." };
  }
  if (navigator.onLine === false) {
    const alreadyCached = await isIssueCachedOffline(story);
    if (alreadyCached) {
      markIssueSavedOffline(story.slug);
      return { ok: true, cachedCount: 0, alreadyCached: true };
    }
    const reason = "You're currently offline—reconnect for a moment to save this comic for offline study.";
    showToast(reason, { variant: "warn" });
    return { ok: false, reason };
  }

  // Include cast portrait images if available
  const { data: content } = await fetchStoryContentResilient(story.slug);
  const absUrls = getIssueCacheUrls(story, content);
  const pdfAbsUrl = new URL(story.pdfPath, window.location.href).href;

  const cache = await window.caches.open(OFFLINE_STORIES_CACHE);

  let pdfCached = false;
  let cachedCount = 0;
  let processed = 0;

  for (const absUrl of absUrls) {
    try {
      const resp = await fetch(absUrl, { cache: "reload" });
      if (resp.ok && resp.status === 200) {
        await cache.put(absUrl, resp.clone());
        cachedCount += 1;
        if (absUrl === pdfAbsUrl) pdfCached = true;
      }
    } catch {
      const existing = await cache.match(absUrl);
      if (existing && absUrl === pdfAbsUrl) pdfCached = true;
    }
    processed += 1;
    if (typeof onProgress === "function") {
      try {
        onProgress({ done: processed, total: absUrls.length });
      } catch {}
    }
  }

  if (pdfCached) {
    markIssueSavedOffline(story.slug);
  }
  return { ok: pdfCached, cachedCount };
}

export async function unsaveIssueOffline(story) {
  const slug = story?.slug;
  if (!slug) return { ok: false, removedCount: 0 };

  let removedCount = 0;
  if ("caches" in window) {
    try {
      const cacheNames = await window.caches.keys();
      const targetUrls = new Set(
        [
          story.pdfPath,
          `stories/${encodeURIComponent(slug)}/content.json`,
          story.coverWebp,
          story.coverJpg,
        ]
          .filter(Boolean)
          .map((u) => new URL(u, window.location.href).href)
      );
      const storySegment = `/stories/${encodeURIComponent(slug)}/`;

      const cachesToSweep = Array.from(
        new Set([OFFLINE_STORIES_CACHE, RUNTIME_CACHE, ...cacheNames.filter((n) => n.startsWith("sc-storytimes-"))])
      );

      for (const name of cachesToSweep) {
        const cache = await window.caches.open(name);
        const requests = await cache.keys();
        for (const req of requests) {
          if (targetUrls.has(req.url) || req.url.includes(storySegment)) {
            const deleted = await cache.delete(req);
            if (deleted) removedCount += 1;
          }
        }
      }
    } catch {}
  }

  unmarkIssueSavedOffline(slug);
  return { ok: true, removedCount };
}

export async function clearAllOfflineComics(stories = []) {
  let removedCount = 0;
  if ("caches" in window) {
    try {
      const cacheNames = await window.caches.keys();
      const cachesToSweep = Array.from(
        new Set([OFFLINE_STORIES_CACHE, RUNTIME_CACHE, ...cacheNames.filter((n) => n.startsWith("sc-storytimes-"))])
      );
      for (const name of cachesToSweep) {
        const cache = await window.caches.open(name);
        const requests = await cache.keys();
        for (const req of requests) {
          if (name === OFFLINE_STORIES_CACHE || req.url.includes("/stories/")) {
            const deleted = await cache.delete(req);
            if (deleted) removedCount += 1;
          }
        }
      }
    } catch {}
  }

  // Keep all localStorage notes, bookmarks, quiz stats & preferences intact
  clearSavedOfflineSlugs();
  return { ok: true, removedCount, clearedStories: stories.length };
}

export async function listCachedOfflineStories(stories = []) {
  const cached = [];
  for (const story of stories) {
    if (await isIssueCachedOffline(story)) {
      cached.push(story);
    }
  }
  return cached;
}

export async function getOfflineStorageEstimate() {
  try {
    if (navigator.storage && typeof navigator.storage.estimate === "function") {
      const { usage = 0, quota = 0 } = await navigator.storage.estimate();
      const usageLabel =
        usage >= 1024 * 1024
          ? `${(usage / (1024 * 1024)).toFixed(1)} MB`
          : `${Math.max(1, Math.round(usage / 1024))} KB`;
      return { supported: true, usageBytes: usage, quotaBytes: quota, usageLabel };
    }
  } catch {}
  return { supported: false, usageBytes: 0, quotaBytes: 0, usageLabel: "" };
}

/**
 * Feedback Outbox (Smart Rollback Queue when offline or Formspree fails mid-send)
 */
export function getQueuedFeedback() {
  try {
    const raw = localStorage.getItem(OUTBOX_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function queueFeedbackItem(payload) {
  const list = getQueuedFeedback();
  list.push({ id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, payload, queuedAt: Date.now() });
  try {
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(list));
  } catch {}
  return list;
}

export function clearQueuedFeedback() {
  try {
    localStorage.removeItem(OUTBOX_KEY);
  } catch {}
}

export async function flushFeedbackOutbox(endpoint) {
  const list = getQueuedFeedback();
  if (!list.length || navigator.onLine === false) return { sent: 0, remaining: list.length };

  const remaining = [];
  let sent = 0;

  for (const item of list) {
    try {
      const fd = new FormData();
      Object.entries(item.payload).forEach(([k, v]) => fd.append(k, String(v ?? "")));
      const resp = await fetch(endpoint, {
        method: "POST",
        body: fd,
        headers: { Accept: "application/json" },
      });
      if (resp.ok) {
        sent += 1;
      } else {
        remaining.push(item);
      }
    } catch {
      remaining.push(item);
    }
  }

  try {
    if (remaining.length) localStorage.setItem(OUTBOX_KEY, JSON.stringify(remaining));
    else localStorage.removeItem(OUTBOX_KEY);
  } catch {}

  return { sent, remaining: remaining.length };
}

/**
 * Non-intrusive Toast & Connection Status Manager + Service Worker Registration
 * Builds DOM safely with textContent (zero innerHTML interpolation / XSS-safe).
 */
let toastEl = null;
let toastMsgEl = null;
let toastTimer = null;

function hideToast() {
  if (!toastEl) return;
  toastEl.setAttribute("data-visible", "false");
  window.setTimeout(() => {
    if (toastEl) toastEl.hidden = true;
  }, 180);
}

function ensureToast() {
  if (toastEl) return toastEl;
  toastEl = document.createElement("div");
  toastEl.id = "sc-net-toast";
  toastEl.className = "net-toast";
  toastEl.setAttribute("role", "status");
  toastEl.setAttribute("aria-live", "polite");
  toastEl.hidden = true;

  const dot = document.createElement("span");
  dot.className = "net-toast-dot";
  dot.setAttribute("aria-hidden", "true");

  toastMsgEl = document.createElement("span");
  toastMsgEl.className = "net-toast-msg";

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "net-toast-close";
  closeBtn.setAttribute("aria-label", "Dismiss notification");
  closeBtn.textContent = "\u2715";
  closeBtn.addEventListener("click", hideToast);

  toastEl.append(dot, toastMsgEl, closeBtn);
  document.body.appendChild(toastEl);
  return toastEl;
}

export function showToast(message, { variant = "info", duration = 4200, sticky = false } = {}) {
  const el = ensureToast();
  const safeText = String(message ?? "");
  window.clearTimeout(toastTimer);
  el.className = `net-toast net-toast-${variant}`;
  if (toastMsgEl) toastMsgEl.textContent = safeText;
  el.hidden = false;
  requestAnimationFrame(() => el.setAttribute("data-visible", "true"));

  announce(safeText);

  if (!sticky) {
    toastTimer = window.setTimeout(hideToast, duration);
  }
}

function updateFooterNetPill(online) {
  const pill = document.getElementById("footer-net-pill");
  if (!pill) return;
  pill.setAttribute("data-online", String(online));
  pill.textContent = online
    ? "Online & ready for offline reading"
    : "Offline mode active — cached stories work";
}

export function initOfflineAndResilience({ onBackOnline } = {}) {
  updateFooterNetPill(navigator.onLine !== false);

  if (navigator.onLine === false) {
    showToast(
      "You're offline—no problem! Cached comics, PDF Studio, quizzes, and your notes keep working.",
      { variant: "warn", sticky: true }
    );
  }

  window.addEventListener("offline", () => {
    updateFooterNetPill(false);
    showToast(
      "Internet disconnected! Relax—offline mode is active so your comic, notes, and quiz stay safe.",
      { variant: "warn", sticky: true }
    );
  });

  window.addEventListener("online", async () => {
    updateFooterNetPill(true);
    showToast("Back online! Connection restored smoothly.", { variant: "success", duration: 3600 });
    if (typeof onBackOnline === "function") {
      try {
        await onBackOnline();
      } catch {}
    }
  });

  window.addEventListener("sc:storage-quota", (e) => {
    showToast(
      `${friendlyErrorMessage(e?.detail?.err, "storage")} Open Portable Vault to back up your notes!`,
      { variant: "warn" }
    );
  });

  // Register Service Worker cleanly (only on http/https origins)
  if ("serviceWorker" in navigator && /^https?:$/.test(window.location.protocol)) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {
        // Silently degrade if SW is disabled in private/restricted browser modes
      });
    });
  }
}
