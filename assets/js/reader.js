/* ==========================================================================
   SC-StoryTimes — Student PDF Studio Entry Orchestrator
   Composes state, pdf-stage, voice-studio, and study-tools ES modules.
   ========================================================================== */

import { announce, getReadingProgress, initA11yDialog } from "./prefs.js";
import { initPersistentMemory, recordPageRead } from "./memory.js";
import { initVaultDialog } from "./vault.js";
import { initWelcomeNotice } from "./notice.js";
import { createDiscussionsController } from "./discussions.js";
import { initSearchPalette } from "./search-palette.js";
import { initPortableMenu } from "./menu.js";
import {
  fetchCatalogResilient,
  fetchStoryContentResilient,
  friendlyErrorMessage,
  initOfflineAndResilience,
  isIssueCachedOffline,
  saveIssueOffline,
  showToast,
  unsaveIssueOffline,
} from "./net.js";
import {
  activateRightTab,
  createDrawerController,
  dom,
  escapeHtml,
  isOverlayViewport,
  persistProgress,
  state,
} from "./reader/state.js";
import { createPdfStage, pdfjsLib } from "./reader/pdf-stage.js";
import { createVoiceStudio } from "./reader/voice-studio.js";
import { createStudyTools } from "./reader/study-tools.js";
import { createPdfSearch } from "./reader/pdf-search.js";
import { createPdfInspector } from "./reader/pdf-inspector.js";

initPersistentMemory();
const a11yModal = initA11yDialog({ includeReaderControls: true });
initOfflineAndResilience();

let catalogStories = [];
let pdfStageCtrl;
let voiceCtrl;
let studyCtrl;
let drawerCtrl;
let pdfSearchCtrl;
let pdfInspectorCtrl;

const discussionsCtrl = createDiscussionsController();
document.getElementById("dock-discuss-btn")?.addEventListener("click", (e) => {
  discussionsCtrl.openModal(e.currentTarget);
});
document.getElementById("studio-discuss-btn")?.addEventListener("click", (e) => {
  discussionsCtrl.openModal(e.currentTarget);
});

function setCurrentPageState(pageNum, { announceChange = true } = {}) {
  const clamped = Math.max(1, Math.min(state.totalPages || 1, pageNum));
  state.currentPage = clamped;

  dom.pageJumpInput.value = String(clamped);
  dom.prevPageBtn.disabled = clamped <= 1;
  dom.nextPageBtn.disabled = clamped >= state.totalPages;

  const pct = state.totalPages > 1 ? ((clamped - 1) / (state.totalPages - 1)) * 100 : 100;
  dom.progressFill.style.width = `${Math.max(4, pct)}%`;

  dom.panelThumbs.querySelectorAll(".thumb-btn").forEach((btn) => {
    if (Number(btn.dataset.page) === clamped) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  });

  dom.notePageLabel.textContent = `Page ${clamped}`;
  dom.pageNoteInput.value = state.notes[String(clamped)] || "";

  studyCtrl.updateBookmarkButton();
  voiceCtrl.updateTranscriptPanel(clamped);
  persistProgress();
  if (state.story?.slug) {
    recordPageRead(state.story.slug, clamped, state.totalPages);
  }

  if (state.story?.slug) {
    const url = new URL(window.location.href);
    url.searchParams.set("story", state.story.slug);
    url.searchParams.set("page", String(clamped));
    window.history.replaceState({}, "", url.toString());
  }

  if (announceChange) {
    const heading = state.story?.pages?.find((p) => p.page === clamped)?.heading;
    announce(heading ? `Page ${clamped} of ${state.totalPages}: ${heading}` : `Page ${clamped} of ${state.totalPages}`);
  }
}

function goToPage(pageNum, { scroll = true } = {}) {
  if (!state.pdfDoc) return;
  const clamped = Math.max(1, Math.min(state.totalPages, pageNum));
  const changed = clamped !== state.currentPage;
  setCurrentPageState(clamped, { announceChange: true });

  if (state.layoutMode === "webtoon") {
    if (scroll) pdfStageCtrl.scrollStageToPage(clamped, true);
  } else if (changed || scroll) {
    pdfStageCtrl.buildPagesLayout({ scrollToCurrent: false, preserveSlots: false });
  }
}

async function openLocalFile(file) {
  if (!file) return;
  if (state.localObjectUrl) URL.revokeObjectURL(state.localObjectUrl);
  const buffer = await file.arrayBuffer();
  const rawCopy = new Uint8Array(buffer.slice(0));
  state.localObjectUrl = URL.createObjectURL(file);
  const cleanTitle = file.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ");
  await loadPdfDocument(
    { data: new Uint8Array(buffer) },
    { title: `${cleanTitle} (Local)`, startPage: 1, downloadUrl: "", storyMeta: null, rawBytes: rawCopy }
  );
}

// Instantiate modular controllers
pdfSearchCtrl = createPdfSearch({
  onGoToPage: (num) => goToPage(num),
});

pdfInspectorCtrl = createPdfInspector({
  onGoToPage: (num) => goToPage(num),
  onRerenderPages: () => pdfStageCtrl?.buildPagesLayout({ preserveSlots: true }),
  onScanComplete: (report) => {
    const parts = [];
    if (report.links.length) parts.push(`${report.links.length} Links`);
    if (report.hiddenFindings.length) parts.push(`${report.hiddenFindings.length} Hidden`);
    if (report.attachments.length) parts.push(`${report.attachments.length} Files`);
    const badge = parts.length ? parts.slice(0, 2).join(" • ") : report.risk.level;
    portableMenu?.syncState({ inspectBadgeText: badge });
  },
});

pdfStageCtrl = createPdfStage({
  onCurrentPageVisible: (num) => setCurrentPageState(num, { announceChange: false }),
  onGoToPage: (num) => goToPage(num),
  onCloseLeft: () => drawerCtrl.setLeftOpen(false),
  onOpenLocalFile: (file) => openLocalFile(file),
  onPageRendered: (pageNum, slot, cssVp) => pdfSearchCtrl?.renderHighlightsForPage(pageNum, slot, cssVp),
  onInspectLinkWarning: (safety) => {
    showToast(safety?.flags?.[0] || "Unsafe link blocked — opening Forensic Inspector.", { variant: "warn" });
    pdfInspectorCtrl.openModal(null, { tab: "links" });
  },
});

drawerCtrl = createDrawerController({
  onOpenThumbnails: () => pdfStageCtrl.renderThumbnails(),
  onOpenOutline: () => pdfStageCtrl.renderOutline(),
  onRefit: () => pdfStageCtrl.scheduleRefit(),
  onShowBookmarks: () => studyCtrl.renderBookmarksList(),
});

voiceCtrl = createVoiceStudio({
  extractPdfPageText: (pageNum) => pdfStageCtrl.extractPdfPageText(pageNum),
  goToPage,
});

studyCtrl = createStudyTools({
  goToPage,
  setLeftOpen: (open) => drawerCtrl.setLeftOpen(open),
  setRightOpen: (open) => drawerCtrl.setRightOpen(open),
});

// Page Navigation & Share
dom.prevPageBtn.addEventListener("click", () => {
  const step = state.layoutMode === "spread" ? 2 : 1;
  goToPage(state.currentPage - step);
});

dom.nextPageBtn.addEventListener("click", () => {
  const step = state.layoutMode === "spread" ? 2 : 1;
  goToPage(state.currentPage + step);
});

dom.pageJumpForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const num = parseInt(dom.pageJumpInput.value, 10);
  if (!Number.isNaN(num)) goToPage(num);
});

async function shareCurrentPageLink() {
  try {
    await navigator.clipboard.writeText(window.location.href);
    showToast(`Copied link to Page ${state.currentPage}!`, { variant: "success", duration: 2800 });
    if (dom.sharePageBtn) {
      dom.sharePageBtn.textContent = "Copied!";
      window.setTimeout(() => {
        dom.sharePageBtn.textContent = "Share";
      }, 1600);
    }
  } catch {
    announce("Copy the page URL from your browser address bar.");
  }
}
dom.sharePageBtn?.addEventListener("click", shareCurrentPageLink);

// Save / Unsave Issue Offline Toggle Buttons (Topbar + Portable Motioned Hamburger Menu)
const offlineToggleBtns = [dom.saveOfflineBtn].filter(Boolean);
let portableMenu = null;

async function syncReaderSaveOfflineBtn(story) {
  if (!story?.pdfPath) {
    offlineToggleBtns.forEach((b) => {
      b.hidden = true;
    });
    portableMenu?.syncState({ hasIssue: false, offlineSaved: false, downloadUrl: "" });
    return;
  }
  const cached = await isIssueCachedOffline(story);
  offlineToggleBtns.forEach((b) => {
    b.hidden = false;
    b.setAttribute("aria-pressed", String(cached));
    b.title = cached ? "Remove offline copy" : "Save issue for offline reading";
    b.setAttribute(
      "aria-label",
      cached ? `Saved offline — remove offline copy of ${story.title}` : `Save ${story.title} for offline reading`
    );
    b.innerHTML = cached
      ? `Saved Offline &#10003; <span class="offline-unsave-tag">Unsave</span>`
      : "Save Offline";
  });
  portableMenu?.syncState({
    hasIssue: true,
    offlineSaved: cached,
    downloadUrl: story.pdfPath || "",
  });
}

async function handleReaderOfflineToggle() {
  if (!state.story) return;
  const currentlySaved = await isIssueCachedOffline(state.story);
  offlineToggleBtns.forEach((b) => {
    b.disabled = true;
    b.textContent = currentlySaved ? "Removing…" : "Saving…";
  });

  if (currentlySaved) {
    announce(`Removing offline copy of ${state.story.title}.`);
    try {
      await unsaveIssueOffline(state.story);
      await syncReaderSaveOfflineBtn(state.story);
      if (navigator.onLine === false) {
        showToast(
          "Offline copy removed. Keep this tab open to finish reading, or reconnect to reopen later.",
          { variant: "warn" }
        );
      } else {
        showToast("Removed offline copy to free device storage.", { variant: "info" });
      }
    } catch (err) {
      await syncReaderSaveOfflineBtn(state.story);
      showToast(friendlyErrorMessage(err, "storage"), { variant: "warn" });
    } finally {
      offlineToggleBtns.forEach((b) => {
        b.disabled = false;
      });
    }
    return;
  }

  announce(`Saving ${state.story.title} for offline reading.`);
  try {
    const res = await saveIssueOffline(state.story);
    await syncReaderSaveOfflineBtn(state.story);
    if (res.ok) {
      showToast(`Saved "${state.story.title}" for offline reading!`, { variant: "success" });
    } else {
      showToast(res.reason || "Could not cache this issue offline right now.", { variant: "warn" });
    }
  } catch (err) {
    await syncReaderSaveOfflineBtn(state.story);
    showToast(friendlyErrorMessage(err, "pdf"), { variant: "warn" });
  } finally {
    offlineToggleBtns.forEach((b) => {
      b.disabled = false;
    });
  }
}

offlineToggleBtns.forEach((b) => b.addEventListener("click", handleReaderOfflineToggle));

// Portable Vault, Welcome Notice, Search Palette & Portable Motioned Hamburger Menu
const vaultModal = initVaultDialog({
  getStories: () => catalogStories,
  onOfflineChanged: () => syncReaderSaveOfflineBtn(state.story),
});

const welcomeNotice = initWelcomeNotice({
  page: "reader",
  onOpenVault: (trigger, tab) => vaultModal.openModal(trigger, tab),
  onOpenA11y: (trigger) => a11yModal?.openModal(trigger),
});

const searchPalette = initSearchPalette({
  getStories: () => catalogStories,
  currentSlug: () => state.story?.slug || "",
  onJumpToPage: (pg) => goToPage(pg),
});

portableMenu = initPortableMenu({
  page: "reader",
  actions: {
    "toggle-offline": () => handleReaderOfflineToggle(),
    "open-local": () => dom.localPdfInput?.click(),
    share: () => shareCurrentPageLink(),
    "find-pdf": () => pdfSearchCtrl.open(),
    inspect: (trigger) => pdfInspectorCtrl.openModal(trigger),
    ruler: () => pdfStageCtrl.setRulerActive(!state.rulerActive),
    zen: () => pdfStageCtrl.setZenMode(document.body.getAttribute("data-zen") !== "true"),
    rotate: () => pdfStageCtrl.rotatePage(),
    fullscreen: () => pdfStageCtrl.toggleFullscreen(),
    shortcuts: (trigger) => pdfStageCtrl.openShortcuts(trigger),
    search: (trigger) => searchPalette.openModal(trigger),
    discuss: (trigger) => discussionsCtrl.openModal(trigger),
    vault: (trigger) => vaultModal.openModal(trigger, "export"),
    a11y: (trigger) => a11yModal?.openModal(trigger),
    notice: (trigger) => welcomeNotice.openModal(trigger),
  },
});

window.addEventListener("sc:ruler-changed", (e) => {
  portableMenu?.syncState({ rulerActive: Boolean(e?.detail?.active) });
});

document.getElementById("open-search-palette-btn")?.addEventListener("click", (e) => {
  searchPalette.openModal(e.currentTarget);
});
document.getElementById("dock-find-pdf-btn")?.addEventListener("click", () => {
  pdfSearchCtrl.open();
});
document.getElementById("dock-inspect-btn")?.addEventListener("click", (e) => {
  pdfInspectorCtrl.openModal(e.currentTarget);
});
document.getElementById("reader-studio-search-btn")?.addEventListener("click", (e) => {
  searchPalette.openModal(e.currentTarget);
});
document.getElementById("reader-open-vault-btn")?.addEventListener("click", (e) => {
  vaultModal.openModal(e.currentTarget, "export");
});
document.getElementById("dock-vault-btn")?.addEventListener("click", (e) => {
  vaultModal.openModal(e.currentTarget, "export");
});
document.getElementById("dock-open-local-btn")?.addEventListener("click", () => {
  dom.localPdfInput?.click();
});
document.getElementById("dock-guide-btn")?.addEventListener("click", (e) => {
  welcomeNotice.openModal(e.currentTarget);
});
document.getElementById("reader-open-notice-btn")?.addEventListener("click", (e) => {
  welcomeNotice.openModal(e.currentTarget);
});

window.addEventListener("sc:memory-restored", () => {
  if (!state.story?.slug) return;
  const restored = getReadingProgress(state.story.slug);
  state.bookmarks = new Set(restored?.bookmarks || []);
  state.notes = restored?.notes || {};
  if (restored?.page && restored.page !== state.currentPage && state.pdfDoc) {
    goToPage(restored.page, { scroll: true });
  } else {
    dom.pageNoteInput.value = state.notes[String(state.currentPage)] || "";
    studyCtrl.updateBookmarkButton();
  }
  studyCtrl.renderBookmarksList();
  studyCtrl.renderSavedNotesList();
  studyCtrl.syncQuizModeUI();
  syncReaderSaveOfflineBtn(state.story);
});

window.addEventListener("sc:offline-changed", () => {
  if (state.story) syncReaderSaveOfflineBtn(state.story);
});

window.addEventListener("storage", (e) => {
  if (!e?.key || e.key === "sc_storytimes_offline_slugs_v1") {
    if (state.story) syncReaderSaveOfflineBtn(state.story);
  }
});

// Local PDF File Picker
dom.localPdfInput.addEventListener("change", () => {
  const file = dom.localPdfInput.files?.[0];
  if (file) openLocalFile(file);
  dom.localPdfInput.value = "";
});

// Global Keyboard Shortcuts
document.addEventListener("keydown", (e) => {
  // Always let native <dialog> or open Portable Menu handle Escape & modal keys first
  const modalOpen = Boolean(document.querySelector("dialog[open]")) || Boolean(portableMenu?.isOpen?.());
  if (modalOpen) return;

  // Ctrl+F / Cmd+F opens In-PDF Full-Text Find Bar
  if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "f") {
    if (state.pdfDoc) {
      e.preventDefault();
      pdfSearchCtrl.open();
    }
    return;
  }

  if (e.key === "Escape") {
    if (pdfSearchCtrl.isOpen()) {
      pdfSearchCtrl.close();
      return;
    }
    if (document.body.getAttribute("data-zen") === "true") {
      pdfStageCtrl.setZenMode(false);
      return;
    }
    if (dom.workspace.getAttribute("data-left-open") === "true") {
      drawerCtrl.setLeftOpen(false);
      return;
    }
    if (isOverlayViewport() && dom.workspace.getAttribute("data-right-open") === "true") {
      drawerCtrl.setRightOpen(false);
      return;
    }
  }

  const active = document.activeElement;
  const typing =
    active &&
    (active.tagName === "INPUT" ||
      active.tagName === "TEXTAREA" ||
      active.tagName === "SELECT" ||
      active.isContentEditable);
  if (typing || e.ctrlKey || e.metaKey || e.altKey) return;

  switch (e.key) {
    case "ArrowRight":
    case "j":
    case "J":
      e.preventDefault();
      dom.nextPageBtn.click();
      break;
    case "ArrowLeft":
    case "k":
    case "K":
      e.preventDefault();
      dom.prevPageBtn.click();
      break;
    case "+":
    case "=":
      e.preventDefault();
      pdfStageCtrl.stepZoom(0.15);
      break;
    case "-":
      e.preventDefault();
      pdfStageCtrl.stepZoom(-0.15);
      break;
    case "0":
      e.preventDefault();
      dom.fitPageBtn.click();
      break;
    case "t":
    case "T":
      e.preventDefault();
      dom.toggleRightBtn.click();
      break;
    case "g":
    case "G":
      e.preventDefault();
      dom.toggleLeftBtn.click();
      break;
    case "s":
    case "S":
      e.preventDefault();
      dom.ttsQuickBtn.click();
      break;
    case "b":
    case "B":
      e.preventDefault();
      studyCtrl.toggleBookmark();
      break;
    case "r":
    case "R":
      e.preventDefault();
      pdfStageCtrl.setRulerActive(!state.rulerActive);
      break;
    case "z":
    case "Z":
      e.preventDefault();
      pdfStageCtrl.setZenMode(document.body.getAttribute("data-zen") !== "true");
      break;
    case "f":
    case "F":
      e.preventDefault();
      pdfStageCtrl.toggleFullscreen();
      break;
    case "i":
    case "I":
      e.preventDefault();
      pdfInspectorCtrl.openModal(document.activeElement);
      break;
    case "a":
    case "A":
      e.preventDefault();
      a11yModal?.openModal(document.activeElement);
      break;
    case "?":
      e.preventDefault();
      pdfStageCtrl.openShortcuts(document.activeElement);
      break;
  }
});

// Load Published Issue or Local PDF
async function loadPdfDocument(source, { title, startPage = 1, downloadUrl = "", storyMeta = null, rawBytes = null }) {
  voiceCtrl.stopSpeech(true);
  pdfSearchCtrl.resetForNewDocument();
  pdfInspectorCtrl.resetForNewDocument();
  portableMenu?.syncState({ inspectBadgeText: "I" });

  // Cancel any in-flight canvas renders & release previous PDF.js document/worker memory cleanly
  state.renderTasks.forEach((t) => {
    try {
      t.cancel();
    } catch {}
  });
  state.renderTasks.clear();
  state.textLayers.forEach((tl) => {
    try {
      tl.cancel();
    } catch {}
  });
  state.textLayers.clear();
  state.renderedPages.clear();
  if (state.pdfDoc) {
    try {
      await state.pdfDoc.destroy();
    } catch {}
    state.pdfDoc = null;
  }

  state.story = storyMeta;
  state.rawPdfBytes = rawBytes || null;
  state.extractedTextCache.clear();
  state.textContentCache.clear();
  state.annotationsCache.clear();
  state.pageViewports.clear();
  state.optionalContentConfig = null;
  state.quizAnswers = {};
  state.activeQuiz = [];
  state.rotation = 0;
  state.thumbsRenderedForDoc = null;
  state.outlineRenderedForDoc = null;

  dom.readerTitle.textContent = title;
  document.title = `${title} — SC-StoryTimes Studio`;

  if (dom.downloadLink) {
    if (downloadUrl) {
      dom.downloadLink.href = downloadUrl;
      dom.downloadLink.hidden = false;
    } else {
      dom.downloadLink.hidden = true;
    }
  }

  dom.pagesContainer.innerHTML = `<div class="empty-state">Loading PDF pages&hellip;</div>`;

  try {
    const pdf = await pdfjsLib.getDocument(source).promise;
    state.pdfDoc = pdf;
    state.totalPages = pdf.numPages;

    dom.pageTotalEl.textContent = String(pdf.numPages);
    dom.pageJumpInput.max = String(pdf.numPages);

    const saved = storyMeta?.slug ? getReadingProgress(storyMeta.slug) : null;
    state.bookmarks = new Set(saved?.bookmarks || []);
    state.notes = saved?.notes || {};
    const initialPage = Math.max(1, Math.min(pdf.numPages, startPage || saved?.page || 1));

    studyCtrl.renderExamNotes(storyMeta);
    studyCtrl.renderQuiz(storyMeta, { regenerate: true });
    studyCtrl.renderSavedNotesList();
    setCurrentPageState(initialPage, { announceChange: false });
    await pdfStageCtrl.buildPagesLayout({ scrollToCurrent: initialPage > 1, preserveSlots: false });

    if (dom.workspace.getAttribute("data-left-open") === "true") pdfStageCtrl.renderThumbnails();
    pdfStageCtrl.renderOutline();
    syncReaderSaveOfflineBtn(storyMeta);
    discussionsCtrl.setStory(storyMeta?.slug || "", storyMeta?.title || title);
    announce(`Loaded ${title}, ${pdf.numPages} pages.`);
  } catch (err) {
    const friendly = friendlyErrorMessage(err, "pdf");
    dom.pagesContainer.innerHTML = `
      <div class="local-dropzone" role="alert">
        <span class="comic-stamp" style="margin-bottom: 12px">OOPS, QUICK HICCUP</span>
        <h2 style="margin: 0 0 10px; font-family: var(--font-display)">We couldn't open this PDF just yet</h2>
        <p style="margin: 0 0 18px; color: var(--ink-muted)">${escapeHtml(friendly)}</p>
        <div style="display: flex; justify-content: center; gap: 10px; flex-wrap: wrap">
          <button type="button" class="btn btn-primary" data-fallback-action="reload">Try again</button>
          <button type="button" class="btn btn-comic-gold" data-fallback-action="open-local">
            Preview a local PDF
          </button>
          <a class="btn btn-subtle" href="./">Back to Library</a>
        </div>
      </div>
    `;
    wireFallbackActions(dom.pagesContainer);
  }
}

function wireFallbackActions(container) {
  container.querySelector('[data-fallback-action="reload"]')?.addEventListener("click", () => {
    window.location.reload();
  });
  container.querySelector('[data-fallback-action="open-local"]')?.addEventListener("click", () => {
    dom.localPdfInput?.click();
  });
}

async function init() {
  const params = new URLSearchParams(window.location.search);
  const modeParam = params.get("mode");
  const slugParam = params.get("story");
  const pageParam = parseInt(params.get("page") || "0", 10);
  const tabParam = params.get("tab");

  if (tabParam && dom.rightTabs.some((t) => t.key === tabParam)) {
    activateRightTab(tabParam);
    drawerCtrl.setRightOpen(true);
  }

  if (modeParam === "local") {
    pdfStageCtrl.showLocalDropzone();
    discussionsCtrl.setStory("", "Local PDF Preview");
    if (tabParam === "discuss") discussionsCtrl.openModal(null);
    return;
  }

  try {
    const { data: catalog, fromCache } = await fetchCatalogResilient();
    const stories = catalog.stories || [];
    catalogStories = stories;
    const target = (slugParam && stories.find((s) => s.slug === slugParam)) || stories[0];

    if (slugParam && target && target.slug !== slugParam) {
      showToast("That story link wasn't found, so we opened the latest CS issue for you!", { variant: "info" });
    } else if (fromCache) {
      showToast("Offline mode: opened from your saved story cache!", { variant: "warn" });
    }

    if (!target) {
      pdfStageCtrl.showLocalDropzone();
      return;
    }

    // Fetch per-issue heavy study data (cast, keyTakeaways, quiz, pages) and merge onto catalog listing
    const { data: content } = await fetchStoryContentResilient(target.slug);
    const fullStory = { ...target, ...content };

    await loadPdfDocument(fullStory.pdfPath, {
      title: fullStory.title,
      startPage: pageParam > 0 ? pageParam : 0,
      downloadUrl: fullStory.pdfPath,
      storyMeta: fullStory,
    });
    if (tabParam === "discuss") {
      discussionsCtrl.openModal(null);
    }
  } catch (err) {
    dom.pagesContainer.innerHTML = `
      <div class="local-dropzone" role="alert">
        <span class="comic-stamp" style="margin-bottom: 12px">OFFLINE FALLBACK</span>
        <h2 style="margin: 0 0 10px; font-family: var(--font-display)">Story shelf isn't reachable right now</h2>
        <p style="margin: 0 0 18px; color: var(--ink-muted)">${escapeHtml(friendlyErrorMessage(err, "catalog"))}</p>
        <div style="display: flex; justify-content: center; gap: 10px; flex-wrap: wrap">
          <button type="button" class="btn btn-primary" data-fallback-action="reload">Retry</button>
          <button type="button" class="btn btn-comic-gold" data-fallback-action="open-local">
            Open local PDF
          </button>
        </div>
      </div>
    `;
    wireFallbackActions(dom.pagesContainer);
  }
}

init();
