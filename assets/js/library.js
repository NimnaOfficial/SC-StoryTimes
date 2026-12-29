/* ==========================================================================
   SC-StoryTimes — Homepage Library, Cast Showcase & Formspree AJAX Feedback
   ========================================================================== */

import { announce, getReadingProgress, initA11yDialog } from "./prefs.js";

initA11yDialog({ includeReaderControls: false });

const featuredContainer = document.getElementById("featured-container");
const castSection = document.getElementById("cast-section");
const castGrid = document.getElementById("cast-grid");
const storyGrid = document.getElementById("story-grid");
const tagFilters = document.getElementById("tag-filters");
const searchInput = document.getElementById("story-search");
const shelfCount = document.getElementById("shelf-count");
const feedbackStorySelect = document.getElementById("fb-story");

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
  const quizUrl = `reader.html?story=${encodeURIComponent(story.slug)}&tab=quiz`;
  const primaryLabel = resumePage ? `Continue on page ${resumePage}` : `Read Issue #${story.issue}`;

  featuredContainer.innerHTML = `
    <article class="hero-comic-spread">
      <div class="hero-top-banner">
        <p class="hero-banner-tagline">Visual Computer Science Stories &mdash; New issue every week</p>
        <span class="comic-stamp">ISSUE #${String(story.issue).padStart(2, "0")} NOW LIVE</span>
      </div>

      <div class="hero-grid">
        <a class="featured-cover-link" href="${readerUrl}" aria-label="Read ${escapeHtml(story.title)}">
          <span class="comic-stamp cover-corner-stamp" aria-hidden="true">ISSUE #${String(story.issue).padStart(2, "0")}</span>
          <div class="featured-cover-frame">
            <picture>
              <source srcset="${escapeHtml(story.coverWebp)}" type="image/webp" />
              <img
                src="${escapeHtml(story.coverJpg)}"
                alt="Cover art for ${escapeHtml(story.title)}"
                width="720"
                height="1280"
                fetchpriority="high"
              />
            </picture>
            <span class="cover-pages-pill">${story.pageCount} PAGES</span>
          </div>
        </a>

        <div class="featured-body">
          <div class="issue-meta-strip">
            <span class="topic-pill">${escapeHtml(story.topic)}</span>
            <span style="font-size: 0.88rem; color: var(--ink-muted); font-weight: 600">
              Published ${escapeHtml(formatDate(story.publishedDate))}
            </span>
          </div>

          <h2 id="featured-heading" class="featured-title">${escapeHtml(story.title)}</h2>
          ${story.subtitle ? `<p class="featured-subtitle">${escapeHtml(story.subtitle)}</p>` : ""}

          <div class="speech-bubble">
            <p>${escapeHtml(story.summary)}</p>
          </div>

          <ul class="story-meta-list" aria-label="Story highlights">
            <li>${story.pageCount} illustrated pages</li>
            <li>~${story.readMinutes} min read</li>
            <li>PDF ${escapeHtml(story.pdfSizeLabel)}</li>
            ${story.pages?.length ? "<li>Young-boy &amp; Cast Read Aloud</li>" : ""}
            ${story.quiz?.length ? `<li>${story.quiz.length}-Q Exam Quiz</li>` : ""}
          </ul>

          <div class="featured-actions">
            <a class="btn btn-primary" href="${readerUrl}">${primaryLabel}</a>
            ${story.quiz?.length ? `<a class="btn btn-comic-gold" href="${quizUrl}">Take Exam Quiz</a>` : ""}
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
      </div>
    </article>
  `;
}

function renderCast(story) {
  const cast = story?.cast || [];
  if (!cast.length) {
    castSection.hidden = true;
    return;
  }
  castSection.hidden = false;
  castGrid.innerHTML = cast
    .map(
      (c) => `
      <article class="cast-card">
        <img
          class="cast-avatar"
          src="${escapeHtml(c.avatar)}"
          alt="Illustration of ${escapeHtml(c.name)}, ${escapeHtml(c.role)}"
          width="88"
          height="88"
        />
        <div class="cast-info">
          <h3 class="cast-name">${escapeHtml(c.name)}</h3>
          <p class="cast-role">${escapeHtml(c.role)}</p>
          <p class="cast-quote">"${escapeHtml(c.quote)}"</p>
        </div>
      </article>
    `
    )
    .join("");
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
    filtered.length === 1 ? "1 published issue" : `${filtered.length} published issues`;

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
              <img src="${escapeHtml(story.coverJpg)}" alt="" loading="lazy" width="720" height="450" />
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
              <a class="btn btn-primary btn-sm" href="${href}">${resumePage ? `Page ${resumePage}` : "Read"}</a>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  const upcomingHtml =
    activeTag === "all" && !searchQuery
      ? `
      <aside class="upcoming-card" aria-label="Upcoming weekly issue">
        <span class="comic-stamp" style="align-self: flex-start">NEXT WEEK</span>
        <h3>Issue #${allStories.length + 1} is in the sketchbook</h3>
        <p>
          New Computer Science comic stories drop weekly. Have a tough exam topic you want illustrated next?
        </p>
        <div style="display: flex; flex-wrap: wrap; gap: 8px">
          <a class="btn btn-comic-gold btn-sm" href="#feedback">Request a topic</a>
          <a class="btn btn-subtle btn-sm" href="reader.html?mode=local">Preview local PDF</a>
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

// ============================================================================
// Formspree Vanilla JS AJAX Public Feedback Form (https://formspree.io/f/mrpkjrvy)
// ============================================================================
function initFeedbackForm() {
  const form = document.getElementById("feedback-form");
  const statusBanner = document.getElementById("feedback-status-banner");
  const submitBtn = document.getElementById("fb-submit-btn");
  const emailInput = document.getElementById("fb-email");
  const emailError = document.getElementById("fb-email-error");
  const messageInput = document.getElementById("fb-message");
  const messageError = document.getElementById("fb-message-error");
  const categorySelect = document.getElementById("fb-category");
  const subjectInput = document.getElementById("fb-subject");
  const quickChips = document.getElementById("quick-topic-chips");

  if (!form) return;

  quickChips?.addEventListener("click", (e) => {
    const chip = e.target.closest("button[data-topic-idea]");
    if (!chip) return;
    const idea = chip.getAttribute("data-topic-idea");
    categorySelect.value = "Next CS Topic Request";
    messageInput.value = `Please make a comic story about: ${idea}!`;
    messageInput.removeAttribute("aria-invalid");
    messageError.hidden = true;
    messageInput.focus();
    announce(`Filled topic request for ${idea}.`);
  });

  function clearErrors() {
    [emailInput, messageInput].forEach((el) => el.removeAttribute("aria-invalid"));
    emailError.hidden = true;
    emailError.textContent = "";
    messageError.hidden = true;
    messageError.textContent = "";
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearErrors();
    statusBanner.hidden = true;
    statusBanner.className = "form-banner";

    let firstInvalid = null;

    const emailVal = emailInput.value.trim();
    if (emailVal && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
      emailInput.setAttribute("aria-invalid", "true");
      emailError.textContent = "Enter a valid email address or leave this blank.";
      emailError.hidden = false;
      firstInvalid = emailInput;
    }

    const msgVal = messageInput.value.trim();
    if (msgVal.length < 4) {
      messageInput.setAttribute("aria-invalid", "true");
      messageError.textContent = "Write at least a few words of feedback or a topic idea before sending.";
      messageError.hidden = false;
      if (!firstInvalid) firstInvalid = messageInput;
    }

    if (firstInvalid) {
      firstInvalid.focus();
      announce("Please fix the highlighted feedback form fields.");
      return;
    }

    const checkedRating = form.querySelector('input[name="rating"]:checked')?.value || "";
    subjectInput.value = `[SC-StoryTimes] ${categorySelect.value} (${checkedRating})`;

    const origLabel = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = "Sending...";

    try {
      const formData = new FormData(form);
      const response = await fetch(form.action, {
        method: "POST",
        body: formData,
        headers: { Accept: "application/json" },
      });

      if (response.ok) {
        form.reset();
        statusBanner.className = "form-banner form-banner-success";
        statusBanner.innerHTML = `
          <strong>Thanks for your feedback!</strong> Your note was delivered to Nimna.
          <button type="button" id="fb-dismiss-btn" class="btn btn-subtle btn-sm" style="margin-inline-start: 10px">
            Send another
          </button>
        `;
        statusBanner.hidden = false;
        announce("Feedback sent successfully. Thank you!");
        document.getElementById("fb-dismiss-btn")?.addEventListener("click", () => {
          statusBanner.hidden = true;
          messageInput.focus();
        });
      } else {
        const data = await response.json().catch(() => null);
        const errText =
          data?.errors?.map((err) => err.message).join(", ") ||
          "Formspree could not accept the submission right now. Please try again in a moment.";
        statusBanner.className = "form-banner form-banner-error";
        statusBanner.textContent = errText;
        statusBanner.hidden = false;
        announce(errText);
      }
    } catch {
      statusBanner.className = "form-banner form-banner-error";
      statusBanner.textContent =
        "Network error while sending feedback. Check your connection and try again.";
      statusBanner.hidden = false;
      announce("Network error while sending feedback.");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = origLabel;
    }
  });
}

initFeedbackForm();

async function init() {
  try {
    const resp = await fetch("data/stories.json", { cache: "no-cache" });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const catalog = await resp.json();
    allStories = catalog.stories || [];
    renderFeatured(allStories[0]);
    renderCast(allStories[0]);
    renderTagFilters(allStories);
    renderGrid();

    // Populate related issue dropdown in feedback form
    if (feedbackStorySelect) {
      allStories.forEach((story) => {
        const opt = document.createElement("option");
        opt.value = `Issue #${story.issue}: ${story.title}`;
        opt.textContent = `Issue #${story.issue}: ${story.title}`;
        feedbackStorySelect.insertBefore(opt, feedbackStorySelect.firstChild);
      });
      if (allStories[0]) {
        feedbackStorySelect.selectedIndex = 0;
      }
    }
  } catch {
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
