/* ==========================================================================
   SC-StoryTimes — Creative Portable Motioned Hamburger Menu (#portable-menu-panel)
   Shared seamlessly across Homepage Library & Student PDF Studio.
   - Morphing 3-bar comic-ink hamburger -> X icon (reduced-motion safe)
   - Desktop floating command sheet / Mobile thumb-friendly slide-in sheet
   - Context-aware actions, live Theme cycler, live Online/Offline & Save Offline sync
   - Full WCAG 2.2 keyboard focus management, Escape & backdrop dismiss
   ========================================================================== */

import { announce, loadPrefs, savePrefs } from "./prefs.js";

const THEME_ORDER = ["light", "dark", "sepia", "high-contrast"];
const THEME_SHORT = {
  light: "Light",
  dark: "Dark",
  sepia: "Sepia",
  "high-contrast": "AAA",
};

export function initPortableMenu({
  page = "home",
  triggerBtn = document.getElementById("portable-menu-btn"),
  actions = {},
} = {}) {
  if (!triggerBtn) return { open: () => {}, close: () => {}, syncState: () => {} };

  let backdrop = document.getElementById("portable-menu-backdrop");
  if (!backdrop) {
    backdrop = document.createElement("div");
    backdrop.id = "portable-menu-backdrop";
    backdrop.className = "pm-backdrop";
    backdrop.hidden = true;
    document.body.appendChild(backdrop);
  }

  let panel = document.getElementById("portable-menu-panel");
  if (!panel) {
    panel = document.createElement("div");
    panel.id = "portable-menu-panel";
    panel.className = "pm-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-labelledby", "pm-menu-title");
    panel.hidden = true;
    document.body.appendChild(panel);
  }

  triggerBtn.setAttribute("aria-expanded", "false");
  triggerBtn.setAttribute("aria-controls", "portable-menu-panel");

  const homeSectionsHtml = `
    <button type="button" class="pm-search-trigger" data-pm-action="search">
      <span aria-hidden="true">&#128269;</span>
      <span>Search CS concepts, formulas &amp; pages&hellip;</span>
      <span class="pm-kbd">Ctrl+K</span>
    </button>

    <div class="pm-group" style="--pm-stagger: 0">
      <div class="pm-group-label">Navigate</div>
      <a class="pm-item" href="#issues" data-pm-link>
        <span class="pm-item-main"><strong>Issues Shelf</strong><small>Browse all weekly CS comics</small></span>
        <span class="pm-kbd">&#8595;</span>
      </a>
      <a class="pm-item" href="reader.html" data-pm-link>
        <span class="pm-item-main"><strong>Student PDF Studio</strong><small>Comic viewer, audio &amp; quiz</small></span>
        <span class="pm-kbd">&#8594;</span>
      </a>
      <a class="pm-item" href="#feedback" data-pm-link>
        <span class="pm-item-main"><strong>Feedback &amp; Topic Requests</strong><small>Vote on next week's CS issue</small></span>
        <span class="pm-kbd">&#9993;</span>
      </a>
    </div>

    <div class="pm-group" style="--pm-stagger: 1">
      <div class="pm-group-label">Quick Tools</div>
      <button type="button" class="pm-item" data-pm-action="vault">
        <span class="pm-item-main"><strong>Portable Encrypted Vault</strong><small>Lock, move &amp; manage offline storage</small></span>
        <span class="pm-kbd">AES</span>
      </button>
      <button type="button" class="pm-item" id="pm-theme-row-btn" data-pm-action="cycle-theme">
        <span class="pm-item-main"><strong>Theme Mode</strong><small>Switch Light, Dark, Sepia or High Contrast</small></span>
        <span id="pm-theme-row-badge" class="pm-badge">Light</span>
      </button>
      <button type="button" class="pm-item" data-pm-action="a11y">
        <span class="pm-item-main"><strong>Display &amp; A11y Settings</strong><small>Themes, fonts &amp; text size</small></span>
        <span class="pm-kbd">&#9881;</span>
      </button>
      <button type="button" class="pm-item" data-pm-action="notice">
        <span class="pm-item-main"><strong>Site Guide &amp; Notice</strong><small>How browser memory &amp; vault work</small></span>
        <span class="pm-kbd">i</span>
      </button>
      <a class="pm-item" href="reader.html?mode=local" data-pm-link>
        <span class="pm-item-main"><strong>Preview Local PDF</strong><small>100% private in-browser reader</small></span>
        <span class="pm-kbd">PDF</span>
      </a>
      <a class="pm-item" href="feed.xml" type="application/rss+xml" data-pm-link>
        <span class="pm-item-main"><strong>RSS Feed</strong><small>Subscribe to weekly issues</small></span>
        <span class="pm-kbd">RSS</span>
      </a>
    </div>
  `;

  const readerSectionsHtml = `
    <button type="button" class="pm-search-trigger" data-pm-action="search">
      <span aria-hidden="true">&#128269;</span>
      <span>Search CS concepts &amp; jump to page&hellip;</span>
      <span class="pm-kbd">Ctrl+K</span>
    </button>

    <div class="pm-group" style="--pm-stagger: 0">
      <div class="pm-group-label">Issue Actions</div>
      <button type="button" class="pm-item" id="pm-save-offline-btn" data-pm-action="toggle-offline" aria-pressed="false">
        <span class="pm-item-main">
          <strong id="pm-offline-title">Save Offline</strong>
          <small id="pm-offline-sub">Keep this comic ready without internet</small>
        </span>
        <span id="pm-offline-badge" class="pm-badge">Save</span>
      </button>
      <a class="pm-item" id="pm-download-pdf-link" href="#" download hidden data-pm-link>
        <span class="pm-item-main"><strong>Download PDF</strong><small>Save optimized comic file</small></span>
        <span class="pm-kbd">&#11015;</span>
      </a>
      <button type="button" class="pm-item" data-pm-action="open-local">
        <span class="pm-item-main"><strong>Open Local PDF</strong><small>Preview any PDF from your device</small></span>
        <span class="pm-kbd">PDF</span>
      </button>
      <button type="button" class="pm-item" data-pm-action="share">
        <span class="pm-item-main"><strong>Share Page Link</strong><small>Copy deep link to current page</small></span>
        <span class="pm-kbd">&#128279;</span>
      </button>
    </div>

    <div class="pm-group" style="--pm-stagger: 1">
      <div class="pm-group-label">Reading Tools</div>
      <button type="button" class="pm-item" data-pm-action="find-pdf">
        <span class="pm-item-main"><strong>Find in PDF</strong><small>Highlight exact text or comic transcripts</small></span>
        <span class="pm-kbd">Ctrl+F</span>
      </button>
      <button type="button" class="pm-item" id="pm-inspect-btn" data-pm-action="inspect">
        <span class="pm-item-main">
          <strong>Inspect PDF (Forensics &amp; Links)</strong>
          <small>Security, SHA-256, spoofed URLs, hidden text &amp; layers</small>
        </span>
        <span id="pm-inspect-badge" class="pm-kbd">I</span>
      </button>
      <button type="button" class="pm-item" id="pm-ruler-btn" data-pm-action="ruler" aria-pressed="false">
        <span class="pm-item-main"><strong>Reading Spotlight Ruler</strong><small>Highlight current panels for focus</small></span>
        <span class="pm-kbd">R</span>
      </button>
      <button type="button" class="pm-item" data-pm-action="zen">
        <span class="pm-item-main"><strong>Focus / Zen Mode</strong><small>Hide toolbars for pure reading</small></span>
        <span class="pm-kbd">Z</span>
      </button>
      <button type="button" class="pm-item" data-pm-action="rotate">
        <span class="pm-item-main"><strong>Rotate 90&deg;</strong><small>Turn page orientation</small></span>
        <span class="pm-kbd">&#8635;</span>
      </button>
      <button type="button" class="pm-item" data-pm-action="fullscreen">
        <span class="pm-item-main"><strong>Fullscreen</strong><small>Expand studio to full screen</small></span>
        <span class="pm-kbd">F</span>
      </button>
      <button type="button" class="pm-item" data-pm-action="shortcuts">
        <span class="pm-item-main"><strong>Keyboard Shortcuts</strong><small>View all studio hotkeys</small></span>
        <span class="pm-kbd">?</span>
      </button>
    </div>

    <div class="pm-group" style="--pm-stagger: 2">
      <div class="pm-group-label">Study &amp; Community</div>
      <button type="button" class="pm-item" data-pm-action="a11y">
        <span class="pm-item-main"><strong>Display &amp; A11y Settings</strong><small>Themes, PDF filters, fonts &amp; text size</small></span>
        <span class="pm-kbd">A</span>
      </button>
      <button type="button" class="pm-item" data-pm-action="discuss">
        <span class="pm-item-main"><strong>Issue Discussion</strong><small>Student Q&amp;A via GitHub Discussions</small></span>
        <span class="pm-kbd">GitHub</span>
      </button>
      <button type="button" class="pm-item" data-pm-action="vault">
        <span class="pm-item-main"><strong>Portable Encrypted Vault</strong><small>Move notes &amp; manage offline storage</small></span>
        <span class="pm-kbd">AES</span>
      </button>
      <button type="button" class="pm-item" data-pm-action="notice">
        <span class="pm-item-main"><strong>Site Guide &amp; Notice</strong><small>Quick browser memory briefing</small></span>
        <span class="pm-kbd">i</span>
      </button>
      <a class="pm-item" href="index.html#feedback" data-pm-link>
        <span class="pm-item-main"><strong>Send Feedback</strong><small>Suggest fixes or next week's comic</small></span>
        <span class="pm-kbd">&#9993;</span>
      </a>
    </div>
  `;

  panel.innerHTML = `
    <div class="pm-header">
      <div class="pm-brand-row">
        <div class="pm-emblem" aria-hidden="true">
          <img src="assets/cast/nima.webp" alt="" width="30" height="30" />
          <img src="assets/cast/gimi-v2.webp" alt="" width="30" height="30" />
        </div>
        <div style="min-width: 0">
          <h2 id="pm-menu-title" class="pm-title">Studio Menu</h2>
          <span id="pm-net-pill" class="pm-net-pill" data-online="true">Online</span>
        </div>
      </div>
      <div class="pm-header-controls">
        <button type="button" id="pm-theme-btn" class="btn btn-comic-gold btn-sm" aria-label="Switch color theme">
          Theme: Light
        </button>
        <button type="button" id="pm-close-btn" class="btn btn-subtle btn-sm btn-icon" aria-label="Close menu">
          &#10005;
        </button>
      </div>
    </div>
    <div class="pm-body">
      ${page === "reader" ? readerSectionsHtml : homeSectionsHtml}
    </div>
  `;

  const closeBtn = panel.querySelector("#pm-close-btn");
  const themeBtn = panel.querySelector("#pm-theme-btn");
  const themeRowBadge = panel.querySelector("#pm-theme-row-badge");
  const netPill = panel.querySelector("#pm-net-pill");
  const offlineBtn = panel.querySelector("#pm-save-offline-btn");
  const offlineTitle = panel.querySelector("#pm-offline-title");
  const offlineSub = panel.querySelector("#pm-offline-sub");
  const offlineBadge = panel.querySelector("#pm-offline-badge");
  const downloadLink = panel.querySelector("#pm-download-pdf-link");
  const rulerBtn = panel.querySelector("#pm-ruler-btn");
  const inspectBadge = panel.querySelector("#pm-inspect-badge");

  let isOpen = false;
  let closeTimer = null;

  function syncThemeChip(prefs = loadPrefs()) {
    const label = THEME_SHORT[prefs.theme] || "Light";
    if (themeBtn) {
      themeBtn.textContent = `Theme: ${label}`;
      themeBtn.setAttribute("aria-label", `Theme: ${label}. Click to cycle theme.`);
    }
    if (themeRowBadge) {
      themeRowBadge.textContent = label;
    }
  }

  function syncOnlinePill() {
    if (!netPill) return;
    const online = navigator.onLine !== false;
    netPill.setAttribute("data-online", String(online));
    netPill.textContent = online ? "Online & ready" : "Offline mode";
  }

  function syncState({ offlineSaved, hasIssue, downloadUrl, rulerActive, inspectBadgeText } = {}) {
    syncThemeChip();
    syncOnlinePill();

    if (inspectBadge && typeof inspectBadgeText === "string") {
      inspectBadge.textContent = inspectBadgeText || "I";
    }

    if (offlineBtn && typeof hasIssue === "boolean") {
      offlineBtn.hidden = !hasIssue;
    }
    if (offlineBtn && typeof offlineSaved === "boolean") {
      offlineBtn.setAttribute("aria-pressed", String(offlineSaved));
      if (offlineTitle) offlineTitle.textContent = offlineSaved ? "Saved Offline ✓" : "Save Offline";
      if (offlineSub) {
        offlineSub.textContent = offlineSaved
          ? "Tap to remove offline copy & free storage"
          : "Keep this comic ready without internet";
      }
      if (offlineBadge) {
        offlineBadge.textContent = offlineSaved ? "Unsave" : "Save";
        offlineBadge.setAttribute("data-saved", String(offlineSaved));
      }
    }
    if (downloadLink && typeof downloadUrl === "string") {
      if (downloadUrl) {
        downloadLink.href = downloadUrl;
        downloadLink.hidden = false;
      } else {
        downloadLink.hidden = true;
      }
    }
    if (rulerBtn && typeof rulerActive === "boolean") {
      rulerBtn.setAttribute("aria-pressed", String(rulerActive));
    }
  }

  function positionPanel() {
    const isMobileSheet = window.innerWidth <= 680 || window.innerHeight <= 460;
    panel.setAttribute("data-sheet", isMobileSheet ? "mobile" : "popover");
    if (isMobileSheet) {
      panel.style.top = "";
      panel.style.right = "";
      panel.style.left = "";
      return;
    }
    const rect = triggerBtn.getBoundingClientRect();
    const top = Math.min(window.innerHeight - 160, Math.max(10, Math.round(rect.bottom + 8)));
    const right = Math.max(12, Math.round(window.innerWidth - rect.right));
    panel.style.top = `${top}px`;
    panel.style.right = `${right}px`;
    panel.style.left = "auto";
  }

  function getFocusableItems() {
    return Array.from(
      panel.querySelectorAll('a[href]:not([hidden]), button:not([disabled]):not([hidden])')
    );
  }

  function open() {
    if (isOpen) return;
    window.clearTimeout(closeTimer);
    isOpen = true;
    syncThemeChip();
    syncOnlinePill();
    positionPanel();

    backdrop.hidden = false;
    panel.hidden = false;
    triggerBtn.setAttribute("aria-expanded", "true");

    requestAnimationFrame(() => {
      backdrop.setAttribute("data-open", "true");
      panel.setAttribute("data-open", "true");
    });

    const first = panel.querySelector(".pm-body button:not([hidden]):not([disabled]), .pm-body a:not([hidden])") || themeBtn;
    first?.focus({ preventScroll: true });
    announce("Opened Studio Menu.");
  }

  function close({ restoreFocus = true } = {}) {
    if (!isOpen) return;
    isOpen = false;
    triggerBtn.setAttribute("aria-expanded", "false");
    backdrop.setAttribute("data-open", "false");
    panel.setAttribute("data-open", "false");

    const reduce =
      document.documentElement.getAttribute("data-reduce-motion") === "true" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const finalize = () => {
      if (!isOpen) {
        backdrop.hidden = true;
        panel.hidden = true;
      }
    };
    if (reduce) finalize();
    else closeTimer = window.setTimeout(finalize, 170);

    if (restoreFocus) {
      triggerBtn.focus({ preventScroll: true });
    }
  }

  triggerBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (isOpen) close();
    else open();
  });

  closeBtn?.addEventListener("click", () => close());
  backdrop.addEventListener("click", () => close());

  function cycleTheme() {
    const curr = loadPrefs();
    const nextTheme = THEME_ORDER[(THEME_ORDER.indexOf(curr.theme) + 1) % THEME_ORDER.length];
    savePrefs({ theme: nextTheme });
    announce(`Switched theme to ${nextTheme.replace("-", " ")}.`);
  }

  themeBtn?.addEventListener("click", cycleTheme);

  panel.addEventListener("click", async (e) => {
    const link = e.target.closest("[data-pm-link]");
    if (link) {
      close({ restoreFocus: false });
      return;
    }

    const btn = e.target.closest("button[data-pm-action]");
    if (!btn) return;
    const actionName = btn.getAttribute("data-pm-action");
    const opensModal = ["search", "vault", "a11y", "notice", "discuss", "shortcuts"].includes(actionName);

    if (actionName === "cycle-theme") {
      cycleTheme();
      return;
    }

    if (actionName === "toggle-offline") {
      btn.disabled = true;
      try {
        await actions["toggle-offline"]?.();
      } finally {
        btn.disabled = false;
      }
      return;
    }

    close({ restoreFocus: !opensModal });
    if (typeof actions[actionName] === "function") {
      actions[actionName](triggerBtn);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (!isOpen) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }
    if (e.key === "Tab") {
      const items = getFocusableItems();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  window.addEventListener("resize", () => {
    if (!isOpen) return;
    if (getComputedStyle(triggerBtn).display === "none") {
      close({ restoreFocus: false });
      return;
    }
    positionPanel();
  });
  window.addEventListener("sc:prefs-changed", (e) => syncThemeChip(e?.detail));
  window.addEventListener("online", syncOnlinePill);
  window.addEventListener("offline", syncOnlinePill);

  syncState();
  return { open, close, syncState, isOpen: () => isOpen };
}
