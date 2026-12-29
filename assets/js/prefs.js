/* ==========================================================================
   SC-StoryTimes — Shared Preferences, Theme & Accessibility Dialog Controller
   ========================================================================== */

const PREFS_KEY = "sc_storytimes_prefs_v1";

export const DEFAULT_PREFS = {
  theme: "light", // light | dark | sepia | high-contrast
  font: "default", // default | hyperlegible | dyslexia-friendly
  textScale: "100", // 100 | 115 | 130
  reduceMotion: false,
  // Reader-specific visual comfort & speech prefs
  pageFilter: "none", // none | warm | invert | contrast | grayscale | protanopia | deuteranopia | tritanopia
  brightness: 100,
  contrast: 100,
  readingMode: "webtoon", // webtoon | single | spread
  ttsRate: 1.0,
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

export function savePrefs(next) {
  const merged = { ...loadPrefs(), ...next };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(merged));
  } catch {
    // Ignore storage quota / private mode failures
  }
  applyPrefs(merged);
  window.dispatchEvent(new CustomEvent("sc:prefs-changed", { detail: merged }));
  return merged;
}

export function resetPrefs() {
  try {
    localStorage.removeItem(PREFS_KEY);
  } catch {
    // Ignore
  }
  const fresh = { ...DEFAULT_PREFS };
  applyPrefs(fresh);
  window.dispatchEvent(new CustomEvent("sc:prefs-changed", { detail: fresh }));
  return fresh;
}

export function applyPrefs(prefs) {
  const root = document.documentElement;
  root.setAttribute("data-theme", prefs.theme);
  root.setAttribute("data-font", prefs.font);
  root.setAttribute("data-text-scale", String(prefs.textScale));
  root.setAttribute("data-reduce-motion", prefs.reduceMotion ? "true" : "false");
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
    const prev = getReadingProgress(slug) || { bookmarks: [] };
    localStorage.setItem(`sc_progress_${slug}`, JSON.stringify({ ...prev, ...data }));
  } catch {
    // Ignore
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
            out.textContent = key === "ttsRate" ? `${Number(current[key]).toFixed(2)}x` : `${current[key]}%`;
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
      quickThemeBtn.setAttribute("aria-label", `${labels[current.theme] || "Change theme"}. Click to switch theme.`);
      const span = quickThemeBtn.querySelector("[data-theme-label]");
      if (span) {
        const short = { light: "Light", dark: "Dark", sepia: "Sepia", "high-contrast": "High Contrast" };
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

  if (!dialog) return;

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
    closeBtn?.focus();
  };

  openBtn?.addEventListener("click", () => openModal(openBtn));

  closeBtn?.addEventListener("click", () => {
    dialog.close();
  });

  dialog.addEventListener("close", () => {
    if (triggerEl && typeof triggerEl.focus === "function") {
      triggerEl.focus();
    }
  });

  // Close when clicking outside dialog card
  dialog.addEventListener("click", (e) => {
    const rect = dialog.getBoundingClientRect();
    const inside =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
    if (!inside) dialog.close();
  });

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

  return { openModal };
}
