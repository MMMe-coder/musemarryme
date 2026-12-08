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
    body.classList.toggle("menu-open", open);
    if (open) {
      closeQuick();
      body.classList.add("is-locked");
      mobileMenu.scrollTop = 0;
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
      if (stageOpen) closeStage();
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
      if (stageOpen) closeStage();
      else if (lightboxOpen) closeLightbox();
      else if (menuOpen) setMenu(false);
      else if (quickOpen) closeQuick();
    }
    if (stageOpen) {
      var onVideo = e.target === smVideo;
      if (!onVideo && e.key === "ArrowLeft") { stageShow(stageIndex - 1, true); }
      if (!onVideo && e.key === "ArrowRight") { stageShow(stageIndex + 1, true); }
      if (e.key === "Tab") {
        var smFocus = [smClose, smPrev, smNext, smVideo];
        var smIdx = smFocus.indexOf(doc.activeElement);
        e.preventDefault();
        var smNextEl = e.shiftKey ? smIdx - 1 : smIdx + 1;
        if (smNextEl < 0) smNextEl = smFocus.length - 1;
        if (smNextEl >= smFocus.length) smNextEl = 0;
        smFocus[smNextEl].focus();
      }
      return;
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

  /* ---------- review shot (후기 캡처) lightbox ---------- */
  var shotModal = doc.getElementById("shot-modal");
  var shotTriggers = Array.prototype.slice.call(doc.querySelectorAll("[data-shot-src]"));
  if (shotModal && shotTriggers.length) {
    var shotImg = doc.getElementById("shot-img");
    var shotCap = doc.getElementById("shot-cap");
    var shotCapDefault = shotCap ? shotCap.textContent : "";
    var shotClose = doc.getElementById("shot-close");
    var shotOpen = false;
    var shotReturn = null;

    function openShot(btn) {
      shotReturn = btn;
      shotImg.setAttribute("src", btn.getAttribute("data-shot-src"));
      shotImg.setAttribute("alt", btn.getAttribute("data-shot-alt") || "");
      if (shotCap) {
        shotCap.textContent = btn.getAttribute("data-shot-cap") || shotCapDefault;
      }
      shotOpen = true;
      shotModal.classList.add("is-open");
      shotModal.setAttribute("aria-hidden", "false");
      body.classList.add("is-locked");
      closeQuick();
      shotClose.focus({ preventScroll: true });
    }

    function closeShot() {
      if (!shotOpen) return;
      shotOpen = false;
      shotModal.classList.remove("is-open");
      shotModal.setAttribute("aria-hidden", "true");
      if (!menuOpen && !lightboxOpen) body.classList.remove("is-locked");
      if (shotReturn && shotReturn.focus) shotReturn.focus({ preventScroll: true });
      shotReturn = null;
    }

    shotTriggers.forEach(function (btn) {
      btn.addEventListener("click", function () { openShot(btn); });
    });
    shotClose.addEventListener("click", closeShot);
    shotModal.addEventListener("click", function (e) {
      if (e.target === shotModal) closeShot();
    });
    doc.addEventListener("keydown", function (e) {
      if (!shotOpen) return;
      if (e.key === "Escape") { e.preventDefault(); closeShot(); }
      else if (e.key === "Tab") { e.preventDefault(); shotClose.focus({ preventScroll: true }); }
    });
  }

  /* ---------- stage clip: rail + player ---------- */
  var stageCards = Array.prototype.slice.call(doc.querySelectorAll(".stage-card"));
  var stageModal = doc.getElementById("stage-modal");
  var smVideo = doc.getElementById("sm-video");
  var smNo = doc.getElementById("sm-no");
  var smTitle = doc.getElementById("sm-title");
  var smLine = doc.getElementById("sm-line");
  var smCount = doc.getElementById("sm-count");
  var smClose = doc.getElementById("sm-close");
  var smPrev = doc.getElementById("sm-prev");
  var smNext = doc.getElementById("sm-next");
  var smPlayer = doc.getElementById("sm-player");
  var stageOpen = false;
  var stageIndex = 0;
  var stageLastFocused = null;
  var stageSwipeGuard = false;
  var stageSwipeTimer = 0;

  var stageData = stageCards.map(function (card) {
    var img = card.querySelector("img");
    return {
      src: card.getAttribute("data-video"),
      poster: img ? img.getAttribute("src") : "",
      title: card.getAttribute("data-title") || "",
      line: card.getAttribute("data-line") || ""
    };
  });

  function stageLabel(i) { return "STAGE " + pad(i + 1); }

  function stageShow(i, play) {
    if (!stageData.length) return;
    stageIndex = (i + stageData.length) % stageData.length;
    var d = stageData[stageIndex];
    smVideo.pause();
    if (d.poster) smVideo.setAttribute("poster", d.poster);
    smVideo.setAttribute("src", d.src);
    smVideo.load();
    smNo.textContent = stageLabel(stageIndex);
    smTitle.textContent = d.title;
    smLine.textContent = d.line;
    smCount.textContent = pad(stageIndex + 1) + " / " + pad(stageData.length);
    if (play) {
      var attempt = smVideo.play();
      if (attempt && attempt.catch) attempt.catch(function () { /* autoplay refused: user presses play */ });
    }
  }

  function stopStageVideo() {
    smVideo.pause();
    smVideo.removeAttribute("src");
    smVideo.removeAttribute("poster");
    try { smVideo.load(); } catch (err) { /* older browsers */ }
  }

  function openStage(i) {
    if (lightboxOpen) closeLightbox();
    stageLastFocused = doc.activeElement;
    stageOpen = true;
    stageModal.classList.add("is-open");
    stageModal.setAttribute("aria-hidden", "false");
    if (menuOpen) setMenu(false);
    body.classList.add("is-locked");
    closeQuick();
    stageShow(i, true);
    smClose.focus({ preventScroll: true });
  }

  function closeStage() {
    if (!stageOpen) return;
    stageOpen = false;
    stopStageVideo();
    stageModal.classList.remove("is-open");
    stageModal.setAttribute("aria-hidden", "true");
    if (!menuOpen && !lightboxOpen) body.classList.remove("is-locked");
    if (stageLastFocused && stageLastFocused.focus) stageLastFocused.focus({ preventScroll: true });
  }

  stageCards.forEach(function (card) {
    card.addEventListener("click", function () {
      openStage(parseInt(card.getAttribute("data-index"), 10) || 0);
    });
  });

  smClose.addEventListener("click", closeStage);
  smPrev.addEventListener("click", function () { stageShow(stageIndex - 1, true); });
  smNext.addEventListener("click", function () { stageShow(stageIndex + 1, true); });
  stageModal.addEventListener("click", function (e) {
    if (e.target !== stageModal) return;
    if (stageSwipeGuard) { stageSwipeGuard = false; return; }
    closeStage();
  });

  /* 서로 다른 영상이 동시에 재생되지 않도록: 모달을 닫거나 다른 영상으로 넘기면 이전 영상은 정지 */
  doc.addEventListener("visibilitychange", function () {
    if (doc.hidden && stageOpen) smVideo.pause();
  });

  /* ---------- stage modal swipe (영상 컨트롤 영역은 건드리지 않음) ---------- */
  var sSwipeX = 0;
  var sSwipeY = 0;
  var sSwiping = false;

  function stageGuardClick() {
    stageSwipeGuard = true;
    clearTimeout(stageSwipeTimer);
    stageSwipeTimer = setTimeout(function () { stageSwipeGuard = false; }, 450);
  }

  stageModal.addEventListener("touchstart", function (e) {
    if (!stageOpen || e.touches.length !== 1) { sSwiping = false; return; }
    if (e.target.closest && e.target.closest(".sm-player")) { sSwiping = false; return; }
    sSwipeX = e.touches[0].clientX;
    sSwipeY = e.touches[0].clientY;
    sSwiping = true;
  }, { passive: true });

  stageModal.addEventListener("touchmove", function (e) {
    if (!sSwiping || e.touches.length !== 1) return;
    var dx = e.touches[0].clientX - sSwipeX;
    var dy = e.touches[0].clientY - sSwipeY;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 10 && e.cancelable) {
      e.preventDefault();
    }
  }, { passive: false });

  stageModal.addEventListener("touchend", function (e) {
    if (!sSwiping) return;
    sSwiping = false;
    var t = e.changedTouches && e.changedTouches[0];
    if (!t) return;
    var dx = t.clientX - sSwipeX;
    var dy = t.clientY - sSwipeY;
    if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) <= Math.abs(dy)) return;
    stageShow(dx < 0 ? stageIndex + 1 : stageIndex - 1, true);
    stageGuardClick();
  }, { passive: true });

  stageModal.addEventListener("touchcancel", function () { sSwiping = false; }, { passive: true });

  /* ---------- stage rail arrows ---------- */
  var stageRail = doc.getElementById("stage-rail");
  var stagePrev = doc.getElementById("stage-prev");
  var stageNext = doc.getElementById("stage-next");

  function railStep() {
    if (!stageCards.length) return 300;
    var a = stageCards[0].getBoundingClientRect();
    var b = stageCards[1] ? stageCards[1].getBoundingClientRect() : null;
    return (b ? b.left - a.left : a.width) || a.width;
  }

  function updateRailArrows() {
    var max = stageRail.scrollWidth - stageRail.clientWidth;
    if (stagePrev) stagePrev.disabled = stageRail.scrollLeft <= 2;
    if (stageNext) stageNext.disabled = stageRail.scrollLeft >= max - 2;
  }

  if (stageRail) {
    if (stagePrev) stagePrev.addEventListener("click", function () {
      stageRail.scrollBy({ left: -railStep(), behavior: reduced ? "auto" : "smooth" });
    });
    if (stageNext) stageNext.addEventListener("click", function () {
      stageRail.scrollBy({ left: railStep(), behavior: reduced ? "auto" : "smooth" });
    });
    stageRail.addEventListener("scroll", updateRailArrows, { passive: true });
    window.addEventListener("resize", updateRailArrows);
    updateRailArrows();
  }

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

/* ==========================================================================
   OPENING BENEFIT MODAL — 브랜드 론칭 기념 팝업 (하루 1회)
   ========================================================================== */
(function () {
  "use strict";

  var doc = document;
  var body = doc.body;
  var modal = doc.getElementById("launch-modal");
  if (!modal) return;

  var panel = modal.querySelector(".launch-panel");
  var closeBtn = doc.getElementById("launch-close");
  var todayBtn = doc.getElementById("launch-today");
  var cta = doc.getElementById("launch-cta");
  var STORE_KEY = "mmOpeningBenefitDate";
  var DELAY = 700;
  var isOpen = false;
  var lastFocused = null;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function todayKey() {
    var d = new Date();
    var m = d.getMonth() + 1;
    var day = d.getDate();
    return d.getFullYear() + "-" + (m < 10 ? "0" + m : m) + "-" + (day < 10 ? "0" + day : day);
  }

  function seenToday() {
    try { return window.localStorage.getItem(STORE_KEY) === todayKey(); }
    catch (err) { return false; }
  }

  function markToday() {
    try { window.localStorage.setItem(STORE_KEY, todayKey()); }
    catch (err) { /* 저장할 수 없는 브라우저는 매번 노출 */ }
  }

  function setOpen(next) {
    if (next === isOpen) return;
    isOpen = next;
    if (isOpen) {
      lastFocused = doc.activeElement;
      modal.classList.add("is-open");
      modal.setAttribute("aria-hidden", "false");
      body.classList.add("launch-open");
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    } else {
      modal.classList.remove("is-open");
      modal.setAttribute("aria-hidden", "true");
      body.classList.remove("launch-open");
      if (lastFocused && lastFocused.focus) lastFocused.focus({ preventScroll: true });
    }
  }

  function close() { setOpen(false); }

  /* 배경 클릭 닫기 */
  modal.addEventListener("click", function (e) {
    if (panel && panel.contains(e.target)) return;
    close();
  });
  if (closeBtn) closeBtn.addEventListener("click", close);

  if (todayBtn) {
    todayBtn.addEventListener("click", function () {
      markToday();
      close();
    });
  }

  /* CTA — 팝업을 닫고 상담 섹션으로 이동 */
  if (cta) {
    cta.addEventListener("click", function (e) {
      var target = doc.getElementById("contact");
      if (!target) return;
      e.preventDefault();
      close();
      window.setTimeout(function () {
        target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
        if (window.history && window.history.replaceState) {
          window.history.replaceState(null, "", "#contact");
        }
      }, 80);
    });
  }

  doc.addEventListener("keydown", function (e) {
    if (!isOpen) return;
    if (e.key === "Escape" || e.key === "Esc") {
      e.preventDefault();
      close();
      return;
    }
    if (e.key !== "Tab" || !panel) return;
    var nodes = panel.querySelectorAll('a[href], button:not([disabled])');
    if (!nodes.length) return;
    var list = Array.prototype.slice.call(nodes);
    var first = list[0];
    var last = list[list.length - 1];
    if (e.shiftKey && (doc.activeElement === first || !panel.contains(doc.activeElement))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && doc.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });

  if (!seenToday()) {
    window.setTimeout(function () { setOpen(true); }, DELAY);
  }
})();
