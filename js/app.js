// 4Th — Editorial Navigation Drawer & Releases Turntable Triggers
(function () {
  "use strict";

  const menuBtn = document.querySelector(".menu-btn");
  const menuDrawer = document.getElementById("studio-menu");
  const navbar = document.querySelector(".navbar");

  // Smooth scroll-aware fixed navbar backdrop
  if (navbar) {
    const syncNavbar = () => {
      navbar.classList.toggle("is-scrolled", window.scrollY > 40);
    };
    window.addEventListener("scroll", syncNavbar, { passive: true });
    syncNavbar();
  }

  function setMenuOpen(open) {
    if (!menuBtn || !menuDrawer) return;
    menuBtn.classList.toggle("menu-btn--open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "Close Menu" : "Open Menu");
    menuDrawer.classList.toggle("is-open", open);
    menuDrawer.setAttribute("aria-hidden", String(!open));
    document.body.classList.toggle("menu-open", open);
  }

  if (menuBtn && menuDrawer) {
    menuBtn.addEventListener("click", () => {
      const next = !menuDrawer.classList.contains("is-open");
      setMenuOpen(next);
    });

    menuDrawer.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setMenuOpen(false));
    });

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && menuDrawer.classList.contains("is-open")) {
        setMenuOpen(false);
      }
    });
  }

  // Wire "Spin on Turntable" buttons inside the Releases showcase
  document.querySelectorAll("[data-spin-track]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const trackId = btn.getAttribute("data-spin-track");
      if (trackId && typeof window.spinTrackById === "function") {
        window.spinTrackById(trackId);
      }
    });
  });
})();
