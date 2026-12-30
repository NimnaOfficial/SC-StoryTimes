/* ==========================================================================
   SC-StoryTimes — Global Concept Command Palette (Ctrl+K / /)
   Searches instantaneously across all published issues' titles, topics, tags,
   searchableKeywords, and lazily-loaded per-issue keyTakeaways concepts.
   ========================================================================== */

import { announce, attachSafariBackdropDismiss } from "./prefs.js";
import { fetchStoryContentResilient } from "./net.js";

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function initSearchPalette({
  getStories = () => [],
  currentSlug = () => "",
  onJumpToPage = null,
} = {}) {
  let dialog = document.getElementById("search-palette-dialog");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "search-palette-dialog";
    dialog.className = "a11y-dialog search-palette-dialog";
    dialog.setAttribute("closedby", "any");
    dialog.setAttribute("aria-labelledby", "search-palette-title");
    dialog.innerHTML = `
      <div class="dialog-header">
        <div>
          <span class="comic-stamp" style="margin-bottom: 4px; font-size: 0.76rem">QUICK JUMP</span>
          <h2 id="search-palette-title">Search CS Concepts &amp; Issues</h2>
        </div>
        <button type="button" id="close-search-palette-btn" class="btn btn-subtle btn-sm btn-icon" aria-label="Close concept search">
          &#10005;
        </button>
      </div>

      <div class="dialog-body">
        <div class="palette-input-wrap">
          <label for="search-palette-input" class="sr-only">Search CS concepts, formulas, or issue titles</label>
          <input
            id="search-palette-input"
            type="search"
            class="field-input"
            autocomplete="off"
            spellcheck="false"
            placeholder="Type a concept (e.g. SCD, OLAP, Star Schema, ETL, Inmon)..."
          />
          <span id="search-palette-status" class="field-hint" role="status" aria-live="polite">
            Use &uarr;/&darr; to pick and Enter to jump straight to the comic page.
          </span>
        </div>

        <div id="search-palette-results" class="palette-results" role="listbox" aria-label="Matching CS concepts and issues"></div>
      </div>

      <div class="dialog-footer">
        <span class="field-hint"><kbd>Ctrl</kbd>+<kbd>K</kbd> or <kbd>/</kbd> anywhere &bull; <kbd>Esc</kbd> closes</span>
        <button type="button" id="search-palette-done-btn" class="btn btn-primary btn-sm">Close</button>
      </div>
    `;
    document.body.appendChild(dialog);
  }

  attachSafariBackdropDismiss(dialog);

  const closeBtn = dialog.querySelector("#close-search-palette-btn");
  const doneBtn = dialog.querySelector("#search-palette-done-btn");
  const inputEl = dialog.querySelector("#search-palette-input");
  const statusEl = dialog.querySelector("#search-palette-status");
  const resultsEl = dialog.querySelector("#search-palette-results");

  const contentCache = new Map();
  let hydratedAll = false;
  let hydratingPromise = null;
  let flatResults = [];
  let activeIndex = 0;
  let triggerEl = null;

  async function hydrateStoryContents() {
    if (hydratedAll) return;
    if (hydratingPromise) return hydratingPromise;
    const stories = getStories() || [];
    hydratingPromise = Promise.all(
      stories.map(async (story) => {
        if (!story?.slug || contentCache.has(story.slug)) return;
        const { data } = await fetchStoryContentResilient(story.slug);
        contentCache.set(story.slug, data);
      })
    ).then(() => {
      hydratedAll = stories.length > 0;
      hydratingPromise = null;
    });
    return hydratingPromise;
  }

  function buildSearchIndex() {
    const stories = getStories() || [];
    const items = [];
    stories.forEach((story) => {
      items.push({
        type: "issue",
        slug: story.slug,
        issue: story.issue,
        page: 1,
        title: story.title,
        subtitle: story.subtitle || story.topic,
        snippet: story.summary || "",
        haystack: [
          story.title,
          story.subtitle,
          story.topic,
          story.summary,
          story.searchableKeywords || "",
          ...(story.tags || []),
        ]
          .join(" ")
          .toLowerCase(),
      });

      const content = contentCache.get(story.slug);
      (content?.keyTakeaways || []).forEach((item) => {
        items.push({
          type: "concept",
          slug: story.slug,
          issue: story.issue,
          page: Number(item.page) || 1,
          title: item.term,
          subtitle: story.title,
          snippet: item.detail || "",
          haystack: `${item.term} ${item.detail} ${story.title} ${story.topic} ${(story.tags || []).join(" ")}`.toLowerCase(),
        });
      });
    });
    return items;
  }

  function navigateToItem(item) {
    if (!item) return;
    if (dialog.open) dialog.close();
    const activeSlug = typeof currentSlug === "function" ? currentSlug() : "";
    if (activeSlug && activeSlug === item.slug && typeof onJumpToPage === "function") {
      onJumpToPage(item.page);
      announce(`Jumped to page ${item.page}: ${item.title}.`);
      return;
    }
    const targetUrl = `reader.html?story=${encodeURIComponent(item.slug)}&page=${encodeURIComponent(item.page)}`;
    window.location.href = targetUrl;
  }

  function renderResults(query = "") {
    const q = String(query || "").trim().toLowerCase();
    const index = buildSearchIndex();

    if (!q) {
      flatResults = index.slice(0, 14);
    } else {
      const tokens = q.split(/\s+/).filter(Boolean);
      flatResults = index
        .filter((item) => tokens.every((tok) => item.haystack.includes(tok)))
        .sort((a, b) => {
          const aTitle = a.title.toLowerCase().includes(q) ? 0 : 1;
          const bTitle = b.title.toLowerCase().includes(q) ? 0 : 1;
          if (aTitle !== bTitle) return aTitle - bTitle;
          if (a.type !== b.type) return a.type === "concept" ? -1 : 1;
          return a.page - b.page;
        })
        .slice(0, 18);
    }

    activeIndex = 0;

    if (!flatResults.length) {
      statusEl.textContent = q
        ? `No concepts or issues matched "${query.trim()}".`
        : "Loading published CS issues...";
      resultsEl.innerHTML = `
        <div class="palette-empty">
          No matches for "<strong>${escapeHtml(query.trim())}</strong>". Try searching <em>OLTP</em>, <em>ETL</em>, <em>SCD</em>, <em>Star Schema</em>, or <em>OLAP</em>.
        </div>
      `;
      return;
    }

    statusEl.textContent = q
      ? `${flatResults.length} matching result${flatResults.length === 1 ? "" : "s"} — press Enter to jump.`
      : `Showing ${flatResults.length} issues & exam concepts — type to filter.`;

    resultsEl.innerHTML = flatResults
      .map((item, idx) => {
        const badge =
          item.type === "concept"
            ? `ISSUE #${item.issue} &bull; PAGE ${item.page}`
            : `ISSUE #${item.issue} &bull; FULL COMIC`;
        return `
          <button
            type="button"
            class="palette-item"
            role="option"
            data-palette-idx="${idx}"
            aria-selected="${idx === 0 ? "true" : "false"}"
          >
            <span class="palette-item-badge">${badge}</span>
            <strong class="palette-item-title">${escapeHtml(item.title)}</strong>
            <span class="palette-item-snippet">${escapeHtml(item.snippet)}</span>
          </button>
        `;
      })
      .join("");
  }

  function updateActiveOption(nextIdx) {
    if (!flatResults.length) return;
    activeIndex = (nextIdx + flatResults.length) % flatResults.length;
    const buttons = resultsEl.querySelectorAll(".palette-item");
    buttons.forEach((btn, idx) => {
      const selected = idx === activeIndex;
      btn.setAttribute("aria-selected", String(selected));
      if (selected) btn.scrollIntoView({ block: "nearest" });
    });
  }

  inputEl.addEventListener("input", () => renderResults(inputEl.value));

  inputEl.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      updateActiveOption(activeIndex + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      updateActiveOption(activeIndex - 1);
    } else if (e.key === "Enter") {
      if (flatResults[activeIndex]) {
        e.preventDefault();
        navigateToItem(flatResults[activeIndex]);
      }
    }
  });

  resultsEl.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-palette-idx]");
    if (!btn) return;
    const idx = Number(btn.getAttribute("data-palette-idx"));
    navigateToItem(flatResults[idx]);
  });

  const closeModal = () => {
    if (dialog.open) dialog.close();
  };

  closeBtn.addEventListener("click", closeModal);
  doneBtn.addEventListener("click", closeModal);
  dialog.addEventListener("close", () => {
    triggerEl?.focus?.();
    triggerEl = null;
  });

  async function openModal(trigger = null) {
    triggerEl = trigger || document.activeElement;
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    const body = dialog.querySelector(".dialog-body");
    if (body) body.scrollTop = 0;
    dialog.scrollTop = 0;
    renderResults(inputEl.value);
    inputEl.focus({ preventScroll: true });
    inputEl.select();
    await hydrateStoryContents();
    if (dialog.open) renderResults(inputEl.value);
  }

  // Global keyboard trigger: Ctrl+K / Cmd+K anywhere, or "/" when not typing and no dialog open
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (dialog.open) {
        closeModal();
      } else {
        const otherDialog = document.querySelector("dialog[open]");
        if (otherDialog && otherDialog !== dialog) otherDialog.close();
        openModal(document.activeElement);
      }
      return;
    }

    if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (document.querySelector("dialog[open]")) return;
      const active = document.activeElement;
      const typing =
        active &&
        (active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA" ||
          active.tagName === "SELECT" ||
          active.isContentEditable);
      if (typing) return;
      e.preventDefault();
      openModal(active);
    }
  });

  return { openModal, closeModal };
}
