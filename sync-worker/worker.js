/* ==========================================================================
   SC-StoryTimes — Zero-Knowledge Encrypted Vault Sync Worker (Cloudflare KV)
   Strictly stores AES-256-GCM encrypted JSON blobs keyed by SHA-256 vaultId.
   Raw user secret keys and plaintext study notes NEVER touch this Worker.
   - Zero KV writes on GET (in-memory isolate sliding-window rate limiter)
   - Multi-origin CORS via comma-separated env.ALLOWED_ORIGINS
   - Optimistic concurrency via SHA-256 ETag / If-Match (409 Conflict guard)
   ========================================================================== */

const DEFAULT_ALLOWED_ORIGINS = "https://nimnaofficial.github.io";
const VAULT_ID_RE = /^[a-f0-9]{64}$/;
const MAX_VAULT_BYTES = 256 * 1024; // 256 KB
const RATE_LIMIT_MAX_REQUESTS = 60; // per minute per IP per isolate
const RATE_LIMIT_WINDOW_MS = 60 * 1000;

// In-memory isolate sliding-window rate limiter (zero KV writes on GET!)
const rateLimitMap = new Map();

function checkIsolateRateLimit(request) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;

  // Periodic lightweight cleanup to keep isolate Map tiny
  if (rateLimitMap.size > 2000) {
    for (const [k, stamps] of rateLimitMap.entries()) {
      const fresh = stamps.filter((t) => t > windowStart);
      if (fresh.length) rateLimitMap.set(k, fresh);
      else rateLimitMap.delete(k);
    }
  }

  const prev = rateLimitMap.get(ip) || [];
  const recent = prev.filter((t) => t > windowStart);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateLimitMap.set(ip, recent);
    return false;
  }
  recent.push(now);
  rateLimitMap.set(ip, recent);
  return true;
}

function resolveAllowedOrigin(request, env) {
  const raw = env.ALLOWED_ORIGINS || env.ALLOWED_ORIGIN || DEFAULT_ALLOWED_ORIGINS;
  const allowList = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const reqOrigin = request.headers.get("Origin");
  if (!reqOrigin) {
    return { allowed: true, originHeader: allowList[0] || DEFAULT_ALLOWED_ORIGINS };
  }
  if (allowList.includes(reqOrigin)) {
    return { allowed: true, originHeader: reqOrigin };
  }
  return { allowed: false, originHeader: allowList[0] || DEFAULT_ALLOWED_ORIGINS };
}

function corsHeaders(originHeader) {
  return {
    "Access-Control-Allow-Origin": originHeader,
    "Access-Control-Allow-Methods": "GET, PUT, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, If-Match",
    "Access-Control-Expose-Headers": "ETag",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function jsonResponse(payload, status, originHeader, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...corsHeaders(originHeader),
      ...extraHeaders,
    },
  });
}

async function computeEtag(rawText) {
  const bytes = new TextEncoder().encode(rawText);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(digest))
    .slice(0, 16)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `"${hex}"`;
}

function normalizeEtag(val) {
  if (!val) return "";
  return String(val).trim().replace(/^W\//i, "");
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
    const { allowed, originHeader } = resolveAllowedOrigin(request, env);

    if (request.method === "OPTIONS") {
      if (!allowed) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: corsHeaders(originHeader) });
    }

    if (!allowed) {
      return jsonResponse({ error: "Origin not allowed." }, 403, originHeader);
    }

    const url = new URL(request.url);
    const match = url.pathname.match(/^\/vault\/([a-f0-9]{64})$/);
    if (!match) {
      return jsonResponse({ error: "Not found. Expected /vault/<64-char-sha256-hex>." }, 404, originHeader);
    }

    const vaultId = match[1];
    if (!VAULT_ID_RE.test(vaultId)) {
      return jsonResponse({ error: "Invalid vault identifier." }, 400, originHeader);
    }

    if (!env.VAULT_KV) {
      return jsonResponse({ error: "VAULT_KV namespace binding is not configured." }, 500, originHeader);
    }

    if (!checkIsolateRateLimit(request)) {
      return jsonResponse({ error: "Too many requests. Please wait a minute and retry." }, 429, originHeader);
    }

    const kvKey = `vault:${vaultId}`;

    if (request.method === "GET") {
      const { value: stored, metadata } = await env.VAULT_KV.getWithMetadata(kvKey);
      if (!stored) {
        return jsonResponse({ error: "No vault found for this key." }, 404, originHeader);
      }
      const etag = metadata?.etag || (await computeEtag(stored));
      return new Response(stored, {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
          ETag: etag,
          ...corsHeaders(originHeader),
        },
      });
    }

    if (request.method === "PUT") {
      const declaredLen = Number(request.headers.get("Content-Length") || 0);
      if (declaredLen > MAX_VAULT_BYTES) {
        return jsonResponse({ error: "Encrypted vault exceeds 256 KB limit." }, 413, originHeader);
      }

      const rawText = await request.text();
      const byteLen = new TextEncoder().encode(rawText).byteLength;
      if (byteLen === 0 || byteLen > MAX_VAULT_BYTES) {
        return jsonResponse({ error: "Encrypted vault payload must be between 1 B and 256 KB." }, 413, originHeader);
      }

      let parsed;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        return jsonResponse({ error: "Payload must be valid JSON." }, 400, originHeader);
      }

      if (!isValidEncryptedEnvelope(parsed)) {
        return jsonResponse(
          { error: "Rejected: only valid AES-256-GCM encrypted sc-storytimes-vault blobs are accepted." },
          400,
          originHeader
        );
      }

      // Optimistic concurrency check if client supplies If-Match
      const ifMatch = normalizeEtag(request.headers.get("If-Match"));
      if (ifMatch && ifMatch !== "*") {
        const existing = await env.VAULT_KV.getWithMetadata(kvKey);
        if (existing?.value) {
          const currentEtag = existing.metadata?.etag || (await computeEtag(existing.value));
          if (normalizeEtag(currentEtag) !== ifMatch) {
            return jsonResponse(
              {
                error: "Newer cloud vault exists — pull and merge first.",
                etag: currentEtag,
              },
              409,
              originHeader,
              { ETag: currentEtag }
            );
          }
        }
      }

      const nextEtag = await computeEtag(rawText);
      const updatedAt = new Date().toISOString();
      await env.VAULT_KV.put(kvKey, rawText, {
        metadata: { etag: nextEtag, updatedAt },
      });
      return jsonResponse({ ok: true, bytes: byteLen, etag: nextEtag, updatedAt }, 200, originHeader, {
        ETag: nextEtag,
      });
    }

    return jsonResponse({ error: "Method not allowed." }, 405, originHeader);
  },
};
