/* ==========================================================================
   SC-StoryTimes — Modern Student PDF.js Studio & Energetic Comic Audio Engine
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
import {
  fetchCatalogResilient,
  friendlyErrorMessage,
  initOfflineAndResilience,
  showToast,
} from "./net.js";

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "../vendor/pdfjs/pdf.worker.min.mjs",
  import.meta.url
).href;

const a11yModal = initA11yDialog({ includeReaderControls: true });
initOfflineAndResilience();

// DOM refs
const workspace = document.getElementById("reader-workspace");
const backdrop = document.getElementById("drawer-backdrop");
const pdfStage = document.getElementById("pdf-stage");
const pagesContainer = document.getElementById("pdf-pages-container");
const readerTitle = document.getElementById("reader-title");
const downloadLink = document.getElementById("download-pdf-link");
const progressFill = document.getElementById("reading-progress-fill");

const toggleLeftBtn = document.getElementById("toggle-left-btn");
const closeLeftBtn = document.getElementById("close-left-btn");
const toggleRightBtn = document.getElementById("toggle-right-btn");
const closeRightBtn = document.getElementById("close-right-btn");

const tabThumbs = document.getElementById("tab-thumbs");
const tabBookmarks = document.getElementById("tab-bookmarks");
const panelThumbs = document.getElementById("panel-thumbs");
const panelBookmarks = document.getElementById("panel-bookmarks");
const bookmarkCountEl = document.getElementById("bookmark-count");

const rightTabs = [
  { key: "listen", tab: document.getElementById("tab-listen"), panel: document.getElementById("panel-listen") },
  { key: "notes", tab: document.getElementById("tab-notes"), panel: document.getElementById("panel-notes") },
  { key: "quiz", tab: document.getElementById("tab-quiz"), panel: document.getElementById("panel-quiz") },
  { key: "mynotes", tab: document.getElementById("tab-mynotes"), panel: document.getElementById("panel-mynotes") },
];

const transcriptContent = document.getElementById("transcript-content");
const takeawayList = document.getElementById("takeaway-list");
const toggleRecallBtn = document.getElementById("toggle-recall-btn");
const quizContainer = document.getElementById("quiz-container");
const quizScoreText = document.getElementById("quiz-score-text");
const quizResetBtn = document.getElementById("quiz-reset-btn");
const quizMetaBadge = document.getElementById("quiz-meta-badge");

const pageNoteInput = document.getElementById("page-note-input");
const notePageLabel = document.getElementById("note-page-label");
const savedNotesList = document.getElementById("saved-notes-list");
const exportNotesBtn = document.getElementById("export-notes-btn");
const pomoDisplay = document.getElementById("pomo-display");
const pomoToggleBtn = document.getElementById("pomo-toggle-btn");
const pomoResetBtn = document.getElementById("pomo-reset-btn");

const prevPageBtn = document.getElementById("prev-page-btn");
const nextPageBtn = document.getElementById("next-page-btn");
const pageJumpForm = document.getElementById("page-jump-form");
const pageJumpInput = document.getElementById("page-jump-input");
const pageTotalEl = document.getElementById("page-total");

const zoomOutBtn = document.getElementById("zoom-out-btn");
const zoomInBtn = document.getElementById("zoom-in-btn");
const zoomReadout = document.getElementById("zoom-readout");
const fitWidthBtn = document.getElementById("fit-width-btn");
const fitPageBtn = document.getElementById("fit-page-btn");
const rotateBtn = document.getElementById("rotate-btn");

const bookmarkBtn = document.getElementById("bookmark-btn");
const sharePageBtn = document.getElementById("share-page-btn");
const fullscreenBtn = document.getElementById("fullscreen-btn");
const zenBtn = document.getElementById("zen-btn");
const exitZenBtn = document.getElementById("exit-zen-btn");
const toggleRulerBtn = document.getElementById("toggle-ruler-btn");
const readingRuler = document.getElementById("reading-ruler");

const ttsQuickBtn = document.getElementById("tts-quick-btn");
const topbarEq = document.getElementById("topbar-eq");
const ttsPlayBtn = document.getElementById("tts-play-btn");
const ttsPauseBtn = document.getElementById("tts-pause-btn");
const ttsStopBtn = document.getElementById("tts-stop-btn");
const ttsSampleBtn = document.getElementById("tts-sample-btn");
const ttsAutoAdvance = document.getElementById("tts-auto-advance");
const ttsVoiceSelect = document.getElementById("tts-voice-select");
const studioRateInput = document.getElementById("studio-tts-rate");
const studioRateOut = document.getElementById("studio-tts-rate-out");
const studioPitchInput = document.getElementById("studio-tts-pitch");
const studioPitchOut = document.getElementById("studio-tts-pitch-out");

const shortcutsBtn = document.getElementById("shortcuts-btn");
const shortcutsDialog = document.getElementById("shortcuts-dialog");
const closeShortcutsBtn = document.getElementById("close-shortcuts-btn");
const localPdfInput = document.getElementById("local-pdf-input");

const initialPrefs = loadPrefs();

// Reader State
const state = {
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
  renderTasks: new Map(),
  renderedPages: new Set(),
  observer: null,
  rulerActive: false,
  rulerTop: 240,
  // Audio state (warm, friendly emotional young-boy defaults)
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
applyReaderVisualPrefs(initialPrefs);
window.addEventListener("sc:prefs-changed", (e) => applyReaderVisualPrefs(e.detail));

// ============================================================================
// Flexible Drawers & Backdrop (Overlay below 1180px, Docked Right above)
// ============================================================================
function isOverlayViewport() {
  return window.innerWidth <= 1180;
}

function updateBackdrop() {
  const leftOpen = workspace.getAttribute("data-left-open") === "true";
  const rightOpen = workspace.getAttribute("data-right-open") === "true";
  const show = leftOpen || (rightOpen && isOverlayViewport());
  backdrop.setAttribute("data-visible", String(show));
}

function setLeftOpen(open) {
  workspace.setAttribute("data-left-open", String(open));
  toggleLeftBtn.setAttribute("aria-pressed", String(open));
  if (open && isOverlayViewport()) {
    workspace.setAttribute("data-right-open", "false");
    toggleRightBtn.setAttribute("aria-pressed", "false");
  }
  updateBackdrop();
  if (open && state.pdfDoc) renderThumbnails();
}

function setRightOpen(open) {
  workspace.setAttribute("data-right-open", String(open));
  toggleRightBtn.setAttribute("aria-pressed", String(open));
  if (open && isOverlayViewport()) {
    workspace.setAttribute("data-left-open", "false");
    toggleLeftBtn.setAttribute("aria-pressed", "false");
  }
  updateBackdrop();
  if (!isOverlayViewport()) {
    scheduleRefit();
  }
}

// Start with Study Studio closed on narrow/laptop screens so the comic page shines at 100% width
if (isOverlayViewport()) {
  setRightOpen(false);
}

backdrop.addEventListener("click", () => {
  setLeftOpen(false);
  if (isOverlayViewport()) setRightOpen(false);
});

toggleLeftBtn.addEventListener("click", () => {
  const open = workspace.getAttribute("data-left-open") === "true";
  setLeftOpen(!open);
  announce(open ? "Closed pages drawer." : "Opened pages and bookmarks drawer.");
});
closeLeftBtn.addEventListener("click", () => setLeftOpen(false));

toggleRightBtn.addEventListener("click", () => {
  const open = workspace.getAttribute("data-right-open") === "true";
  setRightOpen(!open);
  announce(open ? "Closed Study Studio." : "Opened Study Studio.");
});
closeRightBtn.addEventListener("click", () => setRightOpen(false));

// Left tabs
function activateLeftTab(isThumbs) {
  tabThumbs.setAttribute("aria-selected", String(isThumbs));
  tabBookmarks.setAttribute("aria-selected", String(!isThumbs));
  panelThumbs.hidden = !isThumbs;
  panelBookmarks.hidden = isThumbs;
  if (!isThumbs) renderBookmarksList();
}
tabThumbs.addEventListener("click", () => activateLeftTab(true));
tabBookmarks.addEventListener("click", () => activateLeftTab(false));

// Right 4-tab Study Studio
function activateRightTab(key) {
  rightTabs.forEach((item) => {
    const active = item.key === key;
    item.tab.setAttribute("aria-selected", String(active));
    item.panel.hidden = !active;
  });
}
rightTabs.forEach((item) => {
  item.tab.addEventListener("click", () => activateRightTab(item.key));
});

// ============================================================================
// Energetic Young-Boy & Multi-Character Comic Read-Aloud Engine
// ============================================================================
function scoreYoungBoyVoice(voice) {
  const name = (voice.name || "").toLowerCase();
  const lang = (voice.lang || "").toLowerCase();
  if (!lang.startsWith("en")) return -100;

  let score = 0;
  if (lang === "en-us" || lang === "en-gb") score += 20;
  if (name.includes("natural") || name.includes("online") || name.includes("neural")) score += 75;
  if (name.includes("google us english") || name.includes("google uk english male")) score += 60;

  // Bright, energetic, clear young male / friendly narrator voices
  const preferredMale = ["andrew", "brian", "christopher", "guy", "eric", "steffan", "liam", "ryan", "aaron", "alex", "oliver", "daniel", "sam"];
  if (preferredMale.some((k) => name.includes(k))) score += 55;

  // Slightly deprioritize flat legacy desktop voices when Neural/Online voices exist
  if (name.includes("david") && !name.includes("natural")) score -= 25;
  if (name.includes("zira") || name.includes("mark")) score -= 15;
  return score;
}

function populateVoices() {
  if (!("speechSynthesis" in window)) return;
  const all = window.speechSynthesis.getVoices() || [];
  const english = all.filter((v) => (v.lang || "").toLowerCase().startsWith("en"));
  english.sort((a, b) => scoreYoungBoyVoice(b) - scoreYoungBoyVoice(a));
  state.voices = english;

  const prevVal = state.ttsVoiceName || "auto";
  ttsVoiceSelect.innerHTML = `<option value="auto">Auto (Best Energetic Young Voice)</option>`;
  english.forEach((v) => {
    const opt = document.createElement("option");
    opt.value = v.name;
    opt.textContent = `${v.name.replace(/Microsoft |Google /g, "")} (${v.lang})`;
    ttsVoiceSelect.appendChild(opt);
  });
  ttsVoiceSelect.value = english.some((v) => v.name === prevVal) ? prevVal : "auto";
}

if ("speechSynthesis" in window) {
  populateVoices();
  window.speechSynthesis.addEventListener("voiceschanged", populateVoices);
}

function resolveSelectedVoice() {
  if (!state.voices.length) populateVoices();
  if (state.ttsVoiceName !== "auto") {
    const exact = state.voices.find((v) => v.name === state.ttsVoiceName);
    if (exact) return exact;
  }
  return state.voices[0] || null;
}

function syncVoiceStudioUI() {
  document.querySelectorAll("[data-tts-style]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.getAttribute("data-tts-style") === state.ttsStyle));
  });
  studioRateInput.value = String(state.ttsRate);
  studioRateOut.textContent = `${Number(state.ttsRate).toFixed(2)}x`;
  studioPitchInput.value = String(state.ttsPitch);
  studioPitchOut.textContent = `${Number(state.ttsPitch).toFixed(2)}x`;

  ttsQuickBtn.setAttribute("aria-pressed", String(state.ttsActive));
  const label = ttsQuickBtn.querySelector("[data-tts-label]");
  if (label) label.textContent = state.ttsActive ? (state.ttsPaused ? "Resume" : "Stop") : "Listen";
  if (topbarEq) topbarEq.setAttribute("data-playing", String(state.ttsActive && !state.ttsPaused));

  ttsPlayBtn.textContent = state.ttsActive ? "Restart" : "Play Page";
  ttsPauseBtn.disabled = !state.ttsActive;
  ttsPauseBtn.textContent = state.ttsPaused ? "Resume" : "Pause";
  ttsStopBtn.disabled = !state.ttsActive;
}

document.querySelectorAll("[data-tts-style]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const style = btn.getAttribute("data-tts-style");
    state.ttsStyle = style;
    if (style === "energetic-boy") {
      state.ttsRate = 1.05;
      state.ttsPitch = 1.14;
    } else if (style === "comic-cast") {
      state.ttsRate = 1.05;
      state.ttsPitch = 1.12;
    } else {
      state.ttsRate = 0.96;
      state.ttsPitch = 1.04;
    }
    savePrefs({ ttsStyle: style, ttsRate: state.ttsRate, ttsPitch: state.ttsPitch });
    syncVoiceStudioUI();
    announce(`Voice style set to ${btn.textContent.trim()}.`);
  });
});

ttsVoiceSelect.addEventListener("change", () => {
  state.ttsVoiceName = ttsVoiceSelect.value;
  savePrefs({ ttsVoiceName: state.ttsVoiceName });
});

studioRateInput.addEventListener("input", () => {
  state.ttsRate = Number(studioRateInput.value);
  savePrefs({ ttsRate: state.ttsRate });
  syncVoiceStudioUI();
});

studioPitchInput.addEventListener("input", () => {
  state.ttsPitch = Number(studioPitchInput.value);
  savePrefs({ ttsPitch: state.ttsPitch });
  syncVoiceStudioUI();
});

syncVoiceStudioUI();

// Detect warm emotional tone per comic beat for lively expressive delivery
function detectBeatMood(speaker, text) {
  const lower = text.toLowerCase();
  if (lower.includes("frozen") || lower.includes("right now") || lower.includes("locked")) return "Urgent";
  if (text.includes("?") || lower.includes("wait,")) return "Curious";
  if (lower.includes("whoa") || lower.includes("smash") || lower.includes("got this") || lower.includes("zero cashier") || lower.includes("instant answers")) {
    return "Excited";
  }
  if (speaker === "Gimi") return "Cheerful";
  if (speaker === "Dr. Data Audit") return "Wise";
  if (speaker === "Nima") return "Friendly";
  return "Warm";
}

// Parse a page's comic transcript into lively emotion-tagged speaker beats
function parsePageBeats(pageMeta, fallbackText) {
  if (!pageMeta) {
    if (!fallbackText) return [];
    return fallbackText
      .split(/(?<=[.!?])\s+/)
      .filter(Boolean)
      .map((line) => ({ speaker: "Narrator", mood: detectBeatMood("Narrator", line), text: line.trim() }));
  }

  const raw = pageMeta.transcript || pageMeta.alt || "";
  const sentences = raw.match(/[^.!?]+[.!?]+['"]?|[^.!?]+$/g) || [raw];
  const beats = [];
  let currentSpeaker = "Narrator";

  sentences.forEach((part) => {
    const clean = part.trim();
    if (!clean) return;

    const lower = clean.toLowerCase();
    if (/^nima\b/.test(lower) || lower.includes("nima asks") || lower.includes("nima exclaims") || lower.includes("nima realizes") || lower.includes("nima marvels") || lower.includes("nima smiles") || lower.includes("nima notes") || lower.includes("nima sums")) {
      currentSpeaker = "Nima";
    } else if (/^gimi\b/.test(lower) || lower.includes("gimi replies") || lower.includes("gimi explains") || lower.includes("gimi confirms") || lower.includes("gimi advises") || lower.includes("gimi tours") || lower.includes("gimi continues") || lower.includes("gimi greets") || lower.includes("gimi compares")) {
      currentSpeaker = "Gimi";
    } else if (lower.includes("dr. data audit")) {
      currentSpeaker = "Dr. Data Audit";
    } else if (/^manager\b/.test(lower)) {
      currentSpeaker = "Manager";
    } else if (/^(memory trick|finale banner|summary|1\.|2\.|3\.|4\.|5\.)/.test(lower)) {
      currentSpeaker = "Narrator";
    }

    beats.push({
      speaker: currentSpeaker,
      mood: detectBeatMood(currentSpeaker, clean),
      text: clean,
    });
  });

  return beats;
}

// Strip stiff "Nima asks:" stage tags in Comic Cast mode so dialogue feels alive and conversational
function prepareSpokenText(beat) {
  let spoken = beat.text.replace(/['"]/g, "");
  if (state.ttsStyle === "comic-cast") {
    const stripped = spoken.replace(
      /^(Nima|Gimi|Manager|Dr\. Data Audit)\s+(asks|replies|explains|confirms|advises|exclaims|realizes|marvels|smiles|notes|sums it up|continues|greets|compares|tours)[^:]*:\s*/i,
      ""
    );
    if (stripped.length >= 6) spoken = stripped;
  }
  return spoken;
}

function getBeatProsody(beat) {
  let pitch = state.ttsPitch;
  let rate = state.ttsRate;
  let pauseAfterMs = 185;

  if (state.ttsStyle === "comic-cast") {
    if (beat.speaker === "Nima") {
      pitch = Math.min(1.42, state.ttsPitch + 0.06);
      rate = Math.min(1.55, state.ttsRate + 0.03);
    } else if (beat.speaker === "Gimi") {
      pitch = Math.min(1.48, state.ttsPitch + 0.14);
      rate = Math.min(1.55, state.ttsRate + 0.05);
    } else if (beat.speaker === "Dr. Data Audit") {
      pitch = Math.max(0.8, state.ttsPitch - 0.22);
      rate = Math.max(0.86, state.ttsRate - 0.06);
      pauseAfterMs = 240;
    } else if (beat.speaker === "Manager") {
      pitch = Math.max(0.86, state.ttsPitch - 0.12);
      rate = Math.min(1.55, state.ttsRate + 0.08);
    } else {
      pitch = Math.max(0.96, state.ttsPitch - 0.03);
    }
  }

  // Layer warm emotional nuance on top (works in both Energetic Boy & Comic Cast!)
  if (state.ttsStyle !== "calm-study") {
    if (beat.mood === "Excited") {
      pitch = Math.min(1.5, pitch + 0.07);
      rate = Math.min(1.6, rate + 0.05);
      pauseAfterMs = 210;
    } else if (beat.mood === "Curious") {
      pitch = Math.min(1.48, pitch + 0.05);
      rate = Math.max(0.92, rate - 0.02);
      pauseAfterMs = 220;
    } else if (beat.mood === "Urgent") {
      rate = Math.min(1.6, rate + 0.07);
      pauseAfterMs = 150;
    } else if (beat.mood === "Warm" || beat.mood === "Friendly") {
      pitch = Math.min(1.44, pitch + 0.02);
    }
  }

  return { pitch, rate, pauseAfterMs };
}

function highlightBeat(index) {
  transcriptContent.querySelectorAll(".beat-btn").forEach((el) => {
    const active = Number(el.dataset.beatIndex) === index;
    el.setAttribute("data-speaking", String(active));
    const eq = el.querySelector(".eq-bars");
    if (eq) eq.setAttribute("data-playing", String(active && !state.ttsPaused));
  });
}

function stopSpeech(quiet = false) {
  state.ttsSessionId += 1;
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  state.ttsActive = false;
  state.ttsPaused = false;
  highlightBeat(-1);
  syncVoiceStudioUI();
  if (!quiet) announce("Stopped audio narration.");
}

function speakFromBeat(startIndex = 0) {
  if (!("speechSynthesis" in window)) {
    showToast("Your browser doesn't support Read Aloud voices—use the synced comic transcript right below!", {
      variant: "warn",
    });
    return;
  }
  if (!state.currentBeats.length) {
    showToast("This page doesn't have an attached transcript yet—switch to Issue #1 to hear full character storytelling!", {
      variant: "info",
    });
    return;
  }

  window.speechSynthesis.cancel();
  const sessionId = ++state.ttsSessionId;
  const pageAtStart = state.currentPage;
  const voice = resolveSelectedVoice();

  state.ttsActive = true;
  state.ttsPaused = false;
  syncVoiceStudioUI();

  const speakIndex = (idx) => {
    if (sessionId !== state.ttsSessionId) return;
    if (idx >= state.currentBeats.length) {
      highlightBeat(-1);
      if (ttsAutoAdvance.checked && pageAtStart < state.totalPages) {
        goToPage(pageAtStart + 1, { scroll: true });
        window.setTimeout(() => {
          if (sessionId === state.ttsSessionId) speakFromBeat(0);
        }, 420);
      } else {
        state.ttsActive = false;
        state.ttsPaused = false;
        syncVoiceStudioUI();
        announce("Finished reading this story.");
      }
      return;
    }

    const beat = state.currentBeats[idx];
    highlightBeat(idx);

    const utter = new SpeechSynthesisUtterance(prepareSpokenText(beat));
    if (voice) utter.voice = voice;
    utter.lang = voice?.lang || "en-US";
    const { pitch, rate, pauseAfterMs } = getBeatProsody(beat);
    utter.pitch = pitch;
    utter.rate = rate;

    utter.onend = () => {
      if (sessionId !== state.ttsSessionId) return;
      window.setTimeout(() => speakIndex(idx + 1), pauseAfterMs);
    };
    utter.onerror = (ev) => {
      if (ev.error === "interrupted" || ev.error === "canceled") return;
      if (sessionId === state.ttsSessionId) {
        state.ttsActive = false;
        state.ttsPaused = false;
        highlightBeat(-1);
        syncVoiceStudioUI();
      }
    };

    window.speechSynthesis.speak(utter);
  };

  speakIndex(startIndex);
}

ttsSampleBtn?.addEventListener("click", () => {
  if (!("speechSynthesis" in window)) {
    showToast("Your browser doesn't support Speech Synthesis voices—read along in the Transcript tab below!", {
      variant: "warn",
    });
    return;
  }
  stopSpeech(true);
  const voice = resolveSelectedVoice();
  const sample = new SpeechSynthesisUtterance(
    "Hey there! I'm Nima—ready to crack this Computer Science story together? Let's dive in!"
  );
  if (voice) sample.voice = voice;
  sample.lang = voice?.lang || "en-US";
  sample.pitch = Math.min(1.42, state.ttsPitch + 0.04);
  sample.rate = state.ttsRate;
  window.speechSynthesis.speak(sample);
  announce("Playing friendly voice sample.");
});

ttsPlayBtn.addEventListener("click", () => speakFromBeat(0));
ttsStopBtn.addEventListener("click", () => stopSpeech());
ttsPauseBtn.addEventListener("click", () => {
  if (!("speechSynthesis" in window) || !state.ttsActive) return;
  if (state.ttsPaused) {
    window.speechSynthesis.resume();
    state.ttsPaused = false;
    announce("Resumed audio narration.");
  } else {
    window.speechSynthesis.pause();
    state.ttsPaused = true;
    announce("Paused audio narration.");
  }
  syncVoiceStudioUI();
});

ttsQuickBtn.addEventListener("click", () => {
  if (state.ttsActive && !state.ttsPaused) {
    stopSpeech();
  } else if (state.ttsActive && state.ttsPaused) {
    window.speechSynthesis.resume();
    state.ttsPaused = false;
    syncVoiceStudioUI();
  } else {
    speakFromBeat(0);
  }
});

window.addEventListener("beforeunload", () => stopSpeech(true));

// ============================================================================
// Reading Spotlight Ruler, Zen Mode, Fullscreen & Shortcuts
// ============================================================================
function setRulerActive(active) {
  state.rulerActive = active;
  readingRuler.setAttribute("data-active", String(active));
  toggleRulerBtn.setAttribute("aria-pressed", String(active));
  updateRulerPosition(state.rulerTop);
  announce(active ? "Reading spotlight ruler enabled." : "Reading spotlight ruler disabled.");
}

function updateRulerPosition(y) {
  const bandHeight = 220;
  const clamped = Math.max(0, Math.min(window.innerHeight - bandHeight, y - bandHeight / 2));
  state.rulerTop = clamped + bandHeight / 2;
  readingRuler.style.setProperty("--ruler-top", `${clamped}px`);
  readingRuler.style.setProperty("--ruler-height", `${bandHeight}px`);
}

toggleRulerBtn.addEventListener("click", () => setRulerActive(!state.rulerActive));
window.addEventListener("pointermove", (e) => {
  if (state.rulerActive) updateRulerPosition(e.clientY);
});

function setZenMode(active) {
  document.body.setAttribute("data-zen", String(active));
  announce(active ? "Focus mode enabled. Press Escape to exit." : "Exited focus mode.");
  scheduleRefit();
}
zenBtn.addEventListener("click", () => setZenMode(true));
exitZenBtn.addEventListener("click", () => setZenMode(false));

fullscreenBtn.addEventListener("click", async () => {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
      announce("Entered fullscreen.");
    } else {
      await document.exitFullscreen();
      announce("Exited fullscreen.");
    }
  } catch {
    announce("Fullscreen is unavailable in this browser.");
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
if (typeof HTMLDialogElement !== "undefined" && !("closedBy" in HTMLDialogElement.prototype)) {
  const isOutsideShortcuts = (e) => {
    const rect = shortcutsDialog.getBoundingClientRect();
    return e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom;
  };
  let pressedOutsideShortcuts = false;
  shortcutsDialog.addEventListener("pointerdown", (e) => {
    pressedOutsideShortcuts = isOutsideShortcuts(e);
  });
  shortcutsDialog.addEventListener("pointerup", (e) => {
    if (pressedOutsideShortcuts && isOutsideShortcuts(e)) shortcutsDialog.close();
    pressedOutsideShortcuts = false;
  });
}

// ============================================================================
// Flexible, Flicker-Free Double-Buffered PDF.js Engine
// ============================================================================
async function extractPdfPageText(pageNum) {
  if (!state.pdfDoc) return "";
  if (state.extractedTextCache.has(pageNum)) return state.extractedTextCache.get(pageNum);
  try {
    const page = await state.pdfDoc.getPage(pageNum);
    const content = await page.getTextContent();
    const text = content.items
      .map((i) => i.str || "")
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
  const unscaled = page.getViewport({ scale: 1, rotation: state.rotation });
  const isCompactHeight = window.innerHeight <= 460;
  const padX = window.innerWidth <= 600 ? 18 : 40;
  const padY = isCompactHeight ? 74 : window.innerWidth <= 600 ? 108 : 124;
  const availW = Math.max(240, pdfStage.clientWidth - padX);
  const availH = Math.max(220, pdfStage.clientHeight - padY);

  if (state.fitMode === "page") {
    const wLimit = state.layoutMode === "spread" ? (availW - 20) / 2 : availW;
    return Math.max(0.25, Math.min(wLimit / unscaled.width, availH / unscaled.height));
  }
  if (state.fitMode === "width") {
    const targetW = state.layoutMode === "spread" ? (availW - 20) / 2 : Math.min(availW, 820);
    return Math.max(0.25, targetW / unscaled.width);
  }
  return state.zoom;
}

function updateZoomUI(scale) {
  if (state.fitMode === "page") {
    zoomReadout.textContent = "Fit P";
  } else if (state.fitMode === "width") {
    zoomReadout.textContent = "Fit W";
  } else {
    zoomReadout.textContent = `${Math.round(scale * 100)}%`;
  }
  fitPageBtn.setAttribute("aria-pressed", String(state.fitMode === "page"));
  fitWidthBtn.setAttribute("aria-pressed", String(state.fitMode === "width"));
}

async function renderPageIntoSlot(pageNum, slot, { force = false } = {}) {
  if (!state.pdfDoc || !slot) return;
  if (!force && state.renderedPages.has(pageNum)) return;
  state.renderedPages.add(pageNum);

  try {
    const page = await state.pdfDoc.getPage(pageNum);
    const scale = computeScale(page);
    updateZoomUI(scale);

    const dpr = Math.min(window.devicePixelRatio || 1, 2.25);
    const cssVp = page.getViewport({ scale, rotation: state.rotation });
    const hiVp = page.getViewport({ scale: scale * dpr, rotation: state.rotation });

    // Double-buffer offscreen canvas so resizing/zooming never flashes blank!
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(hiVp.width);
    canvas.height = Math.floor(hiVp.height);
    canvas.style.width = `${Math.floor(cssVp.width)}px`;
    canvas.style.height = `${Math.floor(cssVp.height)}px`;

    const pageMeta = state.story?.pages?.find((p) => p.page === pageNum);
    canvas.setAttribute("role", "img");
    canvas.setAttribute(
      "aria-label",
      pageMeta
        ? `Page ${pageNum}: ${pageMeta.heading}. ${pageMeta.alt}`
        : `Page ${pageNum} of ${state.totalPages}`
    );

    const prevTask = state.renderTasks.get(pageNum);
    if (prevTask) {
      try {
        prevTask.cancel();
      } catch {}
    }

    const ctx = canvas.getContext("2d", { alpha: false });
    const task = page.render({ canvasContext: ctx, viewport: hiVp });
    state.renderTasks.set(pageNum, task);
    await task.promise;

    slot.style.width = `${Math.floor(cssVp.width)}px`;
    slot.style.height = `${Math.floor(cssVp.height)}px`;

    const oldCanvas = slot.querySelector("canvas");
    const loadingEl = slot.querySelector(".pdf-page-loading");
    if (loadingEl) loadingEl.remove();
    if (oldCanvas) oldCanvas.replaceWith(canvas);
    else slot.appendChild(canvas);

    updatePannableState();
  } catch (err) {
    if (err?.name === "RenderingCancelledException") return;
    state.renderedPages.delete(pageNum);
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

function scrollStageToPage(pageNum, smooth = false) {
  const slot = pagesContainer.querySelector(`[data-page-number="${pageNum}"]`);
  if (!slot) return;
  const reduce = loadPrefs().reduceMotion;
  pdfStage.scrollTo({
    top: Math.max(0, slot.offsetTop - 16),
    behavior: smooth && !reduce ? "smooth" : "auto",
  });
}

async function buildPagesLayout({ scrollToCurrent = false, preserveSlots = false } = {}) {
  if (!state.pdfDoc) return;

  const visiblePages = getPagesToDisplay();

  // If keeping existing slots (zoom/rotate/resize in same mode), update in-place without flashing!
  const existingSlots = Array.from(pagesContainer.querySelectorAll(".pdf-page-slot"));
  const samePageSet =
    preserveSlots &&
    existingSlots.length === visiblePages.length &&
    existingSlots.every((el, idx) => Number(el.dataset.pageNumber) === visiblePages[idx]);

  if (samePageSet) {
    state.renderedPages.clear();
    if (state.layoutMode === "webtoon") {
      // Re-render current page + immediate neighbors first
      const priority = [state.currentPage, state.currentPage - 1, state.currentPage + 1].filter(
        (n) => n >= 1 && n <= state.totalPages
      );
      for (const n of priority) {
        const slot = pagesContainer.querySelector(`[data-page-number="${n}"]`);
        if (slot) await renderPageIntoSlot(n, slot, { force: true });
      }
    } else {
      for (const n of visiblePages) {
        const slot = pagesContainer.querySelector(`[data-page-number="${n}"]`);
        if (slot) await renderPageIntoSlot(n, slot, { force: true });
      }
    }
    return;
  }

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
  pagesContainer.replaceChildren();

  const firstPage = await state.pdfDoc.getPage(1);
  const baseScale = computeScale(firstPage);
  const estVp = firstPage.getViewport({ scale: baseScale, rotation: state.rotation });
  const estW = Math.floor(estVp.width);
  const estH = Math.floor(estVp.height);
  updateZoomUI(baseScale);

  const frag = document.createDocumentFragment();
  visiblePages.forEach((num) => {
    const slot = document.createElement("div");
    slot.className = "pdf-page-slot";
    slot.dataset.pageNumber = String(num);
    if (state.layoutMode !== "webtoon") {
      slot.setAttribute("data-page-enter", "true");
    }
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
      { root: pdfStage, rootMargin: "700px 0px 700px 0px", threshold: [0.05, 0.4, 0.7] }
    );
    pagesContainer.querySelectorAll(".pdf-page-slot").forEach((s) => state.observer.observe(s));

    const currSlot = pagesContainer.querySelector(`[data-page-number="${state.currentPage}"]`);
    if (currSlot) {
      await renderPageIntoSlot(state.currentPage, currSlot);
      if (scrollToCurrent) scrollStageToPage(state.currentPage, false);
    }
  } else {
    for (const num of visiblePages) {
      const slot = pagesContainer.querySelector(`[data-page-number="${num}"]`);
      await renderPageIntoSlot(num, slot);
    }
    pdfStage.scrollTop = 0;
  }
}

let refitTimer = null;
function scheduleRefit() {
  if (!state.pdfDoc) return;
  window.clearTimeout(refitTimer);
  refitTimer = window.setTimeout(() => {
    buildPagesLayout({ preserveSlots: true });
  }, 110);
}

if (typeof ResizeObserver !== "undefined") {
  const stageResizeObserver = new ResizeObserver(() => {
    updateBackdrop();
    if (state.fitMode !== "custom") scheduleRefit();
  });
  stageResizeObserver.observe(pdfStage);
} else {
  window.addEventListener("resize", () => {
    updateBackdrop();
    if (state.fitMode !== "custom") scheduleRefit();
  });
}

// ============================================================================
// Pro Viewing Gestures: Ctrl+Wheel Zoom, Double-Click Zoom, Drag-Pan & Swipe
// ============================================================================
function updatePannableState() {
  const canPan = pdfStage.scrollWidth > pdfStage.clientWidth + 6;
  pdfStage.setAttribute("data-pannable", String(canPan));
}

pdfStage.addEventListener(
  "wheel",
  (e) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      stepZoom(e.deltaY < 0 ? 0.14 : -0.14);
    }
  },
  { passive: false }
);

pdfStage.addEventListener("dblclick", async (e) => {
  if (!state.pdfDoc || !e.target.closest(".pdf-page-slot")) return;
  if (state.fitMode === "custom") {
    state.fitMode = state.layoutMode === "webtoon" ? "width" : "page";
  } else {
    const page = await state.pdfDoc.getPage(state.currentPage);
    state.fitMode = "custom";
    state.zoom = Math.min(2.2, Number((computeScale(page) * 1.45).toFixed(2)));
  }
  buildPagesLayout({ preserveSlots: true });
});

// Drag-to-pan when zoomed wider than viewport
let panStart = null;
pdfStage.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || pdfStage.getAttribute("data-pannable") !== "true") return;
  panStart = { x: e.clientX, y: e.clientY, left: pdfStage.scrollLeft, top: pdfStage.scrollTop };
  pdfStage.setAttribute("data-panning", "true");
});
window.addEventListener("pointermove", (e) => {
  if (!panStart) return;
  pdfStage.scrollLeft = panStart.left - (e.clientX - panStart.x);
  pdfStage.scrollTop = panStart.top - (e.clientY - panStart.y);
});
window.addEventListener("pointerup", () => {
  if (!panStart) return;
  panStart = null;
  pdfStage.removeAttribute("data-panning");
});

// Touch Swipe Left/Right for Single & 2-Page modes
let touchStart = null;
pdfStage.addEventListener(
  "touchstart",
  (e) => {
    if (e.touches.length === 1 && state.layoutMode !== "webtoon" && pdfStage.scrollWidth <= pdfStage.clientWidth + 8) {
      touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
  },
  { passive: true }
);
pdfStage.addEventListener(
  "touchend",
  (e) => {
    if (!touchStart || !e.changedTouches.length) return;
    const dx = e.changedTouches[0].clientX - touchStart.x;
    const dy = e.changedTouches[0].clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(dx) > 58 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) nextPageBtn.click();
      else prevPageBtn.click();
    }
  },
  { passive: true }
);

// ============================================================================
// Page State, Interactive Dialogue Transcript, Notes, Quiz & Pomodoro
// ============================================================================
async function updateTranscriptPanel(pageNum) {
  const pageMeta = state.story?.pages?.find((p) => p.page === pageNum);
  const extracted = pageMeta ? "" : await extractPdfPageText(pageNum);
  const beats = parsePageBeats(pageMeta, extracted);
  state.currentBeats = beats;

  if (pageMeta) {
    const beatsHtml = beats
      .map(
        (b, i) => `
        <button type="button" class="beat-btn" data-beat-index="${i}">
          <span class="beat-header">
            <span class="beat-speaker">${escapeHtml(b.speaker)}</span>
            <span style="display:inline-flex; align-items:center; gap:6px">
              <span class="beat-mood">${escapeHtml(b.mood || "Warm")}</span>
              <span class="eq-bars" data-playing="false" aria-hidden="true"><span></span><span></span><span></span></span>
            </span>
          </span>
          <span class="beat-line">${escapeHtml(b.text)}</span>
        </button>
      `
      )
      .join("");

    transcriptContent.innerHTML = `
      <h3 style="margin: 0; font-family: var(--font-display); font-size: 1.02rem">
        Page ${pageNum}: ${escapeHtml(pageMeta.heading)}
      </h3>
      <div class="scene-summary-box">
        <strong>Scene:</strong> ${escapeHtml(pageMeta.alt)}
      </div>
      <p style="margin: 2px 0 0; font-size: 0.78rem; color: var(--ink-muted); font-weight: 700">
        Tap any bubble below to jump audio to that line:
      </p>
      ${beatsHtml}
    `;
    return;
  }

  if (beats.length) {
    transcriptContent.innerHTML = `
      <h3 style="margin: 0; font-family: var(--font-display); font-size: 1rem">Page ${pageNum} Text</h3>
      ${beats
        .map(
          (b, i) => `
        <button type="button" class="beat-btn" data-beat-index="${i}">
          <span class="beat-line">${escapeHtml(b.text)}</span>
        </button>
      `
        )
        .join("")}
    `;
  } else {
    transcriptContent.innerHTML = `
      <div class="scene-summary-box">
        <strong>Page ${pageNum}</strong> is an illustrated page without embedded text. Use zoom, filters,
        bookmarks, and personal notes in the Study Studio!
      </div>
    `;
  }
}

transcriptContent.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-beat-index]");
  if (!btn) return;
  speakFromBeat(Number(btn.dataset.beatIndex));
});

// Active Recall Cheat Sheet
function renderExamNotes(story) {
  const items = story?.keyTakeaways || [];
  if (!items.length) {
    takeawayList.innerHTML = `<li class="takeaway-item"><p style="margin:0">No exam cheat sheet attached to this PDF yet.</p></li>`;
    return;
  }
  takeawayList.innerHTML = items
    .map(
      (item, idx) => `
      <li class="takeaway-item" data-blurred="${state.recallBlurred}" data-card-idx="${idx}">
        <h3>${escapeHtml(item.term)}</h3>
        <p class="takeaway-detail" title="Click to reveal or hide">${escapeHtml(item.detail)}</p>
        <div class="takeaway-actions">
          <button type="button" class="btn btn-subtle btn-sm" data-note-page="${item.page}">
            Page ${item.page}
          </button>
          ${
            state.recallBlurred
              ? `<button type="button" class="btn btn-comic-gold btn-sm" data-reveal-card="${idx}">Reveal</button>`
              : ""
          }
        </div>
      </li>
    `
    )
    .join("");
}

toggleRecallBtn.addEventListener("click", () => {
  state.recallBlurred = !state.recallBlurred;
  toggleRecallBtn.setAttribute("aria-pressed", String(state.recallBlurred));
  toggleRecallBtn.textContent = state.recallBlurred ? "Show All" : "Blur Answers";
  renderExamNotes(state.story);
  announce(state.recallBlurred ? "Active Recall blur enabled. Click any card to reveal its explanation." : "Showing all exam cheat sheet answers.");
});

takeawayList.addEventListener("click", (e) => {
  const pageBtn = e.target.closest("button[data-note-page]");
  if (pageBtn) {
    goToPage(Number(pageBtn.dataset.notePage));
    if (isOverlayViewport()) setRightOpen(false);
    return;
  }
  const revealBtn = e.target.closest("button[data-reveal-card]");
  const detail = e.target.closest(".takeaway-detail");
  if (revealBtn || detail) {
    const card = (revealBtn || detail).closest(".takeaway-item");
    if (!card) return;
    const isBlurred = card.getAttribute("data-blurred") === "true";
    card.setAttribute("data-blurred", String(!isBlurred));
    const btn = card.querySelector("[data-reveal-card]");
    if (btn) btn.textContent = isBlurred ? "Hide" : "Reveal";
  }
});

// ============================================================================
// Cryptographically Randomized Unique CS Self-Quiz (No 2 Users Get Same Quiz!)
// ============================================================================
function cryptoRandomIndex(max) {
  if (window.crypto && typeof window.crypto.getRandomValues === "function") {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return arr[0] % max;
  }
  return Math.floor(Math.random() * max);
}

function cryptoShuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = cryptoRandomIndex(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function generateUniqueQuizSet(story, drawCount = 6) {
  const bank = story?.quiz || [];
  if (!bank.length) return [];

  const count = Math.min(drawCount, bank.length);
  let chosen = [];
  // Ensure retries never draw the exact same question order/set as the previous round
  for (let attempt = 0; attempt < 6; attempt += 1) {
    chosen = cryptoShuffle(bank).slice(0, count);
    const sig = chosen.map((q) => q.question).join("|");
    if (sig !== state.lastQuizSignature || bank.length <= 1) {
      state.lastQuizSignature = sig;
      break;
    }
  }

  // Also shuffle A/B/C/D options independently for every single question!
  return chosen.map((q) => {
    const tagged = q.options.map((text, idx) => ({ text, isCorrect: idx === q.answerIndex }));
    const shuffledOpts = cryptoShuffle(tagged);
    return {
      question: q.question,
      options: shuffledOpts.map((o) => o.text),
      answerIndex: shuffledOpts.findIndex((o) => o.isCorrect),
      explanation: q.explanation,
      page: q.page,
    };
  });
}

function renderQuiz(story, { regenerate = false } = {}) {
  const bank = story?.quiz || [];
  if (!bank.length) {
    quizScoreText.textContent = "No quiz attached";
    if (quizMetaBadge) quizMetaBadge.textContent = "Included on published CS issues";
    quizContainer.innerHTML = `<div class="scene-summary-box">Self-quizzes are included with published SC-StoryTimes issues.</div>`;
    return;
  }

  if (regenerate || !state.activeQuiz.length) {
    state.activeQuiz = generateUniqueQuizSet(story, 6);
    state.quizAnswers = {};
  }

  const qs = state.activeQuiz;
  if (quizMetaBadge) {
    quizMetaBadge.textContent = `Unique shuffled set: ${qs.length} of ${bank.length} questions`;
  }

  let correctCount = 0;
  Object.entries(state.quizAnswers).forEach(([qi, chosen]) => {
    if (qs[Number(qi)] && qs[Number(qi)].answerIndex === chosen) correctCount += 1;
  });
  quizScoreText.textContent = `Score: ${correctCount} / ${qs.length}`;

  quizContainer.innerHTML = qs
    .map((q, qi) => {
      const chosen = state.quizAnswers[qi];
      const answered = chosen !== undefined;
      const optionsHtml = q.options
        .map((opt, oi) => {
          let stateAttr = "";
          if (answered) {
            if (oi === q.answerIndex) stateAttr = 'data-state="correct"';
            else if (oi === chosen) stateAttr = 'data-state="wrong"';
          }
          return `
            <button
              type="button"
              class="quiz-opt-btn"
              data-quiz-q="${qi}"
              data-quiz-opt="${oi}"
              ${stateAttr}
              ${answered ? "disabled" : ""}
            >
              ${String.fromCharCode(65 + oi)}. ${escapeHtml(opt)}
            </button>
          `;
        })
        .join("");

      const feedbackHtml = answered
        ? `
          <div class="quiz-explanation">
            <strong>${chosen === q.answerIndex ? "Nice! Correct!" : "Good try — here's the key idea:"}</strong>
            ${escapeHtml(q.explanation)}
            <div style="margin-top: 8px">
              <button type="button" class="btn btn-subtle btn-sm" data-quiz-page="${q.page}">
                Review Page ${q.page}
              </button>
            </div>
          </div>
        `
        : "";

      return `
        <article class="quiz-card">
          <h3 class="quiz-q">Q${qi + 1}. ${escapeHtml(q.question)}</h3>
          <div class="quiz-options">${optionsHtml}</div>
          ${feedbackHtml}
        </article>
      `;
    })
    .join("");
}

quizContainer.addEventListener("click", (e) => {
  const pageBtn = e.target.closest("button[data-quiz-page]");
  if (pageBtn) {
    goToPage(Number(pageBtn.dataset.quizPage));
    if (isOverlayViewport()) setRightOpen(false);
    return;
  }
  const optBtn = e.target.closest("button[data-quiz-opt]");
  if (!optBtn) return;
  const qi = Number(optBtn.dataset.quizQ);
  const oi = Number(optBtn.dataset.quizOpt);
  state.quizAnswers[qi] = oi;
  const qObj = state.activeQuiz[qi];
  const correct = qObj && qObj.answerIndex === oi;
  renderQuiz(state.story, { regenerate: false });
  announce(
    correct
      ? `Question ${qi + 1} correct!`
      : `Question ${qi + 1} not quite. Read the explanation or jump to page ${qObj?.page || 1}.`
  );
});

quizResetBtn.addEventListener("click", () => {
  renderQuiz(state.story, { regenerate: true });
  announce("Generated a brand-new randomized quiz set.");
});

// Personal Per-Page Notes + Export + Pomodoro Timer
function renderSavedNotesList() {
  const entries = Object.entries(state.notes)
    .filter(([, text]) => text && text.trim())
    .sort((a, b) => Number(a[0]) - Number(b[0]));

  if (!entries.length) {
    savedNotesList.innerHTML = `<p style="font-size: 0.85rem; color: var(--ink-muted); margin: 0">Your notes for each page will appear here.</p>`;
    return;
  }
  savedNotesList.innerHTML = entries
    .map(
      ([pg, text]) => `
      <div class="saved-note-item">
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px">
          <strong>Page ${escapeHtml(pg)}</strong>
          <button type="button" class="btn btn-subtle btn-sm" data-note-jump="${escapeHtml(pg)}">Go</button>
        </div>
        <p style="margin: 0; font-size: 0.86rem; white-space: pre-wrap">${escapeHtml(text)}</p>
      </div>
    `
    )
    .join("");
}

savedNotesList.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-note-jump]");
  if (!btn) return;
  goToPage(Number(btn.dataset.noteJump));
});

pageNoteInput.addEventListener("input", () => {
  state.notes[String(state.currentPage)] = pageNoteInput.value;
  persistProgress();
  renderSavedNotesList();
});

exportNotesBtn.addEventListener("click", () => {
  const title = state.story?.title || readerTitle.textContent;
  const lines = [`# ${title} — Study Sheet`, `Exported from SC-StoryTimes Studio`, ""];

  if (state.story?.keyTakeaways?.length) {
    lines.push("## Exam Key Concepts", "");
    state.story.keyTakeaways.forEach((k) => {
      lines.push(`- **${k.term}** *(Page ${k.page})*: ${k.detail}`);
    });
    lines.push("");
  }

  const bms = Array.from(state.bookmarks).sort((a, b) => a - b);
  if (bms.length) {
    lines.push("## Bookmarked Pages", "");
    bms.forEach((p) => {
      const heading = state.story?.pages?.find((pg) => pg.page === p)?.heading || `Page ${p}`;
      lines.push(`- Page ${p}: ${heading}`);
    });
    lines.push("");
  }

  const noteEntries = Object.entries(state.notes)
    .filter(([, t]) => t && t.trim())
    .sort((a, b) => Number(a[0]) - Number(b[0]));
  if (noteEntries.length) {
    lines.push("## My Personal Page Notes", "");
    noteEntries.forEach(([p, t]) => {
      lines.push(`### Page ${p}`, t.trim(), "");
    });
  }

  const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${state.story?.slug || "story"}-study-sheet.md`;
  a.click();
  URL.revokeObjectURL(url);
  announce("Exported your Markdown study sheet.");
});

// Pomodoro Timer
function renderPomodoro() {
  const m = String(Math.floor(state.pomoSeconds / 60)).padStart(2, "0");
  const s = String(state.pomoSeconds % 60).padStart(2, "0");
  pomoDisplay.textContent = `${m}:${s}`;
}
pomoToggleBtn.addEventListener("click", () => {
  if (state.pomoTimer) {
    window.clearInterval(state.pomoTimer);
    state.pomoTimer = null;
    pomoToggleBtn.textContent = "Resume";
  } else {
    pomoToggleBtn.textContent = "Pause";
    state.pomoTimer = window.setInterval(() => {
      if (state.pomoSeconds > 0) {
        state.pomoSeconds -= 1;
        renderPomodoro();
      } else {
        window.clearInterval(state.pomoTimer);
        state.pomoTimer = null;
        pomoToggleBtn.textContent = "Done!";
        announce("25-minute study sprint complete! Take a short break.");
      }
    }, 1000);
  }
});
pomoResetBtn.addEventListener("click", () => {
  if (state.pomoTimer) {
    window.clearInterval(state.pomoTimer);
    state.pomoTimer = null;
  }
  state.pomoSeconds = 25 * 60;
  pomoToggleBtn.textContent = "Start";
  renderPomodoro();
});

// ============================================================================
// Page Navigation, Bookmarks & Persistence
// ============================================================================
function updateBookmarkButton() {
  const saved = state.bookmarks.has(state.currentPage);
  bookmarkBtn.setAttribute("aria-pressed", String(saved));
  const star = bookmarkBtn.querySelector("span[aria-hidden]");
  if (star) star.innerHTML = saved ? "&#9733;" : "&#9734;";
  bookmarkBtn.setAttribute("aria-label", saved ? `Remove bookmark on page ${state.currentPage}` : `Bookmark page ${state.currentPage}`);
  bookmarkCountEl.textContent = String(state.bookmarks.size);
}

function persistProgress() {
  if (!state.story?.slug) return;
  saveReadingProgress(state.story.slug, {
    page: state.currentPage,
    bookmarks: Array.from(state.bookmarks).sort((a, b) => a - b),
    notes: state.notes,
    updatedAt: Date.now(),
  });
}

function setCurrentPageState(pageNum, { announceChange = true } = {}) {
  const clamped = Math.max(1, Math.min(state.totalPages || 1, pageNum));
  state.currentPage = clamped;

  pageJumpInput.value = String(clamped);
  prevPageBtn.disabled = clamped <= 1;
  nextPageBtn.disabled = clamped >= state.totalPages;

  const pct = state.totalPages > 1 ? ((clamped - 1) / (state.totalPages - 1)) * 100 : 100;
  progressFill.style.width = `${Math.max(4, pct)}%`;

  panelThumbs.querySelectorAll(".thumb-btn").forEach((btn) => {
    if (Number(btn.dataset.page) === clamped) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  });

  notePageLabel.textContent = `Page ${clamped}`;
  pageNoteInput.value = state.notes[String(clamped)] || "";

  updateBookmarkButton();
  updateTranscriptPanel(clamped);
  persistProgress();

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
    if (scroll) scrollStageToPage(clamped, true);
  } else if (changed || scroll) {
    buildPagesLayout({ scrollToCurrent: false, preserveSlots: false });
  }
}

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

// Layout Modes
function syncLayoutButtons() {
  document.querySelectorAll("[data-mode]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.getAttribute("data-mode") === state.layoutMode));
  });
}
syncLayoutButtons();

document.querySelectorAll("[data-mode]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const mode = btn.getAttribute("data-mode");
    state.layoutMode = mode;
    state.fitMode = mode === "webtoon" ? "width" : "page";
    savePrefs({ readingMode: mode });
    syncLayoutButtons();
    buildPagesLayout({ scrollToCurrent: true, preserveSlots: false });
    announce(`Switched to ${mode} reading layout.`);
  });
});

// Zoom, Fit & Rotate
async function stepZoom(delta) {
  if (!state.pdfDoc) return;
  const page = await state.pdfDoc.getPage(state.currentPage);
  const currentScale = computeScale(page);
  state.fitMode = "custom";
  state.zoom = Math.max(0.35, Math.min(2.6, Number((currentScale + delta).toFixed(2))));
  buildPagesLayout({ preserveSlots: true });
  announce(`Zoom ${Math.round(state.zoom * 100)} percent.`);
}

zoomInBtn.addEventListener("click", () => stepZoom(0.15));
zoomOutBtn.addEventListener("click", () => stepZoom(-0.15));
fitWidthBtn.addEventListener("click", () => {
  state.fitMode = "width";
  buildPagesLayout({ preserveSlots: true });
  announce("Zoom set to fit width.");
});
fitPageBtn.addEventListener("click", () => {
  state.fitMode = "page";
  buildPagesLayout({ preserveSlots: true });
  announce("Zoom set to fit full page.");
});
rotateBtn.addEventListener("click", () => {
  state.rotation = (state.rotation + 90) % 360;
  buildPagesLayout({ preserveSlots: true });
  announce(`Rotated page to ${state.rotation} degrees.`);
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
    panelBookmarks.innerHTML = `<p style="color: var(--ink-muted); font-size: 0.88rem; margin: 4px 0">No saved pages yet. Press <kbd>B</kbd> or click the star on any page.</p>`;
    return;
  }
  panelBookmarks.innerHTML = sorted
    .map((num) => {
      const heading = state.story?.pages?.find((p) => p.page === num)?.heading || `Page ${num}`;
      return `
        <button type="button" class="thumb-btn" data-jump-page="${num}">
          <span class="thumb-label">&#9733; Page ${num}</span>
          <span style="font-size: 0.78rem; color: var(--ink-muted)">${escapeHtml(heading)}</span>
        </button>
      `;
    })
    .join("");
}

panelBookmarks.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-jump-page]");
  if (!btn) return;
  goToPage(Number(btn.dataset.jumpPage));
  setLeftOpen(false);
});

sharePageBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(window.location.href);
    announce(`Copied link to page ${state.currentPage}.`);
    sharePageBtn.textContent = "Copied!";
    window.setTimeout(() => {
      sharePageBtn.textContent = "Share";
    }, 1600);
  } catch {
    announce("Copy the page URL from your browser address bar.");
  }
});

// Thumbnails Rail
let thumbsRenderedForDoc = null;
async function renderThumbnails() {
  if (!state.pdfDoc || thumbsRenderedForDoc === state.pdfDoc) return;
  thumbsRenderedForDoc = state.pdfDoc;
  panelThumbs.replaceChildren();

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
    btn.addEventListener("click", () => {
      goToPage(num);
      setLeftOpen(false);
    });
    panelThumbs.appendChild(btn);
  }

  for (let num = 1; num <= state.totalPages; num += 1) {
    if (thumbsRenderedForDoc !== state.pdfDoc) return;
    try {
      const page = await state.pdfDoc.getPage(num);
      const vp = page.getViewport({ scale: 1 });
      const thumbVp = page.getViewport({ scale: 155 / vp.width });
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(thumbVp.width);
      canvas.height = Math.floor(thumbVp.height);
      const ctx = canvas.getContext("2d", { alpha: false });
      await page.render({ canvasContext: ctx, viewport: thumbVp }).promise;
      const slot = panelThumbs.querySelector(`[data-thumb-slot="${num}"]`);
      if (slot) {
        slot.replaceChildren(canvas);
      }
    } catch {}
  }
}

// ============================================================================
// Keyboard Shortcuts
// ============================================================================
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (document.body.getAttribute("data-zen") === "true") {
      setZenMode(false);
      return;
    }
    if (workspace.getAttribute("data-left-open") === "true") {
      setLeftOpen(false);
      return;
    }
    if (isOverlayViewport() && workspace.getAttribute("data-right-open") === "true") {
      setRightOpen(false);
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
  const modalOpen = Boolean(document.querySelector("dialog[open]"));
  if (typing || modalOpen || e.ctrlKey || e.metaKey || e.altKey) return;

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
      fitPageBtn.click();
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
// Loading Published Stories or Local PDF Preview
// ============================================================================
async function loadPdfDocument(source, { title, startPage = 1, downloadUrl = "", storyMeta = null }) {
  stopSpeech(true);
  state.story = storyMeta;
  state.extractedTextCache.clear();
  state.quizAnswers = {};
  state.rotation = 0;
  thumbsRenderedForDoc = null;

  readerTitle.textContent = title;
  document.title = `${title} — SC-StoryTimes Studio`;

  if (downloadUrl) {
    downloadLink.href = downloadUrl;
    downloadLink.hidden = false;
  } else {
    downloadLink.hidden = true;
  }

  pagesContainer.innerHTML = `<div class="empty-state">Loading PDF pages...</div>`;

  try {
    const pdf = await pdfjsLib.getDocument(source).promise;
    state.pdfDoc = pdf;
    state.totalPages = pdf.numPages;

    pageTotalEl.textContent = String(pdf.numPages);
    pageJumpInput.max = String(pdf.numPages);

    const saved = storyMeta?.slug ? getReadingProgress(storyMeta.slug) : null;
    state.bookmarks = new Set(saved?.bookmarks || []);
    state.notes = saved?.notes || {};
    const initialPage = Math.max(1, Math.min(pdf.numPages, startPage || saved?.page || 1));

    renderExamNotes(storyMeta);
    renderQuiz(storyMeta, { regenerate: true });
    renderSavedNotesList();
    setCurrentPageState(initialPage, { announceChange: false });
    await buildPagesLayout({ scrollToCurrent: initialPage > 1, preserveSlots: false });

    if (workspace.getAttribute("data-left-open") === "true") renderThumbnails();
    announce(`Loaded ${title}, ${pdf.numPages} pages.`);
  } catch (err) {
    const friendly = friendlyErrorMessage(err, "pdf");
    pagesContainer.innerHTML = `
      <div class="local-dropzone" role="alert">
        <span class="comic-stamp" style="margin-bottom: 12px">OOPS, QUICK HICCUP</span>
        <h2 style="margin: 0 0 10px; font-family: var(--font-display)">We couldn't open this PDF just yet</h2>
        <p style="margin: 0 0 18px; color: var(--ink-muted)">${escapeHtml(friendly)}</p>
        <div style="display: flex; justify-content: center; gap: 10px; flex-wrap: wrap">
          <button type="button" class="btn btn-primary" onclick="location.reload()">Try again</button>
          <button type="button" class="btn btn-comic-gold" onclick="document.getElementById('local-pdf-input').click()">
            Preview a local PDF
          </button>
          <a class="btn btn-subtle" href="./">Back to Library</a>
        </div>
      </div>
    `;
  }
}

function showLocalDropzone() {
  readerTitle.textContent = "Local PDF Preview";
  document.title = "Local PDF Preview — SC-StoryTimes Studio";
  downloadLink.hidden = true;
  pagesContainer.innerHTML = `
    <div id="dropzone" class="local-dropzone">
      <span class="comic-stamp" style="margin-bottom: 12px">PRIVATE PREVIEW</span>
      <h2 style="margin: 0 0 10px; font-family: var(--font-display)">Drop any PDF here to preview</h2>
      <p style="margin: 0 0 20px; color: var(--ink-muted)">
        Renders 100% locally in your browser—nothing is uploaded—with Single, Webtoon, and 2-Page layouts,
        energetic read aloud, visual comfort filters, reading ruler, and personal study notes.
      </p>
      <div style="display: flex; justify-content: center; gap: 10px; flex-wrap: wrap">
        <button type="button" id="dropzone-pick-btn" class="btn btn-primary">Choose PDF file</button>
        <a class="btn btn-comic-gold" href="reader.html">Open latest CS issue</a>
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
    { title: `${cleanTitle} (Local)`, startPage: 1, downloadUrl: "", storyMeta: null }
  );
}

localPdfInput.addEventListener("change", () => {
  const file = localPdfInput.files?.[0];
  if (file) openLocalFile(file);
  localPdfInput.value = "";
});

async function init() {
  const params = new URLSearchParams(window.location.search);
  const modeParam = params.get("mode");
  const slugParam = params.get("story");
  const pageParam = parseInt(params.get("page") || "0", 10);
  const tabParam = params.get("tab");

  if (tabParam && rightTabs.some((t) => t.key === tabParam)) {
    activateRightTab(tabParam);
    setRightOpen(true);
  }

  if (modeParam === "local") {
    showLocalDropzone();
    return;
  }

  try {
    const { data: catalog, fromCache } = await fetchCatalogResilient();
    const stories = catalog.stories || [];
    const target = (slugParam && stories.find((s) => s.slug === slugParam)) || stories[0];

    if (slugParam && target && target.slug !== slugParam) {
      showToast("That story link wasn't found, so we opened the latest CS issue for you!", { variant: "info" });
    } else if (fromCache) {
      showToast("Offline mode: opened from your saved story cache!", { variant: "warn" });
    }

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
        <span class="comic-stamp" style="margin-bottom: 12px">OFFLINE FALLBACK</span>
        <h2 style="margin: 0 0 10px; font-family: var(--font-display)">Story shelf isn't reachable right now</h2>
        <p style="margin: 0 0 18px; color: var(--ink-muted)">${escapeHtml(friendlyErrorMessage(err, "catalog"))}</p>
        <div style="display: flex; justify-content: center; gap: 10px; flex-wrap: wrap">
          <button type="button" class="btn btn-primary" onclick="location.reload()">Retry</button>
          <button type="button" class="btn btn-comic-gold" onclick="document.getElementById('local-pdf-input').click()">
            Open local PDF
          </button>
        </div>
      </div>
    `;
  }
}

init();
