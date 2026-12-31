/* ==========================================================================
   SC-StoryTimes — In-PDF Full-Text Search & On-Canvas Bounding-Box Highlighter
   - Triggered by Ctrl+F / Cmd+F, Desktop Dock, or Mobile Menu ("Find in PDF")
   - Searches embedded PDF text via PDF.js getTextContent() with exact word boxes
   - Hybrid Fallback: searches story.pages[] transcripts on pure-raster comic pages
   - Live Match X of Y, Enter / Shift+Enter, Case-Sensitive toggle, Esc to close
   ========================================================================== */

import * as pdfjsLib from "../../vendor/pdfjs/pdf.min.mjs";
import { announce } from "../prefs.js";
import { dom, escapeHtml, state } from "./state.js";

export function createPdfSearch({ onGoToPage } = {}) {
  const bar = document.getElementById("pdf-find-bar");
  const input = document.getElementById("pdf-find-input");
  const countEl = document.getElementById("pdf-find-count");
  const prevBtn = document.getElementById("pdf-find-prev-btn");
  const nextBtn = document.getElementById("pdf-find-next-btn");
  const caseBtn = document.getElementById("pdf-find-case-btn");
  const closeBtn = document.getElementById("pdf-find-close-btn");

  let isOpen = false;
  let caseSensitive = false;
  let query = "";
  let matches = []; // [{ page, type: "pdf"|"transcript", itemIdx, startOffset, length, snippet }]
  let activeIndex = -1;
  let indexedDocRef = null;
  let pageIndexCache = new Map(); // page -> { items: [...], hasPdfText: boolean }
  let searchSeq = 0;

  async function ensurePageIndex(pageNum) {
    if (!state.pdfDoc) return null;
    if (indexedDocRef !== state.pdfDoc) {
      indexedDocRef = state.pdfDoc;
      pageIndexCache.clear();
    }
    if (pageIndexCache.has(pageNum)) return pageIndexCache.get(pageNum);

    let textContent = state.textContentCache?.get(pageNum);
    if (!textContent) {
      try {
        const page = await state.pdfDoc.getPage(pageNum);
        textContent = await page.getTextContent({ includeMarkedContent: true });
        state.textContentCache?.set(pageNum, textContent);
      } catch {
        textContent = { items: [] };
      }
    }
    const items = (textContent.items || []).filter((it) => typeof it.str === "string" && it.str.length > 0);
    const entry = { items, hasPdfText: items.length > 0 };
    pageIndexCache.set(pageNum, entry);
    return entry;
  }

  function clearAllHighlights() {
    dom.pagesContainer?.querySelectorAll(".pdf-search-layer").forEach((el) => el.remove());
  }

  function renderHighlightsForPage(pageNum, slot, cssVp) {
    if (!slot || !cssVp) return;
    slot.querySelector(".pdf-search-layer")?.remove();
    if (!isOpen || !query || !matches.length) return;

    const pageMatches = matches
      .map((m, globalIdx) => ({ ...m, globalIdx }))
      .filter((m) => m.page === pageNum);
    if (!pageMatches.length) return;

    const layer = document.createElement("div");
    layer.className = "pdf-search-layer";
    layer.setAttribute("aria-hidden", "true");

    const pageIdx = pageIndexCache.get(pageNum);
    let renderedBoxes = 0;

    for (const m of pageMatches) {
      if (m.type === "pdf" && pageIdx?.items?.[m.itemIdx]) {
        const item = pageIdx.items[m.itemIdx];
        const tx = pdfjsLib.Util.transform(cssVp.transform, item.transform);
        const fontHeight = Math.max(8, Math.hypot(tx[2], tx[3]) || Math.hypot(tx[0], tx[1]));
        const totalWidth = Math.max(12, (item.width || 0) * cssVp.scale);
        const strLen = Math.max(1, item.str.length);
        const ratioStart = m.startOffset / strLen;
        const ratioLen = Math.max(0.08, m.length / strLen);

        const left = tx[4] + totalWidth * ratioStart;
        const top = tx[5] - fontHeight * 0.92;
        const width = Math.max(10, totalWidth * ratioLen);
        const height = Math.max(12, fontHeight * 1.15);

        const box = document.createElement("span");
        box.className = m.globalIdx === activeIndex ? "pdf-search-highlight is-active" : "pdf-search-highlight";
        box.style.left = `${left}px`;
        box.style.top = `${top}px`;
        box.style.width = `${width}px`;
        box.style.height = `${height}px`;
        layer.appendChild(box);
        renderedBoxes += 1;
      }
    }

    // Hybrid Transcript Match badge on pure-raster comic pages
    if (renderedBoxes === 0 && pageMatches.some((m) => m.type === "transcript")) {
      const activeHere = pageMatches.some((m) => m.globalIdx === activeIndex);
      const badge = document.createElement("div");
      badge.className = activeHere
        ? "pdf-search-highlight pdf-transcript-match-pill is-active"
        : "pdf-search-highlight pdf-transcript-match-pill";
      badge.textContent = `Transcript Match: "${query}"`;
      layer.appendChild(badge);
    }

    slot.appendChild(layer);
  }

  function repaintVisibleHighlights() {
    if (!dom.pagesContainer) return;
    dom.pagesContainer.querySelectorAll(".pdf-page-slot").forEach((slot) => {
      const pg = Number(slot.dataset.pageNumber);
      const vp = state.pageViewports?.get(pg);
      if (vp) renderHighlightsForPage(pg, slot, vp);
    });
  }

  function updateCounterUI() {
    if (!countEl) return;
    if (!query) {
      countEl.textContent = "";
      if (prevBtn) prevBtn.disabled = true;
      if (nextBtn) nextBtn.disabled = true;
      return;
    }
    if (!matches.length) {
      countEl.textContent = "0 matches";
      if (prevBtn) prevBtn.disabled = true;
      if (nextBtn) nextBtn.disabled = true;
      return;
    }
    const active = matches[activeIndex];
    const suffix = active?.type === "transcript" ? " (Transcript Match)" : "";
    countEl.textContent = `Match ${activeIndex + 1} of ${matches.length}${suffix}`;
    if (prevBtn) prevBtn.disabled = false;
    if (nextBtn) nextBtn.disabled = false;
  }

  function jumpToMatch(index) {
    if (!matches.length) return;
    activeIndex = ((index % matches.length) + matches.length) % matches.length;
    const match = matches[activeIndex];
    updateCounterUI();
    if (match.page !== state.currentPage) {
      onGoToPage?.(match.page);
    } else {
      repaintVisibleHighlights();
    }
    const suffix = match.type === "transcript" ? " (Transcript Match)" : "";
    announce(`Match ${activeIndex + 1} of ${matches.length}, Page ${match.page}${suffix}`);
  }

  async function runSearch(rawQuery) {
    const mySeq = ++searchSeq;
    query = String(rawQuery || "").trim();
    matches = [];
    activeIndex = -1;

    if (!query || !state.pdfDoc) {
      clearAllHighlights();
      updateCounterUI();
      return;
    }

    if (countEl) countEl.textContent = "Searching…";
    const needle = caseSensitive ? query : query.toLowerCase();

    for (let p = 1; p <= state.totalPages; p += 1) {
      if (mySeq !== searchSeq) return;
      const idx = await ensurePageIndex(p);
      if (idx?.hasPdfText) {
        idx.items.forEach((item, itemIdx) => {
          const hay = caseSensitive ? item.str : item.str.toLowerCase();
          let pos = hay.indexOf(needle);
          while (pos !== -1) {
            matches.push({
              page: p,
              type: "pdf",
              itemIdx,
              startOffset: pos,
              length: query.length,
            });
            pos = hay.indexOf(needle, pos + needle.length);
          }
        });
      } else if (state.story?.pages?.length) {
        const meta = state.story.pages.find((pg) => pg.page === p);
        if (meta) {
          const combined = `${meta.heading || ""} ${meta.transcript || ""} ${meta.alt || ""}`;
          const hay = caseSensitive ? combined : combined.toLowerCase();
          if (hay.includes(needle)) {
            matches.push({
              page: p,
              type: "transcript",
              itemIdx: -1,
              startOffset: 0,
              length: query.length,
            });
          }
        }
      }
      if (p % 4 === 0) await new Promise((r) => setTimeout(r, 0));
    }

    if (mySeq !== searchSeq) return;

    if (matches.length) {
      // Prefer first match on or after currentPage
      const startIdx = matches.findIndex((m) => m.page >= state.currentPage);
      jumpToMatch(startIdx >= 0 ? startIdx : 0);
    } else {
      clearAllHighlights();
      updateCounterUI();
      announce(`No matches for ${query}.`);
    }
  }

  let debounceTimer = null;
  input?.addEventListener("input", () => {
    window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => runSearch(input.value), 120);
  });

  input?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (matches.length) {
        jumpToMatch(activeIndex + (e.shiftKey ? -1 : 1));
      } else {
        runSearch(input.value);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  });

  prevBtn?.addEventListener("click", () => jumpToMatch(activeIndex - 1));
  nextBtn?.addEventListener("click", () => jumpToMatch(activeIndex + 1));
  caseBtn?.addEventListener("click", () => {
    caseSensitive = !caseSensitive;
    caseBtn.setAttribute("aria-pressed", String(caseSensitive));
    runSearch(input?.value || "");
  });
  closeBtn?.addEventListener("click", close);

  function open() {
    if (!bar) return;
    isOpen = true;
    bar.hidden = false;
    input?.focus();
    input?.select();
    if (input?.value.trim()) {
      runSearch(input.value);
    }
    announce("Opened in-PDF find bar.");
  }

  function close() {
    if (!bar || !isOpen) return;
    isOpen = false;
    bar.hidden = true;
    input?.blur();
    dom.pdfStage?.focus({ preventScroll: true });
    clearAllHighlights();
    announce("Closed in-PDF find bar.");
  }

  function resetForNewDocument() {
    indexedDocRef = null;
    pageIndexCache.clear();
    matches = [];
    activeIndex = -1;
    query = "";
    if (input) input.value = "";
    if (countEl) countEl.textContent = "";
    clearAllHighlights();
  }

  return {
    open,
    close,
    isOpen: () => isOpen,
    renderHighlightsForPage,
    resetForNewDocument,
  };
}
