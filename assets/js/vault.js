/* ==========================================================================
   SC-StoryTimes — Zero-Knowledge Custom-Key Encrypted Portable Vault
   Uses native Web Crypto API: PBKDF2-SHA256 (310,000 iters) + AES-256-GCM
   with authenticated additionalData ("SC-StoryTimes-Vault-v1").
   Raw custom keys NEVER leave the browser and are NEVER stored anywhere.
   ========================================================================== */

import { announce, attachSafariBackdropDismiss } from "./prefs.js";
import {
  exportMemorySnapshot,
  getMemoryStats,
  importMemorySnapshot,
} from "./memory.js";
import {
  clearAllOfflineComics,
  getOfflineStorageEstimate,
  listCachedOfflineStories,
  showToast,
  unsaveIssueOffline,
} from "./net.js";

/**
 * Optional Private Cloud Key-Sync Worker endpoint (Cloudflare Worker + KV in sync-worker/).
 * Leave empty ("") for 100% local-only Portable Vault mode.
 */
export const VAULT_SYNC_ENDPOINT = "";

const VAULT_FORMAT = "sc-storytimes-vault";
const VAULT_VERSION = 1;
const PBKDF2_ITERATIONS = 310000;
const VAULT_AAD_LABEL = "SC-StoryTimes-Vault-v1";
const VAULT_CODE_PREFIX = "SCV1.";
const LEGACY_CODE_PREFIX = "SCV1:";
const DECRYPT_ERROR_MSG =
  "Incorrect custom key or corrupted vault file — your current browser memory was NOT changed.";

function bytesToBase64(bytes) {
  let binary = "";
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i += 1) {
    binary += String.fromCharCode(arr[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64) {
  const binary = atob(String(b64 || "").trim());
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function bytesToBase64Url(bytes) {
  return bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(b64url) {
  let b64 = String(b64url || "").trim().replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4 !== 0) b64 += "=";
  return base64ToBytes(b64);
}

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function assertWebCrypto() {
  if (!window.crypto || !window.crypto.subtle) {
    throw new Error("Encrypted Vault requires HTTPS or 127.0.0.1 / localhost in a modern browser.");
  }
}

export function evaluateKeyStrength(key = "") {
  const val = String(key);
  if (!val) return { level: "empty", label: "Enter a secret key (8+ chars)" };
  if (val.length < 6) return { level: "weak", label: "Too Short (min 6 chars)" };
  let score = 0;
  if (val.length >= 8) score += 1;
  if (val.length >= 12) score += 1;
  if (/[a-z]/.test(val) && /[A-Z]/.test(val)) score += 1;
  if (/\d/.test(val)) score += 1;
  if (/[^a-zA-Z0-9]/.test(val)) score += 1;
  if (score <= 1) return { level: "weak", label: "Fair — add numbers/symbols" };
  if (score <= 3) return { level: "good", label: "Good" };
  return { level: "strong", label: "Strong" };
}

/**
 * Derive a non-reversible SHA-256 vault ID for optional private cloud sync.
 * The raw custom key NEVER leaves the browser.
 */
export async function deriveVaultId(customKey) {
  assertWebCrypto();
  const enc = new TextEncoder().encode(`sc-storytimes:vault-id:v1:${customKey}`);
  const hash = await window.crypto.subtle.digest("SHA-256", enc);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function deriveAesKey(customKey, saltBytes, iterations = PBKDF2_ITERATIONS) {
  assertWebCrypto();
  const keyMaterial = await window.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(customKey),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return window.crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: saltBytes,
      iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

/**
 * Encrypt a browser memory snapshot with AES-256-GCM + PBKDF2-SHA256 (310,000 iterations) + AAD.
 */
export async function encryptVault(snapshot, customKey) {
  if (!customKey || String(customKey).length < 6) {
    throw new Error("Please choose a custom secret key with at least 6 characters (8+ recommended).");
  }
  assertWebCrypto();
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const aesKey = await deriveAesKey(customKey, salt, PBKDF2_ITERATIONS);
  const plaintext = new TextEncoder().encode(JSON.stringify(snapshot));
  const additionalData = new TextEncoder().encode(VAULT_AAD_LABEL);
  const cipherBuffer = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData },
    aesKey,
    plaintext
  );

  return {
    format: VAULT_FORMAT,
    version: VAULT_VERSION,
    kdf: "PBKDF2-SHA256",
    iterations: PBKDF2_ITERATIONS,
    cipher: "AES-256-GCM",
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
    exportedAt: new Date().toISOString(),
  };
}

export const encryptVaultPayload = encryptVault;

export function encodeVaultCode(vaultObj) {
  const utf8 = new TextEncoder().encode(JSON.stringify(vaultObj));
  return `${VAULT_CODE_PREFIX}${bytesToBase64Url(utf8)}`;
}

export function decodeVaultCode(rawStr) {
  const trimmed = String(rawStr || "").trim();
  if (trimmed.startsWith(VAULT_CODE_PREFIX)) {
    const jsonBytes = base64UrlToBytes(trimmed.slice(VAULT_CODE_PREFIX.length));
    return JSON.parse(new TextDecoder().decode(jsonBytes));
  }
  if (trimmed.startsWith(LEGACY_CODE_PREFIX)) {
    const jsonBytes = base64ToBytes(trimmed.slice(LEGACY_CODE_PREFIX.length));
    return JSON.parse(new TextDecoder().decode(jsonBytes));
  }
  return JSON.parse(trimmed);
}

export function parseVaultInput(rawInput) {
  if (rawInput && typeof rawInput === "object") return rawInput;
  const trimmed = String(rawInput || "").trim();
  if (!trimmed) throw new Error("Please upload a .enc.json vault file or paste an Encrypted Vault Code.");
  return decodeVaultCode(trimmed);
}

/**
 * Decrypt an encrypted vault envelope using the user's custom secret key.
 */
export async function decryptVault(rawVaultInput, customKey) {
  if (!customKey) {
    throw new Error("Please enter the custom secret key used when this vault was created.");
  }
  assertWebCrypto();

  let vaultObj;
  try {
    vaultObj = parseVaultInput(rawVaultInput);
  } catch {
    throw new Error(DECRYPT_ERROR_MSG);
  }

  if (
    !vaultObj ||
    vaultObj.format !== VAULT_FORMAT ||
    vaultObj.version !== VAULT_VERSION ||
    vaultObj.cipher !== "AES-256-GCM" ||
    !vaultObj.salt ||
    !vaultObj.iv ||
    !vaultObj.ciphertext
  ) {
    throw new Error(DECRYPT_ERROR_MSG);
  }

  try {
    const salt = base64ToBytes(vaultObj.salt);
    const iv = base64ToBytes(vaultObj.iv);
    const ciphertext = base64ToBytes(vaultObj.ciphertext);
    const iterations = Number(vaultObj.iterations) || PBKDF2_ITERATIONS;
    const aesKey = await deriveAesKey(customKey, salt, iterations);
    const additionalData = new TextEncoder().encode(VAULT_AAD_LABEL);

    let plainBuffer;
    try {
      plainBuffer = await window.crypto.subtle.decrypt(
        { name: "AES-GCM", iv, additionalData },
        aesKey,
        ciphertext
      );
    } catch {
      // Backward compatibility for earlier v1 vaults encrypted prior to AAD binding
      plainBuffer = await window.crypto.subtle.decrypt({ name: "AES-GCM", iv }, aesKey, ciphertext);
    }

    const decoded = new TextDecoder().decode(plainBuffer);
    return JSON.parse(decoded);
  } catch {
    throw new Error(DECRYPT_ERROR_MSG);
  }
}

export const decryptVaultPayload = decryptVault;

function wirePasswordToggle(inputEl, toggleBtn) {
  toggleBtn?.addEventListener("click", () => {
    const showing = inputEl.type === "text";
    inputEl.type = showing ? "password" : "text";
    toggleBtn.setAttribute("aria-pressed", String(!showing));
    toggleBtn.textContent = showing ? "Show" : "Hide";
    toggleBtn.setAttribute("aria-label", showing ? "Show secret key" : "Hide secret key");
  });
}

/**
 * Mount & wire the Portable Encrypted Vault + Offline Storage Dialog (#vault-dialog).
 */
export function initVaultDialog({ getStories = () => [], onOfflineChanged = null } = {}) {
  let dialog = document.getElementById("vault-dialog");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "vault-dialog";
    dialog.className = "a11y-dialog vault-dialog";
    dialog.setAttribute("closedby", "any");
    dialog.setAttribute("aria-labelledby", "vault-dialog-title");
    dialog.innerHTML = `
      <div class="dialog-header">
        <div>
          <span class="comic-stamp" style="margin-bottom: 4px; font-size: 0.78rem">ZERO-KNOWLEDGE VAULT</span>
          <h2 id="vault-dialog-title">Portable Memory &amp; Offline Storage</h2>
        </div>
        <button type="button" id="close-vault-btn" class="btn btn-subtle btn-icon" aria-label="Close portable vault">
          &#10005;
        </button>
      </div>

      <div class="dialog-body">
        <!-- Live Browser Memory Summary Strip -->
        <div id="vault-memory-stats" class="vault-stats-grid" aria-label="Current browser memory summary"></div>

        <div class="vault-tabs" role="tablist" aria-label="Vault sections">
          <button type="button" id="vault-tab-export" class="vault-tab" role="tab" aria-selected="true" aria-controls="vault-panel-export">
            Lock &amp; Export
          </button>
          <button type="button" id="vault-tab-import" class="vault-tab" role="tab" aria-selected="false" aria-controls="vault-panel-import">
            Unlock &amp; Restore
          </button>
          <button type="button" id="vault-tab-offline" class="vault-tab" role="tab" aria-selected="false" aria-controls="vault-panel-offline">
            Offline &amp; Sync
          </button>
        </div>

        <div id="vault-status-banner" class="form-banner" hidden role="status" aria-live="polite"></div>

        <!-- TAB 1: Lock & Export Portable Vault -->
        <section id="vault-panel-export" class="vault-panel" role="tabpanel" aria-labelledby="vault-tab-export">
          <div class="vault-key-box">
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap">
              <label for="vault-secret-key" class="field-label" style="margin: 0">Create your custom secret key</label>
              <span id="vault-key-strength" class="vault-strength-pill" data-level="empty">Enter a secret key (8+ chars)</span>
            </div>
            <div class="vault-key-row">
              <input
                id="vault-secret-key"
                type="password"
                class="field-input"
                autocomplete="new-password"
                spellcheck="false"
                placeholder="e.g. NimaGimi#2026!"
              />
              <button type="button" id="vault-toggle-key-btn" class="btn btn-subtle btn-sm" aria-pressed="false" aria-label="Show secret key">
                Show
              </button>
            </div>

            <div class="field-group" style="margin-top: 2px">
              <label for="vault-confirm-key" class="field-label">Confirm custom secret key</label>
              <input
                id="vault-confirm-key"
                type="password"
                class="field-input"
                autocomplete="new-password"
                spellcheck="false"
                placeholder="Re-enter your secret key to confirm"
              />
            </div>

            <p class="vault-warning-banner">
              <strong>Zero-Knowledge Lock:</strong> Your key is NEVER stored anywhere. If you forget it, nobody—not even the site creator—can decrypt your vault.
            </p>
          </div>

          <div class="vault-actions-row">
            <button type="button" id="vault-download-btn" class="btn btn-primary">
              Download Encrypted Vault (.enc.json)
            </button>
            <button type="button" id="vault-copy-code-btn" class="btn btn-comic-gold">
              Copy Encrypted Vault Code
            </button>
          </div>
        </section>

        <!-- TAB 2: Unlock & Restore Vault -->
        <section id="vault-panel-import" class="vault-panel" role="tabpanel" aria-labelledby="vault-tab-import" hidden>
          <div id="vault-dropzone" class="vault-dropzone">
            <label class="field-label" for="vault-file-input">Upload or drop encrypted vault file (<code>.enc.json</code>)</label>
            <input id="vault-file-input" type="file" accept=".json,.enc.json,application/json" class="field-input" />
          </div>

          <div class="field-group">
            <label class="field-label" for="vault-code-input">Or paste Encrypted Vault Code (<code>SCV1...</code>) / JSON</label>
            <textarea
              id="vault-code-input"
              class="field-textarea"
              style="min-height: 82px; font-family: var(--font-mono); font-size: max(0.86rem, 16px)"
              placeholder="Paste SCV1.... code or encrypted vault JSON here..."
              spellcheck="false"
            ></textarea>
          </div>

          <div class="vault-key-box">
            <label for="vault-import-key" class="field-label" style="margin: 0">Enter your custom secret key to unlock</label>
            <div class="vault-key-row">
              <input
                id="vault-import-key"
                type="password"
                class="field-input"
                autocomplete="off"
                spellcheck="false"
                placeholder="Enter exact secret key..."
              />
              <button type="button" id="vault-toggle-import-key-btn" class="btn btn-subtle btn-sm" aria-pressed="false" aria-label="Show unlock key">
                Show
              </button>
            </div>
          </div>

          <fieldset class="pref-group" style="gap: 8px">
            <legend>Restore mode</legend>
            <div class="option-grid">
              <label class="vault-radio-pill">
                <input type="radio" name="vault-restore-mode" value="merge" checked />
                <span>Merge with this browser (Recommended)</span>
              </label>
              <label class="vault-radio-pill">
                <input type="radio" name="vault-restore-mode" value="replace" />
                <span>Replace this browser's data</span>
              </label>
            </div>
          </fieldset>

          <button type="button" id="vault-restore-btn" class="btn btn-primary">
            Unlock &amp; Restore Memory
          </button>
        </section>

        <!-- TAB 3: Offline Storage & Optional Private Cloud Sync -->
        <section id="vault-panel-offline" class="vault-panel" role="tabpanel" aria-labelledby="vault-tab-offline" hidden>
          <div class="vault-offline-header">
            <div>
              <strong style="font-family: var(--font-display)">Saved Offline Comics</strong>
              <p id="vault-storage-meter" class="field-hint" style="margin: 2px 0 0">Checking offline storage…</p>
            </div>
            <button type="button" id="vault-clear-offline-btn" class="btn btn-subtle btn-sm">
              Clear All Offline Comics
            </button>
          </div>

          <div id="vault-offline-list" class="vault-offline-list"></div>

          <div class="vault-cloud-card">
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap">
              <strong style="font-family: var(--font-display)">Optional Private Key-Sync</strong>
              <span id="vault-cloud-badge" class="vault-strength-pill" data-level="empty">Local-only mode</span>
            </div>
            <p id="vault-cloud-desc" class="field-hint" style="margin: 0">
              Sync strictly AES-256-GCM encrypted blobs across devices via your own free Cloudflare Worker KV (see <code>sync-worker/</code>). Zero plaintext or raw keys ever leave this browser.
            </p>
            <div class="vault-key-row">
              <input
                id="vault-cloud-key"
                type="password"
                class="field-input"
                autocomplete="off"
                spellcheck="false"
                placeholder="Secret key for private cloud sync..."
              />
              <button type="button" id="vault-toggle-cloud-key-btn" class="btn btn-subtle btn-sm" aria-pressed="false" aria-label="Show cloud sync key">
                Show
              </button>
            </div>
            <div class="vault-actions-row">
              <button type="button" id="vault-cloud-push-btn" class="btn btn-subtle btn-sm" disabled>
                Sync Encrypted Vault Up
              </button>
              <button type="button" id="vault-cloud-pull-btn" class="btn btn-subtle btn-sm" disabled>
                Pull &amp; Unlock from Cloud
              </button>
            </div>
          </div>
        </section>
      </div>

      <div class="dialog-footer">
        <span class="field-hint">Notes, bookmarks &amp; preferences auto-save locally in this browser.</span>
        <button type="button" id="vault-done-btn" class="btn btn-primary btn-sm">Done</button>
      </div>
    `;
    document.body.appendChild(dialog);
  }

  attachSafariBackdropDismiss(dialog);

  const closeBtn = dialog.querySelector("#close-vault-btn");
  const doneBtn = dialog.querySelector("#vault-done-btn");
  const statusBanner = dialog.querySelector("#vault-status-banner");
  const keyInput = dialog.querySelector("#vault-secret-key");
  const confirmKeyInput = dialog.querySelector("#vault-confirm-key");
  const toggleKeyBtn = dialog.querySelector("#vault-toggle-key-btn");
  const importKeyInput = dialog.querySelector("#vault-import-key");
  const toggleImportKeyBtn = dialog.querySelector("#vault-toggle-import-key-btn");
  const cloudKeyInput = dialog.querySelector("#vault-cloud-key");
  const toggleCloudKeyBtn = dialog.querySelector("#vault-toggle-cloud-key-btn");
  const strengthPill = dialog.querySelector("#vault-key-strength");
  const statsGrid = dialog.querySelector("#vault-memory-stats");
  const downloadBtn = dialog.querySelector("#vault-download-btn");
  const copyCodeBtn = dialog.querySelector("#vault-copy-code-btn");
  const dropzone = dialog.querySelector("#vault-dropzone");
  const fileInput = dialog.querySelector("#vault-file-input");
  const codeInput = dialog.querySelector("#vault-code-input");
  const restoreBtn = dialog.querySelector("#vault-restore-btn");
  const storageMeter = dialog.querySelector("#vault-storage-meter");
  const offlineList = dialog.querySelector("#vault-offline-list");
  const clearOfflineBtn = dialog.querySelector("#vault-clear-offline-btn");
  const cloudBadge = dialog.querySelector("#vault-cloud-badge");
  const cloudPushBtn = dialog.querySelector("#vault-cloud-push-btn");
  const cloudPullBtn = dialog.querySelector("#vault-cloud-pull-btn");

  const tabs = [
    { key: "export", tab: dialog.querySelector("#vault-tab-export"), panel: dialog.querySelector("#vault-panel-export") },
    { key: "import", tab: dialog.querySelector("#vault-tab-import"), panel: dialog.querySelector("#vault-panel-import") },
    { key: "offline", tab: dialog.querySelector("#vault-tab-offline"), panel: dialog.querySelector("#vault-panel-offline") },
  ];

  let uploadedVaultText = "";
  let triggerEl = null;

  wirePasswordToggle(keyInput, toggleKeyBtn);
  wirePasswordToggle(importKeyInput, toggleImportKeyBtn);
  wirePasswordToggle(cloudKeyInput, toggleCloudKeyBtn);

  function setStatus(message, variant = "success") {
    if (!message) {
      statusBanner.hidden = true;
      return;
    }
    statusBanner.className = `form-banner form-banner-${variant}`;
    statusBanner.textContent = message;
    statusBanner.hidden = false;
    announce(message);
  }

  async function renderStats() {
    const s = getMemoryStats();
    let liveOfflineCount = s.offlineCount;
    try {
      const stories = getStories() || [];
      if (stories.length) {
        const cached = await listCachedOfflineStories(stories);
        liveOfflineCount = cached.length;
      }
    } catch {}
    statsGrid.innerHTML = `
      <div class="vault-stat"><strong>${s.storiesTouched}</strong><span>Issues</span></div>
      <div class="vault-stat"><strong>${s.totalNotes}</strong><span>Notes</span></div>
      <div class="vault-stat"><strong>${s.totalBookmarks}</strong><span>Bookmarks</span></div>
      <div class="vault-stat"><strong>${liveOfflineCount}</strong><span>Saved Offline</span></div>
    `;
  }

  async function renderOfflineTab() {
    const est = await getOfflineStorageEstimate();
    if (est.supported) {
      storageMeter.textContent = `Estimated site storage used: ${est.usageLabel} (your notes & prefs stay safe when clearing PDFs).`;
    } else {
      storageMeter.textContent = "Cached PDFs live in this browser's Cache API (clearing them keeps notes & prefs safe).";
    }

    const stories = getStories() || [];
    const cachedStories = await listCachedOfflineStories(stories);

    if (!cachedStories.length) {
      offlineList.innerHTML = `<p class="field-hint" style="margin: 4px 0">No comics are currently saved offline. Tap <strong>Save Offline</strong> on any issue card or in the Reader top bar.</p>`;
      clearOfflineBtn.disabled = true;
    } else {
      clearOfflineBtn.disabled = false;
      offlineList.innerHTML = cachedStories
        .map(
          (story) => `
          <div class="vault-offline-row">
            <div>
              <strong>Issue #${story.issue}: ${escapeHtml(story.title)}</strong>
              <div class="field-hint">${story.pageCount} pages &bull; ${escapeHtml(story.pdfSizeLabel)}</div>
            </div>
            <button type="button" class="btn btn-subtle btn-sm" data-vault-unsave="${escapeHtml(story.slug)}">
              Unsave
            </button>
          </div>
        `
        )
        .join("");
    }

    const cloudEnabled = Boolean(VAULT_SYNC_ENDPOINT && VAULT_SYNC_ENDPOINT.trim());
    cloudBadge.textContent = cloudEnabled ? "Cloud Sync Active" : "Local-only mode";
    cloudBadge.setAttribute("data-level", cloudEnabled ? "strong" : "empty");
    cloudKeyInput.disabled = !cloudEnabled;
    cloudPushBtn.disabled = !cloudEnabled;
    cloudPullBtn.disabled = !cloudEnabled;
    renderStats();
  }

  function activateTab(key) {
    tabs.forEach((t) => {
      const active = t.key === key;
      t.tab.setAttribute("aria-selected", String(active));
      t.panel.hidden = !active;
    });
    renderStats();
    if (key === "offline") renderOfflineTab();
  }

  tabs.forEach((t) => t.tab.addEventListener("click", () => activateTab(t.key)));

  keyInput.addEventListener("input", () => {
    const res = evaluateKeyStrength(keyInput.value);
    strengthPill.setAttribute("data-level", res.level);
    strengthPill.textContent = res.label;
  });

  function validateExportKeys() {
    const key = keyInput.value;
    const confirmVal = confirmKeyInput.value;
    if (!key || key.length < 6) {
      throw new Error("Please choose a custom secret key with at least 6 characters (8+ recommended).");
    }
    if (confirmVal && confirmVal !== key) {
      throw new Error("Your custom key and confirmation key don't match—double-check both fields.");
    }
    if (!confirmVal) {
      throw new Error("Please confirm your custom secret key in the second box before locking your vault.");
    }
    return key;
  }

  // Export: Download .enc.json
  downloadBtn.addEventListener("click", async () => {
    downloadBtn.disabled = true;
    try {
      const key = validateExportKeys();
      const vaultObj = await encryptVault(exportMemorySnapshot(), key);
      const blob = new Blob([JSON.stringify(vaultObj, null, 2)], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "sc-storytimes-vault.enc.json";
      a.click();
      URL.revokeObjectURL(url);
      setStatus("Encrypted vault downloaded (sc-storytimes-vault.enc.json). Keep your secret key safe—only it can unlock this file!", "success");
    } catch (err) {
      setStatus(err.message || "Could not encrypt vault.", "error");
    } finally {
      downloadBtn.disabled = false;
    }
  });

  // Export: Copy compact Encrypted Vault Code
  copyCodeBtn.addEventListener("click", async () => {
    copyCodeBtn.disabled = true;
    try {
      const key = validateExportKeys();
      const vaultObj = await encryptVault(exportMemorySnapshot(), key);
      const code = encodeVaultCode(vaultObj);
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
        setStatus("Encrypted Vault Code copied to clipboard! Paste it on any other device with your secret key.", "success");
      } else {
        codeInput.value = code;
        activateTab("import");
        setStatus("Vault code generated—copy it from the box below.", "success");
      }
    } catch (err) {
      setStatus(err.message || "Could not copy encrypted vault code.", "error");
    } finally {
      copyCodeBtn.disabled = false;
    }
  });

  async function readVaultFile(file) {
    if (!file) {
      uploadedVaultText = "";
      return;
    }
    try {
      uploadedVaultText = await file.text();
      setStatus(`Loaded "${file.name}". Enter your custom secret key and click Unlock & Restore Memory.`, "success");
    } catch {
      uploadedVaultText = "";
      setStatus("Couldn't read that file. Please select a valid .enc.json vault file.", "error");
    }
  }

  fileInput.addEventListener("change", () => readVaultFile(fileInput.files?.[0]));

  if (dropzone) {
    ["dragenter", "dragover"].forEach((ev) => {
      dropzone.addEventListener(ev, (e) => {
        e.preventDefault();
        dropzone.setAttribute("data-dragover", "true");
      });
    });
    ["dragleave", "drop"].forEach((ev) => {
      dropzone.addEventListener(ev, (e) => {
        e.preventDefault();
        dropzone.removeAttribute("data-dragover");
      });
    });
    dropzone.addEventListener("drop", (e) => {
      const file = e.dataTransfer?.files?.[0];
      if (file) readVaultFile(file);
    });
  }

  // Import: Unlock & Restore
  restoreBtn.addEventListener("click", async () => {
    const key = importKeyInput.value;
    const rawPayload = codeInput.value.trim() || uploadedVaultText.trim();
    const mode = dialog.querySelector('input[name="vault-restore-mode"]:checked')?.value || "merge";

    restoreBtn.disabled = true;
    try {
      const decrypted = await decryptVault(rawPayload, key);
      const summary = importMemorySnapshot(decrypted, { mode });
      renderStats();
      setStatus(
        `Vault unlocked (${mode} mode)! Restored ${summary.storiesCount} issue record(s), ${summary.bookmarksCount} bookmark(s), and ${summary.notesCount} personal note(s).`,
        "success"
      );
      showToast("Portable vault unlocked and restored cleanly!", { variant: "success" });
    } catch (err) {
      setStatus(err.message || DECRYPT_ERROR_MSG, "error");
    } finally {
      restoreBtn.disabled = false;
    }
  });

  // Offline Tab: Individual Unsave
  offlineList.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-vault-unsave]");
    if (!btn) return;
    const slug = btn.getAttribute("data-vault-unsave");
    const story = (getStories() || []).find((s) => s.slug === slug) || { slug };
    btn.disabled = true;
    btn.textContent = "Removing…";
    await unsaveIssueOffline(story);
    await renderOfflineTab();
    onOfflineChanged?.();
    showToast("Removed offline copy to free device storage.", { variant: "info" });
  });

  // Offline Tab: Clear All Offline Comics
  clearOfflineBtn.addEventListener("click", async () => {
    clearOfflineBtn.disabled = true;
    await clearAllOfflineComics(getStories() || []);
    await renderOfflineTab();
    onOfflineChanged?.();
    setStatus("Cleared all cached offline PDFs. Your personal notes, bookmarks, and preferences are still safe!", "success");
    showToast("Cleared offline comic cache to free device storage.", { variant: "info" });
  });

  // Optional Private Cloud Key-Sync handlers (with ETag / If-Match 409 conflict safety)
  let lastCloudEtag = "";

  cloudPushBtn.addEventListener("click", async () => {
    if (!VAULT_SYNC_ENDPOINT) return;
    cloudPushBtn.disabled = true;
    try {
      const key = cloudKeyInput.value;
      const vaultObj = await encryptVault(exportMemorySnapshot(), key);
      const vaultId = await deriveVaultId(key);
      const headers = { "Content-Type": "application/json" };
      if (lastCloudEtag) headers["If-Match"] = lastCloudEtag;
      const resp = await fetch(`${VAULT_SYNC_ENDPOINT.replace(/\/$/, "")}/vault/${vaultId}`, {
        method: "PUT",
        headers,
        body: JSON.stringify(vaultObj),
      });
      if (resp.status === 409) {
        const conflict = await resp.json().catch(() => ({}));
        if (conflict?.etag) lastCloudEtag = conflict.etag;
        setStatus(
          "A newer cloud vault exists from another device! Click 'Pull & Unlock from Cloud' (Merge mode) first so nothing is overwritten.",
          "error"
        );
        return;
      }
      if (!resp.ok) throw new Error(`Sync failed (HTTP ${resp.status})`);
      const data = await resp.json().catch(() => ({}));
      lastCloudEtag = resp.headers.get("ETag") || data?.etag || lastCloudEtag;
      setStatus("Encrypted vault synced privately to your cloud KV store!", "success");
    } catch (err) {
      setStatus(err.message || "Cloud sync failed—your local data is still safe.", "error");
    } finally {
      cloudPushBtn.disabled = false;
    }
  });

  cloudPullBtn.addEventListener("click", async () => {
    if (!VAULT_SYNC_ENDPOINT) return;
    cloudPullBtn.disabled = true;
    try {
      const key = cloudKeyInput.value;
      if (!key) throw new Error("Enter your custom secret key first.");
      const vaultId = await deriveVaultId(key);
      const resp = await fetch(`${VAULT_SYNC_ENDPOINT.replace(/\/$/, "")}/vault/${vaultId}`);
      if (!resp.ok) throw new Error("No encrypted vault found for that secret key.");
      const remoteEtag = resp.headers.get("ETag");
      if (remoteEtag) lastCloudEtag = remoteEtag;
      const vaultObj = await resp.json();
      const decrypted = await decryptVault(vaultObj, key);
      const mode = dialog.querySelector('input[name="vault-restore-mode"]:checked')?.value || "merge";
      const summary = importMemorySnapshot(decrypted, { mode });
      renderStats();
      setStatus(`Pulled & unlocked cloud vault (${summary.bookmarksCount} bookmarks, ${summary.notesCount} notes)!`, "success");
    } catch (err) {
      setStatus(err.message || DECRYPT_ERROR_MSG, "error");
    } finally {
      cloudPullBtn.disabled = false;
    }
  });

  function clearAllSecretInputs() {
    [keyInput, confirmKeyInput, importKeyInput, cloudKeyInput].forEach((el) => {
      if (!el) return;
      el.value = "";
      el.type = "password";
    });
    [toggleKeyBtn, toggleImportKeyBtn, toggleCloudKeyBtn].forEach((btn) => {
      if (!btn) return;
      btn.setAttribute("aria-pressed", "false");
      btn.textContent = "Show";
    });
    strengthPill.setAttribute("data-level", "empty");
    strengthPill.textContent = "Enter a secret key (8+ chars)";
  }

  const closeDialog = () => {
    clearAllSecretInputs();
    if (dialog.open) dialog.close();
  };

  closeBtn.addEventListener("click", closeDialog);
  doneBtn.addEventListener("click", closeDialog);
  dialog.addEventListener("close", () => {
    clearAllSecretInputs();
    triggerEl?.focus?.();
    triggerEl = null;
  });

  function openModal(trigger, initialTab = "export") {
    triggerEl = trigger || document.activeElement;
    setStatus("");
    activateTab(initialTab);
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    const body = dialog.querySelector(".dialog-body");
    if (body) body.scrollTop = 0;
    dialog.scrollTop = 0;
    const focusTarget = initialTab === "import" ? importKeyInput : initialTab === "offline" ? closeBtn : keyInput;
    focusTarget?.focus({ preventScroll: true });
  }

  return { openModal, refreshOffline: renderOfflineTab };
}
