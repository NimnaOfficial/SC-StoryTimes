/* ==========================================================================
   SC-StoryTimes — Comic-Zine Welcome & Browser Memory Notice (#welcome-notice-dialog)
   Auto-opens on fresh browser session OR page reload/hard-reload unless
   permanently dismissed on this browser via localStorage.
   ========================================================================== */

import { announce } from "./prefs.js";
import { isWelcomeDismissed, setWelcomeDismissed } from "./memory.js";

const SESSION_FLAG_KEY = "sc_storytimes_notice_session_v1";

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

function shouldAutoOpenNotice() {
  if (isWelcomeDismissed()) return false;
  let isNewSession = true;
  try {
    isNewSession = !sessionStorage.getItem(SESSION_FLAG_KEY);
  } catch {
    isNewSession = true;
  }

  let isReload = false;
  try {
    const navEntries = performance.getEntriesByType?.("navigation");
    const navType = navEntries && navEntries[0] ? navEntries[0].type : "";
    isReload = navType === "reload" || performance?.navigation?.type === 1;
  } catch {
    isReload = false;
  }

  return isNewSession || isReload;
}

function markNoticeSeenInSession() {
  try {
    sessionStorage.setItem(SESSION_FLAG_KEY, "1");
  } catch {}
}

export function initWelcomeNotice({
  page = "home",
  onOpenVault = null,
  onOpenA11y = null,
} = {}) {
  let dialog = document.getElementById("welcome-notice-dialog");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "welcome-notice-dialog";
    dialog.className = "a11y-dialog notice-dialog";
    dialog.setAttribute("closedby", "any");
    dialog.setAttribute("aria-labelledby", "welcome-notice-title");
    dialog.innerHTML = `
      <div class="dialog-header notice-dialog-header">
        <div class="notice-title-wrap">
          <div class="notice-emblem" aria-hidden="true">
            <img src="assets/cast/nima.webp" alt="" width="40" height="40" />
            <img src="assets/cast/gimi-v2.webp" alt="" width="40" height="40" />
          </div>
          <div>
            <span class="comic-stamp" style="margin-bottom: 4px; font-size: 0.78rem">READER BRIEFING</span>
            <h2 id="welcome-notice-title">Welcome to SC-StoryTimes Studio!</h2>
          </div>
        </div>
        <button type="button" id="close-welcome-btn" class="btn btn-subtle btn-icon" aria-label="Close welcome notice">
          &#10005;
        </button>
      </div>

      <div class="dialog-body notice-body">
        <div id="notice-muted-bar" class="notice-muted-bar" hidden>
          <span>Auto-show muted on this browser</span>
          <button type="button" id="notice-reenable-btn" class="btn btn-subtle btn-sm">
            Re-enable on startup
          </button>
        </div>

        <p class="notice-intro">
          Hey! <strong>Nima &amp; Gimi</strong> here—4 quick things so you get the best zero-login Computer Science study experience:
        </p>

        <div class="notice-cards-grid">
          <article class="notice-card">
            <h3>1. Private Browser Memory</h3>
            <p>
              Your reading page, bookmarks, per-page notes, quiz scores, and theme settings auto-save right inside this browser—no account needed. Data only clears if you wipe browser site data or uninstall the browser.
            </p>
          </article>

          <article class="notice-card">
            <h3>2. Portable Encrypted Vault (Custom Key)</h3>
            <p>
              Switching phones, laptops, or browsers? Encrypt &amp; move your full study memory with your own hidden secret key (AES-256-GCM).
            </p>
            <div class="notice-card-actions">
              <button type="button" id="notice-open-vault-btn" class="btn btn-comic-gold btn-sm">
                Open Portable Vault
              </button>
            </div>
          </article>

          <article class="notice-card">
            <h3>3. Offline Reading + Unsave Anytime</h3>
            <p>
              Save any weekly CS manga for 100% offline study on the bus or in class—and tap <strong>Unsave</strong> anytime to free device storage.
            </p>
            <div class="notice-card-actions">
              ${
                page === "home"
                  ? `<a id="notice-open-studio-btn" class="btn btn-primary btn-sm" href="reader.html">Open PDF Studio</a>`
                  : `<button type="button" id="notice-open-studio-btn" class="btn btn-primary btn-sm">Jump into PDF Studio</button>`
              }
            </div>
          </article>

          <article class="notice-card">
            <h3>4. Accessibility &amp; Study Tools</h3>
            <p>
              4 WCAG themes, Dyslexia/Hyperlegible fonts, 8 color-vision PDF filters, Emotional Voice Studio, Active Recall blur cards, and unique randomized quizzes.
            </p>
            <div class="notice-card-actions">
              <button type="button" id="notice-open-a11y-btn" class="btn btn-subtle btn-sm">
                Display &amp; A11y Settings
              </button>
              <a id="notice-feedback-link" class="btn btn-subtle btn-sm" href="${page === "home" ? "#feedback" : "index.html#feedback"}">
                Send Feedback / Request Topic
              </a>
            </div>
          </article>
        </div>

        <label class="toggle-row notice-dismiss-row" for="notice-dont-show-checkbox">
          <span>
            <strong>Don't show this notice again on this browser</strong><br />
            <small>You can always reopen it anytime from "Site Guide &amp; Notice" in the footer.</small>
          </span>
          <input id="notice-dont-show-checkbox" type="checkbox" />
        </label>
      </div>

      <div class="dialog-footer notice-footer">
        <button type="button" id="notice-dont-show-btn" class="btn btn-subtle btn-sm">
          Don't show again
        </button>
        <button type="button" id="notice-got-it-btn" class="btn btn-primary">
          Got it, let's dive in!
        </button>
      </div>
    `;
    document.body.appendChild(dialog);
  }

  attachSafariBackdropDismiss(dialog);

  const closeBtn = dialog.querySelector("#close-welcome-btn");
  const gotItBtn = dialog.querySelector("#notice-got-it-btn");
  const dontShowBtn = dialog.querySelector("#notice-dont-show-btn");
  const dontShowCheckbox = dialog.querySelector("#notice-dont-show-checkbox");
  const mutedBar = dialog.querySelector("#notice-muted-bar");
  const reenableBtn = dialog.querySelector("#notice-reenable-btn");
  const openVaultBtn = dialog.querySelector("#notice-open-vault-btn");
  const openStudioBtn = dialog.querySelector("#notice-open-studio-btn");
  const openA11yBtn = dialog.querySelector("#notice-open-a11y-btn");
  const feedbackLink = dialog.querySelector("#notice-feedback-link");

  let triggerEl = null;

  function syncMutedStateUI() {
    const muted = isWelcomeDismissed();
    dontShowCheckbox.checked = muted;
    if (mutedBar) mutedBar.hidden = !muted;
  }

  function closeNotice({ persistDismiss = false, restoreFocus = true } = {}) {
    markNoticeSeenInSession();
    if (persistDismiss || dontShowCheckbox.checked) {
      setWelcomeDismissed(true);
      announce("Welcome notice muted for this browser. You can reopen it anytime from the footer.");
    }
    if (dialog.open) dialog.close();
    if (!restoreFocus) triggerEl = null;
  }

  dialog.addEventListener("close", () => {
    markNoticeSeenInSession();
    if (dontShowCheckbox.checked && !isWelcomeDismissed()) {
      setWelcomeDismissed(true);
    }
    triggerEl?.focus?.();
    triggerEl = null;
  });

  reenableBtn?.addEventListener("click", () => {
    setWelcomeDismissed(false);
    syncMutedStateUI();
    announce("Welcome notice re-enabled for future sessions and reloads.");
  });

  closeBtn.addEventListener("click", () => closeNotice());
  gotItBtn.addEventListener("click", () => closeNotice());
  dontShowBtn.addEventListener("click", () => closeNotice({ persistDismiss: true }));

  openVaultBtn.addEventListener("click", () => {
    closeNotice({ restoreFocus: false });
    onOpenVault?.(document.activeElement, "export");
  });

  openA11yBtn.addEventListener("click", () => {
    closeNotice({ restoreFocus: false });
    onOpenA11y?.(document.activeElement);
  });

  if (openStudioBtn && openStudioBtn.tagName === "BUTTON") {
    openStudioBtn.addEventListener("click", () => {
      closeNotice({ restoreFocus: false });
      document.getElementById("pdf-stage")?.focus?.();
    });
  } else if (openStudioBtn) {
    openStudioBtn.addEventListener("click", () => {
      markNoticeSeenInSession();
      if (dontShowCheckbox.checked) setWelcomeDismissed(true);
    });
  }

  feedbackLink.addEventListener("click", () => {
    closeNotice({ restoreFocus: false });
  });

  function openModal(trigger) {
    triggerEl = trigger || document.activeElement;
    syncMutedStateUI();
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    const body = dialog.querySelector(".dialog-body");
    if (body) body.scrollTop = 0;
    dialog.scrollTop = 0;
    gotItBtn.focus({ preventScroll: true });
  }

  // Auto-open on fresh session or reload unless permanently dismissed
  if (shouldAutoOpenNotice()) {
    window.requestAnimationFrame(() => {
      if (!document.querySelector("dialog[open]")) {
        openModal(null);
      }
    });
  }

  return { openModal };
}
