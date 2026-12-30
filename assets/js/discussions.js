/* ==========================================================================
   SC-StoryTimes — Zero-Backend Giscus GitHub Discussions Integration
   Lazy-loads per-issue Discussions, syncs live with all 4 WCAG themes,
   and degrades gracefully offline or before repo/category IDs are configured.
   ========================================================================== */

import { loadPrefs } from "./prefs.js";

/**
 * Configure repoId & categoryId from https://giscus.app/ once GitHub Discussions
 * is enabled on NimnaOfficial/SC-StoryTimes. When empty or offline, renders a
 * clean fallback card with zero console errors.
 */
export const GISCUS_CONFIG = {
  repo: "NimnaOfficial/SC-StoryTimes",
  repoId: "",
  category: "General",
  categoryId: "",
  mapping: "specific",
  reactionsEnabled: "1",
  emitMetadata: "0",
  inputPosition: "top",
  lang: "en",
};

const DISCUSSIONS_URL = `https://github.com/${GISCUS_CONFIG.repo}/discussions`;

function mapSiteThemeToGiscus(siteTheme) {
  switch (siteTheme) {
    case "dark":
      return "dark_dimmed";
    case "high-contrast":
      return "dark_high_contrast";
    case "sepia":
    case "light":
    default:
      return "light";
  }
}

export function createDiscussionsController({ detailsEl, mountEl }) {
  let currentSlug = "";
  let mountedSlug = "";

  function isConfigured() {
    return Boolean(GISCUS_CONFIG.repoId && GISCUS_CONFIG.categoryId);
  }

  function renderFallback({ offline = false } = {}) {
    if (!mountEl) return;
    mountedSlug = "";
    const msg = offline
      ? "Offline mode — reconnect to view & post GitHub Discussions for this issue."
      : "Ask exam questions, share study tips, or vote on upcoming CS comics directly in GitHub Discussions (zero trackers, free GitHub account).";
    mountEl.innerHTML = `
      <div class="discussion-fallback">
        <p style="margin: 0 0 10px; font-size: 0.86rem; color: var(--ink-muted)">${msg}</p>
        ${
          offline
            ? `<span class="vault-strength-pill" data-level="empty">Offline mode active</span>`
            : `<a class="btn btn-subtle btn-sm" href="${DISCUSSIONS_URL}" target="_blank" rel="noopener noreferrer">
                Open GitHub Discussions &#8599;
              </a>`
        }
      </div>
    `;
  }

  function syncTheme(siteTheme) {
    const iframe = mountEl?.querySelector("iframe.giscus-frame");
    if (!iframe || !iframe.contentWindow) return;
    iframe.contentWindow.postMessage(
      { giscus: { setConfig: { theme: mapSiteThemeToGiscus(siteTheme) } } },
      "https://giscus.app"
    );
  }

  function mountIfOpen() {
    if (!mountEl || !detailsEl) return;
    if (!detailsEl.open) return;

    if (navigator.onLine === false) {
      renderFallback({ offline: true });
      return;
    }

    if (!isConfigured() || !currentSlug) {
      renderFallback({ offline: false });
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
    script.onerror = () => renderFallback({ offline: navigator.onLine === false });
    mountEl.appendChild(script);
    mountedSlug = currentSlug;
  }

  detailsEl?.addEventListener("toggle", () => {
    if (detailsEl.open) mountIfOpen();
  });

  window.addEventListener("sc:prefs-changed", (e) => {
    if (e?.detail?.theme) syncTheme(e.detail.theme);
  });

  window.addEventListener("offline", () => {
    if (detailsEl?.open) renderFallback({ offline: true });
  });

  window.addEventListener("online", () => {
    if (detailsEl?.open) mountIfOpen();
  });

  return {
    setStorySlug(slug) {
      currentSlug = slug || "";
      mountedSlug = "";
      if (detailsEl?.open) mountIfOpen();
      else renderFallback({ offline: navigator.onLine === false });
    },
  };
}
