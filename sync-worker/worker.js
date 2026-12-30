/* ==========================================================================
   SC-StoryTimes — Zero-Knowledge Encrypted Vault Sync Worker (Cloudflare KV)
   Strictly stores AES-256-GCM encrypted JSON blobs keyed by SHA-256 vaultId.
   Raw user secret keys and plaintext study notes NEVER touch this Worker.
   ========================================================================== */

const DEFAULT_ALLOWED_ORIGIN = "https://nimnaofficial.github.io";
const VAULT_ID_RE = /^[a-f0-9]{64}$/;
const MAX_VAULT_BYTES = 256 * 1024; // 256 KB
const RATE_LIMIT_MAX_REQUESTS = 60; // per minute per IP
const RATE_LIMIT_WINDOW_SECONDS = 60;

function corsHeaders(allowedOrigin) {
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Methods": "GET, PUT, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function jsonResponse(payload, status, allowedOrigin) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...corsHeaders(allowedOrigin),
    },
  });
}

async function checkRateLimit(request, env) {
  if (!env.VAULT_KV) return true;
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const bucket = Math.floor(Date.now() / (RATE_LIMIT_WINDOW_SECONDS * 1000));
  const rlKey = `rl:${ip}:${bucket}`;
  const rawCount = await env.VAULT_KV.get(rlKey);
  const count = rawCount ? Number(rawCount) : 0;
  if (count >= RATE_LIMIT_MAX_REQUESTS) return false;
  await env.VAULT_KV.put(rlKey, String(count + 1), {
    expirationTtl: RATE_LIMIT_WINDOW_SECONDS * 2,
  });
  return true;
}

function isValidEncryptedEnvelope(obj) {
  return Boolean(
    obj &&
      typeof obj === "object" &&
      obj.format === "sc-storytimes-vault" &&
      obj.version === 1 &&
      obj.cipher === "AES-256-GCM" &&
      typeof obj.salt === "string" &&
      obj.salt.length >= 16 &&
      typeof obj.iv === "string" &&
      obj.iv.length >= 12 &&
      typeof obj.ciphertext === "string" &&
      obj.ciphertext.length >= 16
  );
}

export default {
  async fetch(request, env) {
    const allowedOrigin = env.ALLOWED_ORIGIN || DEFAULT_ALLOWED_ORIGIN;
    const reqOrigin = request.headers.get("Origin");

    if (request.method === "OPTIONS") {
      if (reqOrigin && reqOrigin !== allowedOrigin) {
        return new Response(null, { status: 403 });
      }
      return new Response(null, { status: 204, headers: corsHeaders(allowedOrigin) });
    }

    if (reqOrigin && reqOrigin !== allowedOrigin) {
      return jsonResponse({ error: "Origin not allowed." }, 403, allowedOrigin);
    }

    const url = new URL(request.url);
    const match = url.pathname.match(/^\/vault\/([a-f0-9]{64})$/);
    if (!match) {
      return jsonResponse({ error: "Not found. Expected /vault/<64-char-sha256-hex>." }, 404, allowedOrigin);
    }

    const vaultId = match[1];
    if (!VAULT_ID_RE.test(vaultId)) {
      return jsonResponse({ error: "Invalid vault identifier." }, 400, allowedOrigin);
    }

    if (!env.VAULT_KV) {
      return jsonResponse({ error: "VAULT_KV namespace binding is not configured." }, 500, allowedOrigin);
    }

    const withinLimit = await checkRateLimit(request, env);
    if (!withinLimit) {
      return jsonResponse({ error: "Too many requests. Please wait a minute and retry." }, 429, allowedOrigin);
    }

    const kvKey = `vault:${vaultId}`;

    if (request.method === "GET") {
      const stored = await env.VAULT_KV.get(kvKey);
      if (!stored) {
        return jsonResponse({ error: "No vault found for this key." }, 404, allowedOrigin);
      }
      return new Response(stored, {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
          ...corsHeaders(allowedOrigin),
        },
      });
    }

    if (request.method === "PUT") {
      const declaredLen = Number(request.headers.get("Content-Length") || 0);
      if (declaredLen > MAX_VAULT_BYTES) {
        return jsonResponse({ error: "Encrypted vault exceeds 256 KB limit." }, 413, allowedOrigin);
      }

      const rawText = await request.text();
      const byteLen = new TextEncoder().encode(rawText).byteLength;
      if (byteLen === 0 || byteLen > MAX_VAULT_BYTES) {
        return jsonResponse({ error: "Encrypted vault payload must be between 1 B and 256 KB." }, 413, allowedOrigin);
      }

      let parsed;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        return jsonResponse({ error: "Payload must be valid JSON." }, 400, allowedOrigin);
      }

      if (!isValidEncryptedEnvelope(parsed)) {
        return jsonResponse(
          { error: "Rejected: only valid AES-256-GCM encrypted sc-storytimes-vault blobs are accepted." },
          400,
          allowedOrigin
        );
      }

      await env.VAULT_KV.put(kvKey, rawText);
      return jsonResponse({ ok: true, bytes: byteLen, updatedAt: new Date().toISOString() }, 200, allowedOrigin);
    }

    return jsonResponse({ error: "Method not allowed." }, 405, allowedOrigin);
  },
};
