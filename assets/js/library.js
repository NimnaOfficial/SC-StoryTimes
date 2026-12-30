/* ==========================================================================
   SC-StoryTimes — Homepage Library, Cast Showcase, Save Offline & Formspree
   ========================================================================== */

import { announce, getReadingProgress, initA11yDialog } from "./prefs.js";
import {
  getAllStoryProgress,
  getMemoryStats,
  getStudyProfile,
  initPersistentMemory,
} from "./memory.js";
import { initVaultDialog } from "./vault.js";
import { initWelcomeNotice } from "./notice.js";
import { initSearchPalette } from "./search-palette.js";
import { initPortableMenu } from "./menu.js";
import {
  clearQueuedFeedback,
  fetchCatalogResilient,
  fetchStoryContentResilient,
  flushFeedbackOutbox,
  friendlyErrorMessage,
  getQueuedFeedback,
  initOfflineAndResilience,
  isIssueCachedOffline,
  queueFeedbackItem,
  saveIssueOffline,
  showToast,
  unsaveIssueOffline,
} from "./net.js";

initPersistentMemory();
const a11yModal = initA11yDialog({ includeReaderControls: false });
document.getElementById("footer-open-a11y")?.addEventListener("click", (e) => {
  a11yModal?.openModal(e.currentTarget);
});
document.getElementById("back-to-top-link")?.addEventListener("click", (e) => {
  e.preventDefault();
  window.scrollTo({ top: 0, behavior: "smooth" });
});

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
const offlineSavedSlugs = new Set();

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
  const hasQuiz = Number(story.quizCount || 0) > 0;
  const hasAudio = Boolean(story.hasTranscript);

  featuredContainer.innerHTML = `
    <article class="hero-comic-spread anim-enter">
      <div class="hero-top-banner">
        <p class="hero-banner-tagline">Visual Computer Science Stories &mdash; New issue every week</p>
        <span class="comic-stamp">ISSUE #${String(story.issue).padStart(2, "0")} NOW LIVE</span>
      </div>

      <div class="hero-grid">
        <a class="featured-cover-link anim-enter anim-delay-1" href="${readerUrl}" aria-label="Read ${escapeHtml(story.title)}">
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

        <div class="featured-body anim-enter anim-delay-2">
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
            ${hasAudio ? "<li>Friendly Emotional Voice Audio</li>" : ""}
            ${hasQuiz ? `<li>Randomized Exam Quiz (${story.quizCount}-Q Bank)</li>` : ""}
          </ul>

          <div class="featured-actions">
            <a class="btn btn-primary" href="${readerUrl}">${primaryLabel}</a>
            ${hasQuiz ? `<a class="btn btn-comic-gold" href="${quizUrl}">Take Exam Quiz</a>` : ""}
            <button
              type="button"
              class="btn btn-subtle"
              data-save-offline="${escapeHtml(story.slug)}"
              aria-pressed="${offlineSavedSlugs.has(story.slug)}"
              aria-label="${
                offlineSavedSlugs.has(story.slug)
                  ? `Saved offline — remove offline copy of ${escapeHtml(story.title)}`
                  : `Save ${escapeHtml(story.title)} for offline reading`
              }"
            >
              ${
                offlineSavedSlugs.has(story.slug)
                  ? `Saved Offline &#10003; <span class="offline-unsave-tag">Unsave</span>`
                  : "Save Offline"
              }
            </button>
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

function renderCast(cast = []) {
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
      story.searchableKeywords || "",
      ...(story.tags || []),
    ]
      .join(" ")
      .toLowerCase();
    if (!haystack.includes(q)) return false;
  }
  return true;
}

function syncOfflineButtonsInGrid() {
  document.querySelectorAll("button[data-save-offline]").forEach((btn) => {
    const slug = btn.getAttribute("data-save-offline");
    const saved = offlineSavedSlugs.has(slug);
    const story = allStories.find((s) => s.slug === slug);
    const title = story?.title || "issue";
    btn.setAttribute("aria-pressed", String(saved));
    btn.setAttribute(
      "aria-label",
      saved ? `Saved offline — remove offline copy of ${title}` : `Save ${title} for offline reading`
    );
    btn.title = saved ? "Remove offline copy" : "Save issue for offline reading";
    btn.innerHTML = saved
      ? `Saved Offline &#10003; <span class="offline-unsave-tag">Unsave</span>`
      : "Save Offline";
  });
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
      const savedOffline = offlineSavedSlugs.has(story.slug);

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
              <div style="display: flex; flex-wrap: wrap; gap: 6px; justify-content: center">
                <button
                  type="button"
                  class="btn btn-subtle btn-sm"
                  data-save-offline="${escapeHtml(story.slug)}"
                  aria-pressed="${savedOffline}"
                  title="${savedOffline ? "Remove offline copy" : "Save issue for offline reading"}"
                  aria-label="${
                    savedOffline
                      ? `Saved offline — remove offline copy of ${escapeHtml(story.title)}`
                      : `Save ${escapeHtml(story.title)} for offline reading`
                  }"
                >
                  ${
                    savedOffline
                      ? `Saved Offline &#10003; <span class="offline-unsave-tag">Unsave</span>`
                      : "Save Offline"
                  }
                </button>
                <a class="btn btn-primary btn-sm" href="${href}">${resumePage ? `Page ${resumePage}` : "Read"}</a>
              </div>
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

async function handleToggleOfflineClick(e) {
  const btn = e.target.closest("button[data-save-offline]");
  if (!btn) return;
  const slug = btn.getAttribute("data-save-offline");
  const story = allStories.find((s) => s.slug === slug);
  if (!story) return;

  const currentlySaved = offlineSavedSlugs.has(slug);
  btn.disabled = true;

  if (currentlySaved) {
    btn.textContent = "Removing…";
    announce(`Removing offline copy of ${story.title}.`);
    try {
      await unsaveIssueOffline(story);
      offlineSavedSlugs.delete(slug);
      syncOfflineButtonsInGrid();
      showToast("Removed offline copy to free device storage.", { variant: "info" });
    } catch (err) {
      syncOfflineButtonsInGrid();
      showToast(friendlyErrorMessage(err, "storage"), { variant: "warn" });
    } finally {
      btn.disabled = false;
    }
    return;
  }

  btn.textContent = "Saving…";
  announce(`Saving ${story.title} for offline reading.`);

  try {
    const res = await saveIssueOffline(story);
    if (res.ok) {
      offlineSavedSlugs.add(slug);
      syncOfflineButtonsInGrid();
      showToast(`Saved "${story.title}" for offline reading!`, { variant: "success" });
    } else {
      syncOfflineButtonsInGrid();
      showToast(res.reason || "Could not cache this issue offline right now.", { variant: "warn" });
    }
  } catch (err) {
    syncOfflineButtonsInGrid();
    showToast(friendlyErrorMessage(err, "pdf"), { variant: "warn" });
  } finally {
    btn.disabled = false;
  }
}

storyGrid.addEventListener("click", handleToggleOfflineClick);
featuredContainer.addEventListener("click", handleToggleOfflineClick);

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
// Formspree Vanilla JS AJAX Public Feedback + Offline Rollback Outbox
// ============================================================================
function initFeedbackForm() {
  const form = document.getElementById("feedback-form");
  const statusBanner = document.getElementById("feedback-status-banner");
  const outboxBar = document.getElementById("feedback-outbox-bar");
  const outboxText = document.getElementById("feedback-outbox-text");
  const retryOutboxBtn = document.getElementById("fb-retry-outbox-btn");
  const clearOutboxBtn = document.getElementById("fb-clear-outbox-btn");
  const submitBtn = document.getElementById("fb-submit-btn");
  const emailInput = document.getElementById("fb-email");
  const emailError = document.getElementById("fb-email-error");
  const messageInput = document.getElementById("fb-message");
  const messageError = document.getElementById("fb-message-error");
  const categorySelect = document.getElementById("fb-category");
  const subjectInput = document.getElementById("fb-subject");
  const quickChips = document.getElementById("quick-topic-chips");

  if (!form) return { tryFlushOutbox: async () => {} };

  function renderOutboxBar() {
    const queued = getQueuedFeedback();
    if (!queued.length) {
      outboxBar.hidden = true;
      return;
    }
    outboxBar.hidden = false;
    outboxText.textContent =
      queued.length === 1
        ? "1 feedback note is safely saved offline and will send automatically once internet returns."
        : `${queued.length} feedback notes are safely saved offline and will send once internet returns.`;
  }

  async function tryFlushOutbox() {
    const before = getQueuedFeedback().length;
    if (!before) return;
    if (navigator.onLine === false) {
      showToast("Still offline—your saved feedback stays safe until your connection returns.", { variant: "warn" });
      return;
    }
    const { sent, remaining } = await flushFeedbackOutbox(form.action);
    renderOutboxBar();
    if (sent > 0) {
      statusBanner.className = "form-banner form-banner-success";
      statusBanner.textContent = `Welcome back online! Sent ${sent} queued feedback ${sent === 1 ? "note" : "notes"} to Nimna automatically.`;
      statusBanner.hidden = false;
      showToast(`Delivered ${sent} queued feedback ${sent === 1 ? "note" : "notes"}!`, { variant: "success" });
    } else if (remaining > 0) {
      showToast("Couldn't reach Formspree yet—your note is still safely saved for another retry.", { variant: "warn" });
    }
  }

  retryOutboxBtn?.addEventListener("click", () => tryFlushOutbox());
  clearOutboxBtn?.addEventListener("click", () => {
    clearQueuedFeedback();
    renderOutboxBar();
    announce("Cleared queued offline feedback.");
  });

  renderOutboxBar();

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
      emailError.textContent = "That email looks slightly mistyped—fix it or leave it blank to send anonymously.";
      emailError.hidden = false;
      firstInvalid = emailInput;
    }

    const msgVal = messageInput.value.trim();
    if (msgVal.length < 4) {
      messageInput.setAttribute("aria-invalid", "true");
      messageError.textContent = "Write at least a few words of feedback or a CS topic idea before sending.";
      messageError.hidden = false;
      if (!firstInvalid) firstInvalid = messageInput;
    }

    if (firstInvalid) {
      firstInvalid.focus();
      announce("Please fix the highlighted feedback fields.");
      return;
    }

    const checkedRating = form.querySelector('input[name="rating"]:checked')?.value || "";
    subjectInput.value = `[SC-StoryTimes] ${categorySelect.value} (${checkedRating})`;

    const formData = new FormData(form);
    const payloadObj = {};
    formData.forEach((v, k) => {
      if (k !== "_gotcha") payloadObj[k] = v;
    });

    if (navigator.onLine === false) {
      queueFeedbackItem(payloadObj);
      form.reset();
      renderOutboxBar();
      statusBanner.className = "form-banner form-banner-success";
      statusBanner.textContent = friendlyErrorMessage("offline", "feedback");
      statusBanner.hidden = false;
      announce("Saved your feedback offline. It will send automatically when internet returns.");
      return;
    }

    const origLabel = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = "Sending…";

    try {
      const response = await fetch(form.action, {
        method: "POST",
        body: formData,
        headers: { Accept: "application/json" },
      });

      if (response.ok) {
        form.reset();
        statusBanner.className = "form-banner form-banner-success";
        statusBanner.innerHTML = `
          <strong>Thanks a ton!</strong> Your note was delivered straight to Nimna.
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
          "Formspree hit a brief snag. Your text is still here—please try sending again in a moment.";
        statusBanner.className = "form-banner form-banner-error";
        statusBanner.textContent = errText;
        statusBanner.hidden = false;
        announce(errText);
      }
    } catch (err) {
      queueFeedbackItem(payloadObj);
      form.reset();
      renderOutboxBar();
      statusBanner.className = "form-banner form-banner-success";
      statusBanner.textContent = friendlyErrorMessage(err, "feedback");
      statusBanner.hidden = false;
      announce("Connection dropped mid-send. Your note was saved offline and will retry automatically.");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = origLabel;
    }
  });

  return { tryFlushOutbox };
}

const feedbackCtrl = initFeedbackForm();
initOfflineAndResilience({ onBackOnline: () => feedbackCtrl.tryFlushOutbox() });

async function hydrateOfflineStatuses(stories) {
  offlineSavedSlugs.clear();
  await Promise.all(
    stories.map(async (story) => {
      if (await isIssueCachedOffline(story)) {
        offlineSavedSlugs.add(story.slug);
      }
    })
  );
  syncOfflineButtonsInGrid();
}

const vaultModal = initVaultDialog({
  getStories: () => allStories,
  onOfflineChanged: () => hydrateOfflineStatuses(allStories),
});

const welcomeNotice = initWelcomeNotice({
  page: "home",
  onOpenVault: (trigger, tab) => vaultModal.openModal(trigger, tab),
  onOpenA11y: (trigger) => a11yModal?.openModal(trigger),
});

const searchPalette = initSearchPalette({
  getStories: () => allStories,
});

initPortableMenu({
  page: "home",
  actions: {
    search: (trigger) => searchPalette.openModal(trigger),
    vault: (trigger) => vaultModal.openModal(trigger, "export"),
    a11y: (trigger) => a11yModal?.openModal(trigger),
    notice: (trigger) => welcomeNotice.openModal(trigger),
  },
});

document.getElementById("open-search-palette-btn")?.addEventListener("click", (e) => {
  searchPalette.openModal(e.currentTarget);
});
document.getElementById("open-vault-btn")?.addEventListener("click", (e) => {
  vaultModal.openModal(e.currentTarget, "export");
});
document.getElementById("semester-open-vault-btn")?.addEventListener("click", (e) => {
  vaultModal.openModal(e.currentTarget, "export");
});
document.getElementById("footer-open-vault")?.addEventListener("click", (e) => {
  vaultModal.openModal(e.currentTarget, "export");
});
document.getElementById("footer-open-notice")?.addEventListener("click", (e) => {
  welcomeNotice.openModal(e.currentTarget);
});

function renderSemesterProgressStrip() {
  const grid = document.getElementById("semester-stats-grid");
  const resumeLink = document.getElementById("semester-resume-link");
  if (!grid) return;

  const progressMap = getAllStoryProgress();
  const stats = getMemoryStats();
  const profile = getStudyProfile();
  const entries = Object.values(progressMap);

  const completedCount = entries.filter((e) => Boolean(e?.completed)).length;
  const quizRatios = entries
    .map((e) => {
      const best = Number(e?.quizStats?.bestScore ?? e?.bestScore) || 0;
      const tot = Number(e?.quizStats?.lastTotal ?? e?.lastQuizTotal) || 0;
      return tot > 0 ? Math.min(100, Math.round((best / tot) * 100)) : null;
    })
    .filter((v) => v !== null);
  const avgQuizLabel = quizRatios.length
    ? `${Math.round(quizRatios.reduce((a, b) => a + b, 0) / quizRatios.length)}%`
    : "—";

  const notesAndBookmarks = stats.totalNotes + stats.totalBookmarks;
  const offlineCount = offlineSavedSlugs.size;

  grid.innerHTML = `
    <div class="semester-stat-card"><strong>${stats.storiesTouched}</strong><span>Issues Explored</span></div>
    <div class="semester-stat-card"><strong>${completedCount}</strong><span>Completed</span></div>
    <div class="semester-stat-card"><strong>${avgQuizLabel}</strong><span>Best Avg Quiz</span></div>
    <div class="semester-stat-card"><strong>${notesAndBookmarks}</strong><span>Notes &amp; Bookmarks</span></div>
    <div class="semester-stat-card"><strong>${offlineCount}</strong><span>Saved Offline</span></div>
  `;

  if (resumeLink) {
    const lastSlug = profile.lastStorySlug || allStories[0]?.slug || "";
    const lastProg = lastSlug ? progressMap[lastSlug] : null;
    const lastPage = Number(lastProg?.page) || 1;
    if (lastSlug && lastPage > 1) {
      resumeLink.href = `reader.html?story=${encodeURIComponent(lastSlug)}&page=${lastPage}`;
      resumeLink.textContent = `Resume Page ${lastPage}`;
    } else if (lastSlug) {
      resumeLink.href = `reader.html?story=${encodeURIComponent(lastSlug)}`;
      resumeLink.textContent = "Start Reading";
    } else {
      resumeLink.href = "reader.html";
      resumeLink.textContent = "Open PDF Studio";
    }
  }
}

window.addEventListener("sc:memory-restored", () => {
  if (allStories.length) {
    renderFeatured(allStories[0]);
    renderGrid();
    hydrateOfflineStatuses(allStories).then(renderSemesterProgressStrip);
  }
  renderSemesterProgressStrip();
});

window.addEventListener("sc:offline-changed", () => {
  if (allStories.length) hydrateOfflineStatuses(allStories).then(renderSemesterProgressStrip);
});

window.addEventListener("storage", (e) => {
  if (!e?.key || e.key === "sc_storytimes_offline_slugs_v1") {
    if (allStories.length) hydrateOfflineStatuses(allStories).then(renderSemesterProgressStrip);
  }
});

function mergeGlobalAndIssueCast(mainCast = [], issueCast = []) {
  const byKey = new Map();
  const normKey = (name = "") => {
    const lower = String(name).trim().toLowerCase();
    if (lower.startsWith("nima")) return "nima";
    if (lower.startsWith("gimi")) return "gimi";
    return lower;
  };
  (Array.isArray(mainCast) ? mainCast : []).forEach((m) => {
    if (!m?.name) return;
    byKey.set(normKey(m.name), { ...m });
  });
  (Array.isArray(issueCast) ? issueCast : []).forEach((m) => {
    if (!m?.name) return;
    const key = normKey(m.name);
    if (byKey.has(key)) {
      // Keep global shared MC avatar & canonical name, enrich with latest issue's quote if present
      const existing = byKey.get(key);
      byKey.set(key, {
        ...existing,
        quote: m.quote || existing.quote,
      });
    } else {
      byKey.set(key, { ...m });
    }
  });
  return Array.from(byKey.values());
}

async function init() {
  try {
    const { data: catalog, fromCache } = await fetchCatalogResilient();
    allStories = catalog.stories || [];
    const globalMainCast = Array.isArray(catalog.mainCast) ? catalog.mainCast : [];
    renderFeatured(allStories[0]);
    renderTagFilters(allStories);
    renderGrid();

    // Merge global permanent MCs (Nima + Gimi 2.0) with latest issue's Guest NPCs
    if (allStories[0]) {
      renderCast(globalMainCast);
      fetchStoryContentResilient(allStories[0].slug).then(({ data: content }) => {
        renderCast(mergeGlobalAndIssueCast(globalMainCast, content?.cast || []));
      });
    } else {
      renderCast(globalMainCast);
    }
    renderSemesterProgressStrip();
    hydrateOfflineStatuses(allStories).then(renderSemesterProgressStrip);

    if (fromCache) {
      showToast("Loaded your saved offline catalog—stories and quizzes are ready!", { variant: "warn" });
    }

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
  } catch (err) {
    featuredContainer.innerHTML = `
      <div class="empty-state" role="alert">
        <strong>We couldn't load the story shelf right now</strong>
        <p style="margin: 8px 0 14px; color: var(--ink-muted)">${escapeHtml(friendlyErrorMessage(err, "catalog"))}</p>
        <div style="display: flex; justify-content: center; gap: 10px; flex-wrap: wrap">
          <button type="button" id="catalog-retry-btn" class="btn btn-primary">Try again</button>
          <a class="btn btn-comic-gold" href="reader.html?mode=local">Preview a local PDF offline</a>
        </div>
      </div>
    `;
    document.getElementById("catalog-retry-btn")?.addEventListener("click", () => window.location.reload());
    storyGrid.replaceChildren();
  }
}

init();
