// 4Th — Analog 3D Turntable Player & Crate Gesture Controller
import { TRACKS as INITIAL_TRACKS, syncExternalTracks } from "./data.js?v=4";
import { Turntable3DScene } from "./turntable3d.js?v=4";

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
  const albumTracksEl = document.getElementById("player__album-tracks");
  const fxBtn = document.getElementById("player__fx-btn");
  const coverBtn = document.getElementById("player__cover-btn");
  const ampBtn = document.getElementById("player__amp-btn");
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
  const selectedSubTrackByRecord = new Map();
  let isSeeking = false;
  let isAdjustingVolume = false;
  let fxEnabled = true;
  let ampPowered = true;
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
  // Procedural Web Audio API Effects + Tube Warmth EQ + Vinyl Crackle + Stereo VU & Bass Analyser
  // -------------------------------------------------------------------------
  let audioCtx = null;
  let mediaSourceConnected = false;
  let tubeLowShelf = null;
  let tubeHighShelf = null;
  let analyserL = null;
  let analyserR = null;
  let analyserBass = null;
  let vuBufL = null;
  let vuBufR = null;
  let bassBuf = null;
  let crackleSource = null;
  let crackleGain = null;
  let vuRafId = null;

  function ensureSharedAudioCtx() {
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

  function ensureAudioCtx() {
    if (!fxEnabled) return null;
    return ensureSharedAudioCtx();
  }

  function applyTubeEQState() {
    if (!audioCtx || !tubeLowShelf || !tubeHighShelf) return;
    const now = audioCtx.currentTime;
    // Warm analog tube harmonic contour when Tube Amp is ON; flat bypass when Standby
    tubeLowShelf.gain.setTargetAtTime(ampPowered ? 2.6 : 0.0, now, 0.12);
    tubeHighShelf.gain.setTargetAtTime(ampPowered ? -1.6 : 0.0, now, 0.12);
  }

  function ensureVinylCrackleNode() {
    const ctx = ensureSharedAudioCtx();
    if (!ctx || crackleSource) return;
    const len = Math.floor(ctx.sampleRate * 4.0);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      // Soft pink-ish surface warmth + rare subtle analog pops
      const white = Math.random() * 2 - 1;
      last = last * 0.94 + white * 0.06;
      let sample = last * 0.22;
      if (Math.random() < 0.00055) {
        sample += (Math.random() * 2 - 1) * 0.55;
      }
      data[i] = sample;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 850;

    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 5400;

    const gain = ctx.createGain();
    gain.gain.value = 0.0;

    src.connect(hp);
    hp.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    crackleSource = src;
    crackleGain = gain;
  }

  function updateVinylCrackleGain() {
    if (!audioCtx || !crackleGain) return;
    const shouldCrackle =
      fxEnabled && !audio.paused && !audio.ended && !isMuted && volume > 0.01;
    const target = shouldCrackle ? 0.032 * Math.max(0.2, volume) : 0.0;
    crackleGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.18);
  }

  function connectStereoVUAnalyser() {
    if (mediaSourceConnected) return;
    const ctx = ensureSharedAudioCtx();
    if (!ctx) return;
    try {
      const source = ctx.createMediaElementSource(audio);

      // Subtle Vacuum-Tube Warmth EQ Stage
      tubeLowShelf = ctx.createBiquadFilter();
      tubeLowShelf.type = "lowshelf";
      tubeLowShelf.frequency.value = 115;
      tubeLowShelf.gain.value = ampPowered ? 2.6 : 0.0;

      tubeHighShelf = ctx.createBiquadFilter();
      tubeHighShelf.type = "highshelf";
      tubeHighShelf.frequency.value = 10500;
      tubeHighShelf.gain.value = ampPowered ? -1.6 : 0.0;

      const splitter = ctx.createChannelSplitter(2);
      analyserL = ctx.createAnalyser();
      analyserR = ctx.createAnalyser();
      analyserL.fftSize = 512;
      analyserR.fftSize = 512;
      analyserL.smoothingTimeConstant = 0.55;
      analyserR.smoothingTimeConstant = 0.55;
      vuBufL = new Float32Array(analyserL.fftSize);
      vuBufR = new Float32Array(analyserR.fftSize);

      // Dedicated Sub-Bass Low-Pass Tap (140 Hz) for Bookshelf Speaker Woofer Excursion
      const bassLP = ctx.createBiquadFilter();
      bassLP.type = "lowpass";
      bassLP.frequency.value = 140;
      analyserBass = ctx.createAnalyser();
      analyserBass.fftSize = 256;
      analyserBass.smoothingTimeConstant = 0.45;
      bassBuf = new Float32Array(analyserBass.fftSize);

      source.connect(tubeLowShelf);
      tubeLowShelf.connect(tubeHighShelf);
      tubeHighShelf.connect(splitter);
      splitter.connect(analyserL, 0);
      splitter.connect(analyserR, 1);

      tubeHighShelf.connect(bassLP);
      bassLP.connect(analyserBass);

      tubeHighShelf.connect(ctx.destination);
      mediaSourceConnected = true;
      ensureVinylCrackleNode();
    } catch (err) {
      console.warn("Stereo VU analyser bağlanamadı (fallback mod aktif):", err);
    }
  }

  function computeChannelVU(analyser, buf) {
    if (!analyser || !buf) return 0;
    analyser.getFloatTimeDomainData(buf);
    let sumSq = 0;
    for (let i = 0; i < buf.length; i++) {
      const s = buf[i];
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / buf.length);
    if (rms < 0.0004) return 0;
    const db = 20 * Math.log10(rms);
    return Math.max(0, Math.min(1, (db + 36) / 34));
  }

  function startVUMeterLoop() {
    if (vuRafId) return;
    const tick = (now) => {
      vuRafId = requestAnimationFrame(tick);
      updateVinylCrackleGain();

      if (audio.paused || audio.ended || isMuted || volume <= 0.001) {
        scene3d.setAudioLevels(0, 0, 0);
        return;
      }

      let left = 0;
      let right = 0;
      let bass = 0;
      if (mediaSourceConnected && analyserL && analyserR) {
        left = computeChannelVU(analyserL, vuBufL);
        right = computeChannelVU(analyserR, vuBufR);
        bass = computeChannelVU(analyserBass, bassBuf);
      }

      if (left < 0.002 && right < 0.002 && !audio.paused && audio.currentTime > 0.05) {
        const t = now * 0.001;
        const pulse = 0.42 + 0.24 * Math.sin(t * 5.2) + 0.14 * Math.sin(t * 11.7);
        left = Math.max(0.08, Math.min(0.88, pulse + 0.06 * Math.sin(t * 3.1)));
        right = Math.max(0.08, Math.min(0.88, pulse + 0.06 * Math.cos(t * 3.7)));
        bass = Math.max(0.1, Math.min(0.95, 0.35 + 0.45 * Math.abs(Math.sin(t * 2.8))));
      }

      const gainFactor = 0.25 + 0.75 * volume;
      scene3d.setAudioLevels(left * gainFactor, right * gainFactor, bass * gainFactor);
    };
    vuRafId = requestAnimationFrame(tick);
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

  function getSubTrackIndex(recordIndex) {
    const record = tracks[recordIndex];
    if (!record || !Array.isArray(record.tracks) || !record.tracks.length) return 0;
    const saved = selectedSubTrackByRecord.get(recordIndex) ?? 0;
    return Math.max(0, Math.min(record.tracks.length - 1, saved));
  }

  function getActiveAudioItem(recordIndex) {
    const record = tracks[recordIndex];
    if (!record) return null;
    if (Array.isArray(record.tracks) && record.tracks.length > 0) {
      return record.tracks[getSubTrackIndex(recordIndex)] || record.tracks[0];
    }
    return record;
  }

  function renderAlbumTracks(recordIndex) {
    if (!albumTracksEl) return;
    const record = tracks[recordIndex];
    if (!record || !Array.isArray(record.tracks) || record.tracks.length <= 1) {
      albumTracksEl.hidden = true;
      albumTracksEl.innerHTML = "";
      return;
    }

    const activeSubIdx = getSubTrackIndex(recordIndex);
    albumTracksEl.hidden = false;
    albumTracksEl.innerHTML = "";

    const sides = [
      { key: "A", label: "Side A" },
      { key: "B", label: "Side B" },
    ];

    sides.forEach(({ key, label }) => {
      const sideItems = record.tracks
        .map((sub, subIdx) => ({ sub, subIdx }))
        .filter(({ sub }) => (sub.side || "A") === key);

      if (!sideItems.length) return;

      const col = document.createElement("div");
      col.className = "turntable-album-side";

      const heading = document.createElement("span");
      heading.className = "turntable-album-side__label";
      heading.textContent = label;
      col.appendChild(heading);

      sideItems.forEach(({ sub, subIdx }) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "turntable-album-track";
        if (subIdx === activeSubIdx) {
          btn.classList.add("is-active");
          btn.setAttribute("aria-current", "true");
        }

        const numSpan = document.createElement("span");
        numSpan.className = "turntable-album-track__num";
        numSpan.textContent = sub.number || String(subIdx + 1).padStart(2, "0");

        const titleSpan = document.createElement("span");
        titleSpan.className = "turntable-album-track__title";
        titleSpan.textContent = sub.title;

        const durSpan = document.createElement("span");
        durSpan.className = "turntable-album-track__dur";
        durSpan.textContent = sub.duration || "";

        btn.append(numSpan, titleSpan, durSpan);
        btn.addEventListener("click", () => {
          selectAlbumSubTrack(recordIndex, subIdx);
        });
        col.appendChild(btn);
      });

      albumTracksEl.appendChild(col);
    });
  }

  function updateTrackMetadata(index) {
    const record = tracks[index];
    if (!record) return;
    const isAlbum = Array.isArray(record.tracks) && record.tracks.length > 1;
    const subIdx = getSubTrackIndex(index);
    const activeItem = getActiveAudioItem(index);

    titleEl.textContent = isAlbum ? activeItem.title : record.title;
    if (metaEl) {
      if (isAlbum) {
        const sideLabel = activeItem?.side ? `SIDE ${activeItem.side}` : "ALBUM";
        const trackNum = String(subIdx + 1).padStart(2, "0");
        const trackTot = String(record.tracks.length).padStart(2, "0");
        metaEl.textContent = `${record.title.toUpperCase()} · ${sideLabel} · TRACK ${trackNum} / ${trackTot}`;
      } else {
        metaEl.textContent = record.isPreview
          ? `${record.meta || "RELEASE"} · 30S PREVIEW`
          : record.meta || "4TH STUDIO";
      }
    }
    if (totalTimeEl) {
      totalTimeEl.textContent = activeItem?.duration || record.duration || "0:00";
    }
    if (crateCounterEl) {
      const cur = String(index + 1).padStart(2, "0");
      const tot = String(tracks.length).padStart(2, "0");
      crateCounterEl.textContent = `${cur} / ${tot}`;
    }
    if (crateZone) {
      crateZone.setAttribute("aria-valuemax", String(tracks.length));
      crateZone.setAttribute("aria-valuenow", String(index + 1));
    }
    renderAlbumTracks(index);
  }

  function setStatus(state) {
    if (!statusEl) return;
    const labels = {
      idle: "Scroll crate or press play",
      browsing: `${tracks[browseIndex]?.title || ""}`,
      returning: "Returning vinyl to sleeve…",
      extracting: "Pulling record from sleeve…",
      placing: "Placing record on platter…",
      flipping_a: "Flipping vinyl to Side A…",
      flipping_b: "Flipping vinyl to Side B…",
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
  function syncAmpUI(isOn) {
    ampPowered = Boolean(isOn);
    applyTubeEQState();
    if (!ampBtn) return;
    ampBtn.classList.toggle("is-muted", !ampPowered);
    ampBtn.setAttribute("aria-pressed", String(ampPowered));
  }

  const scene3d = new Turntable3DScene(canvas, tracks, {
    onStateChange: (state) => {
      setStatus(state);
    },
    onDustCoverChange: (isOpen) => {
      if (!coverBtn) return;
      coverBtn.classList.toggle("is-muted", !isOpen);
      coverBtn.setAttribute("aria-pressed", String(isOpen));
    },
    onAmpPowerChange: (isOn) => {
      syncAmpUI(isOn);
    },
    onPlatterClick: () => {
      togglePlay();
    },
    onVolumeDrag: (nextVol) => {
      applyVolume(nextVol);
    },
    onNeedleLanded: (index) => {
      playNeedleDrop();
      if (pendingPlayIndex !== index && loadedIndex !== index) return;
      const activeItem = getActiveAudioItem(index);
      if (!activeItem || !activeItem.src) {
        setStatus("paused");
        updatePlayIcon(false);
        return;
      }
      connectStereoVUAnalyser();
      startVUMeterLoop();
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
  function selectAndSpinTrack(index, forceReloadAudio = false) {
    const record = tracks[index];
    const activeItem = getActiveAudioItem(index);
    if (!record || !activeItem) return;

    const isDifferentRecord = loadedIndex !== index;
    const isDifferentAudio =
      Boolean(activeItem.src) && audio.getAttribute("src") !== activeItem.src;

    loadedIndex = index;
    pendingPlayIndex = index;
    updateTrackMetadata(index);

    if (isDifferentRecord || isDifferentAudio || forceReloadAudio) {
      audio.pause();
      resetProgressUI();
      if (activeItem.src && isDifferentAudio) {
        audio.src = activeItem.src;
        audio.load();
      } else {
        audio.currentTime = 0;
      }
    }

    const targetSide = activeItem.side || "A";
    updatePlayIcon(true);
    scene3d.loadAndPlayTrack(index, true, targetSide);
  }

  function selectAlbumSubTrack(recordIndex, subIndex) {
    const record = tracks[recordIndex];
    if (!record || !Array.isArray(record.tracks) || !record.tracks[subIndex]) return;

    ensureAudioCtx();
    selectedSubTrackByRecord.set(recordIndex, subIndex);
    browseIndex = recordIndex;
    updateTrackMetadata(recordIndex);

    const activeItem = record.tracks[subIndex];
    const targetSide = activeItem.side || "A";

    // If this album vinyl is already on the platter:
    if (loadedIndex === recordIndex) {
      audio.pause();
      resetProgressUI();
      scene3d.setProgress(0);
      if (activeItem.src) {
        audio.src = activeItem.src;
        audio.load();
      }
      pendingPlayIndex = recordIndex;
      updatePlayIcon(true);

      // Switching between Side A (01-02) and Side B (03-04) flips the 3D vinyl over!
      if (scene3d.currentSide !== targetSide) {
        scene3d.flipToSide(targetSide, true);
        return;
      }

      // Same side (e.g. 01 <-> 02 or 03 <-> 04): lift & re-cue tonearm seamlessly without flipping
      playCrateTick();
      scene3d.resume();
      return;
    }

    // Otherwise pull the album vinyl from the crate and spin this track (on Side A or Side B)
    scene3d.setBrowseIndex(recordIndex, 0, 1);
    selectAndSpinTrack(recordIndex, true);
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

  if (coverBtn) {
    coverBtn.addEventListener("click", () => {
      const isOpen = scene3d.toggleDustCover();
      coverBtn.classList.toggle("is-muted", !isOpen);
      coverBtn.setAttribute("aria-pressed", String(isOpen));
    });
  }

  if (ampBtn) {
    ampBtn.addEventListener("click", () => {
      scene3d.toggleAmpPower();
    });
  }

  // Expose helper so Releases showcase cards can spin any track or album sub-track directly on the 3D turntable!
  window.spinTrackById = (trackId) => {
    let recordIdx = tracks.findIndex((t) => t.id === trackId);
    let subIdx = -1;

    if (recordIdx === -1) {
      for (let i = 0; i < tracks.length; i++) {
        const subs = tracks[i].tracks;
        if (Array.isArray(subs)) {
          const found = subs.findIndex((s) => s.id === trackId);
          if (found !== -1) {
            recordIdx = i;
            subIdx = found;
            break;
          }
        }
      }
    }

    if (recordIdx === -1) return;

    if (subIdx !== -1) {
      selectedSubTrackByRecord.set(recordIdx, subIdx);
    }

    browseIndex = recordIdx;
    scene3d.setBrowseIndex(recordIdx, 0, 1);
    updateTrackMetadata(recordIdx);
    const playerEl = document.getElementById("player");
    if (playerEl) {
      playerEl.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    setTimeout(() => {
      ensureAudioCtx();
      if (subIdx !== -1 && loadedIndex === recordIdx) {
        selectAlbumSubTrack(recordIdx, subIdx);
      } else {
        selectAndSpinTrack(recordIdx, true);
      }
    }, 320);
  };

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
    const idx = loadedIndex >= 0 ? loadedIndex : browseIndex;
    return parseDurationStr(getActiveAudioItem(idx)?.duration);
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
    const currentRecord = tracks[loadedIndex];
    if (currentRecord && Array.isArray(currentRecord.tracks) && currentRecord.tracks.length > 1) {
      const nextSub = getSubTrackIndex(loadedIndex) + 1;
      if (nextSub < currentRecord.tracks.length) {
        selectAlbumSubTrack(loadedIndex, nextSub);
        return;
      }
      // Reset album back to track 1 after finishing the full album
      selectedSubTrackByRecord.set(loadedIndex, 0);
    }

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
  const initialAudioItem = getActiveAudioItem(0);
  if (initialAudioItem?.src) {
    audio.src = initialAudioItem.src;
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
