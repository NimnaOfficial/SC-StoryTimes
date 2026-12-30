# Security & Privacy Policy

SC-StoryTimes is designed from the ground up as a **privacy-first, zero-tracking, zero-backend static web application**. This document explains our security model, supported versions, and how to report vulnerabilities responsibly.

---

## Supported Versions

| Version | Status |
| :--- | :--- |
| `1.0.x` (`main` / live GitHub Pages) | Supported with active security updates |
| `< 1.0.0` | Pre-release snapshots — upgrade to `1.0.0+` |

---

## Security & Privacy Architecture

### 1. Zero-Knowledge Portable Encrypted Vault (`assets/js/vault.js`)
- **Algorithms:** Native browser Web Crypto API (`window.crypto.subtle`) using **PBKDF2-SHA256 (`310,000` iterations, random 16-byte salt)** for key derivation and **AES-256-GCM (random 12-byte IV + Additional Authenticated Data `"SC-StoryTimes-Vault-v1"`)** for authenticated encryption.
- **Secret Key Handling:** Your custom secret key is **never** written to `localStorage`, `sessionStorage`, cookies, URLs, or network payloads.
- **Optional Private Cloud Sync (`sync-worker/`):** When deployed by a self-hoster, the client derives a one-way `SHA-256` `vaultId` (`SHA-256("sc-storytimes-vault-id:" + secretKey)`) and uploads **only** the authenticated AES-256-GCM ciphertext (`<= 256 KB`), enforced with strict `ALLOWED_ORIGINS` CORS, per-isolate rate limiting, and `ETag` / `If-Match` `409 Conflict` protection. The raw key never leaves the browser.
- **Important User Responsibility:** Because encryption is strictly zero-knowledge, **lost secret keys cannot be recovered** by the maintainer or any server.

### 2. Local-First Browser Privacy
- **No Analytics, Ads, or Tracking Cookies:** SC-StoryTimes does not include Google Analytics, tracking pixels, fingerprinting, or third-party ad scripts.
- **Private Local PDF Preview (`?mode=local`):** Files opened from your device are read locally into browser memory via `FileReader` / `ArrayBuffer` and **never leave your device**.
- **Vendored PDF Engine:** Mozilla PDF.js (`v4.10.38`) is vendored locally inside `assets/vendor/pdfjs/` to eliminate third-party CDN supply-chain risk.

### 3. External Integrations & Strict Boundaries
- **GitHub Discussions (Giscus):** Embedded inside `#discuss-dialog` only when online on published issues, strictly origin-locked via [`giscus.json`](giscus.json) to `https://nimnaofficial.github.io` and local dev ports. Disabled automatically in `?mode=local` and offline mode.
- **Public Feedback (Formspree):** Only sends form fields explicitly submitted by the reader to `https://formspree.io/f/mrpkjrvy` (or queues them locally in `localStorage` if offline).
- **DOM XSS Hardening:** Toast notifications (`showToast()`), dynamic content renderers, and screen-reader announcements (`announce()`) enforce safe `textContent` / `escapeHtml()` escaping and avoid inline `onclick` error handlers.

---

## Reporting a Vulnerability

If you discover a security or privacy vulnerability in SC-StoryTimes (for example: XSS, CSP bypass, cryptographic flaw in `vault.js`, Service Worker cache poisoning, or `sync-worker/` misconfiguration):

1. **Do NOT open a public GitHub Issue** with exploit details.
2. **Preferred method:** Use GitHub's private vulnerability reporting feature (**Security → Advisories → Report a vulnerability**) on `NimnaOfficial/SC-StoryTimes`.
3. **Alternative method:** If private advisories are unavailable, contact the maintainer directly via [GitHub profile `@NimnaOfficial`](https://github.com/NimnaOfficial) or submit a private security note via the site's contact form marked `[SECURITY]`.

### What to Include
- Affected file(s), URL, or feature (e.g., `assets/js/vault.js`, `sw.js`, `sync-worker/worker.js`)
- Clear step-by-step reproduction steps or proof-of-concept
- Potential security impact and any suggested remediation

### Response Commitment
- Initial acknowledgment within **72 hours**.
- Investigation, fix verification, and coordinated release on `main` as promptly as possible, with credit given to the reporter if desired.
