/* ==========================================================================
   SC-StoryTimes Reader — Active Recall Notes, Randomized Quiz, Pomodoro & Bookmarks
   ========================================================================== */

import { announce } from "../prefs.js";
import { recordQuizResult } from "../memory.js";
import { dom, escapeHtml, isOverlayViewport, persistProgress, state } from "./state.js";

function cryptoRandomIndex(max) {
  if (window.crypto && typeof window.crypto.getRandomValues === "function") {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return arr[0] % max;
  }
  return Math.floor(Math.random() * max);
}

function cryptoShuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = cryptoRandomIndex(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateUniqueQuizSet(story, drawCount = 6) {
  const bank = story?.quiz || [];
  if (!bank.length) return [];

  const count = Math.min(drawCount, bank.length);
  let chosen = [];
  for (let attempt = 0; attempt < 6; attempt += 1) {
    chosen = cryptoShuffle(bank).slice(0, count);
    const sig = chosen.map((q) => q.question).join("|");
    if (sig !== state.lastQuizSignature || bank.length <= 1) {
      state.lastQuizSignature = sig;
      break;
    }
  }

  return chosen.map((q) => {
    const tagged = q.options.map((text, idx) => ({ text, isCorrect: idx === q.answerIndex }));
    const shuffledOpts = cryptoShuffle(tagged);
    return {
      question: q.question,
      options: shuffledOpts.map((o) => o.text),
      answerIndex: shuffledOpts.findIndex((o) => o.isCorrect),
      explanation: q.explanation,
      page: q.page,
    };
  });
}

export function createStudyTools({ goToPage, setLeftOpen, setRightOpen }) {
  // ---- Active Recall Cheat Sheet ----
  function renderExamNotes(story) {
    const items = story?.keyTakeaways || [];
    if (!items.length) {
      dom.takeawayList.innerHTML = `<li class="takeaway-item"><p style="margin:0">No exam cheat sheet attached to this PDF yet.</p></li>`;
      return;
    }
    dom.takeawayList.innerHTML = items
      .map(
        (item, idx) => `
        <li class="takeaway-item" data-blurred="${state.recallBlurred}" data-card-idx="${idx}">
          <h3>${escapeHtml(item.term)}</h3>
          <p class="takeaway-detail" title="Click to reveal or hide">${escapeHtml(item.detail)}</p>
          <div class="takeaway-actions">
            <button type="button" class="btn btn-subtle btn-sm" data-note-page="${item.page}">
              Page ${item.page}
            </button>
            ${
              state.recallBlurred
                ? `<button type="button" class="btn btn-comic-gold btn-sm" data-reveal-card="${idx}">Reveal</button>`
                : ""
            }
          </div>
        </li>
      `
      )
      .join("");
  }

  dom.toggleRecallBtn.addEventListener("click", () => {
    state.recallBlurred = !state.recallBlurred;
    dom.toggleRecallBtn.setAttribute("aria-pressed", String(state.recallBlurred));
    dom.toggleRecallBtn.textContent = state.recallBlurred ? "Show All" : "Blur Answers";
    renderExamNotes(state.story);
    announce(
      state.recallBlurred
        ? "Active Recall blur enabled. Click any card to reveal its explanation."
        : "Showing all exam cheat sheet answers."
    );
  });

  dom.takeawayList.addEventListener("click", (e) => {
    const pageBtn = e.target.closest("button[data-note-page]");
    if (pageBtn) {
      goToPage(Number(pageBtn.dataset.notePage));
      if (isOverlayViewport()) setRightOpen(false);
      return;
    }
    const revealBtn = e.target.closest("button[data-reveal-card]");
    const detail = e.target.closest(".takeaway-detail");
    if (revealBtn || detail) {
      const card = (revealBtn || detail).closest(".takeaway-item");
      if (!card) return;
      const isBlurred = card.getAttribute("data-blurred") === "true";
      card.setAttribute("data-blurred", String(!isBlurred));
      const btn = card.querySelector("[data-reveal-card]");
      if (btn) btn.textContent = isBlurred ? "Hide" : "Reveal";
    }
  });

  // ---- Cryptographically Randomized CS Quiz ----
  function renderQuiz(story, { regenerate = false } = {}) {
    const bank = story?.quiz || [];
    if (!bank.length) {
      dom.quizScoreText.textContent = "No quiz attached";
      if (dom.quizMetaBadge) dom.quizMetaBadge.textContent = "Included on published CS issues";
      dom.quizContainer.innerHTML = `<div class="scene-summary-box">Self-quizzes are included with published SC-StoryTimes issues.</div>`;
      return;
    }

    if (regenerate || !state.activeQuiz.length) {
      state.activeQuiz = generateUniqueQuizSet(story, 6);
      state.quizAnswers = {};
    }

    const qs = state.activeQuiz;
    if (dom.quizMetaBadge) {
      dom.quizMetaBadge.textContent = `Unique shuffled set: ${qs.length} of ${bank.length} questions`;
    }

    let correctCount = 0;
    Object.entries(state.quizAnswers).forEach(([qi, chosen]) => {
      if (qs[Number(qi)] && qs[Number(qi)].answerIndex === chosen) correctCount += 1;
    });
    dom.quizScoreText.textContent = `Score: ${correctCount} / ${qs.length}`;

    dom.quizContainer.innerHTML = qs
      .map((q, qi) => {
        const chosen = state.quizAnswers[qi];
        const answered = chosen !== undefined;
        const optionsHtml = q.options
          .map((opt, oi) => {
            let stateAttr = "";
            if (answered) {
              if (oi === q.answerIndex) stateAttr = 'data-state="correct"';
              else if (oi === chosen) stateAttr = 'data-state="wrong"';
            }
            return `
              <button
                type="button"
                class="quiz-opt-btn"
                data-quiz-q="${qi}"
                data-quiz-opt="${oi}"
                ${stateAttr}
                ${answered ? "disabled" : ""}
              >
                ${String.fromCharCode(65 + oi)}. ${escapeHtml(opt)}
              </button>
            `;
          })
          .join("");

        const feedbackHtml = answered
          ? `
            <div class="quiz-explanation">
              <strong>${chosen === q.answerIndex ? "Nice! Correct!" : "Good try — here's the key idea:"}</strong>
              ${escapeHtml(q.explanation)}
              <div style="margin-top: 8px">
                <button type="button" class="btn btn-subtle btn-sm" data-quiz-page="${q.page}">
                  Review Page ${q.page}
                </button>
              </div>
            </div>
          `
          : "";

        return `
          <article class="quiz-card">
            <h3 class="quiz-q">Q${qi + 1}. ${escapeHtml(q.question)}</h3>
            <div class="quiz-options">${optionsHtml}</div>
            ${feedbackHtml}
          </article>
        `;
      })
      .join("");
  }

  dom.quizContainer.addEventListener("click", (e) => {
    const pageBtn = e.target.closest("button[data-quiz-page]");
    if (pageBtn) {
      goToPage(Number(pageBtn.dataset.quizPage));
      if (isOverlayViewport()) setRightOpen(false);
      return;
    }
    const optBtn = e.target.closest("button[data-quiz-opt]");
    if (!optBtn) return;
    const qi = Number(optBtn.dataset.quizQ);
    const oi = Number(optBtn.dataset.quizOpt);
    const isFirstAnswerInSet = Object.keys(state.quizAnswers).length === 0;
    state.quizAnswers[qi] = oi;
    const qObj = state.activeQuiz[qi];
    const correct = qObj && qObj.answerIndex === oi;
    const correctCount = state.activeQuiz.filter((q, idx) => state.quizAnswers[idx] === q.answerIndex).length;
    recordQuizResult(state.story?.slug, correctCount, state.activeQuiz.length, {
      isNewAttempt: isFirstAnswerInSet,
    });
    renderQuiz(state.story, { regenerate: false });
    announce(
      correct
        ? `Question ${qi + 1} correct!`
        : `Question ${qi + 1} not quite. Read the explanation or jump to page ${qObj?.page || 1}.`
    );
  });

  dom.quizResetBtn.addEventListener("click", () => {
    renderQuiz(state.story, { regenerate: true });
    announce("Generated a brand-new randomized quiz set.");
  });

  // ---- Personal Per-Page Notes & Markdown Export ----
  function renderSavedNotesList() {
    const entries = Object.entries(state.notes)
      .filter(([, text]) => text && text.trim())
      .sort((a, b) => Number(a[0]) - Number(b[0]));

    if (!entries.length) {
      dom.savedNotesList.innerHTML = `<p style="font-size: 0.85rem; color: var(--ink-muted); margin: 0">Your notes for each page will appear here.</p>`;
      return;
    }
    dom.savedNotesList.innerHTML = entries
      .map(
        ([pg, text]) => `
        <div class="saved-note-item">
          <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px">
            <strong>Page ${escapeHtml(pg)}</strong>
            <button type="button" class="btn btn-subtle btn-sm" data-note-jump="${escapeHtml(pg)}">Go</button>
          </div>
          <p style="margin: 0; font-size: 0.86rem; white-space: pre-wrap">${escapeHtml(text)}</p>
        </div>
      `
      )
      .join("");
  }

  dom.savedNotesList.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-note-jump]");
    if (!btn) return;
    goToPage(Number(btn.dataset.noteJump));
  });

  dom.pageNoteInput.addEventListener("input", () => {
    state.notes[String(state.currentPage)] = dom.pageNoteInput.value;
    persistProgress();
    renderSavedNotesList();
  });

  dom.exportNotesBtn.addEventListener("click", () => {
    const title = state.story?.title || dom.readerTitle.textContent;
    const lines = [`# ${title} — Study Sheet`, `Exported from SC-StoryTimes Studio`, ""];

    if (state.story?.keyTakeaways?.length) {
      lines.push("## Exam Key Concepts", "");
      state.story.keyTakeaways.forEach((k) => {
        lines.push(`- **${k.term}** *(Page ${k.page})*: ${k.detail}`);
      });
      lines.push("");
    }

    const bms = Array.from(state.bookmarks).sort((a, b) => a - b);
    if (bms.length) {
      lines.push("## Bookmarked Pages", "");
      bms.forEach((p) => {
        const heading = state.story?.pages?.find((pg) => pg.page === p)?.heading || `Page ${p}`;
        lines.push(`- Page ${p}: ${heading}`);
      });
      lines.push("");
    }

    const noteEntries = Object.entries(state.notes)
      .filter(([, t]) => t && t.trim())
      .sort((a, b) => Number(a[0]) - Number(b[0]));
    if (noteEntries.length) {
      lines.push("## My Personal Page Notes", "");
      noteEntries.forEach(([p, t]) => {
        lines.push(`### Page ${p}`, t.trim(), "");
      });
    }

    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${state.story?.slug || "story"}-study-sheet.md`;
    a.click();
    URL.revokeObjectURL(url);
    announce("Exported your Markdown study sheet.");
  });

  // ---- 25-Minute Pomodoro Sprint Timer ----
  function renderPomodoro() {
    const m = String(Math.floor(state.pomoSeconds / 60)).padStart(2, "0");
    const s = String(state.pomoSeconds % 60).padStart(2, "0");
    dom.pomoDisplay.textContent = `${m}:${s}`;
  }

  dom.pomoToggleBtn.addEventListener("click", () => {
    if (state.pomoTimer) {
      window.clearInterval(state.pomoTimer);
      state.pomoTimer = null;
      dom.pomoToggleBtn.textContent = "Resume";
    } else {
      dom.pomoToggleBtn.textContent = "Pause";
      state.pomoTimer = window.setInterval(() => {
        if (state.pomoSeconds > 0) {
          state.pomoSeconds -= 1;
          renderPomodoro();
        } else {
          window.clearInterval(state.pomoTimer);
          state.pomoTimer = null;
          dom.pomoToggleBtn.textContent = "Done!";
          announce("25-minute study sprint complete! Take a short break.");
        }
      }, 1000);
    }
  });

  dom.pomoResetBtn.addEventListener("click", () => {
    if (state.pomoTimer) {
      window.clearInterval(state.pomoTimer);
      state.pomoTimer = null;
    }
    state.pomoSeconds = 25 * 60;
    dom.pomoToggleBtn.textContent = "Start";
    renderPomodoro();
  });

  // ---- Bookmarks ----
  function updateBookmarkButton() {
    const saved = state.bookmarks.has(state.currentPage);
    dom.bookmarkBtn.setAttribute("aria-pressed", String(saved));
    const star = dom.bookmarkBtn.querySelector("span[aria-hidden]");
    if (star) star.innerHTML = saved ? "&#9733;" : "&#9734;";
    dom.bookmarkBtn.setAttribute(
      "aria-label",
      saved ? `Remove bookmark on page ${state.currentPage}` : `Bookmark page ${state.currentPage}`
    );
    dom.bookmarkCountEl.textContent = String(state.bookmarks.size);
  }

  function renderBookmarksList() {
    const sorted = Array.from(state.bookmarks).sort((a, b) => a - b);
    if (!sorted.length) {
      dom.panelBookmarks.innerHTML = `<p style="color: var(--ink-muted); font-size: 0.88rem; margin: 4px 0">No saved pages yet. Press <kbd>B</kbd> or click the star on any page.</p>`;
      return;
    }
    dom.panelBookmarks.innerHTML = sorted
      .map((num) => {
        const heading = state.story?.pages?.find((p) => p.page === num)?.heading || `Page ${num}`;
        return `
          <button type="button" class="thumb-btn" data-jump-page="${num}">
            <span class="thumb-label">&#9733; Page ${num}</span>
            <span style="font-size: 0.78rem; color: var(--ink-muted)">${escapeHtml(heading)}</span>
          </button>
        `;
      })
      .join("");
  }

  function toggleBookmark() {
    if (!state.pdfDoc) return;
    if (state.bookmarks.has(state.currentPage)) {
      state.bookmarks.delete(state.currentPage);
      announce(`Removed bookmark on page ${state.currentPage}.`);
    } else {
      state.bookmarks.add(state.currentPage);
      announce(`Bookmarked page ${state.currentPage}.`);
    }
    updateBookmarkButton();
    persistProgress();
    renderBookmarksList();
  }

  dom.bookmarkBtn.addEventListener("click", toggleBookmark);
  dom.panelBookmarks.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-jump-page]");
    if (!btn) return;
    goToPage(Number(btn.dataset.jumpPage));
    setLeftOpen(false);
  });

  return {
    renderExamNotes,
    renderQuiz,
    renderSavedNotesList,
    updateBookmarkButton,
    renderBookmarksList,
    toggleBookmark,
  };
}
