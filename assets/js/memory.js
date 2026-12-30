/* ==========================================================================
   SC-StoryTimes — Persistent Local-First Browser Memory Manager
   Unifies preferences, per-story progress/bookmarks/notes/quizStats,
   offline slugs, welcome dismissal, outbox, and profile snapshots.
   ========================================================================== */

import { applyPrefs, DEFAULT_PREFS, loadPrefs } from "./prefs.js";

export const STORAGE_KEYS = {
  PREFS: "sc_storytimes_prefs_v2",
  PROGRESS_PREFIX: "sc_progress_",
  OFFLINE_SLUGS: "sc_storytimes_offline_slugs_v1",
  WELCOME_DISMISSED: "sc_storytimes_welcome_dismissed_v1",
  OUTBOX: "sc_storytimes_feedback_outbox_v1",
  PROFILE: "sc_storytimes_profile_v1",
};

const VISIT_SESSION_KEY = "sc_storytimes_visit_counted_v1";
const visitedPagesInSession = new Set();
let persistRequested = false;
let storageListenerBound = false;

function safeReadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    if (
      err &&
      (err.name === "QuotaExceededError" ||
        err.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
        err.code === 22 ||
        err.code === 1014)
    ) {
      window.dispatchEvent(new CustomEvent("sc:storage-quota", { detail: { key, err } }));
    }
    return false;
  }
}

/**
 * Request persistent browser storage silently on first user interaction
 * so the browser doesn't evict cached comics or study notes under disk pressure.
 */
function requestPersistentStorageOnce() {
  if (persistRequested) return;
  persistRequested = true;
  try {
    if (navigator.storage && typeof navigator.storage.persist === "function") {
      navigator.storage.persist().catch(() => {});
    }
  } catch {}
}

export function getStudyProfile() {
  const now = new Date().toISOString();
  const prev = safeReadJson(STORAGE_KEYS.PROFILE, null);
  if (prev && typeof prev === "object") {
    return {
      firstVisitAt: prev.firstVisitAt || now,
      lastActiveAt: prev.lastActiveAt || now,
      totalPagesRead: Number(prev.totalPagesRead) || 0,
      lastStorySlug: typeof prev.lastStorySlug === "string" ? prev.lastStorySlug : "",
      totalVisits: Number(prev.totalVisits) || 0,
    };
  }
  return {
    firstVisitAt: now,
    lastActiveAt: now,
    totalPagesRead: 0,
    lastStorySlug: "",
    totalVisits: 0,
  };
}

export function updateStudyProfile(patch = {}) {
  const curr = getStudyProfile();
  const next = {
    ...curr,
    ...patch,
    lastActiveAt: new Date().toISOString(),
  };
  safeWriteJson(STORAGE_KEYS.PROFILE, next);
  return next;
}

export function initPersistentMemory() {
  let incrementVisit = false;
  try {
    if (!sessionStorage.getItem(VISIT_SESSION_KEY)) {
      sessionStorage.setItem(VISIT_SESSION_KEY, "1");
      incrementVisit = true;
    }
  } catch {
    incrementVisit = false;
  }

  const prof = getStudyProfile();
  updateStudyProfile({
    totalVisits: prof.totalVisits + (incrementVisit ? 1 : 0),
  });

  const trigger = () => {
    requestPersistentStorageOnce();
    window.removeEventListener("pointerdown", trigger);
    window.removeEventListener("keydown", trigger);
  };
  window.addEventListener("pointerdown", trigger, { once: true, passive: true });
  window.addEventListener("keydown", trigger, { once: true, passive: true });

  if (!storageListenerBound) {
    storageListenerBound = true;
    window.addEventListener("storage", (e) => {
      if (!e?.key) return;
      if (e.key === STORAGE_KEYS.PREFS) {
        const synced = loadPrefs();
        applyPrefs(synced, { suppressTransitions: true });
        window.dispatchEvent(new CustomEvent("sc:prefs-changed", { detail: synced }));
      }
      if (
        e.key === STORAGE_KEYS.PREFS ||
        e.key.startsWith(STORAGE_KEYS.PROGRESS_PREFIX) ||
        e.key === STORAGE_KEYS.OFFLINE_SLUGS ||
        e.key === STORAGE_KEYS.PROFILE
      ) {
        window.dispatchEvent(
          new CustomEvent("sc:memory-restored", {
            detail: { mode: "cross-tab", summary: summarizeMemorySnapshot() },
          })
        );
      }
    });
  }
}

/**
 * Track pages read & issue completion inside sc_progress_<slug> + profile.
 */
export function recordPageRead(slug, pageNum, totalPages = 0) {
  if (!slug || !pageNum) return;
  const key = `${slug}:${pageNum}`;
  const isNewPage = !visitedPagesInSession.has(key);
  if (isNewPage) visitedPagesInSession.add(key);

  const profile = getStudyProfile();
  updateStudyProfile({
    lastStorySlug: slug,
    totalPagesRead: profile.totalPagesRead + (isNewPage ? 1 : 0),
  });

  if (totalPages > 0 && pageNum >= totalPages) {
    const progKey = `${STORAGE_KEYS.PROGRESS_PREFIX}${slug}`;
    const prev = safeReadJson(progKey, { bookmarks: [], notes: {} });
    if (!prev.completed) {
      safeWriteJson(progKey, { ...prev, completed: true, updatedAt: Date.now() });
    }
  }
}

/**
 * Record quiz score stats inside sc_progress_<slug> (structured quizStats + legacy mirror).
 */
export function recordQuizResult(slug, score, total, { isNewAttempt = false } = {}) {
  if (!slug || !total) return;
  const progKey = `${STORAGE_KEYS.PROGRESS_PREFIX}${slug}`;
  const prev = safeReadJson(progKey, { bookmarks: [], notes: {} });
  const prevStats = prev.quizStats || {};
  const prevAttempts = Number(prevStats.attempts ?? prev.quizAttempts) || 0;
  const prevBest = Number(prevStats.bestScore ?? prev.bestScore) || 0;
  const numScore = Number(score) || 0;
  const numTotal = Number(total) || 0;
  const nextAttempts = isNewAttempt ? prevAttempts + 1 : Math.max(1, prevAttempts);
  const nextBest = Math.max(prevBest, numScore);
  const nowIso = new Date().toISOString();

  const next = {
    ...prev,
    quizStats: {
      attempts: nextAttempts,
      bestScore: nextBest,
      lastScore: numScore,
      lastTotal: numTotal,
      lastAttemptAt: nowIso,
    },
    quizAttempts: nextAttempts,
    bestScore: nextBest,
    lastScore: numScore,
    lastQuizTotal: numTotal,
    updatedAt: Date.now(),
  };
  safeWriteJson(progKey, next);
  return next;
}

/**
 * Spaced-repetition Weak Spots tracker inside sc_progress_<slug>.missedQuestions[]
 */
export function getMissedQuestions(slug) {
  if (!slug) return [];
  const prev = safeReadJson(`${STORAGE_KEYS.PROGRESS_PREFIX}${slug}`, null);
  const list = prev?.missedQuestions;
  return Array.isArray(list) ? list.filter((q) => typeof q === "string" && q.trim()) : [];
}

export function recordMissedQuestion(slug, questionText) {
  if (!slug || !questionText) return [];
  const progKey = `${STORAGE_KEYS.PROGRESS_PREFIX}${slug}`;
  const prev = safeReadJson(progKey, { bookmarks: [], notes: {} });
  const existing = Array.isArray(prev.missedQuestions) ? prev.missedQuestions : [];
  if (!existing.includes(questionText)) {
    const next = [...existing, questionText];
    safeWriteJson(progKey, { ...prev, missedQuestions: next, updatedAt: Date.now() });
    return next;
  }
  return existing;
}

export function clearMissedQuestion(slug, questionText) {
  if (!slug || !questionText) return { removed: false, remaining: [] };
  const progKey = `${STORAGE_KEYS.PROGRESS_PREFIX}${slug}`;
  const prev = safeReadJson(progKey, { bookmarks: [], notes: {} });
  const existing = Array.isArray(prev.missedQuestions) ? prev.missedQuestions : [];
  if (!existing.includes(questionText)) {
    return { removed: false, remaining: existing };
  }
  const remaining = existing.filter((q) => q !== questionText);
  safeWriteJson(progKey, { ...prev, missedQuestions: remaining, updatedAt: Date.now() });
  return { removed: true, remaining };
}

/**
 * Saved Offline Issue Slugs registry (localStorage mirror of Cache API).
 */
export function getSavedOfflineSlugs() {
  const list = safeReadJson(STORAGE_KEYS.OFFLINE_SLUGS, []);
  return Array.isArray(list) ? list.filter((s) => typeof s === "string" && s.trim()) : [];
}

export function setSavedOfflineSlugs(slugs = []) {
  const clean = Array.from(new Set(slugs.filter((s) => typeof s === "string" && s.trim())));
  safeWriteJson(STORAGE_KEYS.OFFLINE_SLUGS, clean);
  window.dispatchEvent(new CustomEvent("sc:offline-changed", { detail: { slugs: clean } }));
  return clean;
}

export function markIssueSavedOffline(slug) {
  if (!slug) return getSavedOfflineSlugs();
  const list = getSavedOfflineSlugs();
  if (!list.includes(slug)) list.push(slug);
  return setSavedOfflineSlugs(list);
}

export function unmarkIssueSavedOffline(slug) {
  if (!slug) return getSavedOfflineSlugs();
  return setSavedOfflineSlugs(getSavedOfflineSlugs().filter((s) => s !== slug));
}

export function clearSavedOfflineSlugs() {
  return setSavedOfflineSlugs([]);
}

/**
 * Welcome Notice permanent dismissal helpers.
 */
export function isWelcomeDismissed() {
  try {
    return localStorage.getItem(STORAGE_KEYS.WELCOME_DISMISSED) === "true";
  } catch {
    return false;
  }
}

export function setWelcomeDismissed(dismissed) {
  try {
    if (dismissed) localStorage.setItem(STORAGE_KEYS.WELCOME_DISMISSED, "true");
    else localStorage.removeItem(STORAGE_KEYS.WELCOME_DISMISSED);
  } catch {}
}

/**
 * Collect all progress records (sc_progress_<slug>) from localStorage.
 */
export function getAllStoryProgress() {
  const progress = {};
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(STORAGE_KEYS.PROGRESS_PREFIX)) {
        const slug = key.slice(STORAGE_KEYS.PROGRESS_PREFIX.length);
        const parsed = safeReadJson(key, null);
        if (slug && parsed && typeof parsed === "object") {
          progress[slug] = parsed;
        }
      }
    }
  } catch {}
  return progress;
}

/**
 * Export full unified browser memory snapshot for Portable Vault encryption.
 */
export function exportMemorySnapshot() {
  return {
    schemaVersion: 1,
    app: "SC-StoryTimes",
    exportedAt: new Date().toISOString(),
    prefs: loadPrefs(),
    profile: getStudyProfile(),
    progressBySlug: getAllStoryProgress(),
    offlineSlugs: getSavedOfflineSlugs(),
    welcomeDismissed: isWelcomeDismissed(),
    feedbackOutbox: safeReadJson(STORAGE_KEYS.OUTBOX, []),
  };
}

/**
 * Live stats of all local SC-StoryTimes browser memory.
 */
export function getMemoryStats(snapshot = exportMemorySnapshot()) {
  const progressMap = snapshot?.progressBySlug || snapshot?.progress || {};
  const slugs = Object.keys(progressMap);
  let totalBookmarks = 0;
  let totalNotes = 0;
  let totalQuizzes = 0;
  slugs.forEach((slug) => {
    const p = progressMap[slug] || {};
    totalBookmarks += Array.isArray(p.bookmarks) ? p.bookmarks.length : 0;
    totalNotes += Object.values(p.notes || {}).filter((t) => typeof t === "string" && t.trim()).length;
    totalQuizzes += Number(p.quizStats?.attempts ?? p.quizAttempts) || 0;
  });

  let estimatedBytes = 0;
  try {
    estimatedBytes = new TextEncoder().encode(JSON.stringify(snapshot)).byteLength;
  } catch {
    estimatedBytes = 0;
  }

  return {
    storiesTouched: slugs.length,
    totalNotes,
    totalBookmarks,
    totalQuizzes,
    offlineCount: Array.isArray(snapshot?.offlineSlugs) ? snapshot.offlineSlugs.length : 0,
    estimatedBytes,
  };
}

export function summarizeMemorySnapshot(snapshot = exportMemorySnapshot()) {
  const stats = getMemoryStats(snapshot);
  return {
    storiesCount: stats.storiesTouched,
    bookmarksCount: stats.totalBookmarks,
    notesCount: stats.totalNotes,
    quizAttempts: stats.totalQuizzes,
    totalPagesRead: Number(snapshot?.profile?.totalPagesRead) || 0,
    offlineCount: stats.offlineCount,
    estimatedBytes: stats.estimatedBytes,
  };
}

function mergeStoryProgressEntry(localEntry = {}, incomingEntry = {}) {
  const mergedBookmarks = Array.from(
    new Set([...(localEntry.bookmarks || []), ...(incomingEntry.bookmarks || [])])
  )
    .map(Number)
    .filter((n) => Number.isFinite(n) && n >= 1)
    .sort((a, b) => a - b);

  const mergedNotes = { ...(localEntry.notes || {}) };
  Object.entries(incomingEntry.notes || {}).forEach(([pg, text]) => {
    if (typeof text === "string" && text.trim()) {
      const existing = mergedNotes[pg];
      if (!existing || !existing.trim()) {
        mergedNotes[pg] = text;
      } else if (existing.trim() !== text.trim()) {
        mergedNotes[pg] = `${existing.trim()}\n---\n${text.trim()}`;
      }
    }
  });

  const localUpdated = Number(localEntry.updatedAt) || 0;
  const incUpdated = Number(incomingEntry.updatedAt) || 0;
  const localHasNotes = Object.values(localEntry.notes || {}).some((t) => typeof t === "string" && t.trim());
  const localIsFreshPage1 =
    (Number(localEntry.page) || 1) <= 1 && !(localEntry.bookmarks || []).length && !localHasNotes;
  const latestPage =
    localIsFreshPage1 || incUpdated >= localUpdated
      ? Number(incomingEntry.page) || Number(localEntry.page) || 1
      : Number(localEntry.page) || Number(incomingEntry.page) || 1;

  const localAttempts = Number(localEntry.quizStats?.attempts ?? localEntry.quizAttempts) || 0;
  const incAttempts = Number(incomingEntry.quizStats?.attempts ?? incomingEntry.quizAttempts) || 0;
  const totalAttempts = localAttempts + incAttempts;

  const localBest = Number(localEntry.quizStats?.bestScore ?? localEntry.bestScore) || 0;
  const incBest = Number(incomingEntry.quizStats?.bestScore ?? incomingEntry.bestScore) || 0;
  const bestScore = Math.max(localBest, incBest);

  const lastScore =
    incUpdated >= localUpdated
      ? Number(incomingEntry.quizStats?.lastScore ?? incomingEntry.lastScore ?? localEntry.lastScore ?? 0)
      : Number(localEntry.quizStats?.lastScore ?? localEntry.lastScore ?? 0);
  const lastTotal = Number(
    incomingEntry.quizStats?.lastTotal ??
      incomingEntry.lastQuizTotal ??
      localEntry.quizStats?.lastTotal ??
      localEntry.lastQuizTotal ??
      0
  );
  const lastAttemptAt =
    incomingEntry.quizStats?.lastAttemptAt || localEntry.quizStats?.lastAttemptAt || "";

  const mergedMissed = Array.from(
    new Set([
      ...(Array.isArray(localEntry.missedQuestions) ? localEntry.missedQuestions : []),
      ...(Array.isArray(incomingEntry.missedQuestions) ? incomingEntry.missedQuestions : []),
    ])
  ).filter((q) => typeof q === "string" && q.trim());

  return {
    page: latestPage,
    bookmarks: mergedBookmarks,
    notes: mergedNotes,
    missedQuestions: mergedMissed,
    quizStats: {
      attempts: totalAttempts,
      bestScore,
      lastScore,
      lastTotal,
      lastAttemptAt,
    },
    quizAttempts: totalAttempts,
    bestScore,
    lastScore,
    lastQuizTotal: lastTotal,
    completed: Boolean(localEntry.completed || incomingEntry.completed),
    updatedAt: Math.max(localUpdated, incUpdated, Date.now()),
  };
}

/**
 * Validate and restore a decrypted browser memory snapshot ("merge" or "replace").
 */
export function importMemorySnapshot(snapshot, { mode = "merge" } = {}) {
  const isV1Current =
    snapshot &&
    typeof snapshot === "object" &&
    snapshot.schemaVersion === 1 &&
    snapshot.app === "SC-StoryTimes";
  const isV1Legacy =
    snapshot &&
    typeof snapshot === "object" &&
    snapshot.schema === "sc-storytimes-memory" &&
    snapshot.version === 1;

  if (!isV1Current && !isV1Legacy) {
    throw new Error("Invalid memory snapshot format.");
  }

  const isReplace = mode === "replace";

  // 1. Preferences
  const incomingPrefs = snapshot.prefs && typeof snapshot.prefs === "object" ? snapshot.prefs : {};
  const nextPrefs = isReplace
    ? { ...DEFAULT_PREFS, ...incomingPrefs }
    : { ...loadPrefs(), ...incomingPrefs };
  safeWriteJson(STORAGE_KEYS.PREFS, nextPrefs);
  applyPrefs(nextPrefs, { suppressTransitions: true });
  window.dispatchEvent(new CustomEvent("sc:prefs-changed", { detail: nextPrefs }));

  // 2. Per-story progress, bookmarks, notes & quiz stats
  if (isReplace) {
    try {
      const toRemove = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (k && k.startsWith(STORAGE_KEYS.PROGRESS_PREFIX)) toRemove.push(k);
      }
      toRemove.forEach((k) => localStorage.removeItem(k));
    } catch {}
  }

  const rawProgress = snapshot.progressBySlug || snapshot.progress;
  const incomingProgress = rawProgress && typeof rawProgress === "object" ? rawProgress : {};
  Object.entries(incomingProgress).forEach(([slug, entry]) => {
    if (!slug || !entry || typeof entry !== "object") return;
    const storageKey = `${STORAGE_KEYS.PROGRESS_PREFIX}${slug}`;
    if (isReplace) {
      safeWriteJson(storageKey, entry);
    } else {
      const localEntry = safeReadJson(storageKey, {});
      safeWriteJson(storageKey, mergeStoryProgressEntry(localEntry, entry));
    }
  });

  // 3. Offline slugs list (binary PDFs are re-cached on demand; this restores metadata list)
  if (Array.isArray(snapshot.offlineSlugs)) {
    if (isReplace) {
      setSavedOfflineSlugs(snapshot.offlineSlugs);
    } else {
      setSavedOfflineSlugs([...getSavedOfflineSlugs(), ...snapshot.offlineSlugs]);
    }
  }

  // 4. Welcome dismissal flag
  if (typeof snapshot.welcomeDismissed === "boolean") {
    if (isReplace || snapshot.welcomeDismissed) {
      setWelcomeDismissed(snapshot.welcomeDismissed);
    }
  }

  // 5. Feedback Outbox
  if (Array.isArray(snapshot.feedbackOutbox)) {
    if (isReplace) {
      if (snapshot.feedbackOutbox.length) safeWriteJson(STORAGE_KEYS.OUTBOX, snapshot.feedbackOutbox);
      else {
        try {
          localStorage.removeItem(STORAGE_KEYS.OUTBOX);
        } catch {}
      }
    } else {
      const localBox = safeReadJson(STORAGE_KEYS.OUTBOX, []);
      const seen = new Set(localBox.map((x) => x?.id));
      const mergedBox = [...localBox];
      snapshot.feedbackOutbox.forEach((item) => {
        if (item && !seen.has(item.id)) {
          seen.add(item.id);
          mergedBox.push(item);
        }
      });
      if (mergedBox.length) safeWriteJson(STORAGE_KEYS.OUTBOX, mergedBox);
    }
  }

  // 6. Study Profile
  if (snapshot.profile && typeof snapshot.profile === "object") {
    if (isReplace) {
      safeWriteJson(STORAGE_KEYS.PROFILE, { ...snapshot.profile, lastActiveAt: new Date().toISOString() });
    } else {
      const localProf = getStudyProfile();
      updateStudyProfile({
        firstVisitAt:
          localProf.firstVisitAt < (snapshot.profile.firstVisitAt || localProf.firstVisitAt)
            ? localProf.firstVisitAt
            : snapshot.profile.firstVisitAt || localProf.firstVisitAt,
        totalPagesRead: Math.max(
          Number(localProf.totalPagesRead) || 0,
          Number(snapshot.profile.totalPagesRead) || 0
        ),
        totalVisits: Math.max(
          Number(localProf.totalVisits) || 0,
          Number(snapshot.profile.totalVisits) || 0
        ),
        lastStorySlug: snapshot.profile.lastStorySlug || localProf.lastStorySlug,
      });
    }
  }

  const summary = summarizeMemorySnapshot(exportMemorySnapshot());
  window.dispatchEvent(new CustomEvent("sc:memory-restored", { detail: { mode, summary } }));
  return summary;
}
