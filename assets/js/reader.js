/* ==========================================================================
   SC-StoryTimes — Bespoke Accessible PDF.js Reader Engine
   ========================================================================== */

import * as pdfjsLib from "../vendor/pdfjs/pdf.min.mjs";
import {
  announce,
  getReadingProgress,
  initA11yDialog,
  loadPrefs,
  savePrefs,
  saveReadingProgress,
} from "./prefs.js";

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "../vendor/pdfjs/pdf.worker.min.mjs",
  import.meta.url
).href;

const a11yModal = initA11yDialog({ includeReaderControls: true });

// DOM refs
const workspace = document.getElementById("reader-workspace");
const pdfStage = document.getElementById("pdf-stage");
const pagesContainer = document.getElementById("pdf-pages-container");
const readerTitle = document.getElementById("reader-title");
const downloadLink = document.getElementById("download-pdf-link");

const toggleLeftBtn = document.getElementById("toggle-left-btn");
const closeLeftBtn = document.getElementById("close-left-btn");
const toggleRightBtn = document.getElementById("toggle-right-btn");
const closeRightBtn = document.getElementById("close-right-btn");

const tabThumbs = document.getElementById("tab-thumbs");
const tabBookmarks = document.getElementById("tab-bookmarks");
const panelThumbs = document.getElementById("panel-thumbs");
const panelBookmarks = document.getElementById("panel-bookmarks");
const bookmarkCountEl = document.getElementById("bookmark-count");

const tabTranscript = document.getElementById("tab-transcript");
const tabNotes = document.getElementById("tab-notes");
const panelTranscript = document.getElementById("panel-transcript");
const panelNotes = document.getElementById("panel-notes");
const transcriptContent = document.getElementById("transcript-content");
const takeawayList = document.getElementById("takeaway-list");

const prevPageBtn = document.getElementById("prev-page-btn");
const nextPageBtn = document.getElementById("next-page-btn");
const pageJumpForm = document.getElementById("page-jump-form");
const pageJumpInput = document.getElementById("page-jump-input");
const pageTotalEl = document.getElementById("page-total");
const pageScrubber = document.getElementById("page-scrubber");

const zoomOutBtn = document.getElementById("zoom-out-btn");
const zoomInBtn = document.getElementById("zoom-in-btn");
const zoomReadout = document.getElementById("zoom-readout");
const fitWidthBtn = document.getElementById("fit-width-btn");
const fitPageBtn = document.getElementById("fit-page-btn");

const bookmarkBtn = document.getElementById("bookmark-btn");
const sharePageBtn = document.getElementById("share-page-btn");
const fullscreenBtn = document.getElementById("fullscreen-btn");
const zenBtn = document.getElementById("zen-btn");
const exitZenBtn = document.getElementById("exit-zen-btn");

const toggleRulerBtn = document.getElementById("toggle-ruler-btn");
const readingRuler = document.getElementById("reading-ruler");

const ttsQuickBtn = document.getElementById("tts-quick-btn");
const ttsPlayBtn = document.getElementById("tts-play-btn");
const ttsStopBtn = document.getElementById("tts-stop-btn");
const ttsAutoAdvance = document.getElementById("tts-auto-advance");

const shortcutsBtn = document.getElementById("shortcuts-btn");
const shortcutsDialog = document.getElementById("shortcuts-dialog");
const closeShortcutsBtn = document.getElementById("close-shortcuts-btn");
const localPdfInput = document.getElementById("local-pdf-input");

// Reader State
const state = {
  story: null,
  pdfDoc: null,
  totalPages: 0,
  currentPage: 1,
  layoutMode: loadPrefs().readingMode || "webtoon", // webtoon | single | spread
  fitMode: "width", // width | page | custom
  zoom: 1.0,
  bookmarks: new Set(),
  extractedTextCache: new Map(),
  renderTasks: new Map(),
  renderedPages: new Set(),
  observer: null,
  rulerActive: false,
  rulerTop: 240,
  isSpeaking: false,
  localObjectUrl: null,
};

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ============================================================================
// Visual Comfort Filters & Preferences Sync
// ============================================================================
function applyReaderVisualPrefs(prefs) {
  pdfStage.setAttribute("data-page-filter", prefs.pageFilter || "none");
  pdfStage.style.setProperty("--pdf-brightness", String((prefs.brightness || 100) / 100));
  pdfStage.style.setProperty("--pdf-contrast", String((prefs.contrast || 100) / 100));
}

applyReaderVisualPrefs(loadPrefs());
window.addEventListener("sc:prefs-changed", (e) => applyReaderVisualPrefs(e.detail));

// ============================================================================
// Side Panels & Tabs
// ============================================================================
function setLeftOpen(open) {
  workspace.setAttribute("data-left-open", String(open));
  toggleLeftBtn.setAttribute("aria-pressed", String(open));
  if (open && state.pdfDoc) renderThumbnails();
  window.setTimeout(() => rerenderVisibleLayout(), 60);
}

function setRightOpen(open) {
  workspace.setAttribute("data-right-open", String(open));
  toggleRightBtn.setAttribute("aria-pressed", String(open));
  window.setTimeout(() => rerenderVisibleLayout(), 60);
}

// Collapse companion drawer by default on narrow viewports so pages take priority
if (window.innerWidth < 980) {
  setRightOpen(false);
}

toggleLeftBtn.addEventListener("click", () => {
  const open = workspace.getAttribute("data-left-open") === "true";
  setLeftOpen(!open);
  announce(open ? "Closed pages panel." : "Opened pages and bookmarks panel.");
});
closeLeftBtn.addEventListener("click", () => setLeftOpen(false));

toggleRightBtn.addEventListener("click", () => {
  const open = workspace.getAttribute("data-right-open") === "true";
  setRightOpen(!open);
  announce(open ? "Closed transcript and notes panel." : "Opened transcript and exam notes panel.");
});
closeRightBtn.addEventListener("click", () => setRightOpen(false));

function activateTab(activeBtn, inactiveBtn, activePanel, inactivePanel) {
  activeBtn.setAttribute("aria-selected", "true");
  inactiveBtn.setAttribute("aria-selected", "false");
  activePanel.hidden = false;
  inactivePanel.hidden = true;
}

tabThumbs.addEventListener("click", () => activateTab(tabThumbs, tabBookmarks, panelThumbs, panelBookmarks));
tabBookmarks.addEventListener("click", () => {
  activateTab(tabBookmarks, tabThumbs, panelBookmarks, panelThumbs);
  renderBookmarksList();
});
tabTranscript.addEventListener("click", () =>
  activateTab(tabTranscript, tabNotes, panelTranscript, panelNotes)
);
tabNotes.addEventListener("click", () => activateTab(tabNotes, tabTranscript, panelNotes, panelTranscript));

// ============================================================================
// Reading Spotlight Ruler (ADHD & Low-Vision Aid)
// ============================================================================
function setRulerActive(active) {
  state.rulerActive = active;
  readingRuler.setAttribute("data-active", String(active));
  toggleRulerBtn.setAttribute("aria-pressed", String(active));
  updateRulerPosition(state.rulerTop);
  announce(active ? "Reading spotlight ruler enabled. Move pointer or press Shift plus Up or Down." : "Reading spotlight ruler disabled.");
}

function updateRulerPosition(y) {
  const bandHeight = 230;
  const clamped = Math.max(0, Math.min(window.innerHeight - bandHeight, y - bandHeight / 2));
  state.rulerTop = clamped + bandHeight / 2;
  readingRuler.style.setProperty("--ruler-top", `${clamped}px`);
  readingRuler.style.setProperty("--ruler-height", `${bandHeight}px`);
}

toggleRulerBtn.addEventListener("click", () => setRulerActive(!state.rulerActive));
window.addEventListener("pointermove", (e) => {
  if (state.rulerActive) updateRulerPosition(e.clientY);
});

// ============================================================================
// Zen Mode, Fullscreen & Shortcuts Dialog
// ============================================================================
function setZenMode(active) {
  document.body.setAttribute("data-zen", String(active));
  announce(active ? "Focus mode enabled. Press Escape to exit." : "Exited focus mode.");
  window.setTimeout(() => rerenderVisibleLayout(), 60);
}

zenBtn.addEventListener("click", () => setZenMode(true));
exitZenBtn.addEventListener("click", () => setZenMode(false));

fullscreenBtn.addEventListener("click", async () => {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
      announce("Entered fullscreen mode.");
    } else {
      await document.exitFullscreen();
      announce("Exited fullscreen mode.");
    }
  } catch {
    announce("Fullscreen is not available in this browser.");
  }
});

let shortcutsTrigger = null;
shortcutsBtn.addEventListener("click", () => {
  shortcutsTrigger = document.activeElement;
  shortcutsDialog.showModal();
  closeShortcutsBtn.focus();
});
closeShortcutsBtn.addEventListener("click", () => shortcutsDialog.close());
shortcutsDialog.addEventListener("close", () => shortcutsTrigger?.focus());
shortcutsDialog.addEventListener("click", (e) => {
  const rect = shortcutsDialog.getBoundingClientRect();
  if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
    shortcutsDialog.close();
  }
});

// ============================================================================
// Read-Aloud Text-to-Speech (Web Speech API)
// ============================================================================
function stopSpeech(quiet = false) {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  state.isSpeaking = false;
  syncTtsButtons();
  if (!quiet) announce("Stopped read aloud.");
}

function syncTtsButtons() {
  ttsQuickBtn.setAttribute("aria-pressed", String(state.isSpeaking));
  const label = ttsQuickBtn.querySelector("[data-tts-label]");
  if (label) label.textContent = state.isSpeaking ? "Stop audio" : "Read aloud";
  ttsPlayBtn.textContent = state.isSpeaking ? "Restart page" : "Play page";
  ttsStopBtn.disabled = !state.isSpeaking;
}

async function getPageSpokenText(pageNum) {
  const metaPage = state.story?.pages?.find((p) => p.page === pageNum);
  if (metaPage) {
    return `Page ${pageNum}. ${metaPage.heading || ""}. ${metaPage.transcript || metaPage.alt || ""}`;
  }
  const extracted = await extractPdfPageText(pageNum);
  if (extracted) {
    return `Page ${pageNum}. ${extracted}`;
  }
  return `Page ${pageNum} is an illustrated comic page without an embedded text transcript.`;
}

async function speakCurrentPage() {
  if (!("speechSynthesis" in window)) {
    announce("Read aloud is not supported in this browser.");
    return;
  }
  window.speechSynthesis.cancel();
  const pageAtStart = state.currentPage;
  const text = await getPageSpokenText(pageAtStart);
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = Number(loadPrefs().ttsRate) || 1.0;
  utterance.lang = "en-US";

  utterance.onstart = () => {
    state.isSpeaking = true;
    syncTtsButtons();
  };
  utterance.onend = () => {
    if (!state.isSpeaking) return;
    if (ttsAutoAdvance.checked && pageAtStart < state.totalPages) {
      goToPage(pageAtStart + 1, { scroll: true });
      window.setTimeout(() => speakCurrentPage(), 350);
    } else {
      state.isSpeaking = false;
      syncTtsButtons();
      announce("Finished reading story aloud.");
    }
  };
  utterance.onerror = () => {
    state.isSpeaking = false;
    syncTtsButtons();
  };

  state.isSpeaking = true;
  syncTtsButtons();
  window.speechSynthesis.speak(utterance);
}

ttsPlayBtn.addEventListener("click", () => speakCurrentPage());
ttsStopBtn.addEventListener("click", () => stopSpeech());
ttsQuickBtn.addEventListener("click", () => {
  if (state.isSpeaking) stopSpeech();
  else speakCurrentPage();
});

window.addEventListener("beforeunload", () => stopSpeech(true));

// ============================================================================
// PDF.js Rendering Engine
// ============================================================================
async function extractPdfPageText(pageNum) {
  if (!state.pdfDoc) return "";
  if (state.extractedTextCache.has(pageNum)) return state.extractedTextCache.get(pageNum);
  try {
    const page = await state.pdfDoc.getPage(pageNum);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => item.str || "")
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    state.extractedTextCache.set(pageNum, text);
    return text;
  } catch {
    return "";
  }
}

function computeScale(page) {
  const unscaled = page.getViewport({ scale: 1 });
  const stageWidth = Math.max(280, pdfStage.clientWidth - 48);
  const stageHeight = Math.max(320, pdfStage.clientHeight - 56);

  if (state.fitMode === "width") {
    const maxTarget = state.layoutMode === "spread" ? (stageWidth - 24) / 2 : Math.min(stageWidth, 860);
    return Math.max(0.3, maxTarget / unscaled.width);
  }
  if (state.fitMode === "page") {
    const widthLimit = state.layoutMode === "spread" ? (stageWidth - 24) / 2 : stageWidth;
    return Math.max(0.3, Math.min(widthLimit / unscaled.width, stageHeight / unscaled.height));
  }
  return state.zoom;
}

function updateZoomLabel(scale) {
  if (state.fitMode === "width") {
    zoomReadout.textContent = "Fit W";
  } else if (state.fitMode === "page") {
    zoomReadout.textContent = "Fit P";
  } else {
    zoomReadout.textContent = `${Math.round(scale * 100)}%`;
  }
}

async function renderPageIntoSlot(pageNum, slot) {
  if (!state.pdfDoc || !slot) return;
  if (state.renderedPages.has(pageNum)) return;
  state.renderedPages.add(pageNum);

  try {
    const page = await state.pdfDoc.getPage(pageNum);
    const scale = computeScale(page);
    updateZoomLabel(scale);

    const dpr = Math.min(window.devicePixelRatio || 1, 2.25);
    const cssViewport = page.getViewport({ scale });
    const hiViewport = page.getViewport({ scale: scale * dpr });

    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(hiViewport.width);
    canvas.height = Math.floor(hiViewport.height);
    canvas.style.width = `${Math.floor(cssViewport.width)}px`;
    canvas.style.height = `${Math.floor(cssViewport.height)}px`;

    const pageMeta = state.story?.pages?.find((p) => p.page === pageNum);
    canvas.setAttribute("role", "img");
    canvas.setAttribute(
      "aria-label",
      pageMeta
        ? `Page ${pageNum}: ${pageMeta.heading}. ${pageMeta.alt}`
        : `Page ${pageNum} of ${state.totalPages}`
    );

    const ctx = canvas.getContext("2d", { alpha: false });

    const prevTask = state.renderTasks.get(pageNum);
    if (prevTask) {
      try {
        prevTask.cancel();
      } catch {}
    }

    const renderTask = page.render({ canvasContext: ctx, viewport: hiViewport });
    state.renderTasks.set(pageNum, renderTask);
    await renderTask.promise;

    slot.style.width = `${Math.floor(cssViewport.width)}px`;
    slot.style.height = `${Math.floor(cssViewport.height)}px`;
    slot.innerHTML = `<span class="pdf-page-badge">Page ${pageNum} / ${state.totalPages}</span>`;
    slot.appendChild(canvas);
  } catch (err) {
    if (err?.name === "RenderingCancelledException") return;
    state.renderedPages.delete(pageNum);
    slot.innerHTML = `<div class="pdf-page-loading">Could not render page ${pageNum}.</div>`;
  }
}

function getPagesToDisplay() {
  if (state.layoutMode === "webtoon") {
    return Array.from({ length: state.totalPages }, (_, i) => i + 1);
  }
  if (state.layoutMode === "spread") {
    const start = state.currentPage % 2 === 0 ? Math.max(1, state.currentPage - 1) : state.currentPage;
    const pair = [start];
    if (start + 1 <= state.totalPages) pair.push(start + 1);
    return pair;
  }
  return [state.currentPage];
}

async function buildPagesLayout({ scrollToCurrent = false } = {}) {
  if (!state.pdfDoc) return;

  if (state.observer) {
    state.observer.disconnect();
    state.observer = null;
  }
  state.renderTasks.forEach((t) => {
    try {
      t.cancel();
    } catch {}
  });
  state.renderTasks.clear();
  state.renderedPages.clear();

  pagesContainer.setAttribute("data-layout", state.layoutMode);
  pagesContainer.innerHTML = "";

  const firstPage = await state.pdfDoc.getPage(1);
  const baseScale = computeScale(firstPage);
  const estViewport = firstPage.getViewport({ scale: baseScale });
  const estW = Math.floor(estViewport.width);
  const estH = Math.floor(estViewport.height);
  updateZoomLabel(baseScale);

  const visiblePages = getPagesToDisplay();
  const frag = document.createDocumentFragment();

  visiblePages.forEach((num) => {
    const slot = document.createElement("div");
    slot.className = "pdf-page-slot";
    slot.dataset.pageNumber = String(num);
    slot.style.width = `${estW}px`;
    slot.style.height = `${estH}px`;
    slot.innerHTML = `<span class="pdf-page-badge">Page ${num} / ${state.totalPages}</span><div class="pdf-page-loading">Rendering page ${num}...</div>`;
    frag.appendChild(slot);
  });

  pagesContainer.appendChild(frag);

  if (state.layoutMode === "webtoon") {
    state.observer = new IntersectionObserver(
      (entries) => {
        let bestVisible = null;
        entries.forEach((entry) => {
          const num = Number(entry.target.dataset.pageNumber);
          if (entry.isIntersecting) {
            renderPageIntoSlot(num, entry.target);
            if (!bestVisible || entry.intersectionRatio > bestVisible.ratio) {
              bestVisible = { num, ratio: entry.intersectionRatio };
            }
          }
        });
        if (bestVisible && bestVisible.num !== state.currentPage) {
          setCurrentPageState(bestVisible.num, { announceChange: false });
        }
      },
      {
        root: pdfStage,
        rootMargin: "650px 0px 650px 0px",
        threshold: [0.05, 0.4, 0.7],
      }
    );

    pagesContainer.querySelectorAll(".pdf-page-slot").forEach((slot) => state.observer.observe(slot));

    // Render current page immediately for zero perceived wait
    const activeSlot = pagesContainer.querySelector(`[data-page-number="${state.currentPage}"]`);
    if (activeSlot) {
      renderPageIntoSlot(state.currentPage, activeSlot);
      if (scrollToCurrent) {
        activeSlot.scrollIntoView({ behavior: "auto", block: "start" });
      }
    }
  } else {
    visiblePages.forEach((num) => {
      const slot = pagesContainer.querySelector(`[data-page-number="${num}"]`);
      renderPageIntoSlot(num, slot);
    });
    pdfStage.scrollTop = 0;
  }
}

let resizeTimer = null;
function rerenderVisibleLayout() {
  if (!state.pdfDoc) return;
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    buildPagesLayout({ scrollToCurrent: state.layoutMode === "webtoon" });
  }, 120);
}
window.addEventListener("resize", rerenderVisibleLayout);

// ============================================================================
// Page State, Transcript Sync, Bookmarks & Navigation
// ============================================================================
async function updateTranscriptPanel(pageNum) {
  const pageMeta = state.story?.pages?.find((p) => p.page === pageNum);
  if (pageMeta) {
    transcriptContent.innerHTML = `
      <h3 class="transcript-page-heading">Page ${pageNum}: ${escapeHtml(pageMeta.heading)}</h3>
      <div>
        <p class="transcript-section-label">Visual scene description</p>
        <p class="transcript-text">${escapeHtml(pageMeta.alt)}</p>
      </div>
      <div>
        <p class="transcript-section-label">Panel dialogue &amp; text</p>
        <p class="transcript-text">${escapeHtml(pageMeta.transcript)}</p>
      </div>
    `;
    return;
  }

  const extracted = await extractPdfPageText(pageNum);
  if (extracted) {
    transcriptContent.innerHTML = `
      <h3 class="transcript-page-heading">Page ${pageNum} extracted text</h3>
      <p class="transcript-text">${escapeHtml(extracted)}</p>
    `;
  } else {
    transcriptContent.innerHTML = `
      <h3 class="transcript-page-heading">Page ${pageNum}</h3>
      <p class="transcript-text">
        This page is an illustrated image without embedded PDF text or an attached story transcript.
        You can still use zoom, color-comfort filters, reading ruler, and bookmarks while reading.
      </p>
    `;
  }
}

function updateBookmarkButton() {
  const saved = state.bookmarks.has(state.currentPage);
  bookmarkBtn.setAttribute("aria-pressed", String(saved));
  const star = bookmarkBtn.querySelector("span[aria-hidden]");
  const label = bookmarkBtn.querySelector("[data-bookmark-label]");
  if (star) star.innerHTML = saved ? "&#9733;" : "&#9734;";
  if (label) label.textContent = saved ? "Bookmarked" : "Bookmark";
  bookmarkCountEl.textContent = String(state.bookmarks.size);
}

function persistProgress() {
  if (!state.story?.slug) return;
  saveReadingProgress(state.story.slug, {
    page: state.currentPage,
    bookmarks: Array.from(state.bookmarks).sort((a, b) => a - b),
    updatedAt: Date.now(),
  });
}

function setCurrentPageState(pageNum, { announceChange = true } = {}) {
  const clamped = Math.max(1, Math.min(state.totalPages || 1, pageNum));
  state.currentPage = clamped;

  pageJumpInput.value = String(clamped);
  pageScrubber.value = String(clamped);
  prevPageBtn.disabled = clamped <= 1;
  nextPageBtn.disabled = clamped >= state.totalPages;

  // Highlight active thumbnail
  panelThumbs.querySelectorAll(".thumb-btn").forEach((btn) => {
    const isCurr = Number(btn.dataset.page) === clamped;
    if (isCurr) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  });

  updateBookmarkButton();
  updateTranscriptPanel(clamped);
  persistProgress();

  // Keep URL page param synced without cluttering browser history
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
    if (scroll) {
      const slot = pagesContainer.querySelector(`[data-page-number="${clamped}"]`);
      if (slot) {
        const reduce = loadPrefs().reduceMotion;
        slot.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      }
    }
  } else if (changed || scroll) {
    buildPagesLayout({ scrollToCurrent: false });
  }
}

// Navigation Listeners
prevPageBtn.addEventListener("click", () => {
  const step = state.layoutMode === "spread" ? 2 : 1;
  goToPage(state.currentPage - step);
});
nextPageBtn.addEventListener("click", () => {
  const step = state.layoutMode === "spread" ? 2 : 1;
  goToPage(state.currentPage + step);
});

pageJumpForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const num = parseInt(pageJumpInput.value, 10);
  if (!Number.isNaN(num)) goToPage(num);
});

pageScrubber.addEventListener("input", () => {
  const num = parseInt(pageScrubber.value, 10);
  if (!Number.isNaN(num)) goToPage(num);
});

// Layout Mode Controls
document.querySelectorAll("[data-mode]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const mode = btn.getAttribute("data-mode");
    state.layoutMode = mode;
    savePrefs({ readingMode: mode });
    syncLayoutButtons();
    buildPagesLayout({ scrollToCurrent: true });
    announce(`Switched reading layout to ${mode} mode.`);
  });
});

function syncLayoutButtons() {
  document.querySelectorAll("[data-mode]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.getAttribute("data-mode") === state.layoutMode));
  });
}
syncLayoutButtons();

// Zoom & Fit Controls
async function stepZoom(delta) {
  if (!state.pdfDoc) return;
  const page = await state.pdfDoc.getPage(state.currentPage);
  const currentScale = computeScale(page);
  state.fitMode = "custom";
  state.zoom = Math.max(0.4, Math.min(2.5, Number((currentScale + delta).toFixed(2))));
  buildPagesLayout({ scrollToCurrent: true });
  announce(`Zoom ${Math.round(state.zoom * 100)} percent.`);
}

zoomInBtn.addEventListener("click", () => stepZoom(0.15));
zoomOutBtn.addEventListener("click", () => stepZoom(-0.15));
fitWidthBtn.addEventListener("click", () => {
  state.fitMode = "width";
  buildPagesLayout({ scrollToCurrent: true });
  announce("Zoom set to fit width.");
});
fitPageBtn.addEventListener("click", () => {
  state.fitMode = "page";
  buildPagesLayout({ scrollToCurrent: true });
  announce("Zoom set to fit full page.");
});

// Bookmarks
function toggleBookmark() {
  if (!state.pdfDoc) return;
  if (state.bookmarks.has(state.currentPage)) {
    state.bookmarks.delete(state.currentPage);
    announce(`Removed bookmark on page ${state.currentPage}.`);
  } else {
    state.bookmarks.add(state.currentPage);
    announce(`Bookmarked page ${state.currentPage}.`);
  }
  updateBookmarkButton();
  persistProgress();
  renderBookmarksList();
}

bookmarkBtn.addEventListener("click", toggleBookmark);

function renderBookmarksList() {
  const sorted = Array.from(state.bookmarks).sort((a, b) => a - b);
  if (!sorted.length) {
    panelBookmarks.innerHTML = `<p style="color: var(--ink-muted); font-size: 0.9rem; margin: 4px 0">No bookmarked pages yet. Press <kbd>B</kbd> or click Bookmark on any page.</p>`;
    return;
  }
  panelBookmarks.innerHTML = sorted
    .map((num) => {
      const heading = state.story?.pages?.find((p) => p.page === num)?.heading || `Page ${num}`;
      return `
        <button type="button" class="thumb-btn" data-jump-page="${num}">
          <span class="thumb-label">&#9733; Page ${num}</span>
          <span style="font-size: 0.8rem; color: var(--ink-muted)">${escapeHtml(heading)}</span>
        </button>
      `;
    })
    .join("");
}

panelBookmarks.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-jump-page]");
  if (!btn) return;
  goToPage(Number(btn.dataset.jumpPage));
});

// Share Direct Page Link
sharePageBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(window.location.href);
    announce(`Copied link to page ${state.currentPage}.`);
    sharePageBtn.textContent = "Copied!";
    window.setTimeout(() => {
      sharePageBtn.textContent = "Copy page link";
    }, 1800);
  } catch {
    announce("Could not copy link automatically. Copy the URL from your browser address bar.");
  }
});

// Thumbnails Rail
let thumbsRenderedForDoc = null;
async function renderThumbnails() {
  if (!state.pdfDoc || thumbsRenderedForDoc === state.pdfDoc) return;
  thumbsRenderedForDoc = state.pdfDoc;
  panelThumbs.innerHTML = "";

  for (let num = 1; num <= state.totalPages; num += 1) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "thumb-btn";
    btn.dataset.page = String(num);
    if (num === state.currentPage) btn.setAttribute("aria-current", "page");

    const heading = state.story?.pages?.find((p) => p.page === num)?.heading;
    btn.setAttribute("aria-label", heading ? `Jump to page ${num}: ${heading}` : `Jump to page ${num}`);
    btn.innerHTML = `
      <div class="thumb-canvas-wrap" data-thumb-slot="${num}"><small>${num}</small></div>
      <span class="thumb-label">Page ${num}</span>
    `;
    btn.addEventListener("click", () => goToPage(num));
    panelThumbs.appendChild(btn);
  }

  // Render crisp low-res thumbnails sequentially in background
  for (let num = 1; num <= state.totalPages; num += 1) {
    if (thumbsRenderedForDoc !== state.pdfDoc) return;
    try {
      const page = await state.pdfDoc.getPage(num);
      const vp = page.getViewport({ scale: 1 });
      const scale = 150 / vp.width;
      const thumbVp = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(thumbVp.width);
      canvas.height = Math.floor(thumbVp.height);
      const ctx = canvas.getContext("2d", { alpha: false });
      await page.render({ canvasContext: ctx, viewport: thumbVp }).promise;
      const slot = panelThumbs.querySelector(`[data-thumb-slot="${num}"]`);
      if (slot) {
        slot.innerHTML = "";
        slot.appendChild(canvas);
      }
    } catch {
      // Ignore canceled thumbnail renders
    }
  }
}

// Exam Key Takeaways Tab
function renderExamNotes(story) {
  const items = story?.keyTakeaways || [];
  if (!items.length) {
    takeawayList.innerHTML = `<li class="takeaway-item"><p style="margin:0">No exam summary notes attached to this PDF yet.</p></li>`;
    return;
  }
  takeawayList.innerHTML = items
    .map(
      (item) => `
      <li class="takeaway-item">
        <h3>${escapeHtml(item.term)}</h3>
        <p>${escapeHtml(item.detail)}</p>
        <button type="button" class="btn btn-subtle" data-note-page="${item.page}">
          Jump to page ${item.page}
        </button>
      </li>
    `
    )
    .join("");
}

takeawayList.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-note-page]");
  if (!btn) return;
  goToPage(Number(btn.dataset.notePage));
});

// ============================================================================
// Keyboard Shortcuts (Respects Inputs & Open Dialogs)
// ============================================================================
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.body.getAttribute("data-zen") === "true") {
    setZenMode(false);
    return;
  }

  const active = document.activeElement;
  const typing =
    active &&
    (active.tagName === "INPUT" ||
      active.tagName === "TEXTAREA" ||
      active.tagName === "SELECT" ||
      active.isContentEditable);
  const modalOpen = Boolean(document.querySelector("dialog[open]"));
  if (typing || modalOpen || e.ctrlKey || e.metaKey || e.altKey) return;

  if (state.rulerActive && e.shiftKey && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
    e.preventDefault();
    updateRulerPosition(state.rulerTop + (e.key === "ArrowDown" ? 40 : -40));
    return;
  }

  switch (e.key) {
    case "ArrowRight":
    case "j":
    case "J":
      e.preventDefault();
      nextPageBtn.click();
      break;
    case "ArrowLeft":
    case "k":
    case "K":
      e.preventDefault();
      prevPageBtn.click();
      break;
    case "+":
    case "=":
      e.preventDefault();
      stepZoom(0.15);
      break;
    case "-":
      e.preventDefault();
      stepZoom(-0.15);
      break;
    case "0":
      e.preventDefault();
      fitWidthBtn.click();
      break;
    case "t":
    case "T":
      e.preventDefault();
      toggleRightBtn.click();
      break;
    case "g":
    case "G":
      e.preventDefault();
      toggleLeftBtn.click();
      break;
    case "s":
    case "S":
      e.preventDefault();
      ttsQuickBtn.click();
      break;
    case "b":
    case "B":
      e.preventDefault();
      toggleBookmark();
      break;
    case "r":
    case "R":
      e.preventDefault();
      setRulerActive(!state.rulerActive);
      break;
    case "z":
    case "Z":
      e.preventDefault();
      setZenMode(document.body.getAttribute("data-zen") !== "true");
      break;
    case "f":
    case "F":
      e.preventDefault();
      fullscreenBtn.click();
      break;
    case "a":
    case "A":
      e.preventDefault();
      a11yModal?.openModal(document.activeElement);
      break;
    case "?":
      e.preventDefault();
      shortcutsBtn.click();
      break;
  }
});

// ============================================================================
// Loading Published Stories or Local Preview PDFs
// ============================================================================
async function loadPdfDocument(source, { title, startPage = 1, downloadUrl = "", storyMeta = null }) {
  stopSpeech(true);
  state.story = storyMeta;
  state.extractedTextCache.clear();
  thumbsRenderedForDoc = null;

  readerTitle.textContent = title;
  document.title = `${title} — SC-StoryTimes Reader`;

  if (downloadUrl) {
    downloadLink.href = downloadUrl;
    downloadLink.hidden = false;
  } else {
    downloadLink.hidden = true;
  }

  pagesContainer.innerHTML = `<div class="empty-state">Loading PDF pages...</div>`;

  try {
    const loadingTask = pdfjsLib.getDocument(source);
    const pdf = await loadingTask.promise;
    state.pdfDoc = pdf;
    state.totalPages = pdf.numPages;

    pageTotalEl.textContent = String(pdf.numPages);
    pageJumpInput.max = String(pdf.numPages);
    pageScrubber.max = String(pdf.numPages);

    const saved = storyMeta?.slug ? getReadingProgress(storyMeta.slug) : null;
    state.bookmarks = new Set(saved?.bookmarks || []);
    const initialPage = Math.max(1, Math.min(pdf.numPages, startPage || saved?.page || 1));

    renderExamNotes(storyMeta);
    setCurrentPageState(initialPage, { announceChange: false });
    await buildPagesLayout({ scrollToCurrent: initialPage > 1 });

    if (workspace.getAttribute("data-left-open") === "true") {
      renderThumbnails();
    }
    announce(`Loaded ${title}, ${pdf.numPages} pages. Currently on page ${initialPage}.`);
  } catch (err) {
    pagesContainer.innerHTML = `
      <div class="local-dropzone" role="alert">
        <h2>Could not load this PDF</h2>
        <p>${escapeHtml(err?.message || "Check the file path or open a local PDF from your computer.")}</p>
        <button type="button" class="btn btn-primary" onclick="document.getElementById('local-pdf-input').click()">
          Choose a PDF file
        </button>
      </div>
    `;
  }
}

function showLocalDropzone() {
  readerTitle.textContent = "Local PDF Preview";
  document.title = "Local PDF Preview — SC-StoryTimes Reader";
  downloadLink.hidden = true;
  pagesContainer.innerHTML = `
    <div id="dropzone" class="local-dropzone">
      <h2>Preview any local PDF privately</h2>
      <p>
        Drop a story PDF here or choose one from your device. Everything renders locally in your browser —
        nothing is uploaded — with full access to Webtoon mode, visual comfort filters, reading ruler, and read aloud.
      </p>
      <div style="display:flex; justify-content:center; gap:12px; flex-wrap:wrap">
        <button type="button" id="dropzone-pick-btn" class="btn btn-primary">Choose PDF file</button>
        <a class="btn btn-subtle" href="reader.html">Open latest published issue</a>
      </div>
    </div>
  `;
  const dz = document.getElementById("dropzone");
  document.getElementById("dropzone-pick-btn")?.addEventListener("click", () => localPdfInput.click());

  ["dragenter", "dragover"].forEach((ev) =>
    dz.addEventListener(ev, (e) => {
      e.preventDefault();
      dz.setAttribute("data-dragover", "true");
    })
  );
  ["dragleave", "drop"].forEach((ev) =>
    dz.addEventListener(ev, (e) => {
      e.preventDefault();
      dz.setAttribute("data-dragover", "false");
    })
  );
  dz.addEventListener("drop", (e) => {
    const file = e.dataTransfer?.files?.[0];
    if (file && (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"))) {
      openLocalFile(file);
    } else {
      announce("Please drop a valid PDF file.");
    }
  });
}

async function openLocalFile(file) {
  if (!file) return;
  if (state.localObjectUrl) URL.revokeObjectURL(state.localObjectUrl);
  const buffer = await file.arrayBuffer();
  state.localObjectUrl = URL.createObjectURL(file);
  const cleanTitle = file.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ");
  await loadPdfDocument(
    { data: new Uint8Array(buffer) },
    {
      title: `${cleanTitle} (Local Preview)`,
      startPage: 1,
      downloadUrl: "",
      storyMeta: null,
    }
  );
}

localPdfInput.addEventListener("change", () => {
  const file = localPdfInput.files?.[0];
  if (file) openLocalFile(file);
  localPdfInput.value = "";
});

// ============================================================================
// Bootstrap from URL Parameters
// ============================================================================
async function init() {
  const params = new URLSearchParams(window.location.search);
  const modeParam = params.get("mode");
  const slugParam = params.get("story");
  const pageParam = parseInt(params.get("page") || "0", 10);

  if (modeParam === "local") {
    showLocalDropzone();
    return;
  }

  try {
    const resp = await fetch("data/stories.json", { cache: "no-cache" });
    if (!resp.ok) throw new Error(`Catalog HTTP ${resp.status}`);
    const catalog = await resp.json();
    const stories = catalog.stories || [];
    const target = (slugParam && stories.find((s) => s.slug === slugParam)) || stories[0];

    if (!target) {
      showLocalDropzone();
      return;
    }

    await loadPdfDocument(target.pdfPath, {
      title: target.title,
      startPage: pageParam > 0 ? pageParam : 0,
      downloadUrl: target.pdfPath,
      storyMeta: target,
    });
  } catch (err) {
    pagesContainer.innerHTML = `
      <div class="local-dropzone" role="alert">
        <h2>Could not load story catalog</h2>
        <p>${escapeHtml(err?.message || "Start a local web server or open a local PDF file directly.")}</p>
        <button type="button" class="btn btn-primary" onclick="document.getElementById('local-pdf-input').click()">
          Open local PDF
        </button>
      </div>
    `;
  }
}

init();
