/* ==========================================================================
   SC-StoryTimes — Zero-Backend Giscus GitHub Discussions Modal (#discuss-dialog)
   Mounts inside a dedicated accessible <dialog closedby="any"> so discussions
   enjoy wide reading width (min(92vw, 720px)) without crowding Study Studio tabs.
   Syncs live with all 4 WCAG themes and degrades cleanly offline/pre-config/local.
   ========================================================================== */

import { announce, loadPrefs } from "./prefs.js";

/**
 * Configure repoId & categoryId from https://giscus.app/ once GitHub Discussions
 * is enabled on NimnaOfficial/SC-StoryTimes. When empty or offline, renders a
 * clean comic-styled fallback card with zero console errors.
 */
export const GISCUS_CONFIG = {
  repo: "NimnaOfficial/SC-StoryTimes",
  repoId: "",
  category: "Issue Discussions",
  categoryId: "",
  mapping: "specific",
  reactionsEnabled: "1",
  emitMetadata: "0",
  inputPosition: "top",
  lang: "en",
};

const DISCUSSIONS_URL = `https://github.com/${GISCUS_CONFIG.repo}/discussions`;

export function mapSiteThemeToGiscus(siteTheme) {
  switch (siteTheme) {
    case "dark":
      return "dark_dimmed";
    case "sepia":
      return "noborder_light";
    case "high-contrast":
      return "dark_high_contrast";
    case "light":
    default:
      return "light";
  }
}

function attachSafariBackdropDismiss(dialog) {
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

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function createDiscussionsController() {
  let dialog = document.getElementById("discuss-dialog");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "discuss-dialog";
    dialog.className = "a11y-dialog discuss-dialog";
    dialog.setAttribute("closedby", "any");
    dialog.setAttribute("aria-labelledby", "discuss-dialog-title");
    dialog.innerHTML = `
      <div class="dialog-header">
        <div>
          <span class="comic-stamp" style="margin-bottom: 4px; font-size: 0.78rem">GITHUB DISCUSSIONS</span>
          <h2 id="discuss-dialog-title">Issue Discussion</h2>
        </div>
        <button type="button" id="close-discuss-btn" class="btn btn-subtle btn-sm btn-icon" aria-label="Close issue discussion">
          &#10005;
        </button>
      </div>
      <div class="dialog-body">
        <p id="discuss-issue-subtitle" class="field-hint" style="margin: 0"></p>
        <div id="giscus-mount" class="discuss-mount"></div>
      </div>
      <div class="dialog-footer">
        <span class="field-hint">Zero trackers &bull; Powered by GitHub Discussions</span>
        <button type="button" id="discuss-done-btn" class="btn btn-primary btn-sm">Done</button>
      </div>
    `;
    document.body.appendChild(dialog);
  }

  attachSafariBackdropDismiss(dialog);

  const closeBtn = dialog.querySelector("#close-discuss-btn");
  const doneBtn = dialog.querySelector("#discuss-done-btn");
  const subtitleEl = dialog.querySelector("#discuss-issue-subtitle");
  const mountEl = dialog.querySelector("#giscus-mount");

  let currentSlug = "";
  let currentTitle = "";
  let mountedSlug = "";
  let triggerEl = null;

  function isConfigured() {
    return Boolean(GISCUS_CONFIG.repoId && GISCUS_CONFIG.categoryId);
  }

  function renderStateCard({ mode = "unconfigured" } = {}) {
    if (!mountEl) return;
    mountedSlug = "";

    if (mode === "local") {
      mountEl.innerHTML = `
        <div class="discussion-fallback-card" data-discuss-state="local">
          <h3>Local PDF Preview</h3>
          <p>Discussions are available for published SC-StoryTimes issues. Open any weekly comic from the library to join student Q&amp;A and share exam tips.</p>
          <div class="discuss-fallback-actions">
            <a class="btn btn-primary btn-sm" href="./">Browse Published Issues</a>
            <a class="btn btn-subtle btn-sm" href="index.html#feedback">Send Feedback</a>
          </div>
        </div>
      `;
      return;
    }

    if (mode === "offline") {
      mountEl.innerHTML = `
        <div class="discussion-fallback-card" data-discuss-state="offline">
          <span class="vault-strength-pill" data-level="empty">Offline mode</span>
          <h3>Offline Mode Active</h3>
          <p>Offline mode active — reconnect to view &amp; post GitHub Discussions for this issue. Your personal notes, bookmarks, and quiz keep working offline!</p>
        </div>
      `;
      return;
    }

    mountEl.innerHTML = `
      <div class="discussion-fallback-card" data-discuss-state="unconfigured">
        <span class="vault-strength-pill" data-level="good">Powered by GitHub Discussions</span>
        <h3>Join the Student Discussion</h3>
        <p>
          Issue discussions are powered by zero-backend <strong>GitHub Discussions</strong> (Giscus). Ask CS exam questions, share memory tricks, or vote on upcoming weekly comic modules directly on GitHub—or send quick anonymous feedback below.
        </p>
        <div class="discuss-fallback-actions">
          <a class="btn btn-primary btn-sm" href="${DISCUSSIONS_URL}" target="_blank" rel="noopener noreferrer">
            Open GitHub Discussions &#8599;
          </a>
          <a class="btn btn-comic-gold btn-sm" href="index.html#feedback">
            Send Feedback / Request Topic
          </a>
        </div>
      </div>
    `;
  }

  function syncTheme(siteTheme) {
    const mapped = mapSiteThemeToGiscus(siteTheme);
    mountEl?.setAttribute("data-giscus-theme", mapped);
    const iframe = mountEl?.querySelector("iframe.giscus-frame");
    if (!iframe || !iframe.contentWindow) return;
    try {
      iframe.contentWindow.postMessage(
        { giscus: { setConfig: { theme: mapped } } },
        "https://giscus.app"
      );
    } catch {}
  }

  function renderDialogContent() {
    if (!mountEl) return;
    syncTheme(loadPrefs().theme);

    if (subtitleEl) {
      subtitleEl.textContent = currentSlug
        ? `Topic thread: ${currentTitle || currentSlug} (${currentSlug})`
        : "Viewing a local PDF file (not linked to a published issue thread).";
    }

    if (!currentSlug) {
      renderStateCard({ mode: "local" });
      return;
    }

    if (navigator.onLine === false) {
      renderStateCard({ mode: "offline" });
      return;
    }

    if (!isConfigured()) {
      renderStateCard({ mode: "unconfigured" });
      return;
    }

    if (mountedSlug === currentSlug && mountEl.querySelector("script, iframe.giscus-frame")) {
      syncTheme(loadPrefs().theme);
      return;
    }

    mountEl.replaceChildren();
    const script = document.createElement("script");
    script.src = "https://giscus.app/client.js";
    script.async = true;
    script.crossOrigin = "anonymous";
    script.setAttribute("data-repo", GISCUS_CONFIG.repo);
    script.setAttribute("data-repo-id", GISCUS_CONFIG.repoId);
    script.setAttribute("data-category", GISCUS_CONFIG.category);
    script.setAttribute("data-category-id", GISCUS_CONFIG.categoryId);
    script.setAttribute("data-mapping", GISCUS_CONFIG.mapping);
    script.setAttribute("data-term", currentSlug);
    script.setAttribute("data-strict", "0");
    script.setAttribute("data-reactions-enabled", GISCUS_CONFIG.reactionsEnabled);
    script.setAttribute("data-emit-metadata", GISCUS_CONFIG.emitMetadata);
    script.setAttribute("data-input-position", GISCUS_CONFIG.inputPosition);
    script.setAttribute("data-theme", mapSiteThemeToGiscus(loadPrefs().theme));
    script.setAttribute("data-lang", GISCUS_CONFIG.lang);
    script.setAttribute("data-loading", "lazy");
    script.onerror = () =>
      renderStateCard({ mode: navigator.onLine === false ? "offline" : "unconfigured" });
    mountEl.appendChild(script);
    mountedSlug = currentSlug;
  }

  function openModal(trigger) {
    triggerEl = trigger || document.activeElement;
    renderDialogContent();
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    const body = dialog.querySelector(".dialog-body");
    if (body) body.scrollTop = 0;
    dialog.scrollTop = 0;
    closeBtn?.focus({ preventScroll: true });
    announce(
      currentSlug
        ? `Opened issue discussion for ${escapeHtml(currentTitle || currentSlug)}.`
        : "Opened issue discussion."
    );
  }

  const closeModal = () => {
    if (dialog.open) dialog.close();
  };

  closeBtn?.addEventListener("click", closeModal);
  doneBtn?.addEventListener("click", closeModal);
  dialog.addEventListener("close", () => {
    triggerEl?.focus?.();
    triggerEl = null;
  });

  window.addEventListener("sc:prefs-changed", (e) => {
    if (e?.detail?.theme) syncTheme(e.detail.theme);
  });

  window.addEventListener("offline", () => {
    if (dialog.open) renderDialogContent();
  });

  window.addEventListener("online", () => {
    if (dialog.open) renderDialogContent();
  });

  return {
    openModal,
    closeModal,
    setStory(slug, title = "") {
      currentSlug = slug || "";
      currentTitle = title || "";
      mountedSlug = "";
      if (dialog.open) renderDialogContent();
    },
    setStorySlug(slug) {
      currentSlug = slug || "";
      mountedSlug = "";
      if (dialog.open) renderDialogContent();
    },
  };
}
