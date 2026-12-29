/* ==========================================================================
   SC-StoryTimes — Library Homepage Logic
   ========================================================================== */

import { announce, getReadingProgress, initA11yDialog } from "./prefs.js";

initA11yDialog({ includeReaderControls: false });

const featuredContainer = document.getElementById("featured-container");
const storyGrid = document.getElementById("story-grid");
const tagFilters = document.getElementById("tag-filters");
const searchInput = document.getElementById("story-search");
const shelfCount = document.getElementById("shelf-count");

let allStories = [];
let activeTag = "all";
let searchQuery = "";

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDate(iso) {
  if (!iso) return "";
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

function renderFeatured(story) {
  if (!story) {
    featuredContainer.innerHTML = `<div class="empty-state">No published issues yet. Run <code>scripts/publish_story.py</code> to add your first story.</div>`;
    return;
  }

  const progress = getReadingProgress(story.slug);
  const resumePage = progress && progress.page > 1 ? progress.page : null;
  const readerUrl = resumePage
    ? `reader.html?story=${encodeURIComponent(story.slug)}&page=${resumePage}`
    : `reader.html?story=${encodeURIComponent(story.slug)}`;
  const primaryLabel = resumePage ? `Continue on page ${resumePage}` : "Read story";

  featuredContainer.innerHTML = `
    <article class="featured-section">
      <a class="featured-cover-link" href="${readerUrl}" aria-label="Read ${escapeHtml(story.title)}">
        <div class="featured-cover-frame">
          <picture>
            <source srcset="${escapeHtml(story.coverWebp)}" type="image/webp" />
            <img
              src="${escapeHtml(story.coverJpg)}"
              alt="Cover illustration for ${escapeHtml(story.title)}"
              width="720"
              height="1280"
              fetchpriority="high"
            />
          </picture>
        </div>
      </a>

      <div>
        <div class="issue-ribbon">
          <span>Issue #${story.issue}</span>
          <span aria-hidden="true">/</span>
          <span>${escapeHtml(story.topic)}</span>
        </div>

        <h2 id="featured-heading" class="featured-title">${escapeHtml(story.title)}</h2>
        ${story.subtitle ? `<p class="featured-subtitle">${escapeHtml(story.subtitle)}</p>` : ""}
        <p class="featured-summary">${escapeHtml(story.summary)}</p>

        <ul class="story-meta-list" aria-label="Story details">
          <li>${story.pageCount} pages</li>
          <li>~${story.readMinutes} min read</li>
          <li>PDF ${escapeHtml(story.pdfSizeLabel)}</li>
          <li>${escapeHtml(formatDate(story.publishedDate))}</li>
          ${story.pages && story.pages.length ? "<li>Full transcript &amp; audio</li>" : ""}
        </ul>

        <div class="featured-actions">
          <a class="btn btn-primary" href="${readerUrl}">${primaryLabel}</a>
          <a class="btn btn-subtle" href="${escapeHtml(story.pdfPath)}" download>
            Download PDF (${escapeHtml(story.pdfSizeLabel)})
          </a>
        </div>

        ${
          resumePage
            ? `<p class="resume-note">Saved progress: page ${resumePage} of ${story.pageCount}. <a href="reader.html?story=${encodeURIComponent(
                story.slug
              )}&page=1">Start from page 1</a></p>`
            : ""
        }
      </div>
    </article>
  `;
}

function renderTagFilters(stories) {
  const counts = new Map();
  stories.forEach((story) => {
    const unique = new Set([story.topic, ...(story.tags || [])].filter(Boolean));
    unique.forEach((t) => counts.set(t, (counts.get(t) || 0) + 1));
  });

  const tags = ["all", ...Array.from(counts.keys())];
  tagFilters.innerHTML = tags
    .map((tag) => {
      const label = tag === "all" ? "All topics" : tag;
      const pressed = tag === activeTag ? "true" : "false";
      return `<button type="button" class="tag-btn" data-tag="${escapeHtml(tag)}" aria-pressed="${pressed}">${escapeHtml(
        label
      )}</button>`;
    })
    .join("");
}

function matchesStory(story) {
  if (activeTag !== "all") {
    const storyTags = [story.topic, ...(story.tags || [])].map((t) => t.toLowerCase());
    if (!storyTags.includes(activeTag.toLowerCase())) return false;
  }
  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    const haystack = [
      story.title,
      story.subtitle,
      story.topic,
      story.summary,
      ...(story.tags || []),
      ...(story.keyTakeaways || []).map((k) => `${k.term} ${k.detail}`),
    ]
      .join(" ")
      .toLowerCase();
    if (!haystack.includes(q)) return false;
  }
  return true;
}

function renderGrid() {
  const filtered = allStories.filter(matchesStory);
  shelfCount.textContent =
    filtered.length === 1
      ? "1 published issue"
      : `${filtered.length} published issues`;

  if (!filtered.length) {
    storyGrid.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1">
        <p style="margin: 0 0 12px">No stories matched "<strong>${escapeHtml(searchQuery || activeTag)}</strong>".</p>
        <button type="button" id="clear-filters-btn" class="btn btn-subtle">Clear search and filters</button>
      </div>
    `;
    document.getElementById("clear-filters-btn")?.addEventListener("click", () => {
      activeTag = "all";
      searchQuery = "";
      searchInput.value = "";
      renderTagFilters(allStories);
      renderGrid();
      announce("Cleared filters. Showing all stories.");
    });
    return;
  }

  const cardsHtml = filtered
    .map((story) => {
      const progress = getReadingProgress(story.slug);
      const resumePage = progress && progress.page > 1 ? progress.page : null;
      const href = resumePage
        ? `reader.html?story=${encodeURIComponent(story.slug)}&page=${resumePage}`
        : `reader.html?story=${encodeURIComponent(story.slug)}`;

      const tagsHtml = (story.tags || [])
        .slice(0, 4)
        .map((t) => `<li>${escapeHtml(t)}</li>`)
        .join("");

      return `
        <article class="story-card">
          <a class="story-card-media" href="${href}" tabindex="-1" aria-hidden="true">
            <picture>
              <source srcset="${escapeHtml(story.coverWebp)}" type="image/webp" />
              <img
                src="${escapeHtml(story.coverJpg)}"
                alt=""
                loading="lazy"
                width="720"
                height="450"
              />
            </picture>
          </a>
          <div class="story-card-body">
            <span class="story-card-issue">Issue #${story.issue} &mdash; ${escapeHtml(story.topic)}</span>
            <h3 class="story-card-title">
              <a href="${href}">${escapeHtml(story.title)}</a>
            </h3>
            <p class="story-card-summary">${escapeHtml(story.summary)}</p>
            <ul class="story-card-tags" aria-label="Topics covered">${tagsHtml}</ul>
            <div class="story-card-footer">
              <span class="story-card-meta">${story.pageCount} pages &bull; ${escapeHtml(story.pdfSizeLabel)}</span>
              <a class="btn btn-primary" href="${href}">${resumePage ? `Page ${resumePage}` : "Read"}</a>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  const upcomingHtml =
    activeTag === "all" && !searchQuery
      ? `
      <aside class="upcoming-card" aria-label="Publishing schedule">
        <h3>Next weekly CS issue</h3>
        <p>
          New visual Computer Science stories are published weekly. Want to test a draft PDF in the
          accessible reader right now?
        </p>
        <div>
          <a class="btn btn-subtle" href="reader.html?mode=local">Preview a local PDF</a>
        </div>
      </aside>
    `
      : "";

  storyGrid.innerHTML = cardsHtml + upcomingHtml;
}

tagFilters.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-tag]");
  if (!btn) return;
  activeTag = btn.getAttribute("data-tag") || "all";
  renderTagFilters(allStories);
  renderGrid();
  announce(`Filtered stories by ${activeTag === "all" ? "all topics" : activeTag}.`);
});

searchInput.addEventListener("input", () => {
  searchQuery = searchInput.value.trim();
  renderGrid();
});

async function init() {
  try {
    const resp = await fetch("data/stories.json", { cache: "no-cache" });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const catalog = await resp.json();
    allStories = catalog.stories || [];
    renderFeatured(allStories[0]);
    renderTagFilters(allStories);
    renderGrid();
  } catch (err) {
    featuredContainer.innerHTML = `
      <div class="empty-state" role="alert">
        <strong>Could not load the story catalog.</strong>
        <p style="margin: 8px 0 0">Open this site via GitHub Pages or a local web server (e.g. <code>python -m http.server</code>).</p>
      </div>
    `;
    storyGrid.innerHTML = "";
  }
}

init();
