/* ==========================================================================
   MUSE MARRY ME — interactions
   ========================================================================== */
(function () {
  "use strict";

  var doc = document;
  var body = doc.body;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- header scroll state ---------- */
  var header = doc.getElementById("header");
  var lastY = window.scrollY;
  function onScroll() {
    var y = window.scrollY;
    header.classList.toggle("is-scrolled", y > 24);
    lastY = y;
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- mobile menu ---------- */
  var hamburger = doc.getElementById("hamburger");
  var mobileMenu = doc.getElementById("mobile-menu");
  var menuOpen = false;

  function setMenu(open) {
    menuOpen = open;
    hamburger.classList.toggle("is-open", open);
    hamburger.setAttribute("aria-expanded", open ? "true" : "false");
    hamburger.setAttribute("aria-label", open ? "메뉴 닫기" : "메뉴 열기");
    mobileMenu.classList.toggle("is-open", open);
    mobileMenu.setAttribute("aria-hidden", open ? "false" : "true");
    if (open) {
      closeQuick();
      body.classList.add("is-locked");
      var first = mobileMenu.querySelector("a");
      if (first) first.focus({ preventScroll: true });
    } else if (!lightboxOpen) {
      body.classList.remove("is-locked");
      if (mobileMenu.contains(doc.activeElement)) {
        hamburger.focus({ preventScroll: true });
      }
    }
  }
  hamburger.addEventListener("click", function () { setMenu(!menuOpen); });
  mobileMenu.addEventListener("click", function (e) {
    var a = e.target.closest("a");
    if (a) setMenu(false);
  });

  /* ---------- reveal on scroll ---------- */
  var revealEls = Array.prototype.slice.call(doc.querySelectorAll(".reveal"));
  if (reduced || !("IntersectionObserver" in window)) {
    revealEls.forEach(function (el) { el.classList.add("is-in"); });
  } else {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          revealObserver.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    revealEls.forEach(function (el) { revealObserver.observe(el); });
  }

  /* ---------- active nav link ---------- */
  var navLinks = Array.prototype.slice.call(doc.querySelectorAll(".nav a"));
  var sections = navLinks
    .map(function (a) { return doc.querySelector(a.getAttribute("href")); })
    .filter(Boolean);
  if ("IntersectionObserver" in window && sections.length) {
    var navObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        navLinks.forEach(function (a) {
          a.classList.toggle(
            "is-active",
            a.getAttribute("href") === "#" + entry.target.id
          );
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px", threshold: 0 });
    sections.forEach(function (s) { navObserver.observe(s); });
  }

  /* ---------- artists lightbox ---------- */
  var cards = Array.prototype.slice.call(doc.querySelectorAll(".artist-card"));
  var lightbox = doc.getElementById("lightbox");
  var lbImg = doc.getElementById("lb-img");
  var lbName = doc.getElementById("lb-name");
  var lbCount = doc.getElementById("lb-count");
  var lbClose = doc.getElementById("lb-close");
  var lbPrev = doc.getElementById("lb-prev");
  var lbNext = doc.getElementById("lb-next");
  var lightboxOpen = false;
  var current = 0;
  var swipeGuard = false;   // set after a swipe so its trailing click is ignored
  var lastFocused = null;

  var names = cards.map(function (c) {
    return c.getAttribute("data-name") || "";
  });
  var sources = cards.map(function (c) {
    var img = c.querySelector("img");
    return { src: img.getAttribute("src"), alt: img.getAttribute("alt") };
  });

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  function show(i) {
    current = (i + sources.length) % sources.length;
    lbImg.setAttribute("src", sources[current].src);
    lbImg.setAttribute("alt", sources[current].alt);
    lbName.textContent = names[current];
    lbCount.textContent = pad(current + 1) + " / " + pad(sources.length);
  }

  function openLightbox(i) {
    lastFocused = doc.activeElement;
    show(i);
    lightboxOpen = true;
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
    body.classList.add("is-locked");
    closeQuick();
    lbClose.focus({ preventScroll: true });
  }

  function closeLightbox() {
    lightboxOpen = false;
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    if (!menuOpen) body.classList.remove("is-locked");
    if (lastFocused && lastFocused.focus) lastFocused.focus({ preventScroll: true });
  }

  cards.forEach(function (card) {
    card.addEventListener("click", function () {
      openLightbox(parseInt(card.getAttribute("data-index"), 10) || 0);
    });
  });

  lbClose.addEventListener("click", closeLightbox);
  lbPrev.addEventListener("click", function () { show(current - 1); });
  lbNext.addEventListener("click", function () { show(current + 1); });
  lightbox.addEventListener("click", function (e) {
    if (e.target !== lightbox) return;
    // a swipe on the backdrop ends with a synthetic click here – do not close on it
    if (swipeGuard) { swipeGuard = false; return; }
    closeLightbox();
  });

  /* ---------- lightbox swipe (touch) ---------- */
  var SWIPE_MIN = 40;   // px of horizontal travel that counts as a swipe
  var swipeX = 0;
  var swipeY = 0;
  var swiping = false;
  var swipeGuardTimer = 0;

  function guardClick() {
    swipeGuard = true;
    clearTimeout(swipeGuardTimer);
    swipeGuardTimer = setTimeout(function () { swipeGuard = false; }, 450);
  }

  lightbox.addEventListener("touchstart", function (e) {
    if (!lightboxOpen || e.touches.length !== 1) { swiping = false; return; }
    swipeX = e.touches[0].clientX;
    swipeY = e.touches[0].clientY;
    swiping = true;
  }, { passive: true });

  lightbox.addEventListener("touchmove", function (e) {
    if (!swiping || e.touches.length !== 1) return;
    var dx = e.touches[0].clientX - swipeX;
    var dy = e.touches[0].clientY - swipeY;
    // clearly horizontal drag: keep it from being read as a tap or a vertical scroll
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 10 && e.cancelable) {
      e.preventDefault();
    }
  }, { passive: false });

  lightbox.addEventListener("touchend", function (e) {
    if (!swiping) return;
    swiping = false;
    var t = e.changedTouches && e.changedTouches[0];
    if (!t) return;
    var dx = t.clientX - swipeX;
    var dy = t.clientY - swipeY;
    if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) <= Math.abs(dy)) return;
    show(dx < 0 ? current + 1 : current - 1);
    guardClick();
  }, { passive: true });

  lightbox.addEventListener("touchcancel", function () { swiping = false; }, { passive: true });

  doc.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (lightboxOpen) closeLightbox();
      else if (menuOpen) setMenu(false);
      else if (quickOpen) closeQuick();
    }
    if (!lightboxOpen) return;
    if (e.key === "ArrowLeft") { show(current - 1); }
    if (e.key === "ArrowRight") { show(current + 1); }
    if (e.key === "Tab") {
      var focusables = [lbClose, lbPrev, lbNext];
      var idx = focusables.indexOf(doc.activeElement);
      e.preventDefault();
      var next = e.shiftKey ? idx - 1 : idx + 1;
      if (next < 0) next = focusables.length - 1;
      if (next >= focusables.length) next = 0;
      focusables[next].focus();
    }
  });

  /* ---------- FAQ accordion ---------- */
  var accItems = Array.prototype.slice.call(doc.querySelectorAll(".acc-item"));
  accItems.forEach(function (item) {
    var head = item.querySelector(".acc-head");
    var panel = item.querySelector(".acc-body");
    head.addEventListener("click", function () {
      var isOpen = item.classList.contains("is-open");
      accItems.forEach(function (other) {
        other.classList.remove("is-open");
        other.querySelector(".acc-head").setAttribute("aria-expanded", "false");
        other.querySelector(".acc-body").style.maxHeight = "0px";
      });
      if (!isOpen) {
        item.classList.add("is-open");
        head.setAttribute("aria-expanded", "true");
        panel.style.maxHeight = panel.scrollHeight + "px";
      }
    });
  });
  window.addEventListener("resize", function () {
    if (menuOpen && window.innerWidth > 900) setMenu(false);
    accItems.forEach(function (item) {
      if (item.classList.contains("is-open")) {
        var panel = item.querySelector(".acc-body");
        panel.style.maxHeight = panel.scrollHeight + "px";
      }
    });
  });

  /* ---------- floating quick bar ---------- */
  var quick = doc.getElementById("quick-bar");
  var quickToggle = doc.getElementById("quick-toggle");
  var quickOpen = false;

  function setQuick(open) {
    quickOpen = open;
    quick.classList.toggle("is-open", open);
    quickToggle.setAttribute("aria-expanded", open ? "true" : "false");
    quickToggle.setAttribute("aria-label", open ? "채널 바로가기 닫기" : "채널 바로가기 열기");
  }
  function closeQuick() {
    if (quickOpen) setQuick(false);
  }
  quickToggle.addEventListener("click", function () { setQuick(!quickOpen); });
  quick.addEventListener("click", function (e) {
    if (e.target.closest("a")) closeQuick();
  });
  doc.addEventListener("click", function (e) {
    if (!quickOpen) return;
    if (quick.contains(e.target) || quickToggle.contains(e.target)) return;
    setQuick(false);
  });
})();
