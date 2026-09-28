// 4Th Music Player
(function () {
  "use strict";

  const audio = document.getElementById("player__audio");
  const playBtn = document.getElementById("player__play-btn");
  const prevBtn = document.getElementById("player__prev-btn");
  const nextBtn = document.getElementById("player__next-btn");

  const progressBar = document.getElementById("player__progress-bar");
  const progressFill = document.getElementById("player__progress-fill");
  const progressHandle = document.getElementById("player__progress-handle");

  const currentTimeEl = document.getElementById("player__time-current");
  const totalTimeEl = document.getElementById("player__time-total");

  const titleEl = document.getElementById("player__title-text");
  const coverEl = document.getElementById("player__cover-image");
  const queueList = document.getElementById("player__queue-list");

  const shuffleBtn = document.getElementById("player__shuffle-btn");
  const repeatBtn = document.getElementById("player__repeat-btn");

  // Gerekli elementlerden biri yoksa Player'ı başlatma
  if (
    !audio ||
    !playBtn ||
    !prevBtn ||
    !nextBtn ||
    !progressBar ||
    !progressFill ||
    !progressHandle ||
    !currentTimeEl ||
    !totalTimeEl ||
    !titleEl ||
    !coverEl ||
    !queueList ||
    typeof TRACKS === "undefined" ||
    !Array.isArray(TRACKS) ||
    TRACKS.length === 0
  ) {
    console.error("Music Player başlatılamadı: gerekli elementlerden biri eksik.");
    return;
  }

  let currentIndex = 0;
  let isSeeking = false;
  let isShuffle = false;
  let isRepeat = false;

  // --------------------------------------------------
  // TIME
  // --------------------------------------------------

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) {
      return "0:00";
    }

    const minutes = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);

    return `${minutes}:${secs.toString().padStart(2, "0")}`;
  }

  // --------------------------------------------------
  // QUEUE
  // --------------------------------------------------

  function renderQueue() {
    queueList.innerHTML = TRACKS.map((track, index) => {
      return `
        <button
          type="button"
          data-index="${index}"
          class="player__queue-btn flex w-full items-center"
        >
          <span class="player__queue-index w-1/12">
            ${index + 1}
          </span>

          <div class="player__queue-info w-8/12">
            <span class="player__queue-title text-xs sm:text-sm md:text-base uppercase tracking-[0.25em] text-stone-300/80 font-['DM_Sans']">
              ${track.title}
            </span>
          </div>

          ${
            track.explicit
              ? `
                <div class="player__queue-extra-container border w-1/13">
                  <span class="player__queue-extra">E</span>
                </div>
              `
              : ""
          }

          <span class="player__queue-duration w-3/12">
            ${track.duration || "0:00"}
          </span>
        </button>
      `;
    }).join("");

    queueList
      .querySelectorAll(".player__queue-btn")
      .forEach((button) => {
        button.addEventListener("click", () => {
          const index = Number(button.dataset.index);

          if (Number.isInteger(index)) {
            loadTrack(index, true);
          }
        });
      });
  }

  function setActiveQueueItem(index) {
    queueList
      .querySelectorAll(".player__queue-btn")
      .forEach((button) => {
        const buttonIndex = Number(button.dataset.index);

        if (buttonIndex === index) {
          button.id = "player__queue-active";
        } else {
          button.removeAttribute("id");
        }
      });
  }

  // --------------------------------------------------
  // TRACK
  // --------------------------------------------------

  function loadTrack(index, autoplay = false) {
    if (!TRACKS[index]) {
      return;
    }

    const track = TRACKS[index];

    currentIndex = index;

    // Önce mevcut sesi durdur
    audio.pause();

    // Yeni track
    audio.src = track.src;
    audio.load();

    // UI
    titleEl.textContent = track.subtitle || track.title;

    if (track.cover) {
      coverEl.src = track.cover;
    }

    coverEl.alt = track.title;

    currentTimeEl.textContent = "0:00";
    totalTimeEl.textContent = track.duration || "0:00";

    progressFill.style.width = "0%";
    progressHandle.style.left = "0%";

    setActiveQueueItem(index);

    updatePlayIcon(false);

    // Kullanıcı tıklamasıyla çağrıldıysa oynat
    if (autoplay) {
      const playPromise = audio.play();

      if (playPromise !== undefined) {
        playPromise.catch((error) => {
          console.error("Audio oynatılamadı:", error);
        });
      }
    }
  }

  // --------------------------------------------------
  // PLAY / PAUSE
  // --------------------------------------------------

  function updatePlayIcon(isPlaying) {
    const icon = playBtn.querySelector("i");

    if (!icon) {
      return;
    }

    icon.classList.toggle("fa-play", !isPlaying);
    icon.classList.toggle("fa-pause", isPlaying);

    playBtn.setAttribute(
      "aria-label",
      isPlaying ? "Pause" : "Play"
    );
  }

  function togglePlay() {
    if (audio.paused) {
      const playPromise = audio.play();

      if (playPromise !== undefined) {
        playPromise.catch((error) => {
          console.error("Audio oynatılamadı:", error);
        });
      }
    } else {
      audio.pause();
    }
  }

  // --------------------------------------------------
  // NEXT / PREVIOUS
  // --------------------------------------------------

  function goToNext() {
    if (TRACKS.length === 1) {
      audio.currentTime = 0;

      const playPromise = audio.play();

      if (playPromise !== undefined) {
        playPromise.catch(() => {});
      }

      return;
    }

    let nextIndex;

    if (isShuffle) {
      do {
        nextIndex = Math.floor(Math.random() * TRACKS.length);
      } while (
        nextIndex === currentIndex &&
        TRACKS.length > 1
      );
    } else {
      nextIndex = (currentIndex + 1) % TRACKS.length;
    }

    loadTrack(nextIndex, true);
  }

  function goToPrevious() {
    // Şarkı 3 saniyeden fazla ilerlediyse
    // önce şarkının başına dön
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }

    if (TRACKS.length === 1) {
      audio.currentTime = 0;
      return;
    }

    const previousIndex =
      (currentIndex - 1 + TRACKS.length) % TRACKS.length;

    loadTrack(previousIndex, true);
  }

  // --------------------------------------------------
  // PROGRESS
  // --------------------------------------------------

  function updateProgress() {
    if (!audio.duration || !Number.isFinite(audio.duration)) {
      return;
    }

    const ratio =
      Math.min(1, Math.max(0, audio.currentTime / audio.duration));

    progressFill.style.width = `${ratio * 100}%`;
    progressHandle.style.left = `${ratio * 100}%`;

    currentTimeEl.textContent =
      formatTime(audio.currentTime);
  }

  function seekFromClientX(clientX) {
    const rect = progressBar.getBoundingClientRect();

    if (!rect.width) {
      return;
    }

    const ratio = Math.min(
      1,
      Math.max(
        0,
        (clientX - rect.left) / rect.width
      )
    );

    if (
      audio.duration &&
      Number.isFinite(audio.duration)
    ) {
      audio.currentTime =
        ratio * audio.duration;
    }

    progressFill.style.width =
      `${ratio * 100}%`;

    progressHandle.style.left =
      `${ratio * 100}%`;

    currentTimeEl.textContent =
      formatTime(audio.currentTime);
  }

  // --------------------------------------------------
  // EVENTS
  // --------------------------------------------------

  playBtn.addEventListener("click", togglePlay);

  nextBtn.addEventListener("click", goToNext);

  prevBtn.addEventListener("click", goToPrevious);

  audio.addEventListener("play", () => {
    updatePlayIcon(true);
  });

  audio.addEventListener("pause", () => {
    updatePlayIcon(false);
  });

  audio.addEventListener("loadedmetadata", () => {
    if (
      audio.duration &&
      Number.isFinite(audio.duration)
    ) {
      totalTimeEl.textContent =
        formatTime(audio.duration);
    }
  });

  audio.addEventListener("timeupdate", () => {
    if (!isSeeking) {
      updateProgress();
    }
  });

  audio.addEventListener("ended", () => {
    if (isRepeat) {
      audio.currentTime = 0;

      const playPromise = audio.play();

      if (playPromise !== undefined) {
        playPromise.catch(() => {});
      }

      return;
    }

    goToNext();
  });

  audio.addEventListener("error", () => {
    console.error(
      "Audio dosyası yüklenemedi:",
      audio.src
    );
  });

  // --------------------------------------------------
  // SEEK
  // --------------------------------------------------

  progressBar.addEventListener(
    "pointerdown",
    (event) => {
      isSeeking = true;

      seekFromClientX(event.clientX);

      try {
        progressBar.setPointerCapture(
          event.pointerId
        );
      } catch (error) {}
    }
  );

  progressBar.addEventListener(
    "pointermove",
    (event) => {
      if (!isSeeking) {
        return;
      }

      seekFromClientX(event.clientX);
    }
  );

  progressBar.addEventListener(
    "pointerup",
    (event) => {
      isSeeking = false;

      try {
        progressBar.releasePointerCapture(
          event.pointerId
        );
      } catch (error) {}
    }
  );

  progressBar.addEventListener(
    "pointercancel",
    () => {
      isSeeking = false;
    }
  );

  // --------------------------------------------------
  // SHUFFLE
  // --------------------------------------------------

  if (shuffleBtn) {
    shuffleBtn.addEventListener("click", () => {
      isShuffle = !isShuffle;

      shuffleBtn.classList.toggle(
        "active",
        isShuffle
      );

      shuffleBtn.setAttribute(
        "aria-pressed",
        String(isShuffle)
      );
    });
  }

  // --------------------------------------------------
  // REPEAT
  // --------------------------------------------------

  if (repeatBtn) {
    repeatBtn.addEventListener("click", () => {
      isRepeat = !isRepeat;

      repeatBtn.classList.toggle(
        "active",
        isRepeat
      );

      repeatBtn.setAttribute(
        "aria-pressed",
        String(isRepeat)
      );
    });
  }

  // --------------------------------------------------
  // INITIALIZE
  // --------------------------------------------------

  renderQueue();

  loadTrack(0, false);

  console.log("4Th Music Player initialized.");
})();