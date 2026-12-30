/* ==========================================================================
   SC-StoryTimes Reader — Friendly Emotional Voice Studio & Transcript Engine
   ========================================================================== */

import { announce, savePrefs } from "../prefs.js";
import { showToast } from "../net.js";
import { dom, escapeHtml, state } from "./state.js";

export function scoreYoungBoyVoice(voice) {
  const name = (voice.name || "").toLowerCase();
  const lang = (voice.lang || "").toLowerCase();
  if (!lang.startsWith("en")) return -100;

  let score = 0;
  if (lang === "en-us" || lang === "en-gb") score += 20;
  if (name.includes("natural") || name.includes("online") || name.includes("neural")) score += 75;
  if (name.includes("google us english") || name.includes("google uk english male")) score += 60;

  const preferredMale = [
    "andrew",
    "brian",
    "christopher",
    "guy",
    "eric",
    "steffan",
    "liam",
    "ryan",
    "aaron",
    "alex",
    "oliver",
    "daniel",
    "sam",
  ];
  if (preferredMale.some((k) => name.includes(k))) score += 55;

  if (name.includes("david") && !name.includes("natural")) score -= 25;
  if (name.includes("zira") || name.includes("mark")) score -= 15;
  return score;
}

const SPEECH_VERBS =
  "asks|replies|explains|confirms|advises|exclaims|realizes|marvels|smiles|notes|sums it up|continues|greets|compares|tours|warns|says|demonstrates|declares|shouts|adds|points|welcomes|whispers|chuckles|announces|fires";

function escapeRegex(str = "") {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isNimaName(name = "") {
  return /^nima\b/i.test(name.trim());
}

function isGimiName(name = "") {
  return /^gimi(?:\s*2\.0)?\b/i.test(name.trim());
}

function getGuestNpcNames(storyCast = []) {
  const names = [];
  const seen = new Set();
  (Array.isArray(storyCast) ? storyCast : []).forEach((member) => {
    const rawName = (member?.name || "").trim();
    if (!rawName || isNimaName(rawName) || isGimiName(rawName) || /^narrator$/i.test(rawName)) return;
    const key = rawName.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      names.push(rawName);
    }
  });
  return names.sort((a, b) => b.length - a.length);
}

export function detectBeatMood(speaker, text, role = "") {
  const lower = text.toLowerCase();
  if (
    lower.includes("frozen") ||
    lower.includes("right now") ||
    lower.includes("locked") ||
    lower.includes("deadlock") ||
    lower.includes("crash") ||
    lower.includes("alert")
  ) {
    return "Urgent";
  }
  if (text.includes("?") || lower.includes("wait,") || lower.includes("wait—")) return "Curious";
  if (
    lower.includes("whoa") ||
    lower.includes("smash") ||
    lower.includes("got this") ||
    lower.includes("zero cashier") ||
    lower.includes("instant answers") ||
    lower.includes("aha")
  ) {
    return "Excited";
  }
  if (role === "gimi" || isGimiName(speaker)) return "Cheerful";
  if (role === "guest-npc" || speaker === "Dr. Data Audit") return "Wise";
  if (role === "nima" || isNimaName(speaker)) return "Friendly";
  return "Warm";
}

export function parsePageBeats(pageMeta, fallbackText, storyCast = []) {
  if (!pageMeta) {
    if (!fallbackText) return [];
    return fallbackText
      .split(/(?<=[.!?])\s+/)
      .filter(Boolean)
      .map((line) => ({
        speaker: "Narrator",
        role: "narrator",
        npcIndex: -1,
        mood: detectBeatMood("Narrator", line, "narrator"),
        text: line.trim(),
      }));
  }

  const raw = pageMeta.transcript || pageMeta.alt || "";
  // Protect decimals (e.g., "Gimi 2.0", "0.32") and honorifics ("Dr.", "Prof.", "vs.") before splitting sentences
  const DOT_TOKEN = "\u0001";
  const protectedRaw = raw
    .replace(/(\d)\.(\d)/g, `$1${DOT_TOKEN}$2`)
    .replace(/\b(Dr|Mr|Mrs|Ms|Prof|St|vs)\./gi, `$1${DOT_TOKEN}`);
  const sentences = (protectedRaw.match(/[^.!?]+[.!?]+['"]?|[^.!?]+$/g) || [protectedRaw]).map((s) =>
    s.replaceAll(DOT_TOKEN, ".")
  );
  const guestNpcs = getGuestNpcNames(storyCast);
  const gimiCastName =
    (Array.isArray(storyCast) ? storyCast : []).find((m) => isGimiName(m?.name))?.name || "Gimi";

  const beats = [];
  let currentSpeaker = "Narrator";
  let currentRole = "narrator";
  let currentNpcIndex = -1;

  sentences.forEach((part) => {
    const clean = part.trim();
    if (!clean) return;

    const lower = clean.toLowerCase();
    const matchedNpcIdx = guestNpcs.findIndex((npcName) => {
      const re = new RegExp(`(?:^|\\b)${escapeRegex(npcName)}(?:\\b|:)`, "i");
      return re.test(clean);
    });

    if (
      /^nima\b/.test(lower) ||
      new RegExp(`\\bnima\\s+(?:${SPEECH_VERBS})\\b`, "i").test(clean)
    ) {
      currentSpeaker = "Nima";
      currentRole = "nima";
      currentNpcIndex = -1;
    } else if (
      /^gimi(?:\s*2\.0)?\b/.test(lower) ||
      new RegExp(`\\bgimi(?:\\s*2\\.0)?\\s+(?:${SPEECH_VERBS})\\b`, "i").test(clean)
    ) {
      currentSpeaker = gimiCastName;
      currentRole = "gimi";
      currentNpcIndex = -1;
    } else if (matchedNpcIdx !== -1) {
      currentSpeaker = guestNpcs[matchedNpcIdx];
      currentRole = "guest-npc";
      currentNpcIndex = matchedNpcIdx;
    } else if (lower.includes("dr. data audit")) {
      currentSpeaker = "Dr. Data Audit";
      currentRole = "guest-npc";
      currentNpcIndex = 0;
    } else if (/^manager\b/.test(lower)) {
      currentSpeaker = "Manager";
      currentRole = "manager";
      currentNpcIndex = -1;
    } else if (/^(narrator\s*:|memory trick|finale banner|summary|exam summary|1\.|2\.|3\.|4\.|5\.)/.test(lower)) {
      currentSpeaker = "Narrator";
      currentRole = "narrator";
      currentNpcIndex = -1;
    } else {
      // Fallback: detect any unlisted cameo speaker formatted like "Captain Foo explains: '...'"
      const cameoMatch = clean.match(
        new RegExp(`^([A-Z][A-Za-z0-9.-]*(?:\\s+[A-Z][A-Za-z0-9.-]*){0,2})\\s+(?:${SPEECH_VERBS})\\b[^:]*:`)
      );
      if (cameoMatch && cameoMatch[1] && !/^Narrator$/i.test(cameoMatch[1])) {
        currentSpeaker = cameoMatch[1].trim();
        currentRole = "guest-npc";
        currentNpcIndex = Math.max(0, guestNpcs.length);
      }
    }

    beats.push({
      speaker: currentSpeaker,
      role: currentRole,
      npcIndex: currentNpcIndex,
      mood: detectBeatMood(currentSpeaker, clean, currentRole),
      text: clean,
    });
  });

  return beats;
}

export function createVoiceStudio({ extractPdfPageText, goToPage }) {
  function populateVoices() {
    if (!("speechSynthesis" in window)) return;
    const all = window.speechSynthesis.getVoices() || [];
    const english = all.filter((v) => (v.lang || "").toLowerCase().startsWith("en"));
    english.sort((a, b) => scoreYoungBoyVoice(b) - scoreYoungBoyVoice(a));
    state.voices = english;

    const prevVal = state.ttsVoiceName || "auto";
    dom.ttsVoiceSelect.innerHTML = `<option value="auto">Auto (Best Energetic Young Voice)</option>`;
    english.forEach((v) => {
      const opt = document.createElement("option");
      opt.value = v.name;
      opt.textContent = `${v.name.replace(/Microsoft |Google /g, "")} (${v.lang})`;
      dom.ttsVoiceSelect.appendChild(opt);
    });
    dom.ttsVoiceSelect.value = english.some((v) => v.name === prevVal) ? prevVal : "auto";
  }

  if ("speechSynthesis" in window) {
    populateVoices();
    window.speechSynthesis.addEventListener("voiceschanged", populateVoices);
  }

  function resolveSelectedVoice() {
    if (!state.voices.length) populateVoices();
    if (state.ttsVoiceName !== "auto") {
      const exact = state.voices.find((v) => v.name === state.ttsVoiceName);
      if (exact) return exact;
    }
    return state.voices[0] || null;
  }

  function syncVoiceStudioUI() {
    document.querySelectorAll("[data-tts-style]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.getAttribute("data-tts-style") === state.ttsStyle));
    });
    dom.studioRateInput.value = String(state.ttsRate);
    dom.studioRateOut.textContent = `${Number(state.ttsRate).toFixed(2)}x`;
    dom.studioPitchInput.value = String(state.ttsPitch);
    dom.studioPitchOut.textContent = `${Number(state.ttsPitch).toFixed(2)}x`;

    dom.ttsQuickBtn.setAttribute("aria-pressed", String(state.ttsActive));
    const label = dom.ttsQuickBtn.querySelector("[data-tts-label]");
    if (label) label.textContent = state.ttsActive ? (state.ttsPaused ? "Resume" : "Stop") : "Listen";
    if (dom.topbarEq) dom.topbarEq.setAttribute("data-playing", String(state.ttsActive && !state.ttsPaused));

    dom.ttsPlayBtn.textContent = state.ttsActive ? "Restart" : "Play Page";
    dom.ttsPauseBtn.disabled = !state.ttsActive;
    dom.ttsPauseBtn.textContent = state.ttsPaused ? "Resume" : "Pause";
    dom.ttsStopBtn.disabled = !state.ttsActive;
  }

  function prepareSpokenText(beat) {
    let spoken = beat.text.replace(/['"]/g, "");
    if (state.ttsStyle === "comic-cast") {
      const dynamicNames = [
        "Nima",
        "Gimi 2.0",
        "Gimi",
        "Manager",
        "Narrator",
        "Dr. Data Audit",
        ...getGuestNpcNames(state.story?.cast),
      ];
      if (beat.speaker && !dynamicNames.includes(beat.speaker)) {
        dynamicNames.push(beat.speaker);
      }
      const speakerGroup = dynamicNames
        .sort((a, b) => b.length - a.length)
        .map(escapeRegex)
        .join("|");
      const stageTagRe = new RegExp(
        `^(?:${speakerGroup})(?:\\s*\\([^)]*\\))?(?:\\s+(?:${SPEECH_VERBS})[^:]*)?:\\s*`,
        "i"
      );
      const stripped = spoken.replace(stageTagRe, "");
      if (stripped.length >= 6) spoken = stripped;
    }
    return spoken;
  }

  function getBeatProsody(beat) {
    let pitch = state.ttsPitch;
    let rate = state.ttsRate;
    let pauseAfterMs = 185;

    if (state.ttsStyle === "comic-cast") {
      if (beat.role === "nima" || isNimaName(beat.speaker)) {
        pitch = Math.min(1.42, state.ttsPitch + 0.06);
        rate = Math.min(1.55, state.ttsRate + 0.03);
      } else if (beat.role === "gimi" || isGimiName(beat.speaker)) {
        pitch = Math.min(1.48, state.ttsPitch + 0.14);
        rate = Math.min(1.55, state.ttsRate + 0.05);
      } else if (beat.role === "guest-npc" || beat.speaker === "Dr. Data Audit") {
        // Distinct warm mentor prosody for Guest NPCs (subtly differentiated if 2 NPCs share an issue)
        const isSecondNpc = Number(beat.npcIndex) % 2 === 1;
        pitch = Math.max(0.8, state.ttsPitch - (isSecondNpc ? 0.14 : 0.22));
        rate = Math.max(0.86, state.ttsRate - (isSecondNpc ? 0.02 : 0.06));
        pauseAfterMs = isSecondNpc ? 220 : 240;
      } else if (beat.role === "manager" || beat.speaker === "Manager") {
        pitch = Math.max(0.86, state.ttsPitch - 0.12);
        rate = Math.min(1.55, state.ttsRate + 0.08);
      } else {
        pitch = Math.max(0.96, state.ttsPitch - 0.03);
      }
    }

    if (state.ttsStyle !== "calm-study") {
      if (beat.mood === "Excited") {
        pitch = Math.min(1.5, pitch + 0.07);
        rate = Math.min(1.6, rate + 0.05);
        pauseAfterMs = 210;
      } else if (beat.mood === "Curious") {
        pitch = Math.min(1.48, pitch + 0.05);
        rate = Math.max(0.92, rate - 0.02);
        pauseAfterMs = 220;
      } else if (beat.mood === "Urgent") {
        rate = Math.min(1.6, rate + 0.07);
        pauseAfterMs = 150;
      } else if (beat.mood === "Warm" || beat.mood === "Friendly") {
        pitch = Math.min(1.44, pitch + 0.02);
      }
    }

    return { pitch, rate, pauseAfterMs };
  }

  function highlightBeat(index) {
    dom.transcriptContent.querySelectorAll(".beat-btn").forEach((el) => {
      const active = Number(el.dataset.beatIndex) === index;
      el.setAttribute("data-speaking", String(active));
      const eq = el.querySelector(".eq-bars");
      if (eq) eq.setAttribute("data-playing", String(active && !state.ttsPaused));
    });
  }

  function stopSpeech(quiet = false) {
    state.ttsSessionId += 1;
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    state.ttsActive = false;
    state.ttsPaused = false;
    highlightBeat(-1);
    syncVoiceStudioUI();
    if (!quiet) announce("Stopped audio narration.");
  }

  function speakFromBeat(startIndex = 0) {
    if (!("speechSynthesis" in window)) {
      showToast("Your browser doesn't support Read Aloud voices—use the synced comic transcript right below!", {
        variant: "warn",
      });
      return;
    }
    if (!state.currentBeats.length) {
      showToast("This page doesn't have an attached transcript yet—switch to Issue #1 to hear full character storytelling!", {
        variant: "info",
      });
      return;
    }

    window.speechSynthesis.cancel();
    const sessionId = ++state.ttsSessionId;
    const pageAtStart = state.currentPage;
    const voice = resolveSelectedVoice();

    state.ttsActive = true;
    state.ttsPaused = false;
    syncVoiceStudioUI();

    const speakIndex = (idx) => {
      if (sessionId !== state.ttsSessionId) return;
      if (idx >= state.currentBeats.length) {
        highlightBeat(-1);
        if (dom.ttsAutoAdvance.checked && pageAtStart < state.totalPages) {
          goToPage(pageAtStart + 1, { scroll: true });
          window.setTimeout(() => {
            if (sessionId === state.ttsSessionId) speakFromBeat(0);
          }, 420);
        } else {
          state.ttsActive = false;
          state.ttsPaused = false;
          syncVoiceStudioUI();
          announce("Finished reading this story.");
        }
        return;
      }

      const beat = state.currentBeats[idx];
      highlightBeat(idx);

      const utter = new SpeechSynthesisUtterance(prepareSpokenText(beat));
      if (voice) utter.voice = voice;
      utter.lang = voice?.lang || "en-US";
      const { pitch, rate, pauseAfterMs } = getBeatProsody(beat);
      utter.pitch = pitch;
      utter.rate = rate;

      utter.onend = () => {
        if (sessionId !== state.ttsSessionId) return;
        window.setTimeout(() => speakIndex(idx + 1), pauseAfterMs);
      };
      utter.onerror = (ev) => {
        if (ev.error === "interrupted" || ev.error === "canceled") return;
        if (sessionId === state.ttsSessionId) {
          state.ttsActive = false;
          state.ttsPaused = false;
          highlightBeat(-1);
          syncVoiceStudioUI();
        }
      };

      window.speechSynthesis.speak(utter);
    };

    speakIndex(startIndex);
  }

  async function updateTranscriptPanel(pageNum) {
    const pageMeta = state.story?.pages?.find((p) => p.page === pageNum);
    const extracted = pageMeta ? "" : await extractPdfPageText(pageNum);
    const beats = parsePageBeats(pageMeta, extracted, state.story?.cast);
    state.currentBeats = beats;

    if (pageMeta) {
      const beatsHtml = beats
        .map(
          (b, i) => `
          <button type="button" class="beat-btn" data-beat-index="${i}">
            <span class="beat-header">
              <span class="beat-speaker">${escapeHtml(b.speaker)}</span>
              <span style="display:inline-flex; align-items:center; gap:6px">
                <span class="beat-mood">${escapeHtml(b.mood || "Warm")}</span>
                <span class="eq-bars" data-playing="false" aria-hidden="true"><span></span><span></span><span></span></span>
              </span>
            </span>
            <span class="beat-line">${escapeHtml(b.text)}</span>
          </button>
        `
        )
        .join("");

      dom.transcriptContent.innerHTML = `
        <h3 style="margin: 0; font-family: var(--font-display); font-size: 1.02rem">
          Page ${pageNum}: ${escapeHtml(pageMeta.heading)}
        </h3>
        <div class="scene-summary-box">
          <strong>Scene:</strong> ${escapeHtml(pageMeta.alt)}
        </div>
        <p style="margin: 2px 0 0; font-size: 0.78rem; color: var(--ink-muted); font-weight: 700">
          Tap any bubble below to jump audio to that line:
        </p>
        ${beatsHtml}
      `;
      return;
    }

    if (beats.length) {
      dom.transcriptContent.innerHTML = `
        <h3 style="margin: 0; font-family: var(--font-display); font-size: 1rem">Page ${pageNum} Text</h3>
        ${beats
          .map(
            (b, i) => `
          <button type="button" class="beat-btn" data-beat-index="${i}">
            <span class="beat-line">${escapeHtml(b.text)}</span>
          </button>
        `
          )
          .join("")}
      `;
    } else {
      dom.transcriptContent.innerHTML = `
        <div class="scene-summary-box">
          <strong>Page ${pageNum}</strong> is an illustrated page without embedded text. Use zoom, filters,
          bookmarks, and personal notes in the Study Studio!
        </div>
      `;
    }
  }

  // Event listeners
  document.querySelectorAll("[data-tts-style]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const style = btn.getAttribute("data-tts-style");
      state.ttsStyle = style;
      if (style === "energetic-boy") {
        state.ttsRate = 1.05;
        state.ttsPitch = 1.14;
      } else if (style === "comic-cast") {
        state.ttsRate = 1.05;
        state.ttsPitch = 1.12;
      } else {
        state.ttsRate = 0.96;
        state.ttsPitch = 1.04;
      }
      savePrefs({ ttsStyle: style, ttsRate: state.ttsRate, ttsPitch: state.ttsPitch });
      syncVoiceStudioUI();
      announce(`Voice style set to ${btn.textContent.trim()}.`);
    });
  });

  dom.ttsVoiceSelect.addEventListener("change", () => {
    state.ttsVoiceName = dom.ttsVoiceSelect.value;
    savePrefs({ ttsVoiceName: state.ttsVoiceName });
  });

  dom.studioRateInput.addEventListener("input", () => {
    state.ttsRate = Number(dom.studioRateInput.value);
    savePrefs({ ttsRate: state.ttsRate });
    syncVoiceStudioUI();
  });

  dom.studioPitchInput.addEventListener("input", () => {
    state.ttsPitch = Number(dom.studioPitchInput.value);
    savePrefs({ ttsPitch: state.ttsPitch });
    syncVoiceStudioUI();
  });

  dom.ttsSampleBtn?.addEventListener("click", () => {
    if (!("speechSynthesis" in window)) {
      showToast("Your browser doesn't support Speech Synthesis voices—read along in the Transcript tab below!", {
        variant: "warn",
      });
      return;
    }
    stopSpeech(true);
    const voice = resolveSelectedVoice();
    const sample = new SpeechSynthesisUtterance(
      "Hey there! I'm Nima—ready to crack this Computer Science story together? Let's dive in!"
    );
    if (voice) sample.voice = voice;
    sample.lang = voice?.lang || "en-US";
    sample.pitch = Math.min(1.42, state.ttsPitch + 0.04);
    sample.rate = state.ttsRate;
    window.speechSynthesis.speak(sample);
    announce("Playing friendly voice sample.");
  });

  dom.ttsPlayBtn.addEventListener("click", () => speakFromBeat(0));
  dom.ttsStopBtn.addEventListener("click", () => stopSpeech());
  dom.ttsPauseBtn.addEventListener("click", () => {
    if (!("speechSynthesis" in window) || !state.ttsActive) return;
    if (state.ttsPaused) {
      window.speechSynthesis.resume();
      state.ttsPaused = false;
      announce("Resumed audio narration.");
    } else {
      window.speechSynthesis.pause();
      state.ttsPaused = true;
      announce("Paused audio narration.");
    }
    syncVoiceStudioUI();
  });

  dom.ttsQuickBtn.addEventListener("click", () => {
    if (state.ttsActive && !state.ttsPaused) {
      stopSpeech();
    } else if (state.ttsActive && state.ttsPaused) {
      window.speechSynthesis.resume();
      state.ttsPaused = false;
      syncVoiceStudioUI();
    } else {
      speakFromBeat(0);
    }
  });

  dom.transcriptContent.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-beat-index]");
    if (!btn) return;
    speakFromBeat(Number(btn.dataset.beatIndex));
  });

  window.addEventListener("beforeunload", () => stopSpeech(true));
  syncVoiceStudioUI();

  return { stopSpeech, speakFromBeat, updateTranscriptPanel, syncVoiceStudioUI };
}
