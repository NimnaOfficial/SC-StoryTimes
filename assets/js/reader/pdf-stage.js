/* ==========================================================================
   SC-StoryTimes Reader — PDF.js Canvas Stage, Gestures, Thumbnails, Ruler & Zen
   ========================================================================== */

import * as pdfjsLib from "../../vendor/pdfjs/pdf.min.mjs";
import { announce, attachSafariBackdropDismiss, loadPrefs, savePrefs } from "../prefs.js";
import { dom, escapeHtml, state, updateBackdrop } from "./state.js";
import { classifyLinkSafety } from "./pdf-inspector.js";

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "../../vendor/pdfjs/pdf.worker.min.mjs",
  import.meta.url
).href;

export { pdfjsLib };

export function createPdfStage({
  onCurrentPageVisible,
  onGoToPage,
  onCloseLeft,
  onOpenLocalFile,
  onPageRendered,
  onInspectLinkWarning,
}) {
  // Visual Comfort Filters Sync
  function applyReaderVisualPrefs(prefs) {
    dom.pdfStage.setAttribute("data-page-filter", prefs.pageFilter || "none");
    dom.pdfStage.style.setProperty("--pdf-brightness", String((prefs.brightness || 100) / 100));
    dom.pdfStage.style.setProperty("--pdf-contrast", String((prefs.contrast || 100) / 100));
  }
  applyReaderVisualPrefs(loadPrefs());
  window.addEventListener("sc:prefs-changed", (e) => applyReaderVisualPrefs(e.detail));

  async function getCachedTextContent(page, pageNum) {
    if (state.textContentCache.has(pageNum)) return state.textContentCache.get(pageNum);
    const content = await page.getTextContent({ includeMarkedContent: true }).catch(() => ({ items: [], styles: {} }));
    state.textContentCache.set(pageNum, content);
    return content;
  }

  async function extractPdfPageText(pageNum) {
    if (!state.pdfDoc) return "";
    if (state.extractedTextCache.has(pageNum)) return state.extractedTextCache.get(pageNum);
    try {
      const page = await state.pdfDoc.getPage(pageNum);
      const content = await getCachedTextContent(page, pageNum);
      const text = (content.items || [])
        .map((i) => i.str || "")
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      state.extractedTextCache.set(pageNum, text);
      return text;
    } catch {
      return "";
    }
  }

  function cleanupPageInteractiveLayers(pageNum, slot) {
    const prevTextLayer = state.textLayers.get(pageNum);
    if (prevTextLayer) {
      try {
        prevTextLayer.cancel();
      } catch {}
      state.textLayers.delete(pageNum);
    }
    if (slot) {
      slot.querySelector(".pdf-text-layer")?.remove();
      slot.querySelector(".pdf-link-layer")?.remove();
      slot.querySelector(".pdf-search-layer")?.remove();
    }
  }

  function findOverlappingTextForRect(annRect, textItems = []) {
    if (!annRect || !textItems.length) return "";
    const hits = [];
    for (const it of textItems) {
      if (!it.str || !it.str.trim()) continue;
      const t = it.transform || [12, 0, 0, 12, 0, 0];
      const h = Math.max(Math.hypot(t[0], t[1]), Math.hypot(t[2], t[3]), 10);
      const w = it.width || Math.max(10, it.str.length * h * 0.5);
      const bx0 = t[4];
      const by0 = t[5] - h * 0.25;
      const bx1 = t[4] + w;
      const by1 = t[5] + h;
      if (!(annRect[2] + 6 < bx0 || annRect[0] - 6 > bx1 || annRect[3] + 6 < by0 || annRect[1] - 6 > by1)) {
        hits.push(it.str);
      }
    }
    return hits.join(" ").replace(/\s+/g, " ").trim();
  }

  async function resolveDestToPage(dest) {
    if (!state.pdfDoc || !dest) return null;
    try {
      const destArr = typeof dest === "string" ? await state.pdfDoc.getDestination(dest) : dest;
      if (!Array.isArray(destArr) || !destArr.length) return null;
      const ref = destArr[0];
      if (typeof ref === "number") return ref + 1;
      if (ref && typeof ref === "object") {
        const idx = await state.pdfDoc.getPageIndex(ref);
        return idx + 1;
      }
    } catch {}
    return null;
  }

  async function mountInteractiveLayers(page, pageNum, slot, cssVp) {
    if (!slot || !state.pdfDoc) return;
    cleanupPageInteractiveLayers(pageNum, slot);

    const textContent = await getCachedTextContent(page, pageNum);
    const nonEmptyTextItems = (textContent.items || []).filter((i) => typeof i.str === "string" && i.str.trim().length > 0);

    // 1.1 Smart Zero-Overhead Selectable TextLayer (skipped completely on pure-raster comic pages!)
    if (nonEmptyTextItems.length > 0 && typeof pdfjsLib.TextLayer === "function") {
      const textLayerDiv = document.createElement("div");
      textLayerDiv.className = "pdf-text-layer textLayer";
      if (typeof pdfjsLib.setLayerDimensions === "function") {
        pdfjsLib.setLayerDimensions(textLayerDiv, cssVp);
      } else {
        textLayerDiv.style.width = `${Math.floor(cssVp.width)}px`;
        textLayerDiv.style.height = `${Math.floor(cssVp.height)}px`;
      }
      slot.appendChild(textLayerDiv);
      try {
        const tl = new pdfjsLib.TextLayer({
          textContentSource: textContent,
          container: textLayerDiv,
          viewport: cssVp,
        });
        state.textLayers.set(pageNum, tl);
        await tl.render();
      } catch (err) {
        if (err?.name !== "AbortException" && err?.name !== "RenderingCancelledException") {
          textLayerDiv.remove();
        }
      }
    }

    // 1.2 Interactive Clickable Link & Annotation Hotspot Layer
    let annotations = state.annotationsCache.get(pageNum);
    if (!annotations) {
      annotations = await page.getAnnotations({ intent: "display" }).catch(() => []);
      state.annotationsCache.set(pageNum, annotations);
    }
    const linkAnns = (annotations || []).filter((a) => a.subtype === "Link" && Array.isArray(a.rect) && a.rect.length === 4);
    if (linkAnns.length > 0) {
      const linkLayer = document.createElement("div");
      linkLayer.className = "pdf-link-layer";

      for (const ann of linkAnns) {
        const rect = cssVp.convertToViewportRectangle(ann.rect);
        const left = Math.min(rect[0], rect[2]);
        const top = Math.min(rect[1], rect[3]);
        const width = Math.max(10, Math.abs(rect[2] - rect[0]));
        const height = Math.max(10, Math.abs(rect[3] - rect[1]));

        const rawUri = ann.url || ann.unsafeUrl || "";
        let el;

        if (rawUri) {
          const visibleText = findOverlappingTextForRect(ann.rect, nonEmptyTextItems);
          const safety = classifyLinkSafety(rawUri, { visibleText });

          if (safety.blocked) {
            el = document.createElement("button");
            el.type = "button";
            el.className = "pdf-link-hotspot is-blocked";
            el.setAttribute("aria-label", `Blocked unsafe link (${safety.protocol || "script"}) — click to inspect`);
            el.title = `BLOCKED UNSAFE LINK: ${rawUri} — click to open Forensic Inspector`;
            el.addEventListener("click", (e) => {
              e.preventDefault();
              e.stopPropagation();
              onInspectLinkWarning?.(safety);
            });
          } else if (safety.severity === "danger") {
            el = document.createElement("button");
            el.type = "button";
            el.className = "pdf-link-hotspot is-warning";
            el.setAttribute("aria-label", `Suspicious mismatched link to ${safety.host || rawUri} — click to inspect`);
            el.title = `${safety.flags.join(" | ")} — click to inspect`;
            el.addEventListener("click", (e) => {
              e.preventDefault();
              e.stopPropagation();
              onInspectLinkWarning?.(safety);
            });
          } else {
            el = document.createElement("a");
            el.className = "pdf-link-hotspot";
            el.href = safety.url;
            el.target = "_blank";
            el.rel = "noopener noreferrer";
            el.title = `Open external link: ${safety.url}`;
            el.setAttribute("aria-label", `Open external link ${safety.host || safety.url}`);
          }
        } else if (ann.dest) {
          el = document.createElement("button");
          el.type = "button";
          el.className = "pdf-link-hotspot is-internal";
          el.title = "Jump to linked page in document";
          el.setAttribute("aria-label", "Jump to internal document destination");
          el.addEventListener("click", async (e) => {
            e.preventDefault();
            e.stopPropagation();
            const targetPage = await resolveDestToPage(ann.dest);
            if (targetPage) onGoToPage?.(targetPage);
          });
        } else {
          continue;
        }

        el.style.left = `${left}px`;
        el.style.top = `${top}px`;
        el.style.width = `${width}px`;
        el.style.height = `${height}px`;
        linkLayer.appendChild(el);
      }

      if (linkLayer.childElementCount > 0) {
        slot.appendChild(linkLayer);
      }
    }
  }

  function computeScale(page) {
    const unscaled = page.getViewport({ scale: 1, rotation: state.rotation });
    const isCompactHeight = window.innerHeight <= 460;
    const isMobilePortrait = window.innerWidth <= 768 && !isCompactHeight;
    const dockEl = document.querySelector(".floating-dock-wrap");
    const dockH = dockEl && dockEl.offsetHeight ? dockEl.offsetHeight : 54;
    const padX = isMobilePortrait
      ? window.innerWidth <= 480
        ? 30
        : 38
      : window.innerWidth <= 600
        ? 22
        : 40;
    const padY = isCompactHeight
      ? Math.max(80, dockH + 26)
      : isMobilePortrait
        ? Math.max(window.innerWidth <= 480 ? 126 : 134, dockH + 56)
        : Math.max(128, dockH + 46);
    const availW = Math.max(220, dom.pdfStage.clientWidth - padX);
    const availH = Math.max(200, dom.pdfStage.clientHeight - padY);

    if (state.fitMode === "page") {
      const wLimit = state.layoutMode === "spread" ? (availW - 20) / 2 : availW;
      const rawScale = Math.min(wLimit / unscaled.width, availH / unscaled.height);
      // Slightly zoomed-out mobile framing (~0.89x) keeps generous margins on all 4 sides & clears dock
      const framedScale = isMobilePortrait ? rawScale * 0.89 : rawScale;
      return Math.max(0.25, framedScale);
    }
    if (state.fitMode === "width") {
      const targetW = state.layoutMode === "spread" ? (availW - 20) / 2 : Math.min(availW, 820);
      return Math.max(0.25, targetW / unscaled.width);
    }
    return state.zoom;
  }

  function updateZoomUI(scale) {
    const pct = Math.max(10, Math.round(scale * 100));
    const modeSuffix =
      state.fitMode === "page" ? " (Fit Page)" : state.fitMode === "width" ? " (Fit Width)" : "";
    dom.zoomReadout.textContent = `${pct}%`;
    dom.zoomReadout.title = `Zoom ${pct}%${modeSuffix}`;
    dom.zoomReadout.setAttribute("aria-label", `Zoom ${pct} percent${modeSuffix}`);
    dom.fitPageBtn?.setAttribute("aria-pressed", String(state.fitMode === "page"));
    dom.fitWidthBtn?.setAttribute("aria-pressed", String(state.fitMode === "width"));
  }

  function updatePannableState() {
    const canPan = dom.pdfStage.scrollWidth > dom.pdfStage.clientWidth + 6;
    dom.pdfStage.setAttribute("data-pannable", String(canPan));
  }

  async function renderPageIntoSlot(pageNum, slot, { force = false } = {}) {
    if (!state.pdfDoc || !slot) return;
    if (!force && state.renderedPages.has(pageNum)) return;
    state.renderedPages.add(pageNum);

    try {
      const page = await state.pdfDoc.getPage(pageNum);
      const scale = computeScale(page);
      updateZoomUI(scale);

      const dpr = Math.min(window.devicePixelRatio || 1, 2.25);
      const cssVp = page.getViewport({ scale, rotation: state.rotation });
      const hiVp = page.getViewport({ scale: scale * dpr, rotation: state.rotation });

      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(hiVp.width);
      canvas.height = Math.floor(hiVp.height);
      canvas.style.width = `${Math.floor(cssVp.width)}px`;
      canvas.style.height = `${Math.floor(cssVp.height)}px`;

      const pageMeta = state.story?.pages?.find((p) => p.page === pageNum);
      canvas.setAttribute("role", "img");
      canvas.setAttribute(
        "aria-label",
        pageMeta
          ? `Page ${pageNum}: ${pageMeta.heading}. ${pageMeta.alt}`
          : `Page ${pageNum} of ${state.totalPages}`
      );

      const prevTask = state.renderTasks.get(pageNum);
      if (prevTask) {
        try {
          prevTask.cancel();
        } catch {}
      }

      const ctx = canvas.getContext("2d", { alpha: false });
      const renderParams = { canvasContext: ctx, viewport: hiVp };
      if (state.optionalContentConfig) {
        renderParams.optionalContentConfigPromise = Promise.resolve(state.optionalContentConfig);
      }
      const task = page.render(renderParams);
      state.renderTasks.set(pageNum, task);
      await task.promise;

      state.pageViewports.set(pageNum, cssVp);

      slot.style.width = `${Math.floor(cssVp.width)}px`;
      slot.style.height = `${Math.floor(cssVp.height)}px`;
      slot.style.minHeight = `${Math.floor(cssVp.height)}px`;
      if (cssVp.height > 0) {
        slot.style.aspectRatio = `${Math.floor(cssVp.width)} / ${Math.floor(cssVp.height)}`;
      }

      const oldCanvas = slot.querySelector("canvas");
      const loadingEl = slot.querySelector(".pdf-page-loading");
      if (loadingEl) loadingEl.remove();
      if (oldCanvas) oldCanvas.replaceWith(canvas);
      else slot.appendChild(canvas);

      await mountInteractiveLayers(page, pageNum, slot, cssVp);
      onPageRendered?.(pageNum, slot, cssVp);

      if (state.layoutMode === "webtoon") {
        virtualizeWebtoonCanvases(state.currentPage);
      }
      updatePannableState();
    } catch (err) {
      if (err?.name === "RenderingCancelledException") return;
      state.renderedPages.delete(pageNum);
    }
  }

  /**
   * Off-screen Webtoon Canvas Virtualization:
   * Keeps rendered HiDPI canvases within ±4 pages of centerPage and releases GPU/bitmap
   * backing memory for pages >5 away while preserving exact slot min-height/aspect-ratio.
   */
  function virtualizeWebtoonCanvases(centerPage) {
    if (state.layoutMode !== "webtoon") return;
    dom.pagesContainer.querySelectorAll(".pdf-page-slot").forEach((slot) => {
      const num = Number(slot.dataset.pageNumber);
      if (Math.abs(num - centerPage) > 5) {
        const canvas = slot.querySelector("canvas");
        if (canvas) {
          canvas.width = 0;
          canvas.height = 0;
          canvas.remove();
          cleanupPageInteractiveLayers(num, slot);
          state.renderedPages.delete(num);
          if (!slot.querySelector(".pdf-page-loading")) {
            const ph = document.createElement("div");
            ph.className = "pdf-page-loading";
            ph.textContent = `Page ${num}`;
            slot.appendChild(ph);
          }
        }
      }
    });
  }

  function getPagesToDisplay() {
    if (state.layoutMode === "webtoon") {
      return Array.from({ length: state.totalPages }, (_, i) => i + 1);
    }
    if (state.layoutMode === "spread") {
      const start = state.currentPage % 2 === 0 ? Math.max(1, state.currentPage - 1) : state.currentPage;
      const pair = [start];
      if (start + 1 <= state.totalPages) pair.push(start + 1);
      return pair;
    }
    return [state.currentPage];
  }

  function scrollStageToPage(pageNum, smooth = false) {
    const slot = dom.pagesContainer.querySelector(`[data-page-number="${pageNum}"]`);
    if (!slot) return;
    const reduce = loadPrefs().reduceMotion;
    dom.pdfStage.scrollTo({
      top: Math.max(0, slot.offsetTop - 16),
      behavior: smooth && !reduce ? "smooth" : "auto",
    });
  }

  async function buildPagesLayout({ scrollToCurrent = false, preserveSlots = false } = {}) {
    if (!state.pdfDoc) return;

    const visiblePages = getPagesToDisplay();
    const existingSlots = Array.from(dom.pagesContainer.querySelectorAll(".pdf-page-slot"));
    const samePageSet =
      preserveSlots &&
      existingSlots.length === visiblePages.length &&
      existingSlots.every((el, idx) => Number(el.dataset.pageNumber) === visiblePages[idx]);

    if (samePageSet) {
      state.renderedPages.clear();
      if (state.layoutMode === "webtoon") {
        const priority = [state.currentPage, state.currentPage - 1, state.currentPage + 1].filter(
          (n) => n >= 1 && n <= state.totalPages
        );
        for (const n of priority) {
          const slot = dom.pagesContainer.querySelector(`[data-page-number="${n}"]`);
          if (slot) await renderPageIntoSlot(n, slot, { force: true });
        }
      } else {
        for (const n of visiblePages) {
          const slot = dom.pagesContainer.querySelector(`[data-page-number="${n}"]`);
          if (slot) await renderPageIntoSlot(n, slot, { force: true });
        }
      }
      return;
    }

    if (state.observer) {
      state.observer.disconnect();
      state.observer = null;
    }
    state.renderTasks.forEach((t) => {
      try {
        t.cancel();
      } catch {}
    });
    state.renderTasks.clear();
    state.textLayers.forEach((tl) => {
      try {
        tl.cancel();
      } catch {}
    });
    state.textLayers.clear();
    state.renderedPages.clear();

    dom.pagesContainer.setAttribute("data-layout", state.layoutMode);
    dom.pagesContainer.replaceChildren();

    const firstPage = await state.pdfDoc.getPage(1);
    const baseScale = computeScale(firstPage);
    const estVp = firstPage.getViewport({ scale: baseScale, rotation: state.rotation });
    const estW = Math.floor(estVp.width);
    const estH = Math.floor(estVp.height);
    updateZoomUI(baseScale);

    const frag = document.createDocumentFragment();
    visiblePages.forEach((num) => {
      const slot = document.createElement("div");
      slot.className = "pdf-page-slot";
      slot.dataset.pageNumber = String(num);
      if (state.layoutMode !== "webtoon") {
        slot.setAttribute("data-page-enter", "true");
      }
      slot.style.width = `${estW}px`;
      slot.style.height = `${estH}px`;
      slot.style.minHeight = `${estH}px`;
      if (estH > 0) {
        slot.style.aspectRatio = `${estW} / ${estH}`;
      }
      slot.innerHTML = `<span class="pdf-page-badge">Page ${num} / ${state.totalPages}</span><div class="pdf-page-loading">Rendering page ${num}&hellip;</div>`;
      frag.appendChild(slot);
    });
    dom.pagesContainer.appendChild(frag);

    if (state.layoutMode === "webtoon") {
      state.observer = new IntersectionObserver(
        (entries) => {
          let bestVisible = null;
          entries.forEach((entry) => {
            const num = Number(entry.target.dataset.pageNumber);
            if (entry.isIntersecting) {
              renderPageIntoSlot(num, entry.target);
              if (!bestVisible || entry.intersectionRatio > bestVisible.ratio) {
                bestVisible = { num, ratio: entry.intersectionRatio };
              }
            }
          });
          if (bestVisible && bestVisible.num !== state.currentPage) {
            onCurrentPageVisible?.(bestVisible.num);
            virtualizeWebtoonCanvases(bestVisible.num);
          }
        },
        { root: dom.pdfStage, rootMargin: "700px 0px 700px 0px", threshold: [0.05, 0.4, 0.7] }
      );
      dom.pagesContainer.querySelectorAll(".pdf-page-slot").forEach((s) => state.observer.observe(s));

      const currSlot = dom.pagesContainer.querySelector(`[data-page-number="${state.currentPage}"]`);
      if (currSlot) {
        await renderPageIntoSlot(state.currentPage, currSlot);
        if (scrollToCurrent) scrollStageToPage(state.currentPage, false);
      }
    } else {
      for (const num of visiblePages) {
        const slot = dom.pagesContainer.querySelector(`[data-page-number="${num}"]`);
        await renderPageIntoSlot(num, slot);
      }
      dom.pdfStage.scrollTop = 0;
    }
  }

  let refitTimer = null;
  function scheduleRefit() {
    if (!state.pdfDoc) return;
    window.clearTimeout(refitTimer);
    refitTimer = window.setTimeout(() => {
      buildPagesLayout({ preserveSlots: true });
    }, 110);
  }

  if (typeof ResizeObserver !== "undefined") {
    const stageResizeObserver = new ResizeObserver(() => {
      updateBackdrop();
      if (state.fitMode !== "custom") scheduleRefit();
    });
    stageResizeObserver.observe(dom.pdfStage);
  } else {
    window.addEventListener("resize", () => {
      updateBackdrop();
      if (state.fitMode !== "custom") scheduleRefit();
    });
  }

  window.addEventListener("orientationchange", () => {
    updateBackdrop();
    if (state.fitMode !== "custom") scheduleRefit();
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", () => {
      if (state.fitMode !== "custom") scheduleRefit();
    });
  }

  // ---- Layout Mode Controls ----
  function syncLayoutButtons() {
    document.querySelectorAll("[data-mode]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.getAttribute("data-mode") === state.layoutMode));
    });
  }
  syncLayoutButtons();

  document.querySelectorAll("[data-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.getAttribute("data-mode");
      state.layoutMode = mode;
      state.fitMode = mode === "webtoon" ? "width" : "page";
      savePrefs({ readingMode: mode });
      syncLayoutButtons();
      buildPagesLayout({ scrollToCurrent: true, preserveSlots: false });
      announce(`Switched to ${mode} reading layout.`);
    });
  });

  // ---- Zoom, Fit & Rotate ----
  async function stepZoom(delta) {
    if (!state.pdfDoc) return;
    const page = await state.pdfDoc.getPage(state.currentPage);
    const currentScale = computeScale(page);
    state.fitMode = "custom";
    state.zoom = Math.max(0.35, Math.min(2.6, Number((currentScale + delta).toFixed(2))));
    buildPagesLayout({ preserveSlots: true });
    announce(`Zoom ${Math.round(state.zoom * 100)} percent.`);
  }

  function rotatePage() {
    state.rotation = (state.rotation + 90) % 360;
    buildPagesLayout({ preserveSlots: true });
    announce(`Rotated page to ${state.rotation} degrees.`);
  }

  dom.zoomInBtn?.addEventListener("click", () => stepZoom(0.15));
  dom.zoomOutBtn?.addEventListener("click", () => stepZoom(-0.15));
  dom.fitWidthBtn?.addEventListener("click", () => {
    state.fitMode = "width";
    buildPagesLayout({ preserveSlots: true });
    announce("Zoom set to fit width.");
  });
  dom.fitPageBtn?.addEventListener("click", () => {
    state.fitMode = "page";
    buildPagesLayout({ preserveSlots: true });
    announce("Zoom set to fit full page.");
  });
  dom.rotateBtn?.addEventListener("click", rotatePage);

  // ---- Gestures: Ctrl+Wheel, Double-Click, Drag-Pan & Swipe ----
  dom.pdfStage.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        stepZoom(e.deltaY < 0 ? 0.14 : -0.14);
      }
    },
    { passive: false }
  );

  dom.pdfStage.addEventListener("dblclick", async (e) => {
    if (!state.pdfDoc || !e.target.closest(".pdf-page-slot")) return;
    if (state.fitMode === "custom") {
      state.fitMode = state.layoutMode === "webtoon" ? "width" : "page";
    } else {
      const page = await state.pdfDoc.getPage(state.currentPage);
      state.fitMode = "custom";
      state.zoom = Math.min(2.2, Number((computeScale(page) * 1.45).toFixed(2)));
    }
    buildPagesLayout({ preserveSlots: true });
  });

  let panStart = null;
  dom.pdfStage.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || dom.pdfStage.getAttribute("data-pannable") !== "true") return;
    if (e.target.closest(".pdf-text-layer span, .pdf-link-hotspot, a, button, input")) return;
    panStart = { x: e.clientX, y: e.clientY, left: dom.pdfStage.scrollLeft, top: dom.pdfStage.scrollTop };
    dom.pdfStage.setAttribute("data-panning", "true");
  });
  window.addEventListener("pointermove", (e) => {
    if (!panStart) return;
    dom.pdfStage.scrollLeft = panStart.left - (e.clientX - panStart.x);
    dom.pdfStage.scrollTop = panStart.top - (e.clientY - panStart.y);
  });
  window.addEventListener("pointerup", () => {
    if (!panStart) return;
    panStart = null;
    dom.pdfStage.removeAttribute("data-panning");
  });

  // ---- Desktop Floating Bottom Bar: Smooth Drag-to-Scroll + Wheel Scroll + Edge Nudges ----
  const floatingDockWrap = document.querySelector(".floating-dock-wrap");
  const floatingDock = document.querySelector(".floating-dock");
  const dockScrollLeftBtn = document.getElementById("dock-scroll-left-btn");
  const dockScrollRightBtn = document.getElementById("dock-scroll-right-btn");
  if (floatingDock) {
    const syncDockScrollCues = () => {
      const maxScroll = Math.max(0, floatingDock.scrollWidth - floatingDock.clientWidth);
      const scrollable = maxScroll > 4;
      const canLeft = scrollable && floatingDock.scrollLeft > 4;
      const canRight = scrollable && floatingDock.scrollLeft < maxScroll - 4;
      floatingDock.setAttribute("data-scrollable", String(scrollable));
      floatingDock.setAttribute("data-can-scroll-left", String(canLeft));
      floatingDock.setAttribute("data-can-scroll-right", String(canRight));
      if (floatingDockWrap) {
        floatingDockWrap.setAttribute("data-can-scroll-left", String(canLeft));
        floatingDockWrap.setAttribute("data-can-scroll-right", String(canRight));
      }
    };

    const nudgeDock = (delta) => {
      floatingDock.scrollBy({ left: delta, behavior: "smooth" });
      window.setTimeout(syncDockScrollCues, 220);
    };
    dockScrollLeftBtn?.addEventListener("click", () => nudgeDock(-200));
    dockScrollRightBtn?.addEventListener("click", () => nudgeDock(200));

    let dockDrag = null;
    let suppressNextDockClick = false;

    floatingDock.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      if (e.target.closest("input, textarea, select")) return;
      if (floatingDock.scrollWidth <= floatingDock.clientWidth + 4) return;
      dockDrag = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startScrollLeft: floatingDock.scrollLeft,
        moved: false,
      };
    });

    window.addEventListener("pointermove", (e) => {
      if (!dockDrag || e.pointerId !== dockDrag.pointerId) return;
      const dx = e.clientX - dockDrag.startX;
      if (!dockDrag.moved && Math.abs(dx) > 5) {
        dockDrag.moved = true;
        floatingDock.setAttribute("data-dragging", "true");
      }
      if (dockDrag.moved) {
        floatingDock.scrollLeft = dockDrag.startScrollLeft - dx;
        syncDockScrollCues();
      }
    });

    const endDockDrag = (e) => {
      if (!dockDrag || (e.pointerId !== undefined && e.pointerId !== dockDrag.pointerId)) return;
      const wasDragged = dockDrag.moved;
      dockDrag = null;
      floatingDock.removeAttribute("data-dragging");
      if (wasDragged) {
        suppressNextDockClick = true;
        window.setTimeout(() => {
          suppressNextDockClick = false;
        }, 80);
      }
    };

    window.addEventListener("pointerup", endDockDrag);
    window.addEventListener("pointercancel", endDockDrag);

    floatingDock.addEventListener(
      "click",
      (e) => {
        if (suppressNextDockClick) {
          e.preventDefault();
          e.stopPropagation();
          suppressNextDockClick = false;
        }
      },
      true
    );

    floatingDock.addEventListener(
      "wheel",
      (e) => {
        if (e.ctrlKey || e.metaKey) return;
        if (floatingDock.scrollWidth <= floatingDock.clientWidth + 4) return;
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        if (delta !== 0) {
          e.preventDefault();
          floatingDock.scrollLeft += delta;
          syncDockScrollCues();
        }
      },
      { passive: false }
    );

    floatingDock.addEventListener("scroll", syncDockScrollCues, { passive: true });
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(syncDockScrollCues).observe(floatingDock);
    }
    window.addEventListener("resize", syncDockScrollCues);
    requestAnimationFrame(syncDockScrollCues);
  }

  let touchStart = null;
  dom.pdfStage.addEventListener(
    "touchstart",
    (e) => {
      if (
        e.touches.length === 1 &&
        state.layoutMode !== "webtoon" &&
        dom.pdfStage.scrollWidth <= dom.pdfStage.clientWidth + 8
      ) {
        touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
    },
    { passive: true }
  );
  dom.pdfStage.addEventListener(
    "touchend",
    (e) => {
      if (!touchStart || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - touchStart.x;
      const dy = e.changedTouches[0].clientY - touchStart.y;
      touchStart = null;
      if (Math.abs(dx) > 58 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (dx < 0) dom.nextPageBtn.click();
        else dom.prevPageBtn.click();
      }
    },
    { passive: true }
  );

  // ---- Thumbnails Rail ----
  async function renderThumbnails() {
    if (!state.pdfDoc || state.thumbsRenderedForDoc === state.pdfDoc) return;
    state.thumbsRenderedForDoc = state.pdfDoc;
    dom.panelThumbs.replaceChildren();

    for (let num = 1; num <= state.totalPages; num += 1) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "thumb-btn";
      btn.dataset.page = String(num);
      if (num === state.currentPage) btn.setAttribute("aria-current", "page");
      const heading = state.story?.pages?.find((p) => p.page === num)?.heading;
      btn.setAttribute("aria-label", heading ? `Jump to page ${num}: ${heading}` : `Jump to page ${num}`);
      btn.innerHTML = `
        <div class="thumb-canvas-wrap" data-thumb-slot="${num}"><small>${num}</small></div>
        <span class="thumb-label">Page ${num}</span>
      `;
      btn.addEventListener("click", () => {
        onGoToPage?.(num);
        onCloseLeft?.();
      });
      dom.panelThumbs.appendChild(btn);
    }

    for (let num = 1; num <= state.totalPages; num += 1) {
      if (state.thumbsRenderedForDoc !== state.pdfDoc) return;
      try {
        const page = await state.pdfDoc.getPage(num);
        const vp = page.getViewport({ scale: 1 });
        const thumbVp = page.getViewport({ scale: 155 / vp.width });
        const canvas = document.createElement("canvas");
        canvas.width = Math.floor(thumbVp.width);
        canvas.height = Math.floor(thumbVp.height);
        const ctx = canvas.getContext("2d", { alpha: false });
        await page.render({ canvasContext: ctx, viewport: thumbVp }).promise;
        const slot = dom.panelThumbs.querySelector(`[data-thumb-slot="${num}"]`);
        if (slot) slot.replaceChildren(canvas);
      } catch {}
    }
  }

  // ---- Reading Spotlight Ruler, Zen Mode, Fullscreen & Shortcuts Dialog ----
  function updateRulerPosition(y) {
    const bandHeight = 220;
    const clamped = Math.max(0, Math.min(window.innerHeight - bandHeight, y - bandHeight / 2));
    state.rulerTop = clamped + bandHeight / 2;
    dom.readingRuler.style.setProperty("--ruler-top", `${clamped}px`);
    dom.readingRuler.style.setProperty("--ruler-height", `${bandHeight}px`);
  }

  function setRulerActive(active) {
    state.rulerActive = active;
    dom.readingRuler?.setAttribute("data-active", String(active));
    dom.toggleRulerBtn?.setAttribute("aria-pressed", String(active));
    updateRulerPosition(state.rulerTop);
    announce(active ? "Reading spotlight ruler enabled." : "Reading spotlight ruler disabled.");
    window.dispatchEvent(new CustomEvent("sc:ruler-changed", { detail: { active } }));
  }

  dom.toggleRulerBtn?.addEventListener("click", () => setRulerActive(!state.rulerActive));
  window.addEventListener("pointermove", (e) => {
    if (state.rulerActive) updateRulerPosition(e.clientY);
  });

  function setZenMode(active) {
    document.body.setAttribute("data-zen", String(active));
    announce(active ? "Focus mode enabled. Press Escape to exit." : "Exited focus mode.");
    scheduleRefit();
  }
  dom.zenBtn?.addEventListener("click", () => setZenMode(true));
  dom.exitZenBtn?.addEventListener("click", () => setZenMode(false));

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        announce("Entered fullscreen.");
      } else {
        await document.exitFullscreen();
        announce("Exited fullscreen.");
      }
    } catch {
      announce("Fullscreen is unavailable in this browser.");
    }
  }
  dom.fullscreenBtn?.addEventListener("click", toggleFullscreen);

  let shortcutsTrigger = null;
  function openShortcuts(trigger = null) {
    shortcutsTrigger = trigger || document.activeElement;
    dom.shortcutsDialog?.showModal();
    dom.closeShortcutsBtn?.focus({ preventScroll: true });
  }
  dom.shortcutsBtn?.addEventListener("click", () => openShortcuts(dom.shortcutsBtn));
  dom.closeShortcutsBtn?.addEventListener("click", () => dom.shortcutsDialog?.close());
  dom.shortcutsDialog?.addEventListener("close", () => shortcutsTrigger?.focus?.());
  attachSafariBackdropDismiss(dom.shortcutsDialog);

  // ---- Local PDF Dropzone ----
  function showLocalDropzone() {
    dom.readerTitle.textContent = "Local PDF Preview";
    document.title = "Local PDF Preview — SC-StoryTimes Studio";
    if (dom.downloadLink) dom.downloadLink.hidden = true;
    if (dom.saveOfflineBtn) dom.saveOfflineBtn.hidden = true;
    dom.pagesContainer.innerHTML = `
      <div id="dropzone" class="local-dropzone">
        <span class="comic-stamp" style="margin-bottom: 12px">PRIVATE PREVIEW</span>
        <h2 style="margin: 0 0 10px; font-family: var(--font-display)">Drop any PDF here to preview</h2>
        <p style="margin: 0 0 20px; color: var(--ink-muted)">
          Renders 100% locally in your browser—nothing is uploaded—with Single, Webtoon, and 2-Page layouts,
          energetic read aloud, visual comfort filters, reading ruler, and personal study notes.
        </p>
        <div style="display: flex; justify-content: center; gap: 10px; flex-wrap: wrap">
          <button type="button" id="dropzone-pick-btn" class="btn btn-primary">Choose PDF file</button>
          <a class="btn btn-comic-gold" href="reader.html">Open latest CS issue</a>
        </div>
      </div>
    `;
    const dz = document.getElementById("dropzone");
    document.getElementById("dropzone-pick-btn")?.addEventListener("click", () => dom.localPdfInput.click());
    ["dragenter", "dragover"].forEach((ev) =>
      dz.addEventListener(ev, (e) => {
        e.preventDefault();
        dz.setAttribute("data-dragover", "true");
      })
    );
    ["dragleave", "drop"].forEach((ev) =>
      dz.addEventListener(ev, (e) => {
        e.preventDefault();
        dz.setAttribute("data-dragover", "false");
      })
    );
    dz.addEventListener("drop", (e) => {
      const file = e.dataTransfer?.files?.[0];
      if (file && (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"))) {
        onOpenLocalFile?.(file);
      } else {
        announce("Please drop a valid PDF file.");
      }
    });
  }

  // ---- Native PDF Document Outline (Table of Contents) with Story Headings Fallback ----
  async function renderOutline() {
    if (!dom.panelOutline || !state.pdfDoc) return;
    if (state.outlineRenderedForDoc === state.pdfDoc) return;
    state.outlineRenderedForDoc = state.pdfDoc;
    dom.panelOutline.replaceChildren();

    let outline = null;
    try {
      outline = await state.pdfDoc.getOutline();
    } catch {
      outline = null;
    }

    if (Array.isArray(outline) && outline.length > 0) {
      const renderTree = async (items, depth = 0) => {
        const list = document.createElement("ul");
        list.className = depth === 0 ? "outline-tree" : "outline-sublist";
        for (const item of items) {
          const li = document.createElement("li");
          const pageNum = await resolveDestToPage(item.dest);
          const hasChildren = Array.isArray(item.items) && item.items.length > 0;

          if (hasChildren) {
            const det = document.createElement("details");
            det.className = "outline-group";
            det.open = depth < 1;
            const summary = document.createElement("summary");
            summary.className = "outline-summary";
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "outline-item-btn";
            btn.innerHTML = `<span class="outline-item-title">${escapeHtml(item.title || "Untitled section")}</span>${pageNum ? `<span class="outline-page-pill">P.${pageNum}</span>` : ""}`;
            btn.addEventListener("click", (e) => {
              e.stopPropagation();
              if (pageNum) {
                onGoToPage?.(pageNum);
                onCloseLeft?.();
              }
            });
            summary.appendChild(btn);
            det.appendChild(summary);
            det.appendChild(await renderTree(item.items, depth + 1));
            li.appendChild(det);
          } else {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "outline-item-btn";
            btn.innerHTML = `<span class="outline-item-title">${escapeHtml(item.title || "Untitled section")}</span>${pageNum ? `<span class="outline-page-pill">P.${pageNum}</span>` : ""}`;
            btn.addEventListener("click", () => {
              if (pageNum) {
                onGoToPage?.(pageNum);
                onCloseLeft?.();
              }
            });
            li.appendChild(btn);
          }
          list.appendChild(li);
        }
        return list;
      };

      const tree = await renderTree(outline, 0);
      dom.panelOutline.appendChild(tree);
      return;
    }

    // Fallback: populate Outline from published issue story.pages[] chapter headings!
    const storyPages = state.story?.pages || [];
    if (storyPages.length > 0) {
      const note = document.createElement("p");
      note.className = "outline-fallback-note";
      note.textContent = "Issue Chapters (from story guide)";
      dom.panelOutline.appendChild(note);

      const list = document.createElement("ul");
      list.className = "outline-tree";
      storyPages.forEach((pg) => {
        const li = document.createElement("li");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "outline-item-btn";
        btn.innerHTML = `<span class="outline-item-title">${escapeHtml(pg.heading || `Page ${pg.page}`)}</span><span class="outline-page-pill">P.${pg.page}</span>`;
        btn.addEventListener("click", () => {
          onGoToPage?.(pg.page);
          onCloseLeft?.();
        });
        li.appendChild(btn);
        list.appendChild(li);
      });
      dom.panelOutline.appendChild(list);
      return;
    }

    const empty = document.createElement("p");
    empty.className = "outline-fallback-note";
    empty.textContent = "This PDF does not include an embedded table of contents.";
    dom.panelOutline.appendChild(empty);
  }

  return {
    extractPdfPageText,
    buildPagesLayout,
    scrollStageToPage,
    virtualizeWebtoonCanvases,
    scheduleRefit,
    stepZoom,
    rotatePage,
    renderThumbnails,
    renderOutline,
    setRulerActive,
    setZenMode,
    toggleFullscreen,
    openShortcuts,
    showLocalDropzone,
  };
}
