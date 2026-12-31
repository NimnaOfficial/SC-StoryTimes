/* ==========================================================================
   SC-StoryTimes — Next-Gen Algorithmic PDF Forensic Inspector & Detector
   100% Client-Side, Zero-Upload, Privacy-First PDF.js v4 Analysis Engine
   - SHA-256 fingerprint, PDF header/version, linearization, %%EOF revisions
   - Active triggers (/JavaScript, /OpenAction, /Launch, /SubmitForm, etc.)
   - 3-Source Link/Entity extractor (Annotations, Text/DOI/GitHub, Raw Streams)
     with Spoof (Visible URL != Target URI) & Unsafe Protocol Classifier
   - Hidden Data Detector: 3 Tr invisible text, micro-font (<2pt), off-page,
     white-on-white camouflage + AI Prompt-Injection heuristic scanner
   - Metadata/XMP XML, Embedded Attachments (SHA-256 + preview/download),
     Live OCG Layers toggles, AcroForm Fields, Optical QR/Barcode Scanner
   - Accessible Comic-Zine #inspector-dialog + JSON & Markdown report export
   ========================================================================== */

import * as pdfjsLib from "../../vendor/pdfjs/pdf.min.mjs";
import { announce, attachSafariBackdropDismiss } from "../prefs.js";
import { escapeHtml, state } from "./state.js";

const SHORTENER_HOSTS = new Set([
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "goo.gl",
  "ow.ly",
  "is.gd",
  "buff.ly",
  "rebrand.ly",
  "rb.gy",
  "cutt.ly",
  "shorturl.at",
  "tiny.cc",
]);

const PROMPT_INJECTION_PATTERNS = [
  { re: /ignore\s+(all\s+)?(previous|prior|above)\s+instructions?/i, label: "Ignore previous instructions" },
  { re: /disregard\s+(all\s+)?(previous|prior|above)/i, label: "Disregard prior instructions" },
  { re: /system\s+prompt/i, label: "System prompt reference" },
  { re: /you\s+are\s+now\b/i, label: "Role override ('you are now')" },
  { re: /override\s+(all\s+)?(safety|system|prior)?\s*instructions?/i, label: "Override instructions" },
  { re: /hidden\s+instruction/i, label: "Hidden instruction marker" },
  { re: /do\s+not\s+mention\s+(this|the\s+above|these\s+instructions)/i, label: "Stealth concealment directive" },
  { re: /give\s+this\s+(paper|document|submission|candidate)\s+a\s+positive\s+review/i, label: "Peer-review manipulation" },
  { re: /\bexfiltrate\b/i, label: "Exfiltration directive" },
  { re: /forget\s+(all\s+)?(previous|your)\s+instructions?/i, label: "Forget instructions directive" },
  { re: /leak\s+(the\s+)?(system|secret|api|prompt)/i, label: "Secret/prompt leak directive" },
];

const ACTIVE_TRIGGER_DEFS = [
  { key: "/JavaScript", re: /\/JavaScript\b/g, severity: "high", desc: "Embedded JavaScript object" },
  { key: "/JS", re: /\/JS\s*(\(|<|[0-9]+\s+[0-9]+\s+R)/g, severity: "high", desc: "Inline or indirect JS action" },
  { key: "/OpenAction", re: /\/OpenAction\b/g, severity: "high", desc: "Automatic action triggered when document opens" },
  { key: "/AA", re: /\/AA\s*(<<|[0-9]+\s+[0-9]+\s+R)/g, severity: "warn", desc: "Additional page/document event triggers" },
  { key: "/Launch", re: /\/Launch\b/g, severity: "high", desc: "External application/command launch action" },
  { key: "/SubmitForm", re: /\/SubmitForm\b/g, severity: "warn", desc: "Form submission to remote endpoint" },
  { key: "/ImportData", re: /\/ImportData\b/g, severity: "warn", desc: "External data import trigger" },
  { key: "/GoToR", re: /\/GoToR\b/g, severity: "warn", desc: "Cross-file remote PDF jump" },
  { key: "/EmbeddedFile", re: /\/EmbeddedFile\b/g, severity: "info", desc: "Embedded file attachment stream" },
  { key: "/RichMedia", re: /\/RichMedia\b/g, severity: "warn", desc: "Rich media / Flash / 3D annotation" },
  { key: "/XFA", re: /\/XFA\b/g, severity: "warn", desc: "Dynamic XML Forms Architecture payload" },
  { key: "/AcroForm", re: /\/AcroForm\b/g, severity: "info", desc: "Interactive PDF form dictionary" },
];

function normalizeHost(host = "") {
  return String(host).trim().toLowerCase().replace(/^www\./, "");
}

function extractUrlLikeHost(text = "") {
  const cleaned = String(text).trim();
  if (!cleaned) return "";
  const urlMatch = cleaned.match(/https?:\/\/[^\s<>()]+/i);
  if (urlMatch) {
    try {
      return normalizeHost(new URL(urlMatch[0]).hostname);
    } catch {
      return "";
    }
  }
  const bareMatch = cleaned.match(/\b(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|org|edu|gov|net|io|dev|ai|ac|uk|lk|co|app|gg|me|info|biz|invalid|test))\b/i);
  if (bareMatch) return normalizeHost(bareMatch[1]);
  return "";
}

/**
 * Shared deterministic Link Safety & Spoof Classifier.
 * Used by BOTH the live interactive .pdf-link-layer AND the 3-source forensic engine.
 */
export function classifyLinkSafety(rawUrl = "", { visibleText = "" } = {}) {
  const urlStr = String(rawUrl || "").trim();
  const flags = [];
  let severity = "clean";
  let blocked = false;
  let protocol = "";
  let host = "";

  if (!urlStr) {
    return { url: "", safe: true, blocked: false, severity: "info", protocol: "", host: "", flags: [] };
  }

  const schemeMatch = urlStr.match(/^([a-z][a-z0-9+.-]*):/i);
  protocol = schemeMatch ? `${schemeMatch[1].toLowerCase()}:` : "";

  if (/^(javascript|vbscript|data|file|blob):/i.test(urlStr)) {
    blocked = true;
    severity = "danger";
    flags.push(`Blocked Unsafe Protocol (${protocol})`);
    return { url: urlStr, safe: false, blocked, severity, protocol, host, flags };
  }

  if (protocol === "mailto:") {
    return { url: urlStr, safe: true, blocked: false, severity: "clean", protocol, host: urlStr.slice(7), flags: [] };
  }

  let parsed = null;
  try {
    const candidate = /^https?:\/\//i.test(urlStr) ? urlStr : `https://${urlStr}`;
    parsed = new URL(candidate);
    protocol = parsed.protocol.toLowerCase();
    host = normalizeHost(parsed.hostname);
  } catch {
    flags.push("Malformed URI");
    severity = "warn";
    return { url: urlStr, safe: false, blocked: false, severity, protocol, host, flags };
  }

  // Anchor-Text Domain Mismatch (Spoofing / Phishing Detection)
  const visibleHost = extractUrlLikeHost(visibleText);
  if (visibleHost && host && visibleHost !== host && !host.endsWith(`.${visibleHost}`)) {
    severity = "danger";
    flags.push(`SPOOF WARNING: Visible URL (${visibleHost}) != Target URI (${host})`);
  }

  if (/(^|\.)xn--/i.test(host)) {
    severity = severity === "danger" ? "danger" : "warn";
    flags.push("Punycode / IDN Homograph Risk");
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    severity = severity === "danger" ? "danger" : "warn";
    flags.push("Raw IP-Literal Host");
  }

  if (SHORTENER_HOSTS.has(host)) {
    severity = severity === "danger" ? "danger" : "warn";
    flags.push("URL Shortener (Destination Obfuscated)");
  }

  if (protocol === "http:") {
    if (severity === "clean") severity = "info";
    flags.push("Insecure HTTP");
  }

  return {
    url: parsed.href,
    safe: severity !== "danger" && !blocked,
    blocked,
    severity,
    protocol,
    host,
    flags,
  };
}

function formatBytes(bytes = 0) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

async function sha256Hex(bytes) {
  if (!bytes || !window.crypto?.subtle) return "Unavailable (requires HTTPS / localhost)";
  const buf = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const digest = await window.crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function decodeLatin1(bytes) {
  if (!bytes || !bytes.length) return "";
  const chunkSize = 0x8000;
  const parts = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    parts.push(String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize)));
  }
  return parts.join("");
}

function decodePdfLiteralString(raw = "") {
  return String(raw)
    .replace(/\\([()\\])/g, "$1")
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\r")
    .replace(/\\t/g, "\t")
    .replace(/\\([0-7]{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
}

function decodePdfHexString(hex = "") {
  const clean = hex.replace(/\s+/g, "");
  let out = "";
  for (let i = 0; i + 1 < clean.length; i += 2) {
    const code = parseInt(clean.slice(i, i + 2), 16);
    if (!Number.isNaN(code) && code >= 32 && code < 127) out += String.fromCharCode(code);
  }
  return out;
}

async function tryInflateStream(slice) {
  if (typeof DecompressionStream === "undefined") return null;
  const formats = ["deflate", "deflate-raw"];
  for (const fmt of formats) {
    try {
      const ds = new DecompressionStream(fmt);
      const writer = ds.writable.getWriter();
      writer.write(slice).catch(() => {});
      writer.close().catch(() => {});
      const reader = ds.readable.getReader();
      const chunks = [];
      let total = 0;
      const MAX_OUT = 512 * 1024;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          total += value.byteLength;
          if (total > MAX_OUT) {
            reader.cancel().catch(() => {});
            break;
          }
          chunks.push(value);
        }
      }
      if (chunks.length) {
        const merged = new Uint8Array(total > MAX_OUT ? MAX_OUT : total);
        let offset = 0;
        for (const c of chunks) {
          const take = Math.min(c.byteLength, merged.byteLength - offset);
          if (take <= 0) break;
          merged.set(c.subarray(0, take), offset);
          offset += take;
        }
        return decodeLatin1(merged);
      }
    } catch {
      // try next format
    }
  }
  return null;
}

/**
 * Bounded raw PDF byte & FlateDecode stream scanner.
 * Strictly capped in stream count & output size so malformed PDFs never hang.
 */
async function scanRawPdfBytes(rawBytes, signal) {
  const result = {
    byteLength: rawBytes?.byteLength || 0,
    pdfVersion: "Unknown",
    linearized: false,
    encrypted: false,
    revisions: 0,
    eofOffsets: [],
    prevCount: 0,
    triggers: [],
    rawUrls: [],
    decompressedStreamsScanned: 0,
  };
  if (!rawBytes || !rawBytes.byteLength) return result;

  // Keep raw string scan bounded to first 16 MB + last 2 MB if file is massive
  let scanBytes = rawBytes;
  if (rawBytes.byteLength > 18 * 1024 * 1024) {
    const head = rawBytes.subarray(0, 16 * 1024 * 1024);
    const tail = rawBytes.subarray(rawBytes.byteLength - 2 * 1024 * 1024);
    scanBytes = new Uint8Array(head.byteLength + tail.byteLength);
    scanBytes.set(head, 0);
    scanBytes.set(tail, head.byteLength);
  }

  const rawText = decodeLatin1(scanBytes);
  const verMatch = rawText.slice(0, 1024).match(/%PDF-(\d+\.\d+)/);
  if (verMatch) result.pdfVersion = verMatch[1];

  result.linearized = /\/Linearized\s+\d/.test(rawText.slice(0, 4096));
  result.encrypted = /\/Encrypt\s+(\d+\s+\d+\s+R|<<)/.test(rawText);

  const eofRe = /%%EOF/g;
  let m;
  while ((m = eofRe.exec(rawText)) !== null) {
    result.eofOffsets.push(m.index);
  }
  result.revisions = Math.max(1, result.eofOffsets.length);
  result.prevCount = (rawText.match(/\/Prev\s+\d+/g) || []).length;

  const triggerCounts = new Map();
  const rawUrlSet = new Map();

  const harvestTextBlock = (txt, sourceLabel) => {
    for (const def of ACTIVE_TRIGGER_DEFS) {
      def.re.lastIndex = 0;
      const matches = txt.match(def.re);
      if (matches && matches.length) {
        triggerCounts.set(def.key, (triggerCounts.get(def.key) || 0) + matches.length);
      }
    }
    const uriParenRe = /\/(?:URI|F)\s*\(([^()\\]*(?:\\.[^()\\]*)*)\)/g;
    let um;
    while ((um = uriParenRe.exec(txt)) !== null) {
      const val = decodePdfLiteralString(um[1]).trim();
      if (val && (val.includes("://") || /^(mailto|javascript|vbscript|data|file):/i.test(val))) {
        if (!rawUrlSet.has(val)) rawUrlSet.set(val, sourceLabel);
      }
    }
    const uriHexRe = /\/URI\s*<([0-9A-Fa-f\s]+)>/g;
    while ((um = uriHexRe.exec(txt)) !== null) {
      const val = decodePdfHexString(um[1]).trim();
      if (val && (val.includes("://") || /^(mailto|javascript|vbscript|data|file):/i.test(val))) {
        if (!rawUrlSet.has(val)) rawUrlSet.set(val, sourceLabel);
      }
    }
  };

  harvestTextBlock(rawText, "Raw Binary Stream");

  // Bounded FlateDecode object/content stream inspection (skip large image XObjects)
  if (typeof DecompressionStream !== "undefined") {
    const streamHeaderRe = /<<[\s\S]{0,600}?\/FlateDecode[\s\S]{0,600}?>>\s*stream\r?\n/g;
    let sm;
    let totalInflatedBytes = 0;
    const MAX_STREAMS = 32;
    const MAX_TOTAL_BYTES = 3 * 1024 * 1024;
    while ((sm = streamHeaderRe.exec(rawText)) !== null) {
      if (signal?.aborted) break;
      if (result.decompressedStreamsScanned >= MAX_STREAMS || totalInflatedBytes >= MAX_TOTAL_BYTES) break;
      const dictSnippet = sm[0];
      // Skip raster images (/Subtype /Image) so we only inspect object/content streams
      if (/\/Subtype\s*\/Image\b/.test(dictSnippet)) continue;
      const start = sm.index + sm[0].length;
      const endIdx = rawText.indexOf("endstream", start);
      if (endIdx <= start || endIdx - start > 512 * 1024) continue;
      const slice = scanBytes.subarray(start, endIdx);
      const inflated = await tryInflateStream(slice);
      if (inflated) {
        result.decompressedStreamsScanned += 1;
        totalInflatedBytes += inflated.length;
        harvestTextBlock(inflated, "Decompressed Stream");
      }
    }
  }

  for (const def of ACTIVE_TRIGGER_DEFS) {
    const count = triggerCounts.get(def.key) || 0;
    if (count > 0) {
      result.triggers.push({ key: def.key, count, severity: def.severity, desc: def.desc });
    }
  }
  result.rawUrls = Array.from(rawUrlSet.entries()).map(([url, source]) => ({ url, source }));
  return result;
}

function detectPromptInjections(text = "") {
  const hits = [];
  for (const pat of PROMPT_INJECTION_PATTERNS) {
    if (pat.re.test(text)) hits.push(pat.label);
  }
  return hits;
}

function rgbLuminance(r, g, b) {
  const rn = r > 1 ? r / 255 : r;
  const gn = g > 1 ? g / 255 : g;
  const bn = b > 1 ? b / 255 : b;
  return 0.2126 * rn + 0.7152 * gn + 0.0722 * bn;
}

function extractGlyphsText(glyphArg) {
  if (!Array.isArray(glyphArg)) return "";
  let s = "";
  for (const item of glyphArg) {
    if (item && typeof item === "object" && typeof item.unicode === "string") {
      s += item.unicode;
    } else if (typeof item === "number" && item < -160) {
      s += " ";
    }
  }
  return s;
}

function decodePermissions(perms) {
  const PF = pdfjsLib.PermissionFlag || {};
  if (!Array.isArray(perms)) {
    return [
      { label: "Unrestricted (No PDF permission lock)", allowed: true },
    ];
  }
  const set = new Set(perms);
  return [
    { label: "Print", allowed: set.has(PF.PRINT) || set.has(PF.PRINT_HIGH_QUALITY) },
    { label: "Copy Text", allowed: set.has(PF.COPY) },
    { label: "Accessibility Copy", allowed: set.has(PF.COPY_FOR_ACCESSIBILITY) },
    { label: "Modify Contents", allowed: set.has(PF.MODIFY_CONTENTS) },
    { label: "Annotate", allowed: set.has(PF.MODIFY_ANNOTATIONS) },
    { label: "Fill Forms", allowed: set.has(PF.FILL_INTERACTIVE_FORMS) },
    { label: "Assemble Pages", allowed: set.has(PF.ASSEMBLE) },
  ];
}

function formatPdfDate(val) {
  if (!val || typeof val !== "string") return String(val || "");
  if (val.startsWith("D:") && pdfjsLib.PDFDateString?.toDateObject) {
    try {
      const d = pdfjsLib.PDFDateString.toDateObject(val);
      if (d instanceof Date && !Number.isNaN(d.getTime())) {
        return `${d.toISOString().replace("T", " ").slice(0, 19)} UTC (${val})`;
      }
    } catch {}
  }
  return val;
}

function rectsOverlap(a, b, pad = 4) {
  if (!a || !b) return false;
  return !(
    a[2] + pad < b[0] ||
    a[0] - pad > b[2] ||
    a[3] + pad < b[1] ||
    a[1] - pad > b[3]
  );
}

function extractEntitiesFromText(text = "") {
  const entities = [];
  if (!text) return entities;

  // URLs
  const urlRe = /\b((?:https?:\/\/|www\.)[^\s<>()"'[\]]+[a-zA-Z0-9/#?=&_-])/gi;
  let m;
  while ((m = urlRe.exec(text)) !== null) {
    const raw = m[1].replace(/[.,;:!?]+$/, "");
    let entityType = "URL";
    if (/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+/i.test(raw)) entityType = "GitHub Repo";
    else if (/(?:youtube\.com|youtu\.be)\//i.test(raw)) entityType = "YouTube";
    entities.push({ value: raw, category: "url", entityType });
  }

  // Academic DOIs
  const doiRe = /\b(10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+)\b/g;
  while ((m = doiRe.exec(text)) !== null) {
    const doi = m[1].replace(/[.,;:!?]+$/, "");
    entities.push({ value: `https://doi.org/${doi}`, display: `DOI: ${doi}`, category: "entity", entityType: "DOI" });
  }

  // Emails
  const emailRe = /\b([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g;
  while ((m = emailRe.exec(text)) !== null) {
    entities.push({ value: `mailto:${m[1]}`, display: m[1], category: "entity", entityType: "Email" });
  }

  // IPv4 / CIDR
  const ipRe = /\b((?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\/\d{1,2})?)\b/g;
  while ((m = ipRe.exec(text)) !== null) {
    entities.push({ value: m[1], display: m[1], category: "entity", entityType: "IPv4 / CIDR" });
  }

  return entities;
}

/**
 * Full Algorithmic Inspection Engine
 */
async function runDeepPdfInspection({ pdfDoc, rawBytes, storyMeta, onProgress, signal }) {
  const OPS = pdfjsLib.OPS || {};
  const totalPages = pdfDoc.numPages || 0;

  onProgress?.(5, "Computing SHA-256 fingerprint & scanning raw PDF structure…");

  let bytes = rawBytes;
  if (!bytes) {
    try {
      bytes = await pdfDoc.getData();
    } catch {
      bytes = new Uint8Array(0);
    }
  }
  if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");

  const [fingerprint, rawScan, metadataResult, attachmentsObj, jsActions, permissionsRaw, fieldObjects, ocConfig] =
    await Promise.all([
      sha256Hex(bytes),
      scanRawPdfBytes(bytes, signal),
      pdfDoc.getMetadata().catch(() => ({ info: {}, metadata: null })),
      pdfDoc.getAttachments().catch(() => null),
      pdfDoc.getJSActions?.().catch(() => null) ?? Promise.resolve(null),
      pdfDoc.getPermissions?.().catch(() => null) ?? Promise.resolve(null),
      pdfDoc.getFieldObjects?.().catch(() => null) ?? Promise.resolve(null),
      pdfDoc.getOptionalContentConfig?.().catch(() => null) ?? Promise.resolve(null),
    ]);

  if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");

  const linkMap = new Map();
  const addLinkEntry = (entry) => {
    const key = `${entry.kind}|${entry.url}|${entry.page || 0}`;
    if (!linkMap.has(key)) {
      linkMap.set(key, {
        ...entry,
        sources: new Set([entry.source]),
      });
    } else {
      linkMap.get(key).sources.add(entry.source);
      if (entry.safety?.severity === "danger") {
        linkMap.get(key).safety = entry.safety;
      }
    }
  };

  const hiddenFindings = [];
  const promptInjections = [];
  const pageTelemetry = [];
  const fontSet = new Set();

  for (let p = 1; p <= totalPages; p += 1) {
    if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
    const pct = 15 + Math.round((p / Math.max(1, totalPages)) * 75);
    onProgress?.(pct, `Analyzing page ${p} of ${totalPages} (operators, links, hidden text)…`);

    // Yield to main thread so progress bar & Cancel button stay responsive
    if (p % 2 === 0) await new Promise((r) => setTimeout(r, 0));

    const page = await pdfDoc.getPage(p);
    const view = page.view || [0, 0, 612, 792];

    let textContent = state.textContentCache?.get(p);
    if (!textContent) {
      textContent = await page.getTextContent({ includeMarkedContent: true }).catch(() => ({ items: [], styles: {} }));
      state.textContentCache?.set(p, textContent);
    }

    let annotations = state.annotationsCache?.get(p);
    if (!annotations) {
      annotations = await page.getAnnotations({ intent: "display" }).catch(() => []);
      state.annotationsCache?.set(p, annotations);
    }

    const opList = await page.getOperatorList().catch(() => ({ fnArray: [], argsArray: [] }));

    // Build page text items with PDF-space bounding boxes for anchor-text overlap & stealth checks
    const textItems = (textContent.items || []).filter((it) => typeof it.str === "string" && it.str.length > 0);
    let pageVisibleText = "";
    const microRuns = [];
    const offPageRuns = [];

    for (const item of textItems) {
      const str = item.str;
      if (item.fontName) fontSet.add(item.fontName);
      const t = item.transform || [12, 0, 0, 12, 0, 0];
      const fontHeight = Math.max(Math.hypot(t[0], t[1]), Math.hypot(t[2], t[3]));
      const tx = t[4];
      const ty = t[5];
      const trimmed = str.trim();

      if (trimmed) {
        pageVisibleText += `${str} `;
        if (fontHeight > 0 && fontHeight < 2.0) {
          microRuns.push({ text: trimmed, fontHeight: Number(fontHeight.toFixed(2)) });
        }
        const outOfBounds =
          tx < view[0] - 8 ||
          tx > view[2] + 8 ||
          ty < view[1] - 8 ||
          ty > view[3] + 8;
        if (outOfBounds) {
          offPageRuns.push({ text: trimmed, x: Math.round(tx), y: Math.round(ty) });
        }
      }
    }

    // Walk Operator List for 3 Tr invisible text, white-on-white camouflage, images & vector paths
    const gsStack = [];
    let gs = { renderMode: 0, fillLum: 0 };
    let invisibleTr3Buf = "";
    let whiteTextBuf = "";
    let imageCount = 0;
    let vectorOpCount = 0;

    const fnArray = opList.fnArray || [];
    const argsArray = opList.argsArray || [];
    for (let i = 0; i < fnArray.length; i += 1) {
      const fn = fnArray[i];
      const args = argsArray[i];
      if (fn === OPS.save) {
        gsStack.push({ ...gs });
      } else if (fn === OPS.restore) {
        if (gsStack.length) gs = gsStack.pop();
      } else if (fn === OPS.setTextRenderingMode) {
        gs.renderMode = Number(args?.[0] ?? 0);
      } else if (fn === OPS.setFillRGBColor) {
        const vec = (Array.isArray(args) || ArrayBuffer.isView(args)) && args.length >= 3
          ? args
          : args?.[0] && (Array.isArray(args[0]) || ArrayBuffer.isView(args[0])) && args[0].length >= 3
            ? args[0]
            : null;
        if (vec) {
          gs.fillLum = rgbLuminance(vec[0], vec[1], vec[2]);
        } else if (typeof args?.[0] === "string") {
          const hex = args[0].trim();
          if (hex.startsWith("#") && hex.length === 7) {
            const r = parseInt(hex.slice(1, 3), 16);
            const g = parseInt(hex.slice(3, 5), 16);
            const b = parseInt(hex.slice(5, 7), 16);
            gs.fillLum = rgbLuminance(r, g, b);
          } else {
            const rgbM = hex.match(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
            if (rgbM) gs.fillLum = rgbLuminance(Number(rgbM[1]), Number(rgbM[2]), Number(rgbM[3]));
          }
        }
      } else if (fn === OPS.setFillGray) {
        gs.fillLum = Number(args?.[0] ?? 0);
      } else if (fn === OPS.setFillCMYKColor) {
        const vec = (Array.isArray(args) || ArrayBuffer.isView(args)) && args.length >= 4
          ? args
          : args?.[0] && (Array.isArray(args[0]) || ArrayBuffer.isView(args[0])) && args[0].length >= 4
            ? args[0]
            : null;
        if (vec) {
          const [c, mVal, y, k] = vec;
          const r = (1 - c) * (1 - k);
          const g = (1 - mVal) * (1 - k);
          const b = (1 - y) * (1 - k);
          gs.fillLum = rgbLuminance(r, g, b);
        }
      } else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject) {
        imageCount += 1;
      } else if (fn === OPS.constructPath || fn === OPS.moveTo || fn === OPS.lineTo || fn === OPS.curveTo) {
        vectorOpCount += 1;
      } else if (fn === OPS.showText || fn === OPS.showSpacedText) {
        if (gs.renderMode === 3) {
          const snippet = extractGlyphsText(args?.[0]);
          if (snippet) invisibleTr3Buf += snippet;
        } else if (gs.fillLum > 0.96) {
          const snippet = extractGlyphsText(args?.[0]);
          if (snippet) whiteTextBuf += snippet;
        }
      }
    }

    const totalChars = pageVisibleText.trim().length;
    let composition = "Vector / Text";
    if (imageCount > 0 && totalChars === 0) composition = "Pure Raster (Comic / Scan)";
    else if (imageCount > 0 && totalChars > 0) composition = "Hybrid (Image + Text)";
    pageTelemetry.push({
      page: p,
      composition,
      images: imageCount,
      vectorOps: vectorOpCount,
      chars: totalChars,
      annotations: annotations.length,
    });

    // Record Hidden Findings + AI Prompt-Injection Checks
    const tr3Clean = invisibleTr3Buf.replace(/\s+/g, " ").trim();
    if (tr3Clean) {
      const piHits = detectPromptInjections(tr3Clean);
      const isBenignOcr =
        imageCount > 0 && totalChars > 0 && tr3Clean.length >= totalChars * 0.6 && piHits.length === 0;
      hiddenFindings.push({
        page: p,
        mechanism: "3 Tr Invisible Text",
        classification: piHits.length ? "danger" : isBenignOcr ? "benign" : "warn",
        note: piHits.length
          ? `AI Prompt-Injection Suspect (${piHits.join(", ")})`
          : isBenignOcr
            ? "Likely benign full-page OCR / accessibility text layer over raster image"
            : "Stealth invisible text rendering mode (3 Tr)",
        snippet: tr3Clean.slice(0, 260),
      });
      if (piHits.length) {
        promptInjections.push({ page: p, mechanism: "3 Tr Invisible Text", triggers: piHits, snippet: tr3Clean.slice(0, 260) });
      }
    }

    const whiteClean = whiteTextBuf.replace(/\s+/g, " ").trim();
    if (whiteClean) {
      const piHits = detectPromptInjections(whiteClean);
      hiddenFindings.push({
        page: p,
        mechanism: "White-on-White Camouflage",
        classification: piHits.length ? "danger" : "warn",
        note: piHits.length
          ? `AI Prompt-Injection Suspect (${piHits.join(", ")})`
          : "Near-white fill text (luminance > 0.96) potentially camouflaged on white background",
        snippet: whiteClean.slice(0, 260),
      });
      if (piHits.length) {
        promptInjections.push({ page: p, mechanism: "White-on-White", triggers: piHits, snippet: whiteClean.slice(0, 260) });
      }
    }

    if (microRuns.length) {
      const joined = microRuns.map((r) => r.text).join(" ").trim();
      const piHits = detectPromptInjections(joined);
      const minPt = Math.min(...microRuns.map((r) => r.fontHeight));
      hiddenFindings.push({
        page: p,
        mechanism: `Micro-Font (${minPt}pt)`,
        classification: piHits.length ? "danger" : "warn",
        note: piHits.length
          ? `AI Prompt-Injection Suspect (${piHits.join(", ")})`
          : `Sub-2pt micro-scale text (${microRuns.length} run${microRuns.length === 1 ? "" : "s"})`,
        snippet: joined.slice(0, 260),
      });
      if (piHits.length) {
        promptInjections.push({ page: p, mechanism: `Micro-Font (${minPt}pt)`, triggers: piHits, snippet: joined.slice(0, 260) });
      }
    }

    if (offPageRuns.length) {
      const joined = offPageRuns.map((r) => r.text).join(" ").trim();
      const piHits = detectPromptInjections(joined);
      hiddenFindings.push({
        page: p,
        mechanism: "Off-Page / Clipped Text",
        classification: piHits.length ? "danger" : "warn",
        note: piHits.length
          ? `AI Prompt-Injection Suspect (${piHits.join(", ")})`
          : `Text positioned outside visible CropBox (${offPageRuns.length} run${offPageRuns.length === 1 ? "" : "s"})`,
        snippet: joined.slice(0, 260),
      });
      if (piHits.length) {
        promptInjections.push({ page: p, mechanism: "Off-Page Text", triggers: piHits, snippet: joined.slice(0, 260) });
      }
    }

    // Layer 1: Annotations (/Link & /FileAttachment)
    for (const ann of annotations) {
      if (ann.subtype === "Link") {
        const rawUri = ann.url || ann.unsafeUrl || "";
        // Find overlapping visible text inside ann.rect for spoof detection
        let overlapText = "";
        if (ann.rect && textItems.length) {
          const hits = [];
          for (const it of textItems) {
            const t = it.transform || [12, 0, 0, 12, 0, 0];
            const h = Math.max(Math.hypot(t[0], t[1]), Math.hypot(t[2], t[3]), 10);
            const w = it.width || Math.max(10, it.str.length * h * 0.5);
            const box = [t[4], t[5] - h * 0.25, t[4] + w, t[5] + h];
            if (rectsOverlap(ann.rect, box, 6)) hits.push(it.str);
          }
          overlapText = hits.join(" ").replace(/\s+/g, " ").trim();
        }

        if (rawUri) {
          const safety = classifyLinkSafety(rawUri, { visibleText: overlapText });
          addLinkEntry({
            kind: "external",
            url: safety.url || rawUri,
            display: overlapText || rawUri,
            page: p,
            source: "Annotation",
            entityType: safety.blocked ? "Blocked URI" : "External Link",
            safety,
          });
        } else if (ann.dest) {
          addLinkEntry({
            kind: "internal",
            url: typeof ann.dest === "string" ? `#dest:${ann.dest}` : `#page-dest`,
            display: overlapText || "Internal Document Link",
            page: p,
            source: "Annotation",
            entityType: "Internal Jump",
            safety: { safe: true, blocked: false, severity: "clean", flags: [] },
          });
        }
      }
    }

    // Layer 2: Text & Hidden-Text Entity Mining
    for (const ent of extractEntitiesFromText(pageVisibleText)) {
      const safety = ent.category === "url" ? classifyLinkSafety(ent.value) : { safe: true, blocked: false, severity: "clean", flags: [] };
      addLinkEntry({
        kind: ent.category === "url" ? "external" : "entity",
        url: ent.value,
        display: ent.display || ent.value,
        page: p,
        source: "Visible Text",
        entityType: ent.entityType,
        safety,
      });
    }
    const hiddenCombined = `${tr3Clean} ${whiteClean}`;
    if (hiddenCombined.trim()) {
      for (const ent of extractEntitiesFromText(hiddenCombined)) {
        const safety = ent.category === "url" ? classifyLinkSafety(ent.value) : { safe: true, blocked: false, severity: "clean", flags: [] };
        addLinkEntry({
          kind: ent.category === "url" ? "external" : "entity",
          url: ent.value,
          display: ent.display || ent.value,
          page: p,
          source: "Hidden Text",
          entityType: ent.entityType,
          safety,
        });
      }
    }
  }

  // Layer 3: Raw Binary / Decompressed Stream Sweep URLs
  for (const item of rawScan.rawUrls) {
    const safety = classifyLinkSafety(item.url);
    // Avoid duplicating an URL already found in Annotations with exact same URL unless flagged
    const existingByUrl = Array.from(linkMap.values()).find((e) => e.url === (safety.url || item.url));
    if (existingByUrl) {
      existingByUrl.sources.add(item.source);
    } else {
      addLinkEntry({
        kind: "external",
        url: safety.url || item.url,
        display: item.url,
        page: 0,
        source: item.source,
        entityType: safety.blocked ? "Blocked URI" : "Orphaned Stream URI",
        safety,
      });
    }
  }

  // Process Attachments with SHA-256
  onProgress?.(93, "Computing attachment hashes & compiling forensic report…");
  const attachments = [];
  if (attachmentsObj && typeof attachmentsObj === "object") {
    for (const [name, att] of Object.entries(attachmentsObj)) {
      const contentBytes = att?.content instanceof Uint8Array ? att.content : new Uint8Array(att?.content || []);
      const hash = await sha256Hex(contentBytes);
      let textPreview = "";
      if (contentBytes.byteLength > 0 && contentBytes.byteLength <= 64 * 1024) {
        const ext = (att?.filename || name).toLowerCase();
        if (/\.(txt|md|json|xml|csv|html|js|py|log|yml|yaml)$/i.test(ext) || contentBytes.every((b) => b === 9 || b === 10 || b === 13 || (b >= 32 && b < 127))) {
          try {
            textPreview = new TextDecoder("utf-8", { fatal: false }).decode(contentBytes).slice(0, 4000);
          } catch {}
        }
      }
      attachments.push({
        name: att?.filename || name,
        description: att?.description || "",
        size: contentBytes.byteLength,
        sha256: hash,
        bytes: contentBytes,
        textPreview,
      });
    }
  }

  // Parse OCG Layers
  const ocgLayers = [];
  if (ocConfig && typeof ocConfig.getOrder === "function") {
    const order = ocConfig.getOrder() || [];
    const walkOrder = (items) => {
      for (const item of items) {
        if (typeof item === "string") {
          const group = ocConfig.getGroup(item);
          if (group) {
            ocgLayers.push({
              id: item,
              name: group.name || item,
              visible: Boolean(group.visible),
            });
          }
        } else if (Array.isArray(item)) {
          walkOrder(item);
        } else if (item && typeof item === "object" && Array.isArray(item.order)) {
          walkOrder(item.order);
        }
      }
    };
    walkOrder(order);
  }

  // Parse AcroForm Fields
  const formFields = [];
  if (fieldObjects && typeof fieldObjects === "object") {
    for (const [name, list] of Object.entries(fieldObjects)) {
      const first = Array.isArray(list) ? list[0] : list;
      if (!first) continue;
      formFields.push({
        name,
        type: first.type || "field",
        value: Array.isArray(first.value) ? first.value.join(", ") : String(first.value ?? ""),
        readonly: Boolean(first.readonly),
        hidden: Boolean(first.hidden),
        page: typeof first.page === "number" ? first.page + 1 : 0,
      });
    }
  }

  // Parse Metadata & Raw XMP
  const infoEntries = [];
  const rawInfo = metadataResult?.info || {};
  for (const [k, v] of Object.entries(rawInfo)) {
    if (v === null || v === undefined || v === "" || k === "Custom") continue;
    infoEntries.push({ key: k, value: k.includes("Date") ? formatPdfDate(String(v)) : String(v) });
  }
  if (rawInfo.Custom && typeof rawInfo.Custom === "object") {
    for (const [ck, cv] of Object.entries(rawInfo.Custom)) {
      if (cv !== null && cv !== undefined && cv !== "") {
        infoEntries.push({ key: `Custom:${ck}`, value: String(cv) });
      }
    }
  }
  let rawXmp = "";
  try {
    rawXmp = metadataResult?.metadata?.getRaw?.() || "";
  } catch {}

  const links = Array.from(linkMap.values()).map((l) => ({
    ...l,
    sources: Array.from(l.sources),
  }));

  // Deterministic Composite Risk Scoring
  const riskReasons = [];
  let riskPoints = 0;

  const highTriggers = rawScan.triggers.filter((t) => t.severity === "high");
  if (highTriggers.length || (jsActions && Object.keys(jsActions).length)) {
    riskPoints += 50;
    riskReasons.push(
      `Active execution triggers detected: ${highTriggers.map((t) => t.key).join(", ") || "JS Actions"}`
    );
  }

  const dangerLinks = links.filter((l) => l.safety?.severity === "danger" || l.safety?.blocked);
  if (dangerLinks.length) {
    riskPoints += 45;
    riskReasons.push(`${dangerLinks.length} blocked or spoofed link(s) detected`);
  }

  if (promptInjections.length) {
    riskPoints += 55;
    riskReasons.push(`${promptInjections.length} AI Prompt-Injection suspect hidden text run(s) detected`);
  }

  const stealthHidden = hiddenFindings.filter((h) => h.classification === "warn");
  if (stealthHidden.length) {
    riskPoints += 18;
    riskReasons.push(`${stealthHidden.length} stealth/hidden text run(s) (micro-font, white-on-white, or off-page)`);
  }

  const warnTriggers = rawScan.triggers.filter((t) => t.severity === "warn");
  if (warnTriggers.length) {
    riskPoints += 15;
    riskReasons.push(`Secondary PDF capabilities present: ${warnTriggers.map((t) => t.key).join(", ")}`);
  }

  if (rawScan.revisions > 1) {
    riskPoints += 8;
    riskReasons.push(`Incremental updates detected (${rawScan.revisions} %%EOF revisions)`);
  }

  if (attachments.length) {
    riskPoints += 6;
    riskReasons.push(`${attachments.length} embedded file attachment(s) inside PDF`);
  }

  let riskLevel = "Clean";
  let riskVariant = "clean";
  if (riskPoints >= 45) {
    riskLevel = "High Risk";
    riskVariant = "danger";
  } else if (riskPoints >= 18) {
    riskLevel = "Caution";
    riskVariant = "warn";
  } else if (riskPoints > 0) {
    riskLevel = "Info";
    riskVariant = "info";
  } else {
    riskReasons.push("No active scripts, spoofed URLs, or stealth hidden payloads detected.");
  }

  onProgress?.(100, "Forensic analysis complete.");

  return {
    scannedAt: new Date().toISOString(),
    title: storyMeta?.title || document.getElementById("reader-title")?.textContent || "Loaded PDF",
    slug: storyMeta?.slug || "local-pdf",
    totalPages,
    fingerprint,
    rawScan,
    permissions: decodePermissions(permissionsRaw),
    jsActionsCount: jsActions ? Object.keys(jsActions).length : 0,
    risk: { level: riskLevel, variant: riskVariant, score: Math.min(100, riskPoints), reasons: riskReasons },
    links,
    hiddenFindings,
    promptInjections,
    pageTelemetry,
    fontCount: fontSet.size,
    infoEntries,
    rawXmp,
    attachments,
    ocgLayers,
    ocConfig,
    formFields,
  };
}

/**
 * Creates and wires the Accessible Comic-Zine #inspector-dialog UI.
 */
export function createPdfInspector({ onGoToPage, onRerenderPages, onScanComplete } = {}) {
  let dialog = document.getElementById("inspector-dialog");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "inspector-dialog";
    dialog.className = "a11y-dialog inspector-dialog";
    dialog.setAttribute("closedby", "any");
    dialog.setAttribute("aria-labelledby", "inspector-dialog-title");
    dialog.innerHTML = `
      <div class="dialog-header">
        <div style="min-width: 0">
          <span class="comic-stamp" style="font-size: 0.72rem; margin-bottom: 4px">DEEP PDF FORENSICS</span>
          <h2 id="inspector-dialog-title" style="margin: 0">PDF Forensic Inspector</h2>
        </div>
        <div style="display: flex; align-items: center; gap: 6px; flex-shrink: 0">
          <button type="button" id="inspector-rescan-btn" class="btn btn-subtle btn-sm">Rescan</button>
          <button type="button" id="close-inspector-btn" class="btn btn-subtle btn-sm btn-icon" aria-label="Close PDF Inspector">&#10005;</button>
        </div>
      </div>

      <div id="inspector-progress-bar" class="inspector-progress" hidden>
        <div class="inspector-progress-row">
          <span id="inspector-progress-text" role="status" aria-live="polite">Initializing scan…</span>
          <button type="button" id="inspector-cancel-btn" class="btn btn-subtle btn-sm">Cancel</button>
        </div>
        <div class="inspector-progress-track">
          <div id="inspector-progress-fill" class="inspector-progress-fill"></div>
        </div>
      </div>

      <div class="inspector-tabs" role="tablist" aria-label="PDF forensic inspection sections">
        <button type="button" id="insp-tab-overview" class="panel-tab" role="tab" aria-selected="true" data-insp-tab="overview">Overview &amp; Security</button>
        <button type="button" id="insp-tab-links" class="panel-tab" role="tab" aria-selected="false" data-insp-tab="links">Links &amp; URLs <span id="insp-count-links" class="insp-count">0</span></button>
        <button type="button" id="insp-tab-hidden" class="panel-tab" role="tab" aria-selected="false" data-insp-tab="hidden">Hidden Data &amp; Layers <span id="insp-count-hidden" class="insp-count">0</span></button>
        <button type="button" id="insp-tab-meta" class="panel-tab" role="tab" aria-selected="false" data-insp-tab="meta">Metadata &amp; XMP</button>
        <button type="button" id="insp-tab-attachments" class="panel-tab" role="tab" aria-selected="false" data-insp-tab="attachments">Attachments <span id="insp-count-att" class="insp-count">0</span></button>
      </div>

      <div class="dialog-body inspector-body">
        <div id="insp-panel-overview" role="tabpanel" aria-labelledby="insp-tab-overview"></div>
        <div id="insp-panel-links" role="tabpanel" aria-labelledby="insp-tab-links" hidden></div>
        <div id="insp-panel-hidden" role="tabpanel" aria-labelledby="insp-tab-hidden" hidden></div>
        <div id="insp-panel-meta" role="tabpanel" aria-labelledby="insp-tab-meta" hidden></div>
        <div id="insp-panel-attachments" role="tabpanel" aria-labelledby="insp-tab-attachments" hidden></div>
      </div>

      <div class="dialog-footer inspector-footer">
        <span style="font-size: 0.78rem; color: var(--ink-muted)">100% Client-Side &middot; Zero Upload</span>
        <div class="inspector-export-actions">
          <button type="button" id="inspector-export-json" class="btn btn-subtle btn-sm" disabled>Export (.json)</button>
          <button type="button" id="inspector-export-md" class="btn btn-comic-gold btn-sm" disabled>Export (.md)</button>
        </div>
      </div>
    `;
    document.body.appendChild(dialog);
    attachSafariBackdropDismiss(dialog);
  }

  const closeBtn = dialog.querySelector("#close-inspector-btn");
  const rescanBtn = dialog.querySelector("#inspector-rescan-btn");
  const cancelBtn = dialog.querySelector("#inspector-cancel-btn");
  const progressBar = dialog.querySelector("#inspector-progress-bar");
  const progressText = dialog.querySelector("#inspector-progress-text");
  const progressFill = dialog.querySelector("#inspector-progress-fill");
  const exportJsonBtn = dialog.querySelector("#inspector-export-json");
  const exportMdBtn = dialog.querySelector("#inspector-export-md");

  const tabs = Array.from(dialog.querySelectorAll("[data-insp-tab]"));
  const panels = {
    overview: dialog.querySelector("#insp-panel-overview"),
    links: dialog.querySelector("#insp-panel-links"),
    hidden: dialog.querySelector("#insp-panel-hidden"),
    meta: dialog.querySelector("#insp-panel-meta"),
    attachments: dialog.querySelector("#insp-panel-attachments"),
  };

  let lastReport = null;
  let scannedDocRef = null;
  let activeAbort = null;
  let linkFilter = "all";
  let linkSearchQuery = "";

  function activateTab(key) {
    tabs.forEach((tab) => {
      const selected = tab.getAttribute("data-insp-tab") === key;
      tab.setAttribute("aria-selected", String(selected));
      tab.setAttribute("tabindex", selected ? "0" : "-1");
      if (selected) {
        try {
          tab.scrollIntoView({ block: "nearest", inline: "nearest" });
        } catch {}
      }
    });
    Object.entries(panels).forEach(([k, p]) => {
      if (p) p.hidden = k !== key;
    });
  }

  tabs.forEach((tab, idx) => {
    tab.addEventListener("click", () => activateTab(tab.getAttribute("data-insp-tab")));
    tab.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        const nextIdx = (idx + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
        tabs[nextIdx].focus();
        activateTab(tabs[nextIdx].getAttribute("data-insp-tab"));
      }
    });
  });

  closeBtn?.addEventListener("click", () => dialog.close());
  cancelBtn?.addEventListener("click", () => {
    activeAbort?.abort();
  });

  function renderOverview(rep) {
    const rasterCount = rep.pageTelemetry.filter((t) => t.composition.startsWith("Pure Raster")).length;
    const vectorCount = rep.pageTelemetry.filter((t) => t.composition.startsWith("Vector")).length;
    const hybridCount = rep.pageTelemetry.filter((t) => t.composition.startsWith("Hybrid")).length;
    const bytesPerPage = rep.totalPages ? formatBytes(Math.round(rep.rawScan.byteLength / rep.totalPages)) : "—";

    panels.overview.innerHTML = `
      <div class="insp-risk-banner" data-variant="${escapeHtml(rep.risk.variant)}">
        <div>
          <span class="insp-risk-pill" data-variant="${escapeHtml(rep.risk.variant)}">${escapeHtml(rep.risk.level)}</span>
          <strong style="margin-left: 8px">Forensic Risk Score: ${rep.risk.score}/100</strong>
        </div>
        <ul class="insp-reason-list">
          ${rep.risk.reasons.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}
        </ul>
      </div>

      <div class="insp-kv-grid">
        <div class="insp-stat-card">
          <div class="insp-stat-label">PDF Version</div>
          <div class="insp-stat-val">%PDF-${escapeHtml(rep.rawScan.pdfVersion)}</div>
        </div>
        <div class="insp-stat-card">
          <div class="insp-stat-label">File Size &amp; Density</div>
          <div class="insp-stat-val">${escapeHtml(formatBytes(rep.rawScan.byteLength))} (${escapeHtml(bytesPerPage)}/pg)</div>
        </div>
        <div class="insp-stat-card">
          <div class="insp-stat-label">Revisions (%%EOF)</div>
          <div class="insp-stat-val" data-warn="${rep.rawScan.revisions > 1}">${rep.rawScan.revisions} ${rep.rawScan.revisions > 1 ? "(Incremental edits)" : "(Single revision)"}</div>
        </div>
        <div class="insp-stat-card">
          <div class="insp-stat-label">Fast Web View / Lock</div>
          <div class="insp-stat-val">${rep.rawScan.linearized ? "Linearized" : "Standard"} &middot; ${rep.rawScan.encrypted ? "Encrypted" : "Unencrypted"}</div>
        </div>
      </div>

      <div class="insp-section">
        <div class="insp-section-head">
          <h3>SHA-256 Document Fingerprint</h3>
          <button type="button" id="insp-copy-sha-btn" class="btn btn-subtle btn-sm">Copy Hash</button>
        </div>
        <code class="insp-hash-box" id="insp-sha-code">${escapeHtml(rep.fingerprint)}</code>
      </div>

      <div class="insp-section">
        <h3>Active Capability &amp; Threat Triggers</h3>
        ${
          rep.rawScan.triggers.length
            ? `<div class="insp-chip-list">
                ${rep.rawScan.triggers
                  .map(
                    (t) => `
                  <span class="insp-badge" data-severity="${escapeHtml(t.severity)}" title="${escapeHtml(t.desc)}">
                    ${escapeHtml(t.key)} (&times;${t.count})
                  </span>
                `
                  )
                  .join("")}
              </div>`
            : `<p class="insp-muted">No active script, launch, or remote submission triggers detected.</p>`
        }
      </div>

      <div class="insp-section">
        <h3>Permissions &amp; Page Composition (${rep.totalPages} Pages &middot; ${rep.fontCount} Fonts)</h3>
        <div class="insp-chip-list" style="margin-bottom: 10px">
          ${rep.permissions
            .map(
              (pm) => `<span class="insp-badge" data-severity="${pm.allowed ? "clean" : "info"}">${pm.allowed ? "✓" : "✕"} ${escapeHtml(pm.label)}</span>`
            )
            .join("")}
        </div>
        <p class="insp-muted">
          Composition: <strong>${vectorCount}</strong> Vector/Text &middot; <strong>${hybridCount}</strong> Hybrid &middot; <strong>${rasterCount}</strong> Pure Raster (Comic/Scan)
          ${rep.rawScan.decompressedStreamsScanned ? ` &middot; Decompressed streams scanned: <strong>${rep.rawScan.decompressedStreamsScanned}</strong>` : ""}
        </p>
      </div>
    `;

    panels.overview.querySelector("#insp-copy-sha-btn")?.addEventListener("click", async (e) => {
      try {
        await navigator.clipboard.writeText(rep.fingerprint);
        e.currentTarget.textContent = "Copied ✓";
        window.setTimeout(() => {
          e.currentTarget.textContent = "Copy Hash";
        }, 1600);
      } catch {}
    });
  }

  function renderLinks(rep) {
    const counts = {
      all: rep.links.length,
      external: rep.links.filter((l) => l.kind === "external").length,
      internal: rep.links.filter((l) => l.kind === "internal").length,
      warnings: rep.links.filter((l) => l.safety?.severity === "danger" || l.safety?.severity === "warn" || l.safety?.blocked).length,
      entity: rep.links.filter((l) => l.kind === "entity").length,
      qr: rep.links.filter((l) => l.sources.includes("QR Code")).length,
    };

    const hasBarcode = typeof window.BarcodeDetector === "function";

    panels.links.innerHTML = `
      <div class="insp-links-toolbar">
        <div class="insp-filter-pills" role="group" aria-label="Filter extracted links">
          ${[
            ["all", `All (${counts.all})`],
            ["external", `External (${counts.external})`],
            ["internal", `Internal (${counts.internal})`],
            ["warnings", `Warnings (${counts.warnings})`],
            ["entity", `Entities / DOIs (${counts.entity})`],
            ["qr", `QR Codes (${counts.qr})`],
          ]
            .map(
              ([k, lbl]) =>
                `<button type="button" class="btn btn-subtle btn-sm insp-filter-btn" data-link-filter="${k}" aria-pressed="${linkFilter === k}">${escapeHtml(lbl)}</button>`
            )
            .join("")}
        </div>
        <div class="insp-links-search-row">
          <label for="insp-link-search" class="sr-only">Filter links and URLs</label>
          <input id="insp-link-search" type="search" class="insp-search-input" placeholder="Filter URLs, DOIs, hosts, warnings…" value="${escapeHtml(linkSearchQuery)}" />
          <button type="button" id="insp-qr-scan-btn" class="btn btn-comic-gold btn-sm">Scan Pages for QR Codes</button>
        </div>
        ${
          !hasBarcode
            ? `<p class="insp-muted" style="margin: 4px 0 0; font-size: 0.78rem">Note: Optical QR scan requires Chromium/Edge <code>BarcodeDetector</code> API.</p>`
            : ""
        }
        <div id="insp-qr-status" class="insp-muted" role="status" aria-live="polite" style="font-size: 0.8rem"></div>
      </div>

      <div id="insp-links-results" class="insp-list"></div>
    `;

    const resultsEl = panels.links.querySelector("#insp-links-results");

    const paintFilteredList = () => {
      const filtered = rep.links.filter((l) => {
        if (linkFilter === "external" && l.kind !== "external") return false;
        if (linkFilter === "internal" && l.kind !== "internal") return false;
        if (linkFilter === "warnings" && !(l.safety?.severity === "danger" || l.safety?.severity === "warn" || l.safety?.blocked)) return false;
        if (linkFilter === "entity" && l.kind !== "entity") return false;
        if (linkFilter === "qr" && !l.sources.includes("QR Code")) return false;
        if (linkSearchQuery) {
          const q = linkSearchQuery.toLowerCase();
          const hay = `${l.url} ${l.display} ${l.entityType} ${l.sources.join(" ")} ${(l.safety?.flags || []).join(" ")}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      resultsEl.innerHTML = filtered.length
        ? filtered
            .map((l, idx) => {
              const sev = l.safety?.severity || "clean";
              return `
                <article class="insp-card" data-severity="${escapeHtml(sev)}">
                  <div class="insp-card-top">
                    <div class="insp-chip-list">
                      <span class="insp-badge" data-severity="${escapeHtml(sev)}">${escapeHtml(l.entityType || "Link")}</span>
                      ${l.sources.map((s) => `<span class="insp-source-pill">${escapeHtml(s)}</span>`).join("")}
                      ${l.page ? `<span class="insp-source-pill">Page ${l.page}</span>` : `<span class="insp-source-pill">Global Stream</span>`}
                    </div>
                    <div style="display: flex; gap: 6px; flex-shrink: 0">
                      ${l.page ? `<button type="button" class="btn btn-subtle btn-sm" data-insp-jump="${l.page}">Page ${l.page}</button>` : ""}
                      <button type="button" class="btn btn-subtle btn-sm" data-insp-copy-idx="${idx}">Copy</button>
                    </div>
                  </div>
                  <div class="insp-url-line">${escapeHtml(l.url)}</div>
                  ${l.display && l.display !== l.url ? `<div class="insp-muted" style="font-size: 0.8rem">Visible text: ${escapeHtml(l.display)}</div>` : ""}
                  ${
                    l.safety?.flags?.length
                      ? `<div class="insp-warning-box">${l.safety.flags.map((f) => `<div>&#9888; ${escapeHtml(f)}</div>`).join("")}</div>`
                      : ""
                  }
                </article>
              `;
            })
            .join("")
        : `<p class="insp-muted">No links or entities match the current filter.</p>`;

      resultsEl.querySelectorAll("[data-insp-jump]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const pg = Number(btn.getAttribute("data-insp-jump"));
          dialog.close();
          onGoToPage?.(pg);
        });
      });

      resultsEl.querySelectorAll("[data-insp-copy-idx]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const item = filtered[Number(btn.getAttribute("data-insp-copy-idx"))];
          if (!item) return;
          try {
            await navigator.clipboard.writeText(item.url);
            btn.textContent = "Copied ✓";
            window.setTimeout(() => {
              btn.textContent = "Copy";
            }, 1400);
          } catch {}
        });
      });
    };

    paintFilteredList();

    panels.links.querySelectorAll("[data-link-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        linkFilter = btn.getAttribute("data-link-filter");
        panels.links.querySelectorAll("[data-link-filter]").forEach((b) => {
          b.setAttribute("aria-pressed", String(b.getAttribute("data-link-filter") === linkFilter));
        });
        paintFilteredList();
      });
    });

    const searchInput = panels.links.querySelector("#insp-link-search");
    searchInput?.addEventListener("input", () => {
      linkSearchQuery = searchInput.value;
      paintFilteredList();
    });

    panels.links.querySelector("#insp-qr-scan-btn")?.addEventListener("click", async () => {
      const statusEl = panels.links.querySelector("#insp-qr-status");
      if (typeof window.BarcodeDetector !== "function") {
        if (statusEl) statusEl.textContent = "Optical QR scan requires Chromium/Edge BarcodeDetector API (not supported in this browser).";
        return;
      }
      if (!state.pdfDoc) return;
      if (statusEl) statusEl.textContent = "Scanning PDF pages for QR codes & barcodes…";
      try {
        const detector = new window.BarcodeDetector({ formats: ["qr_code", "aztec", "data_matrix", "pdf417"] });
        let foundCount = 0;
        for (let p = 1; p <= state.pdfDoc.numPages; p += 1) {
          const page = await state.pdfDoc.getPage(p);
          const vp = page.getViewport({ scale: 1.4 });
          const canvas = document.createElement("canvas");
          canvas.width = Math.floor(vp.width);
          canvas.height = Math.floor(vp.height);
          const ctx = canvas.getContext("2d", { alpha: false });
          await page.render({ canvasContext: ctx, viewport: vp }).promise;
          const codes = await detector.detect(canvas);
          for (const code of codes) {
            const val = String(code.rawValue || "").trim();
            if (!val) continue;
            foundCount += 1;
            const safety = classifyLinkSafety(val);
            rep.links.push({
              kind: "external",
              url: safety.url || val,
              display: val,
              page: p,
              sources: ["QR Code"],
              entityType: `Optical ${code.format || "QR"}`,
              safety,
            });
          }
          canvas.width = 0;
          canvas.height = 0;
        }
        updateBadgeCounts(rep);
        renderLinks(rep);
        const st = panels.links.querySelector("#insp-qr-status");
        if (st) st.textContent = foundCount ? `Found ${foundCount} QR/barcode payload(s)!` : "Optical scan complete — no QR codes found.";
      } catch (err) {
        if (statusEl) statusEl.textContent = `Optical QR scan could not run: ${err?.message || "unsupported format"}`;
      }
    });
  }

  function renderHiddenAndLayers(rep) {
    panels.hidden.innerHTML = `
      ${
        rep.promptInjections.length
          ? `<div class="insp-risk-banner" data-variant="danger" style="margin-bottom: 12px">
              <strong>&#9888; AI Prompt-Injection Suspect Detected (${rep.promptInjections.length})</strong>
              <p style="margin: 6px 0 0; font-size: 0.84rem">Stealth hidden text matched known LLM prompt-injection patterns. Inspect carefully before passing this PDF to AI assistants.</p>
            </div>`
          : ""
      }

      <div class="insp-section">
        <h3>Hidden, Invisible (3 Tr), Micro-Font &amp; Camouflaged Text (${rep.hiddenFindings.length})</h3>
        ${
          rep.hiddenFindings.length
            ? `<div class="insp-list">
                ${rep.hiddenFindings
                  .map(
                    (h) => `
                  <article class="insp-card" data-severity="${escapeHtml(h.classification)}">
                    <div class="insp-card-top">
                      <div class="insp-chip-list">
                        <span class="insp-badge" data-severity="${escapeHtml(h.classification)}">${escapeHtml(h.mechanism)}</span>
                        <span class="insp-source-pill">Page ${h.page}</span>
                      </div>
                      <button type="button" class="btn btn-subtle btn-sm" data-insp-jump="${h.page}">Page ${h.page}</button>
                    </div>
                    <div style="font-size: 0.84rem; font-weight: 700; margin-top: 4px">${escapeHtml(h.note)}</div>
                    <pre class="insp-code-snippet">${escapeHtml(h.snippet)}</pre>
                  </article>
                `
                  )
                  .join("")}
              </div>`
            : `<p class="insp-muted">No invisible (3 Tr), micro-font (&lt;2pt), off-page, or white-on-white hidden text detected.</p>`
        }
      </div>

      <div class="insp-section">
        <h3>Optional Content Groups / PDF Layers (${rep.ocgLayers.length})</h3>
        ${
          rep.ocgLayers.length
            ? `<div class="insp-list">
                ${rep.ocgLayers
                  .map(
                    (layer) => `
                  <label class="toggle-row">
                    <span><strong>${escapeHtml(layer.name)}</strong><br /><small>OCG ID: ${escapeHtml(layer.id)}</small></span>
                    <input type="checkbox" data-ocg-id="${escapeHtml(layer.id)}" ${layer.visible ? "checked" : ""} />
                  </label>
                `
                  )
                  .join("")}
              </div>`
            : `<p class="insp-muted">This PDF does not define toggleable Optional Content Group (OCG) layers.</p>`
        }
      </div>

      <div class="insp-section">
        <h3>AcroForm Fields (${rep.formFields.length})</h3>
        ${
          rep.formFields.length
            ? `<div class="insp-table-wrap">
                <table class="insp-table">
                  <thead><tr><th>Field Name</th><th>Type</th><th>Value</th><th>Flags</th></tr></thead>
                  <tbody>
                    ${rep.formFields
                      .map(
                        (f) => `<tr>
                          <td><code>${escapeHtml(f.name)}</code></td>
                          <td>${escapeHtml(f.type)}</td>
                          <td>${escapeHtml(f.value || "—")}</td>
                          <td>${escapeHtml([f.hidden ? "Hidden" : "", f.readonly ? "Read-Only" : ""].filter(Boolean).join(", ") || "Editable")}</td>
                        </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<p class="insp-muted">No interactive or hidden AcroForm fields found.</p>`
        }
      </div>
    `;

    panels.hidden.querySelectorAll("[data-insp-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pg = Number(btn.getAttribute("data-insp-jump"));
        dialog.close();
        onGoToPage?.(pg);
      });
    });

    panels.hidden.querySelectorAll("[data-ocg-id]").forEach((chk) => {
      chk.addEventListener("change", () => {
        const id = chk.getAttribute("data-ocg-id");
        if (rep.ocConfig && typeof rep.ocConfig.setVisibility === "function") {
          rep.ocConfig.setVisibility(id, chk.checked);
          state.optionalContentConfig = rep.ocConfig;
          const layer = rep.ocgLayers.find((l) => l.id === id);
          if (layer) layer.visible = chk.checked;
          onRerenderPages?.();
          announce(`PDF layer ${layer?.name || id} ${chk.checked ? "shown" : "hidden"}.`);
        }
      });
    });
  }

  function renderMetadata(rep) {
    panels.meta.innerHTML = `
      <div class="insp-section">
        <h3>PDF Info Dictionary (${rep.infoEntries.length} fields)</h3>
        ${
          rep.infoEntries.length
            ? `<div class="insp-table-wrap">
                <table class="insp-table">
                  <thead><tr><th>Key</th><th>Value</th></tr></thead>
                  <tbody>
                    ${rep.infoEntries
                      .map((e) => `<tr><td><strong>${escapeHtml(e.key)}</strong></td><td>${escapeHtml(e.value)}</td></tr>`)
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<p class="insp-muted">No Info Dictionary metadata entries present.</p>`
        }
      </div>

      <div class="insp-section">
        <div class="insp-section-head">
          <h3>Raw XMP XML Packet</h3>
          ${rep.rawXmp ? `<button type="button" id="insp-copy-xmp-btn" class="btn btn-subtle btn-sm">Copy XMP</button>` : ""}
        </div>
        ${
          rep.rawXmp
            ? `<details class="insp-details" open><summary>View Raw XMP XML (${rep.rawXmp.length} chars)</summary><pre class="insp-code-snippet">${escapeHtml(rep.rawXmp)}</pre></details>`
            : `<p class="insp-muted">No embedded XMP XML metadata packet found.</p>`
        }
      </div>
    `;

    panels.meta.querySelector("#insp-copy-xmp-btn")?.addEventListener("click", async (e) => {
      try {
        await navigator.clipboard.writeText(rep.rawXmp);
        e.currentTarget.textContent = "Copied ✓";
        window.setTimeout(() => {
          e.currentTarget.textContent = "Copy XMP";
        }, 1400);
      } catch {}
    });
  }

  function renderAttachments(rep) {
    panels.attachments.innerHTML = `
      <div class="insp-section">
        <h3>Embedded File Attachments (${rep.attachments.length})</h3>
        ${
          rep.attachments.length
            ? `<div class="insp-list">
                ${rep.attachments
                  .map(
                    (att, idx) => `
                  <article class="insp-card">
                    <div class="insp-card-top">
                      <div>
                        <strong>${escapeHtml(att.name)}</strong>
                        <span class="insp-source-pill" style="margin-left: 6px">${escapeHtml(formatBytes(att.size))}</span>
                      </div>
                      <button type="button" class="btn btn-primary btn-sm" data-att-dl="${idx}">Download</button>
                    </div>
                    ${att.description ? `<p class="insp-muted" style="margin: 4px 0">${escapeHtml(att.description)}</p>` : ""}
                    <div style="font-size: 0.76rem; color: var(--ink-muted); margin-top: 6px">SHA-256: <code style="word-break: break-all">${escapeHtml(att.sha256)}</code></div>
                    ${att.textPreview ? `<details class="insp-details" style="margin-top: 8px"><summary>Preview UTF-8 text</summary><pre class="insp-code-snippet">${escapeHtml(att.textPreview)}</pre></details>` : ""}
                  </article>
                `
                  )
                  .join("")}
              </div>`
            : `<p class="insp-muted">No embedded file attachments found in this PDF.</p>`
        }
      </div>
    `;

    panels.attachments.querySelectorAll("[data-att-dl]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const att = rep.attachments[Number(btn.getAttribute("data-att-dl"))];
        if (!att) return;
        const blob = new Blob([att.bytes], { type: "application/octet-stream" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = att.name || "attachment.bin";
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      });
    });
  }

  function updateBadgeCounts(rep) {
    const lc = dialog.querySelector("#insp-count-links");
    const hc = dialog.querySelector("#insp-count-hidden");
    const ac = dialog.querySelector("#insp-count-att");
    if (lc) lc.textContent = String(rep.links.length);
    if (hc) hc.textContent = String(rep.hiddenFindings.length + rep.ocgLayers.length);
    if (ac) ac.textContent = String(rep.attachments.length);
  }

  function buildSerializableReport(rep) {
    return {
      tool: "SC-StoryTimes Deep PDF Forensic Inspector",
      scannedAt: rep.scannedAt,
      title: rep.title,
      totalPages: rep.totalPages,
      sha256: rep.fingerprint,
      pdfVersion: rep.rawScan.pdfVersion,
      fileBytes: rep.rawScan.byteLength,
      linearized: rep.rawScan.linearized,
      encrypted: rep.rawScan.encrypted,
      revisions: rep.rawScan.revisions,
      eofOffsets: rep.rawScan.eofOffsets,
      risk: rep.risk,
      triggers: rep.rawScan.triggers,
      permissions: rep.permissions,
      links: rep.links,
      hiddenFindings: rep.hiddenFindings,
      promptInjections: rep.promptInjections,
      metadata: rep.infoEntries,
      attachments: rep.attachments.map(({ bytes, ...rest }) => rest),
      ocgLayers: rep.ocgLayers,
      formFields: rep.formFields,
      pageTelemetry: rep.pageTelemetry,
    };
  }

  function buildMarkdownReport(rep) {
    const lines = [
      `# SC-StoryTimes — PDF Forensic Inspection Report`,
      ``,
      `- **Document:** ${rep.title}`,
      `- **Scanned At:** ${rep.scannedAt}`,
      `- **SHA-256:** \`${rep.fingerprint}\``,
      `- **PDF Version:** %PDF-${rep.rawScan.pdfVersion} | **Size:** ${formatBytes(rep.rawScan.byteLength)} | **Pages:** ${rep.totalPages}`,
      `- **Revisions (%%EOF):** ${rep.rawScan.revisions} | **Linearized:** ${rep.rawScan.linearized ? "Yes" : "No"} | **Encrypted:** ${rep.rawScan.encrypted ? "Yes" : "No"}`,
      `- **Risk Assessment:** **${rep.risk.level}** (${rep.risk.score}/100)`,
      ``,
      `## Risk Reasons`,
      ...rep.risk.reasons.map((r) => `- ${r}`),
      ``,
      `## Active Capability Triggers (${rep.rawScan.triggers.length})`,
      ...(rep.rawScan.triggers.length
        ? rep.rawScan.triggers.map((t) => `- \`${t.key}\` (x${t.count}) — ${t.desc}`)
        : [`- None detected.`]),
      ``,
      `## Extracted Links & Entities (${rep.links.length})`,
      ...(rep.links.length
        ? rep.links.map(
            (l) =>
              `- [Page ${l.page || "Stream"}] (${l.sources.join(", ")}) \`${l.url}\`${l.safety?.flags?.length ? ` — **WARNING:** ${l.safety.flags.join("; ")}` : ""}`
          )
        : [`- None found.`]),
      ``,
      `## Hidden Data & Prompt-Injection Findings (${rep.hiddenFindings.length})`,
      ...(rep.hiddenFindings.length
        ? rep.hiddenFindings.map((h) => `- [Page ${h.page}] **${h.mechanism}** (${h.note}): \`${h.snippet.replace(/`/g, "'")}\``)
        : [`- None detected.`]),
      ``,
      `## Metadata (${rep.infoEntries.length})`,
      ...(rep.infoEntries.length ? rep.infoEntries.map((e) => `- **${e.key}:** ${e.value}`) : [`- None present.`]),
      ``,
      `## Attachments (${rep.attachments.length})`,
      ...(rep.attachments.length
        ? rep.attachments.map((a) => `- **${a.name}** (${formatBytes(a.size)}) — SHA-256: \`${a.sha256}\``)
        : [`- None present.`]),
      ``,
    ];
    return lines.join("\n");
  }

  function triggerDownload(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  exportJsonBtn?.addEventListener("click", () => {
    if (!lastReport) return;
    const json = JSON.stringify(buildSerializableReport(lastReport), null, 2);
    triggerDownload(json, `${lastReport.slug || "pdf"}-forensic-report.json`, "application/json;charset=utf-8");
    announce("Exported PDF forensic JSON report.");
  });

  exportMdBtn?.addEventListener("click", () => {
    if (!lastReport) return;
    const md = buildMarkdownReport(lastReport);
    triggerDownload(md, `${lastReport.slug || "pdf"}-forensic-report.md`, "text/markdown;charset=utf-8");
    announce("Exported PDF forensic Markdown report.");
  });

  async function runScan({ force = false } = {}) {
    if (!state.pdfDoc) {
      panels.overview.innerHTML = `<p class="insp-muted">Open a published comic issue or local PDF first to run forensic inspection.</p>`;
      return null;
    }
    if (!force && lastReport && scannedDocRef === state.pdfDoc) {
      return lastReport;
    }
    activeAbort?.abort();
    activeAbort = new AbortController();
    const { signal } = activeAbort;

    progressBar.hidden = false;
    progressFill.style.width = "6%";
    progressText.textContent = "Starting deep client-side PDF inspection…";
    exportJsonBtn.disabled = true;
    exportMdBtn.disabled = true;
    rescanBtn.disabled = true;

    try {
      const report = await runDeepPdfInspection({
        pdfDoc: state.pdfDoc,
        rawBytes: state.rawPdfBytes,
        storyMeta: state.story,
        signal,
        onProgress: (pct, msg) => {
          progressFill.style.width = `${pct}%`;
          progressText.textContent = msg;
        },
      });
      lastReport = report;
      scannedDocRef = state.pdfDoc;
      updateBadgeCounts(report);
      renderOverview(report);
      renderLinks(report);
      renderHiddenAndLayers(report);
      renderMetadata(report);
      renderAttachments(report);
      exportJsonBtn.disabled = false;
      exportMdBtn.disabled = false;
      onScanComplete?.(report);
      return report;
    } catch (err) {
      if (err?.name === "AbortError") {
        progressText.textContent = "Scan cancelled.";
      } else {
        panels.overview.innerHTML = `<p class="insp-muted">Could not complete inspection: ${escapeHtml(err?.message || "unknown error")}</p>`;
      }
      return null;
    } finally {
      rescanBtn.disabled = false;
      progressBar.hidden = true;
    }
  }

  rescanBtn?.addEventListener("click", () => runScan({ force: true }));

  async function openModal(trigger, { tab = "overview", forceRescan = false } = {}) {
    activateTab(tab);
    if (!dialog.open) dialog.showModal();
    await runScan({ force: forceRescan });
    announce("Opened PDF Forensic Inspector.");
  }

  function resetForNewDocument() {
    activeAbort?.abort();
    lastReport = null;
    scannedDocRef = null;
    linkFilter = "all";
    linkSearchQuery = "";
    state.optionalContentConfig = null;
    if (exportJsonBtn) exportJsonBtn.disabled = true;
    if (exportMdBtn) exportMdBtn.disabled = true;
  }

  return {
    openModal,
    resetForNewDocument,
    getLastReport: () => lastReport,
  };
}
