/* ==========================================================================
   SC-StoryTimes Reader — Active Recall Notes, Spaced-Repetition Quiz,
   Comic Score Card PNG, Printable A4 Cheat Sheet, Pomodoro & Bookmarks
   ========================================================================== */

import { announce } from "../prefs.js";
import {
  clearMissedQuestion,
  getMissedQuestions,
  recordMissedQuestion,
  recordQuizResult,
} from "../memory.js";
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

function shuffleQuestionOptions(q) {
  const tagged = q.options.map((text, idx) => ({ text, isCorrect: idx === q.answerIndex }));
  const shuffledOpts = cryptoShuffle(tagged);
  return {
    question: q.question,
    options: shuffledOpts.map((o) => o.text),
    answerIndex: shuffledOpts.findIndex((o) => o.isCorrect),
    explanation: q.explanation,
    page: q.page,
  };
}

export function generateUniqueQuizSet(story, drawCount = 6, { weakOnly = false, missedList = [] } = {}) {
  const bank = story?.quiz || [];
  if (!bank.length) return [];

  let pool = bank;
  if (weakOnly) {
    const missedSet = new Set(missedList);
    const filtered = bank.filter((q) => missedSet.has(q.question));
    if (!filtered.length) return [];
    pool = filtered;
  }

  const count = Math.min(drawCount, pool.length);
  let chosen = [];
  for (let attempt = 0; attempt < 6; attempt += 1) {
    chosen = cryptoShuffle(pool).slice(0, count);
    const sig = chosen.map((q) => q.question).join("|");
    if (sig !== state.lastQuizSignature || pool.length <= 1) {
      state.lastQuizSignature = sig;
      break;
    }
  }

  return chosen.map(shuffleQuestionOptions);
}

/**
 * Render a crisp 1080x600 Indie Comic-Zine Quiz Score Card PNG Blob offscreen.
 */
export async function renderQuizScoreCardBlob({
  storyTitle = "SC-StoryTimes CS Quiz",
  issue = 1,
  score = 0,
  total = 6,
  mode = "random",
} = {}) {
  const W = 1080;
  const H = 600;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable.");

  // Warm comic-paper backdrop
  ctx.fillStyle = "#faf7f0";
  ctx.fillRect(0, 0, W, H);

  // Subtle Ben-Day halftone pattern
  ctx.fillStyle = "rgba(15, 23, 42, 0.06)";
  for (let y = 18; y < H; y += 22) {
    for (let x = 18; x < W; x += 22) {
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Outer comic card with hard offset ink shadow
  const pad = 36;
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(pad + 10, pad + 10, W - pad * 2, H - pad * 2);
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 6;
  ctx.fillRect(pad, pad, W - pad * 2, H - pad * 2);
  ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);

  // Top cobalt header strip
  ctx.fillStyle = "#1d4ed8";
  ctx.fillRect(pad + 3, pad + 3, W - pad * 2 - 6, 86);
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(pad, pad + 89);
  ctx.lineTo(W - pad, pad + 89);
  ctx.stroke();

  // Brand stamp in header
  ctx.fillStyle = "#facc15";
  ctx.fillRect(pad + 26, pad + 18, 250, 50);
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 3;
  ctx.strokeRect(pad + 26, pad + 18, 250, 50);
  ctx.fillStyle = "#0f172a";
  ctx.font = "800 24px 'Space Grotesk', sans-serif";
  ctx.textBaseline = "middle";
  ctx.fillText("SC-STORYTIMES", pad + 50, pad + 44);

  // Mode badge right side of header
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 20px 'Plus Jakarta Sans', sans-serif";
  ctx.textAlign = "right";
  const modeLabel = mode === "weak" ? "WEAK SPOTS DRILL" : `ISSUE #${String(issue).padStart(2, "0")} EXAM QUIZ`;
  ctx.fillText(modeLabel, W - pad - 28, pad + 45);
  ctx.textAlign = "left";

  // Story title (wrapped cleanly to max 2 lines)
  ctx.fillStyle = "#0f172a";
  ctx.font = "800 36px 'Space Grotesk', sans-serif";
  const maxTitleW = W - pad * 2 - 64;
  const words = String(storyTitle).split(/\s+/);
  const lines = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxTitleW && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  lines.slice(0, 2).forEach((ln, i) => {
    ctx.fillText(ln, pad + 32, pad + 146 + i * 44);
  });

  // Big Comic Gold Score Panel
  const boxX = pad + 32;
  const boxY = pad + 245;
  const boxW = 360;
  const boxH = 178;
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(boxX + 7, boxY + 7, boxW, boxH);
  ctx.fillStyle = "#facc15";
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 4;
  ctx.strokeRect(boxX, boxY, boxW, boxH);

  ctx.fillStyle = "#0f172a";
  ctx.font = "700 18px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText("QUIZ SCORE", boxX + 24, boxY + 34);
  ctx.font = "800 84px 'JetBrains Mono', monospace";
  ctx.fillText(`${score} / ${total}`, boxX + 24, boxY + 112);

  // Accuracy & Mastery summary panel
  const pct = total > 0 ? Math.round((score / total) * 100) : 0;
  const badgeText =
    pct === 100
      ? "EXAM MASTER — PERFECT RUN!"
      : pct >= 80
        ? "SHARP CS INSTINCTS!"
        : pct >= 50
          ? "SOLID PROGRESS — KEEP DRILLING!"
          : "GOOD WARM-UP — TRY WEAK SPOTS!";
  const rightX = boxX + boxW + 38;
  ctx.fillStyle = pct >= 80 ? "#dcfce7" : "#fef3c7";
  ctx.fillRect(rightX, boxY, W - pad - 32 - rightX, boxH);
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 4;
  ctx.strokeRect(rightX, boxY, W - pad - 32 - rightX, boxH);

  ctx.fillStyle = "#0f172a";
  ctx.font = "800 54px 'JetBrains Mono', monospace";
  ctx.fillText(`${pct}% ACCURACY`, rightX + 28, boxY + 66);
  ctx.font = "700 22px 'Space Grotesk', sans-serif";
  ctx.fillStyle = "#1d4ed8";
  ctx.fillText(badgeText, rightX + 28, boxY + 124);
  ctx.font = "600 18px 'Plus Jakarta Sans', sans-serif";
  ctx.fillStyle = "#475569";
  ctx.fillText(
    `Completed ${new Date().toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}`,
    rightX + 28,
    boxY + 156
  );

  // Footer strip
  ctx.fillStyle = "#475569";
  ctx.font = "700 20px 'JetBrains Mono', monospace";
  ctx.fillText("nimnaofficial.github.io/SC-StoryTimes", pad + 32, H - pad - 34);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not encode PNG score card."));
    }, "image/png");
  });
}

export function createStudyTools({ goToPage, setLeftOpen, setRightOpen }) {
  const quizModeRandomBtn = document.getElementById("quiz-mode-random");
  const quizModeWeakBtn = document.getElementById("quiz-mode-weak");
  const scoreCardBtn = document.getElementById("quiz-scorecard-btn");
  const printNotesBtn = document.getElementById("print-notes-btn");
  const printSheetEl = document.getElementById("print-study-sheet");

  let quizMode = "random"; // "random" | "weak"
  const masteredInRound = new Set();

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

  // ---- Spaced-Repetition Weak Spots + Randomized CS Quiz ----
  function syncQuizModeUI() {
    const missed = state.story?.slug ? getMissedQuestions(state.story.slug) : [];
    const weakCount = missed.length;
    if (quizModeRandomBtn) {
      quizModeRandomBtn.setAttribute("aria-pressed", String(quizMode === "random"));
    }
    if (quizModeWeakBtn) {
      quizModeWeakBtn.textContent = `Drill Weak Spots (${weakCount})`;
      quizModeWeakBtn.setAttribute("aria-pressed", String(quizMode === "weak"));
      quizModeWeakBtn.disabled = weakCount === 0;
      quizModeWeakBtn.title =
        weakCount === 0
          ? "Zero weak spots right now — great job!"
          : `Practice the ${weakCount} question${weakCount === 1 ? "" : "s"} you missed previously`;
    }
  }

  function renderQuiz(story, { regenerate = false } = {}) {
    const bank = story?.quiz || [];
    syncQuizModeUI();

    if (!bank.length) {
      dom.quizScoreText.textContent = "No quiz attached";
      if (dom.quizMetaBadge) dom.quizMetaBadge.textContent = "Included on published CS issues";
      if (scoreCardBtn) scoreCardBtn.hidden = true;
      dom.quizContainer.innerHTML = `<div class="scene-summary-box">Self-quizzes are included with published SC-StoryTimes issues.</div>`;
      return;
    }

    const missed = story?.slug ? getMissedQuestions(story.slug) : [];
    if (quizMode === "weak" && !missed.length && regenerate) {
      quizMode = "random";
      syncQuizModeUI();
    }

    if (regenerate || !state.activeQuiz.length) {
      masteredInRound.clear();
      state.activeQuiz = generateUniqueQuizSet(story, 6, {
        weakOnly: quizMode === "weak",
        missedList: missed,
      });
      if (!state.activeQuiz.length && quizMode === "weak") {
        quizMode = "random";
        syncQuizModeUI();
        state.activeQuiz = generateUniqueQuizSet(story, 6);
      }
      state.quizAnswers = {};
    }

    const qs = state.activeQuiz;
    if (dom.quizMetaBadge) {
      dom.quizMetaBadge.textContent =
        quizMode === "weak"
          ? `Weak Spots drill: ${qs.length} targeted question${qs.length === 1 ? "" : "s"}`
          : `Unique shuffled set: ${qs.length} of ${bank.length} questions`;
    }

    let correctCount = 0;
    const answeredCount = Object.keys(state.quizAnswers).length;
    Object.entries(state.quizAnswers).forEach(([qi, chosen]) => {
      if (qs[Number(qi)] && qs[Number(qi)].answerIndex === chosen) correctCount += 1;
    });
    dom.quizScoreText.textContent = `Score: ${correctCount} / ${qs.length}`;

    if (scoreCardBtn) {
      scoreCardBtn.hidden = !(qs.length > 0 && answeredCount === qs.length);
    }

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

        const masteredBadge = masteredInRound.has(qi)
          ? `<span class="quiz-mastered-pill">Weak spot mastered!</span>`
          : "";

        const feedbackHtml = answered
          ? `
            <div class="quiz-explanation">
              <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-bottom: 4px">
                <strong>${chosen === q.answerIndex ? "Nice! Correct!" : "Good try — here's the key idea:"}</strong>
                ${masteredBadge}
              </div>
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

  quizModeRandomBtn?.addEventListener("click", () => {
    quizMode = "random";
    renderQuiz(state.story, { regenerate: true });
    announce("Switched to Random 6 quiz mode.");
  });

  quizModeWeakBtn?.addEventListener("click", () => {
    const missed = state.story?.slug ? getMissedQuestions(state.story.slug) : [];
    if (!missed.length) return;
    quizMode = "weak";
    renderQuiz(state.story, { regenerate: true });
    announce(`Drilling ${missed.length} weak spot question${missed.length === 1 ? "" : "s"}.`);
  });

  scoreCardBtn?.addEventListener("click", async () => {
    const qs = state.activeQuiz || [];
    if (!qs.length) return;
    const correctCount = qs.filter((q, idx) => state.quizAnswers[idx] === q.answerIndex).length;
    scoreCardBtn.disabled = true;
    try {
      const blob = await renderQuizScoreCardBlob({
        storyTitle: state.story?.title || dom.readerTitle.textContent,
        issue: state.story?.issue || 1,
        score: correctCount,
        total: qs.length,
        mode: quizMode,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${state.story?.slug || "sc-storytimes"}-quiz-score.png`;
      a.click();
      URL.revokeObjectURL(url);
      announce(`Downloaded your ${correctCount} out of ${qs.length} quiz score card PNG.`);
    } catch {
      announce("Could not generate score card image right now.");
    } finally {
      scoreCardBtn.disabled = false;
    }
  });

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

    if (state.story?.slug && qObj?.question) {
      if (correct) {
        const res = clearMissedQuestion(state.story.slug, qObj.question);
        if (res.removed) masteredInRound.add(qi);
      } else {
        recordMissedQuestion(state.story.slug, qObj.question);
      }
    }

    recordQuizResult(state.story?.slug, correctCount, state.activeQuiz.length, {
      isNewAttempt: isFirstAnswerInSet,
    });
    renderQuiz(state.story, { regenerate: false });
    announce(
      correct
        ? masteredInRound.has(qi)
          ? `Question ${qi + 1} correct! Weak spot mastered!`
          : `Question ${qi + 1} correct!`
        : `Question ${qi + 1} not quite. Added to your Weak Spots drill — review page ${qObj?.page || 1}.`
    );
  });

  dom.quizResetBtn.addEventListener("click", () => {
    renderQuiz(state.story, { regenerate: true });
    announce(
      quizMode === "weak"
        ? "Refreshed Weak Spots drill."
        : "Generated a brand-new randomized quiz set."
    );
  });

  // ---- Personal Per-Page Notes, Markdown Export & Printable A4 Cheat Sheet ----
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

  function populatePrintSheet() {
    if (!printSheetEl) return;
    const title = state.story?.title || dom.readerTitle.textContent || "SC-StoryTimes Study Sheet";
    const subtitle = state.story?.subtitle || "";
    const takeaways = state.story?.keyTakeaways || [];
    const bms = Array.from(state.bookmarks).sort((a, b) => a - b);
    const noteEntries = Object.entries(state.notes)
      .filter(([, t]) => t && t.trim())
      .sort((a, b) => Number(a[0]) - Number(b[0]));

    printSheetEl.innerHTML = `
      <header class="print-sheet-header">
        <div class="print-sheet-kicker">SC-STORYTIMES &bull; EXAM CHEAT SHEET</div>
        <h1>${escapeHtml(title)}</h1>
        ${subtitle ? `<p class="print-sheet-sub">${escapeHtml(subtitle)}</p>` : ""}
        <p class="print-sheet-meta">Printed ${escapeHtml(new Date().toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }))} &bull; nimnaofficial.github.io/SC-StoryTimes</p>
      </header>
      ${
        takeaways.length
          ? `
        <section class="print-sheet-section">
          <h2>Exam Key Concepts (${takeaways.length})</h2>
          <div class="print-sheet-grid">
            ${takeaways
              .map(
                (k) => `
              <article class="print-sheet-card">
                <div class="print-sheet-card-head">
                  <strong>${escapeHtml(k.term)}</strong>
                  <span>Page ${escapeHtml(String(k.page))}</span>
                </div>
                <p>${escapeHtml(k.detail)}</p>
              </article>
            `
              )
              .join("")}
          </div>
        </section>
      `
          : ""
      }
      ${
        bms.length
          ? `
        <section class="print-sheet-section">
          <h2>Bookmarked Pages</h2>
          <ul class="print-sheet-list">
            ${bms
              .map((p) => {
                const heading = state.story?.pages?.find((pg) => pg.page === p)?.heading || `Page ${p}`;
                return `<li><strong>Page ${p}:</strong> ${escapeHtml(heading)}</li>`;
              })
              .join("")}
          </ul>
        </section>
      `
          : ""
      }
      ${
        noteEntries.length
          ? `
        <section class="print-sheet-section">
          <h2>My Personal Page Notes</h2>
          <div class="print-sheet-grid">
            ${noteEntries
              .map(
                ([p, t]) => `
              <article class="print-sheet-card">
                <div class="print-sheet-card-head">
                  <strong>Page ${escapeHtml(p)}</strong>
                </div>
                <p style="white-space: pre-wrap">${escapeHtml(t.trim())}</p>
              </article>
            `
              )
              .join("")}
          </div>
        </section>
      `
          : ""
      }
    `;
  }

  printNotesBtn?.addEventListener("click", () => {
    populatePrintSheet();
    announce("Opening printable A4 exam cheat sheet.");
    window.print();
  });

  window.addEventListener("beforeprint", populatePrintSheet);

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
    syncQuizModeUI,
    renderSavedNotesList,
    populatePrintSheet,
    updateBookmarkButton,
    renderBookmarksList,
    toggleBookmark,
  };
}
