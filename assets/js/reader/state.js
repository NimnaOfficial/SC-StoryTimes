/* ==========================================================================
   SC-StoryTimes Reader — Shared State, DOM Registry & Drawer Controller
   ========================================================================== */

import { announce, loadPrefs, saveReadingProgress } from "../prefs.js";

export const dom = {
  workspace: document.getElementById("reader-workspace"),
  backdrop: document.getElementById("drawer-backdrop"),
  pdfStage: document.getElementById("pdf-stage"),
  pagesContainer: document.getElementById("pdf-pages-container"),
  readerTitle: document.getElementById("reader-title"),
  downloadLink: document.getElementById("download-pdf-link"),
  saveOfflineBtn: document.getElementById("save-offline-btn"),
  progressFill: document.getElementById("reading-progress-fill"),

  toggleLeftBtn: document.getElementById("toggle-left-btn"),
  closeLeftBtn: document.getElementById("close-left-btn"),
  toggleRightBtn: document.getElementById("toggle-right-btn"),
  closeRightBtn: document.getElementById("close-right-btn"),

  tabThumbs: document.getElementById("tab-thumbs"),
  tabOutline: document.getElementById("tab-outline"),
  tabBookmarks: document.getElementById("tab-bookmarks"),
  panelThumbs: document.getElementById("panel-thumbs"),
  panelOutline: document.getElementById("panel-outline"),
  panelBookmarks: document.getElementById("panel-bookmarks"),
  bookmarkCountEl: document.getElementById("bookmark-count"),

  rightTabs: [
    { key: "listen", tab: document.getElementById("tab-listen"), panel: document.getElementById("panel-listen") },
    { key: "notes", tab: document.getElementById("tab-notes"), panel: document.getElementById("panel-notes") },
    { key: "quiz", tab: document.getElementById("tab-quiz"), panel: document.getElementById("panel-quiz") },
    { key: "mynotes", tab: document.getElementById("tab-mynotes"), panel: document.getElementById("panel-mynotes") },
  ],

  transcriptContent: document.getElementById("transcript-content"),
  takeawayList: document.getElementById("takeaway-list"),
  toggleRecallBtn: document.getElementById("toggle-recall-btn"),
  quizContainer: document.getElementById("quiz-container"),
  quizScoreText: document.getElementById("quiz-score-text"),
  quizResetBtn: document.getElementById("quiz-reset-btn"),
  quizMetaBadge: document.getElementById("quiz-meta-badge"),

  pageNoteInput: document.getElementById("page-note-input"),
  notePageLabel: document.getElementById("note-page-label"),
  savedNotesList: document.getElementById("saved-notes-list"),
  exportNotesBtn: document.getElementById("export-notes-btn"),
  pomoDisplay: document.getElementById("pomo-display"),
  pomoToggleBtn: document.getElementById("pomo-toggle-btn"),
  pomoResetBtn: document.getElementById("pomo-reset-btn"),

  prevPageBtn: document.getElementById("prev-page-btn"),
  nextPageBtn: document.getElementById("next-page-btn"),
  pageJumpForm: document.getElementById("page-jump-form"),
  pageJumpInput: document.getElementById("page-jump-input"),
  pageTotalEl: document.getElementById("page-total"),

  zoomOutBtn: document.getElementById("zoom-out-btn"),
  zoomInBtn: document.getElementById("zoom-in-btn"),
  zoomReadout: document.getElementById("zoom-readout"),
  fitWidthBtn: document.getElementById("fit-width-btn"),
  fitPageBtn: document.getElementById("fit-page-btn"),
  rotateBtn: document.getElementById("rotate-btn"),

  bookmarkBtn: document.getElementById("bookmark-btn"),
  sharePageBtn: document.getElementById("share-page-btn"),
  fullscreenBtn: document.getElementById("fullscreen-btn"),
  zenBtn: document.getElementById("zen-btn"),
  exitZenBtn: document.getElementById("exit-zen-btn"),
  toggleRulerBtn: document.getElementById("toggle-ruler-btn"),
  readingRuler: document.getElementById("reading-ruler"),

  ttsQuickBtn: document.getElementById("tts-quick-btn"),
  topbarEq: document.getElementById("topbar-eq"),
  ttsPlayBtn: document.getElementById("tts-play-btn"),
  ttsPauseBtn: document.getElementById("tts-pause-btn"),
  ttsStopBtn: document.getElementById("tts-stop-btn"),
  ttsSampleBtn: document.getElementById("tts-sample-btn"),
  ttsAutoAdvance: document.getElementById("tts-auto-advance"),
  ttsVoiceSelect: document.getElementById("tts-voice-select"),
  studioRateInput: document.getElementById("studio-tts-rate"),
  studioRateOut: document.getElementById("studio-tts-rate-out"),
  studioPitchInput: document.getElementById("studio-tts-pitch"),
  studioPitchOut: document.getElementById("studio-tts-pitch-out"),

  shortcutsBtn: document.getElementById("shortcuts-btn"),
  shortcutsDialog: document.getElementById("shortcuts-dialog"),
  closeShortcutsBtn: document.getElementById("close-shortcuts-btn"),
  localPdfInput: document.getElementById("local-pdf-input"),
};

const initialPrefs = loadPrefs();

export const state = {
  story: null,
  pdfDoc: null,
  totalPages: 0,
  currentPage: 1,
  layoutMode: initialPrefs.readingMode || "single", // single | webtoon | spread
  fitMode: (initialPrefs.readingMode || "single") === "webtoon" ? "width" : "page",
  zoom: 1.0,
  rotation: 0,
  bookmarks: new Set(),
  notes: {},
  recallBlurred: false,
  activeQuiz: [],
  lastQuizSignature: "",
  quizAnswers: {},
  extractedTextCache: new Map(),
  textContentCache: new Map(),
  annotationsCache: new Map(),
  pageViewports: new Map(),
  textLayers: new Map(),
  rawPdfBytes: null,
  optionalContentConfig: null,
  renderTasks: new Map(),
  renderedPages: new Set(),
  thumbsRenderedForDoc: null,
  outlineRenderedForDoc: null,
  observer: null,
  rulerActive: false,
  rulerTop: 240,
  // Audio state
  voices: [],
  ttsStyle: initialPrefs.ttsStyle || "energetic-boy",
  ttsVoiceName: initialPrefs.ttsVoiceName || "auto",
  ttsRate: Number(initialPrefs.ttsRate) || 1.05,
  ttsPitch: Number(initialPrefs.ttsPitch) || 1.14,
  ttsActive: false,
  ttsPaused: false,
  ttsSessionId: 0,
  currentBeats: [],
  // Pomodoro state
  pomoSeconds: 25 * 60,
  pomoTimer: null,
  localObjectUrl: null,
};

export function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function persistProgress() {
  if (!state.story?.slug) return;
  saveReadingProgress(state.story.slug, {
    page: state.currentPage,
    bookmarks: Array.from(state.bookmarks).sort((a, b) => a - b),
    notes: state.notes,
    updatedAt: Date.now(),
  });
}

export function isOverlayViewport() {
  return window.innerWidth <= 1180;
}

export function updateBackdrop() {
  const leftOpen = dom.workspace.getAttribute("data-left-open") === "true";
  const rightOpen = dom.workspace.getAttribute("data-right-open") === "true";
  const show = leftOpen || (rightOpen && isOverlayViewport());
  dom.backdrop.setAttribute("data-visible", String(show));
}

export function activateRightTab(key) {
  dom.rightTabs.forEach((item) => {
    const active = item.key === key;
    item.tab.setAttribute("aria-selected", String(active));
    item.panel.hidden = !active;
  });
}

export function createDrawerController({ onOpenThumbnails, onOpenOutline, onRefit, onShowBookmarks }) {
  function setLeftOpen(open) {
    dom.workspace.setAttribute("data-left-open", String(open));
    dom.toggleLeftBtn.setAttribute("aria-pressed", String(open));
    if (open && isOverlayViewport()) {
      dom.workspace.setAttribute("data-right-open", "false");
      dom.toggleRightBtn.setAttribute("aria-pressed", "false");
    }
    updateBackdrop();
    if (open && state.pdfDoc) {
      if (dom.tabOutline?.getAttribute("aria-selected") === "true") onOpenOutline?.();
      else onOpenThumbnails?.();
    }
  }

  function setRightOpen(open) {
    dom.workspace.setAttribute("data-right-open", String(open));
    dom.toggleRightBtn.setAttribute("aria-pressed", String(open));
    if (open && isOverlayViewport()) {
      dom.workspace.setAttribute("data-left-open", "false");
      dom.toggleLeftBtn.setAttribute("aria-pressed", "false");
    }
    updateBackdrop();
    if (!isOverlayViewport()) {
      onRefit?.();
    }
  }

  function activateLeftTab(keyOrBool) {
    const key =
      typeof keyOrBool === "boolean" ? (keyOrBool ? "thumbs" : "bookmarks") : keyOrBool;
    const isThumbs = key === "thumbs";
    const isOutline = key === "outline";
    const isBookmarks = key === "bookmarks";

    dom.tabThumbs?.setAttribute("aria-selected", String(isThumbs));
    dom.tabOutline?.setAttribute("aria-selected", String(isOutline));
    dom.tabBookmarks?.setAttribute("aria-selected", String(isBookmarks));

    if (dom.panelThumbs) dom.panelThumbs.hidden = !isThumbs;
    if (dom.panelOutline) dom.panelOutline.hidden = !isOutline;
    if (dom.panelBookmarks) dom.panelBookmarks.hidden = !isBookmarks;

    if (isThumbs && state.pdfDoc) onOpenThumbnails?.();
    if (isOutline && state.pdfDoc) onOpenOutline?.();
    if (isBookmarks) onShowBookmarks?.();
  }

  // Collapse Study Studio by default on narrow/laptop screens so comic page gets 100% width
  if (isOverlayViewport()) {
    setRightOpen(false);
  }

  dom.backdrop.addEventListener("click", () => {
    setLeftOpen(false);
    if (isOverlayViewport()) setRightOpen(false);
  });

  dom.toggleLeftBtn.addEventListener("click", () => {
    const open = dom.workspace.getAttribute("data-left-open") === "true";
    setLeftOpen(!open);
    announce(open ? "Closed pages drawer." : "Opened pages, outline, and bookmarks drawer.");
  });
  dom.closeLeftBtn.addEventListener("click", () => setLeftOpen(false));

  dom.toggleRightBtn.addEventListener("click", () => {
    const open = dom.workspace.getAttribute("data-right-open") === "true";
    setRightOpen(!open);
    announce(open ? "Closed Study Studio." : "Opened Study Studio.");
  });
  dom.closeRightBtn.addEventListener("click", () => setRightOpen(false));

  dom.tabThumbs?.addEventListener("click", () => activateLeftTab("thumbs"));
  dom.tabOutline?.addEventListener("click", () => activateLeftTab("outline"));
  dom.tabBookmarks?.addEventListener("click", () => activateLeftTab("bookmarks"));

  dom.rightTabs.forEach((item) => {
    item.tab.addEventListener("click", () => activateRightTab(item.key));
  });

  return { setLeftOpen, setRightOpen, activateLeftTab, activateRightTab };
}
