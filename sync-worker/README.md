# SC-StoryTimes — Optional Free Zero-Knowledge Cloud Vault Sync (Cloudflare Worker + KV)

> **Strictly Isolated:** This folder is **never** deployed to GitHub Pages or precached by `sw.js`. The live site works 100% offline/locally with zero cloud dependency until you optionally deploy this Worker.

## Security Model (Zero-Knowledge)
- The browser encrypts your study snapshot locally using **PBKDF2-SHA256 (`310,000` iterations) + AES-256-GCM**.
- The KV lookup key is a one-way `SHA-256("sc-storytimes:vault-id:v1:" + customKey)` hex digest—your raw custom key **never** leaves the browser.
- This Worker strictly enforces:
  - Multi-origin CORS via comma-separated `ALLOWED_ORIGINS` (defaults to `https://nimnaofficial.github.io`; add `http://127.0.0.1:8080` temporarily during local dev)
  - Payload size cap (`<= 256 KB`)
  - Envelope validation (`format === "sc-storytimes-vault"` & `cipher === "AES-256-GCM"` — plaintext rejected)
  - Optimistic concurrency (`ETag` / `If-Match` returning `409 Conflict` so older tabs never silently overwrite newer phone notes)
  - Lightweight in-memory per-isolate sliding-window rate limit (`60 req / min`, zero KV writes on `GET`) — for global edge-wide enforcement across all Cloudflare POPs, pair with a free **Cloudflare Dashboard WAF Rate Limiting Rule** on `/vault/*`.

## 2-Minute Free Deployment Guide

1. Install Wrangler and sign in to your free Cloudflare account:
   ```powershell
   cd sync-worker
   npx wrangler login
   ```
2. Create the KV namespace:
   ```powershell
   npx wrangler kv namespace create VAULT_KV
   ```
3. Copy the printed namespace `id` into `sync-worker/wrangler.toml` (`id = "<YOUR_KV_NAMESPACE_ID>"`).
4. Deploy:
   ```powershell
   npx wrangler deploy
   ```
5. Paste your deployed Worker URL (e.g., `https://sc-storytimes-vault-sync.<you>.workers.dev`) into `VAULT_SYNC_ENDPOINT` at the top of `assets/js/vault.js` and push to `main`.
