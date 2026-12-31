/* ==========================================================================
   SC-StoryTimes — Shared Preferences, Theme Suppression & A11y Dialog
   ========================================================================== */

const PREFS_KEY = "sc_storytimes_prefs_v2";

export const DEFAULT_PREFS = {
  theme: "light", // light | dark | sepia | high-contrast
  font: "default", // default | hyperlegible | dyslexia-friendly
  textScale: "100", // 100 | 115 | 130
  reduceMotion: false,
  // Reader visual comfort & audio prefs
  pageFilter: "none",
  brightness: 100,
  contrast: 100,
  readingMode: "single", // single | webtoon | spread (single fits whole comic page cleanly!)
  ttsStyle: "energetic-boy", // energetic-boy | comic-cast | calm-study
  ttsVoiceName: "auto",
  ttsRate: 1.05,
  ttsPitch: 1.14,
};

export function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) {
      const prefersDark =
        window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
      const prefersReduced =
        window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      return {
        ...DEFAULT_PREFS,
        theme: prefersDark ? "dark" : "light",
        reduceMotion: prefersReduced,
      };
    }
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

const THEME_META_COLORS = {
  light: "#faf7f0",
  dark: "#0b101b",
  sepia: "#f4ead9",
  "high-contrast": "#000000",
};

export function applyPrefs(prefs, { suppressTransitions = false } = {}) {
  const root = document.documentElement;
  if (suppressTransitions) {
    root.classList.add("theme-switching");
  }
  root.setAttribute("data-theme", prefs.theme);
  root.setAttribute("data-font", prefs.font);
  root.setAttribute("data-text-scale", String(prefs.textScale));
  root.setAttribute("data-reduce-motion", prefs.reduceMotion ? "true" : "false");

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute("content", THEME_META_COLORS[prefs.theme] || "#faf7f0");
  }

  if (suppressTransitions) {
    void root.offsetHeight;
    window.requestAnimationFrame(() => root.classList.remove("theme-switching"));
  }
}

export function savePrefs(next) {
  const prev = loadPrefs();
  const merged = { ...prev, ...next };
  const themeChanged = prev.theme !== merged.theme;
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(merged));
  } catch {
    // Ignore private mode storage errors
  }
  applyPrefs(merged, { suppressTransitions: themeChanged });
  window.dispatchEvent(new CustomEvent("sc:prefs-changed", { detail: merged }));
  return merged;
}

export function resetPrefs() {
  try {
    localStorage.removeItem(PREFS_KEY);
  } catch {}
  const fresh = { ...DEFAULT_PREFS };
  applyPrefs(fresh, { suppressTransitions: true });
  window.dispatchEvent(new CustomEvent("sc:prefs-changed", { detail: fresh }));
  return fresh;
}

export function announce(message) {
  const live = document.getElementById("live-status");
  if (!live) return;
  live.textContent = "";
  window.requestAnimationFrame(() => {
    live.textContent = message;
  });
}

export function getReadingProgress(slug) {
  try {
    const raw = localStorage.getItem(`sc_progress_${slug}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveReadingProgress(slug, data) {
  try {
    const prev = getReadingProgress(slug) || { bookmarks: [], notes: {} };
    localStorage.setItem(`sc_progress_${slug}`, JSON.stringify({ ...prev, ...data }));
  } catch {}
}

export function attachSafariBackdropDismiss(dialog) {
  if (!dialog) return;
  if (typeof HTMLDialogElement !== "undefined" && !("closedBy" in HTMLDialogElement.prototype)) {
    const isOutside = (e) => {
      const rect = dialog.getBoundingClientRect();
      return e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom;
    };
    let pressedOutside = false;
    dialog.addEventListener("pointerdown", (e) => {
      pressedOutside = isOutside(e);
    });
    dialog.addEventListener("pointerup", (e) => {
      if (pressedOutside && isOutside(e)) dialog.close();
      pressedOutside = false;
    });
  }
}

export function initA11yDialog({ includeReaderControls = false } = {}) {
  const prefs = loadPrefs();
  applyPrefs(prefs);

  const dialog = document.getElementById("a11y-dialog");
  const openBtn = document.getElementById("open-a11y-btn");
  const closeBtn = document.getElementById("close-a11y-btn");
  const resetBtn = document.getElementById("reset-a11y-btn");
  const quickThemeBtn = document.getElementById("quick-theme-btn");

  const syncControls = (current) => {
    if (dialog) {
      dialog.querySelectorAll("[data-pref-key]").forEach((el) => {
        const key = el.getAttribute("data-pref-key");
        const val = el.getAttribute("data-pref-value");
        if (el.tagName === "BUTTON") {
          el.setAttribute("aria-pressed", String(String(current[key]) === val));
        } else if (el.type === "checkbox") {
          el.checked = Boolean(current[key]);
        } else if (el.type === "range") {
          el.value = String(current[key]);
          const out = dialog.querySelector(`[data-output-for="${key}"]`);
          if (out) {
            if (key === "ttsRate" || key === "ttsPitch") {
              out.textContent = `${Number(current[key]).toFixed(2)}x`;
            } else {
              out.textContent = `${current[key]}%`;
            }
          }
        }
      });
    }
    if (quickThemeBtn) {
      const labels = {
        light: "Theme: Paper Light",
        dark: "Theme: Studio Dark",
        sepia: "Theme: Warm Sepia",
        "high-contrast": "Theme: High Contrast",
      };
      quickThemeBtn.setAttribute("aria-label", `${labels[current.theme] || "Theme"}. Click to switch.`);
      const span = quickThemeBtn.querySelector("[data-theme-label]");
      if (span) {
        const short = { light: "Light", dark: "Dark", sepia: "Sepia", "high-contrast": "AAA" };
        span.textContent = short[current.theme] || "Theme";
      }
    }
  };

  syncControls(prefs);
  window.addEventListener("sc:prefs-changed", (e) => syncControls(e.detail));

  if (quickThemeBtn) {
    const order = ["light", "dark", "sepia", "high-contrast"];
    quickThemeBtn.addEventListener("click", () => {
      const curr = loadPrefs();
      const nextTheme = order[(order.indexOf(curr.theme) + 1) % order.length];
      savePrefs({ theme: nextTheme });
      announce(`Switched theme to ${nextTheme.replace("-", " ")}.`);
    });
  }

  if (!dialog) return {};

  if (!includeReaderControls) {
    dialog.querySelectorAll("[data-reader-only]").forEach((el) => {
      el.hidden = true;
    });
  }

  let triggerEl = null;

  const openModal = (trigger) => {
    triggerEl = trigger || document.activeElement;
    syncControls(loadPrefs());
    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
    const body = dialog.querySelector(".dialog-body");
    if (body) body.scrollTop = 0;
    dialog.scrollTop = 0;
    closeBtn?.focus({ preventScroll: true });
  };

  openBtn?.addEventListener("click", () => openModal(openBtn));
  closeBtn?.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => triggerEl?.focus?.());

  // Progressive enhancement fallback for Safari where <dialog closedby="any"> is not yet native
  attachSafariBackdropDismiss(dialog);

  dialog.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-pref-key]");
    if (!btn) return;
    const key = btn.getAttribute("data-pref-key");
    const val = btn.getAttribute("data-pref-value");
    savePrefs({ [key]: val });
    announce(`Updated ${key} to ${val}.`);
  });

  dialog.addEventListener("input", (e) => {
    const input = e.target.closest("input[data-pref-key]");
    if (!input) return;
    const key = input.getAttribute("data-pref-key");
    if (input.type === "checkbox") {
      savePrefs({ [key]: input.checked });
      announce(`${key === "reduceMotion" ? "Reduced motion" : key} ${input.checked ? "enabled" : "disabled"}.`);
    } else if (input.type === "range") {
      savePrefs({ [key]: Number(input.value) });
    }
  });

  resetBtn?.addEventListener("click", () => {
    resetPrefs();
    announce("All display and accessibility preferences reset to default.");
  });

  // CSP-safe declarative dialog close handler (zero inline onclick attributes)
  document.querySelectorAll("[data-close-dialog]").forEach((btn) => {
    if (btn.dataset.closeBound === "true") return;
    btn.dataset.closeBound = "true";
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-close-dialog");
      const targetDialog = targetId ? document.getElementById(targetId) : btn.closest("dialog");
      targetDialog?.close?.();
    });
  });

  return { openModal };
}
