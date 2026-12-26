// 4Th — Analog 3D Turntable Player & Crate Gesture Controller
import { TRACKS as INITIAL_TRACKS, syncExternalTracks } from "./data.js";
import { Turntable3DScene } from "./turntable3d.js";

(function () {
  "use strict";

  const audio = document.getElementById("player__audio");
  const canvas = document.getElementById("turntable-canvas");
  const crateZone = document.getElementById("turntable-crate-zone");
  const playBtn = document.getElementById("player__play-btn");
  const progressBar = document.getElementById("player__progress-bar");
  const progressFill = document.getElementById("player__progress-fill");
  const progressHandle = document.getElementById("player__progress-handle");
  const currentTimeEl = document.getElementById("player__time-current");
  const totalTimeEl = document.getElementById("player__time-total");
  const titleEl = document.getElementById("player__title-text");
  const metaEl = document.getElementById("player__meta-text");
  const statusEl = document.getElementById("player__status-text");
  const crateCounterEl = document.getElementById("player__crate-counter");
  const fxBtn = document.getElementById("player__fx-btn");
  const muteBtn = document.getElementById("player__mute-btn");
  const volumeBar = document.getElementById("player__volume-bar");
  const volumeFill = document.getElementById("player__volume-fill");
  const volumeHandle = document.getElementById("player__volume-handle");

  if (!audio || !canvas || !crateZone || !playBtn || !INITIAL_TRACKS.length) {
    console.error("4Th Turntable Player başlatılamadı: gerekli DOM elementleri eksik.");
    return;
  }

  let tracks = [...INITIAL_TRACKS];
  let browseIndex = 0;
  let loadedIndex = -1;
  let pendingPlayIndex = -1;
  let isSeeking = false;
  let isAdjustingVolume = false;
  let fxEnabled = true;
  let settleTimer = null;

  // Persistent volume state (default 85%)
  let volume = 0.85;
  let lastNonZeroVolume = 0.85;
  let isMuted = false;
  try {
    const savedVol = parseFloat(localStorage.getItem("4th_volume"));
    if (Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1) {
      volume = savedVol;
      if (savedVol > 0.05) lastNonZeroVolume = savedVol;
      isMuted = savedVol === 0;
    }
  } catch (_) {}

  // -------------------------------------------------------------------------
  // Procedural Web Audio API Effects (Crate "tık" + Needle Drop Thud)
  // -------------------------------------------------------------------------
  let audioCtx = null;

  function ensureAudioCtx() {
    if (!fxEnabled) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playCrateTick() {
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(510, now);
    osc.frequency.exponentialRampToValueAtTime(155, now + 0.028);
    g.gain.setValueAtTime(0.09 * Math.max(0.2, volume), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.036);
  }

  function playNeedleDrop() {
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Soft cartridge landing thud (110Hz -> 30Hz)
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(112, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.12);
    og.gain.setValueAtTime(0.19 * Math.max(0.15, volume), now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(og);
    og.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);

    // 2. Micro stylus landing groove whisper (150ms filtered noise)
    const len = Math.floor(ctx.sampleRate * 0.15);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      let v = (Math.random() * 2 - 1) * 0.12;
      if (Math.random() < 0.025) v *= 3.0;
      d[i] = v;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1380;
    bp.Q.value = 2.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.15 * Math.max(0.15, volume), now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    src.connect(bp);
    bp.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  }

  // -------------------------------------------------------------------------
  // UI Helpers
  // -------------------------------------------------------------------------
  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${String(secs).padStart(2, "0")}`;
  }

  function updatePlayIcon(playing) {
    const icon = playBtn.querySelector("i");
    if (!icon) return;
    icon.classList.toggle("fa-play", !playing);
    icon.classList.toggle("fa-pause", playing);
    playBtn.setAttribute("aria-label", playing ? "Pause" : "Play");
  }

  function updateTrackMetadata(index) {
    const track = tracks[index];
    if (!track) return;
    titleEl.textContent = track.title;
    if (metaEl) {
      metaEl.textContent = track.isPreview
        ? `${track.meta || "RELEASE"} · 30S PREVIEW`
        : track.meta || "4TH STUDIO";
    }
    if (totalTimeEl) {
      totalTimeEl.textContent = track.duration || "0:00";
    }
    if (crateCounterEl) {
      const cur = String(index + 1).padStart(2, "0");
      const tot = String(tracks.length).padStart(2, "0");
      crateCounterEl.textContent = `${cur} / ${tot}`;
    }
  }

  function setStatus(state) {
    if (!statusEl) return;
    const labels = {
      idle: "Scroll crate or press play",
      browsing: `${tracks[browseIndex]?.title || ""}`,
      returning: "Returning vinyl to sleeve…",
      extracting: "Pulling record from sleeve…",
      placing: "Placing record on platter…",
      dropping_needle: "Lowering tonearm…",
      playing: "Spinning · 33⅓ RPM",
      paused: "Paused",
      tap_to_play: "Press play to start audio",
    };
    statusEl.textContent = labels[state] || "";
  }

  function resetProgressUI() {
    currentTimeEl.textContent = "0:00";
    progressFill.style.width = "0%";
    progressHandle.style.left = "0%";
  }

  // -------------------------------------------------------------------------
  // Initialize 3D Turntable Scene
  // -------------------------------------------------------------------------
  const scene3d = new Turntable3DScene(canvas, tracks, {
    onStateChange: (state) => {
      setStatus(state);
    },
    onNeedleLanded: (index) => {
      playNeedleDrop();
      if (pendingPlayIndex !== index && loadedIndex !== index) return;
      const track = tracks[index];
      if (!track || !track.src) {
        setStatus("paused");
        updatePlayIcon(false);
        return;
      }
      audio.muted = isMuted;
      audio.volume = isMuted ? 0 : volume;
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            updatePlayIcon(true);
            setStatus("playing");
          })
          .catch((err) => {
            console.warn("Audio oynatma engellendi:", err);
            scene3d.pause();
            updatePlayIcon(false);
            setStatus("tap_to_play");
          });
      }
    },
  });

  // -------------------------------------------------------------------------
  // Track Selection & Automatic Turntable Loading
  // -------------------------------------------------------------------------
  function selectAndSpinTrack(index) {
    const track = tracks[index];
    if (!track) return;

    const isDifferent = loadedIndex !== index;
    loadedIndex = index;
    pendingPlayIndex = index;
    updateTrackMetadata(index);

    if (isDifferent) {
      audio.pause();
      resetProgressUI();
      if (track.src && audio.getAttribute("src") !== track.src) {
        audio.src = track.src;
        audio.load();
      } else {
        audio.currentTime = 0;
      }
    }

    updatePlayIcon(true);
    scene3d.loadAndPlayTrack(index, true);
  }

  function stepCrate(delta, immediateLoad = false) {
    const n = tracks.length;
    if (n <= 1 && loadedIndex === 0) return;

    browseIndex = ((browseIndex + delta) % n + n) % n;
    playCrateTick();
    scene3d.setBrowseIndex(browseIndex, 0, delta);
    updateTrackMetadata(browseIndex);
    setStatus("browsing");

    clearTimeout(settleTimer);
    const delay = immediateLoad ? 60 : 360;
    settleTimer = setTimeout(() => {
      if (browseIndex !== loadedIndex) {
        selectAndSpinTrack(browseIndex);
      }
    }, delay);
  }

  // -------------------------------------------------------------------------
  // Crate Interaction 1: Mouse Scroll ("tık · tık · tık")
  // Only intercepts scroll over the left 3D crate zone so normal page scroll is never trapped!
  // -------------------------------------------------------------------------
  let wheelAcc = 0;
  let lastWheelStep = 0;

  crateZone.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const now = performance.now();
      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      wheelAcc += delta;
      if (Math.abs(wheelAcc) >= 40 && now - lastWheelStep > 140) {
        const dir = wheelAcc > 0 ? 1 : -1;
        wheelAcc = 0;
        lastWheelStep = now;
        stepCrate(dir, false);
      }
    },
    { passive: false }
  );

  // -------------------------------------------------------------------------
  // Crate Interaction 2: Click-and-Hold Drag ("tık · tık · tık" flipping sleeves)
  // -------------------------------------------------------------------------
  let isDraggingCrate = false;
  let dragStartY = 0;
  let dragStartX = 0;
  let didStepDuringDrag = false;

  crateZone.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    isDraggingCrate = true;
    didStepDuringDrag = false;
    dragStartY = e.clientY;
    dragStartX = e.clientX;
    clearTimeout(settleTimer);
    ensureAudioCtx();
    crateZone.classList.add("is-grabbing");
    try {
      crateZone.setPointerCapture(e.pointerId);
    } catch (_) {}
  });

  crateZone.addEventListener("pointermove", (e) => {
    if (!isDraggingCrate) return;
    const dy = e.clientY - dragStartY;
    const dx = e.clientX - dragStartX;
    const primaryDelta = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
    const stepPx = 44;

    if (Math.abs(primaryDelta) >= stepPx) {
      const dir = primaryDelta > 0 ? 1 : -1;
      dragStartY = e.clientY;
      dragStartX = e.clientX;
      didStepDuringDrag = true;
      const n = tracks.length;
      browseIndex = ((browseIndex + dir) % n + n) % n;
      playCrateTick();
      scene3d.setCrateDragPreview(0);
      scene3d.setBrowseIndex(browseIndex, 0, dir);
      updateTrackMetadata(browseIndex);
      setStatus("browsing");
    } else {
      scene3d.setCrateDragPreview(primaryDelta);
    }
  });

  function finishCrateDrag(e) {
    if (!isDraggingCrate) return;
    isDraggingCrate = false;
    crateZone.classList.remove("is-grabbing");
    scene3d.setCrateDragPreview(0);
    try {
      crateZone.releasePointerCapture(e.pointerId);
    } catch (_) {}

    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      if (browseIndex !== loadedIndex) {
        selectAndSpinTrack(browseIndex);
      } else if (!didStepDuringDrag && audio.paused) {
        // Gentle fallback if user tapped/held front sleeve before first play
        selectAndSpinTrack(browseIndex);
      }
    }, 240);
  }

  crateZone.addEventListener("pointerup", finishCrateDrag);
  crateZone.addEventListener("pointercancel", finishCrateDrag);

  // Keyboard accessibility on crate zone
  crateZone.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      e.preventDefault();
      stepCrate(1, false);
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      e.preventDefault();
      stepCrate(-1, false);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      togglePlay();
    }
  });

  // -------------------------------------------------------------------------
  // Play / Pause & Progress Scrubbing
  // -------------------------------------------------------------------------
  function togglePlay() {
    ensureAudioCtx();
    if (loadedIndex === -1 || loadedIndex !== browseIndex) {
      selectAndSpinTrack(browseIndex);
      return;
    }

    if (audio.paused) {
      updatePlayIcon(true);
      pendingPlayIndex = loadedIndex;
      scene3d.resume();
    } else {
      audio.pause();
      updatePlayIcon(false);
      scene3d.pause();
    }
  }

  playBtn.addEventListener("click", togglePlay);

  if (fxBtn) {
    fxBtn.addEventListener("click", () => {
      fxEnabled = !fxEnabled;
      fxBtn.classList.toggle("is-muted", !fxEnabled);
      fxBtn.setAttribute("aria-pressed", String(fxEnabled));
    });
  }

  // -------------------------------------------------------------------------
  // Volume Control (Slider + Mute Toggle + Mouse Wheel + 3D Rotary Knob Sync)
  // -------------------------------------------------------------------------
  function applyVolume(nextVol, persist = true) {
    volume = Math.max(0, Math.min(1, nextVol));
    isMuted = volume <= 0.001;
    if (!isMuted) lastNonZeroVolume = volume;

    audio.muted = isMuted;
    audio.volume = isMuted ? 0 : volume;

    const pct = Math.round((isMuted ? 0 : volume) * 100);
    if (volumeFill) volumeFill.style.width = `${pct}%`;
    if (volumeHandle) volumeHandle.style.left = `${pct}%`;
    if (volumeBar) volumeBar.setAttribute("aria-valuenow", String(pct));

    if (muteBtn) {
      muteBtn.classList.toggle("is-muted", isMuted);
      muteBtn.setAttribute("aria-pressed", String(isMuted));
      muteBtn.setAttribute("aria-label", isMuted ? "Unmute" : "Mute");
      const icon = muteBtn.querySelector("i");
      if (icon) {
        icon.classList.remove("fa-volume-high", "fa-volume-low", "fa-volume-xmark");
        if (isMuted) icon.classList.add("fa-volume-xmark");
        else if (volume < 0.45) icon.classList.add("fa-volume-low");
        else icon.classList.add("fa-volume-high");
      }
    }

    scene3d.setVolumeKnob(isMuted ? 0 : volume);

    if (persist) {
      try {
        localStorage.setItem("4th_volume", String(Number(volume.toFixed(2))));
      } catch (_) {}
    }
  }

  function setVolumeFromClientX(clientX) {
    if (!volumeBar) return;
    const rect = volumeBar.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    applyVolume(ratio);
  }

  if (muteBtn) {
    muteBtn.addEventListener("click", () => {
      if (isMuted) {
        applyVolume(lastNonZeroVolume > 0.05 ? lastNonZeroVolume : 0.85);
      } else {
        applyVolume(0);
      }
    });
  }

  if (volumeBar) {
    volumeBar.addEventListener("pointerdown", (e) => {
      isAdjustingVolume = true;
      setVolumeFromClientX(e.clientX);
      try {
        volumeBar.setPointerCapture(e.pointerId);
      } catch (_) {}
    });
    volumeBar.addEventListener("pointermove", (e) => {
      if (isAdjustingVolume) setVolumeFromClientX(e.clientX);
    });
    volumeBar.addEventListener("pointerup", (e) => {
      isAdjustingVolume = false;
      try {
        volumeBar.releasePointerCapture(e.pointerId);
      } catch (_) {}
    });
    volumeBar.addEventListener("pointercancel", () => {
      isAdjustingVolume = false;
    });
    volumeBar.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const step = e.deltaY < 0 ? 0.06 : -0.06;
        applyVolume(volume + step);
      },
      { passive: false }
    );
    volumeBar.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowUp") {
        e.preventDefault();
        applyVolume(volume + 0.05);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
        e.preventDefault();
        applyVolume(volume - 0.05);
      }
    });
  }

  function parseDurationStr(str) {
    if (!str || typeof str !== "string") return 0;
    const parts = str.split(":").map(Number);
    if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
      return parts[0] * 60 + parts[1];
    }
    return 0;
  }

  function getEffectiveDuration() {
    if (audio.duration && Number.isFinite(audio.duration) && audio.duration > 0) {
      return audio.duration;
    }
    return parseDurationStr(tracks[loadedIndex >= 0 ? loadedIndex : browseIndex]?.duration);
  }

  function updateProgress() {
    currentTimeEl.textContent = formatTime(audio.currentTime);
    const dur = getEffectiveDuration();
    if (!dur) return;
    const ratio = Math.min(1, Math.max(0, audio.currentTime / dur));
    progressFill.style.width = `${ratio * 100}%`;
    progressHandle.style.left = `${ratio * 100}%`;
    scene3d.setProgress(ratio);
  }

  function seekFromClientX(clientX) {
    const rect = progressBar.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const dur = getEffectiveDuration();
    if (dur && Number.isFinite(audio.duration) && audio.duration > 0) {
      audio.currentTime = ratio * audio.duration;
    }
    progressFill.style.width = `${ratio * 100}%`;
    progressHandle.style.left = `${ratio * 100}%`;
    currentTimeEl.textContent = formatTime(audio.currentTime);
    scene3d.setProgress(ratio);
  }

  progressBar.addEventListener("pointerdown", (e) => {
    isSeeking = true;
    seekFromClientX(e.clientX);
    try {
      progressBar.setPointerCapture(e.pointerId);
    } catch (_) {}
  });
  progressBar.addEventListener("pointermove", (e) => {
    if (isSeeking) seekFromClientX(e.clientX);
  });
  progressBar.addEventListener("pointerup", (e) => {
    isSeeking = false;
    try {
      progressBar.releasePointerCapture(e.pointerId);
    } catch (_) {}
  });
  progressBar.addEventListener("pointercancel", () => {
    isSeeking = false;
  });

  // Audio Events
  audio.addEventListener("loadedmetadata", () => {
    if (audio.duration && Number.isFinite(audio.duration)) {
      totalTimeEl.textContent = formatTime(audio.duration);
    }
  });

  audio.addEventListener("timeupdate", () => {
    if (!isSeeking) updateProgress();
  });

  audio.addEventListener("ended", () => {
    updatePlayIcon(false);
    if (tracks.length > 1) {
      stepCrate(1, true);
    } else {
      audio.currentTime = 0;
      scene3d.pause();
    }
  });

  audio.addEventListener("error", () => {
    console.error("Audio dosyası yüklenemedi:", audio.src);
    updatePlayIcon(false);
    scene3d.pause();
  });

  // -------------------------------------------------------------------------
  // Initial Render + Optional Live iTunes Sync
  // -------------------------------------------------------------------------
  // Preload first track metadata so duration & audio buffer are ready immediately
  if (tracks[0]?.src) {
    audio.src = tracks[0].src;
    audio.load();
  }
  updateTrackMetadata(0);
  applyVolume(volume, false);
  setStatus("idle");

  syncExternalTracks(tracks).then((enriched) => {
    tracks = enriched;
    scene3d.refreshTracks(tracks);
    updateTrackMetadata(browseIndex);
  });
})();
