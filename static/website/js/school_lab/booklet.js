/* School Innovation Lab — highlights booklet (templates/website/partials/school_lab/_booklet.html)
 * Design: school/Booklet3D. A 3D book that opens from the centre: the cover splits into two doors,
 * the first spread unfolds from the spine, then the six sheets turn with spring physics.
 * Turn by clicking, dragging, the arrow keys, the dots, or wait (it turns on its own while on screen).
 * Uses window.Arka from site.js (reduced motion, dialogs). */
(function () {
  "use strict";

  function init() {
    var root = document.querySelector("[data-booklet]");
    if (!root) return;
    var reduce = Arka.reduceMotion;
    var PAGES = JSON.parse(root.getAttribute("data-pages"));
    var SPREADS = JSON.parse(root.getAttribute("data-spreads"));
    var LEAVES = (PAGES.length - 1) / 2; // 6 sheets

    var $ = function (s) { return root.querySelector(s); };
    var fs = $("[data-bk-fs]"), stage = $("[data-bk-stage]"), book = $("[data-bk-book]"), tilt = $("[data-bk-tilt]");
    var shadow = $("[data-bk-shadow]"), boards = $("[data-bk-boards]"), blockL = $('[data-bk-block="l"]'), blockR = $('[data-bk-block="r"]');
    var first = $("[data-bk-first]"), end = $("[data-bk-end]"), ribbon = $("[data-bk-ribbon]");
    var doorL = $('[data-bk-door="left"]'), doorR = $('[data-bk-door="right"]');
    var openBtn = $("[data-bk-open]"), hint = $("[data-bk-hint]");
    var btnPrev = $("[data-bk-prev]"), btnNext = $("[data-bk-next]"), btnZoom = $("[data-bk-zoom]"), btnClose = $("[data-bk-close]"), btnFull = $("[data-bk-full]");
    var label = $("[data-bk-label]"), dots = root.querySelectorAll("[data-bk-go]");
    var reader = document.querySelector('[data-modal="booklet-reader"]');
    var readerImg = reader && reader.querySelector("[data-bk-reader-img]");

    var S = {
      opened: false, flipped: 0, from: 0, awake: false, fanning: false, hinted: false,
      userHold: false, hovering: false, peek: null, dragLeaf: -1, zoom: null, onScreen: false, full: false,
    };
    var dim = { spreadW: 600, pageW: 300, pageH: 169 };
    var dragAngle = 0;

    /* ---------------- leaves: one spring each (stiffness 58, damping 15) ---------------- */
    var leaves = Array.prototype.map.call(root.querySelectorAll("[data-leaf]"), function (el, i) {
      return {
        el: el, i: i, r: -90, v: 0, target: -90, goal: -90, timer: 0,
        fShade: el.querySelector(".bk-shade-f"), bShade: el.querySelector(".bk-shade-b"), gloss: el.querySelector(".bk-gloss"),
      };
    });
    var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
    var lin = function (x, x0, x1, y0, y1) { var t = clamp((x - x0) / (x1 - x0), 0, 1); return y0 + (y1 - y0) * t; };
    function paintLeaf(L) {
      var r = L.r;
      var zR = (LEAVES - L.i) * 0.8 + 1, zL = (L.i + 1) * 0.8 + 1;
      var t = clamp(-r / 180, 0, 1);
      var z = zR + (zL - zR) * t + Math.sin(t * Math.PI) * 46;
      L.el.style.transform = "translateZ(" + z.toFixed(2) + "px) rotateY(" + r.toFixed(2) + "deg)";
      L.fShade.style.opacity = lin(r, 0, -90, 0, 0.55).toFixed(3);
      L.bShade.style.opacity = lin(r, -90, -180, 0.55, 0).toFixed(3);
      L.gloss.style.opacity = (r > -55 ? lin(r, -8, -55, 0, 0.5) : lin(r, -55, -100, 0.5, 0)).toFixed(3);
      L.gloss.style.left = lin(r, 0, -100, -60, 120).toFixed(1) + "%";
    }
    var raf = 0, last = 0;
    function loop(now) {
      raf = 0;
      var dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60);
      last = now;
      var moving = false;
      leaves.forEach(function (L) {
        if (reduce) { L.r = L.target; L.v = 0; }
        else {
          var steps = Math.ceil(dt / (1 / 120)), h = dt / steps;
          for (var k = 0; k < steps; k++) {
            var a = -58 * (L.r - L.target) - 15 * L.v;
            L.v += a * h;
            L.r += L.v * h;
          }
          if (Math.abs(L.v) < 0.02 && Math.abs(L.r - L.target) < 0.02) { L.r = L.target; L.v = 0; }
          else moving = true;
        }
        paintLeaf(L);
      });
      // cursor tilt follows with a spring-ish lerp
      tiltCur.x += (tiltGoal.x - tiltCur.x) * 0.1;
      tiltCur.y += (tiltGoal.y - tiltCur.y) * 0.1;
      if (Math.abs(tiltGoal.x - tiltCur.x) > 0.01 || Math.abs(tiltGoal.y - tiltCur.y) > 0.01) moving = true;
      else { tiltCur.x = tiltGoal.x; tiltCur.y = tiltGoal.y; }
      tilt.style.transform = "rotateX(" + tiltCur.x.toFixed(2) + "deg) rotateY(" + tiltCur.y.toFixed(2) + "deg)";
      if (moving) raf = requestAnimationFrame(loop);
      else last = 0;
    }
    function kick() { if (!raf) raf = requestAnimationFrame(loop); }
    function aim(L, target, delay) {
      if (target === L.goal) return;
      L.goal = target;
      clearTimeout(L.timer);
      if (delay > 0 && !reduce) L.timer = setTimeout(function () { L.target = target; kick(); }, delay);
      else { L.target = target; kick(); }
    }
    var tiltCur = { x: 0, y: 0 }, tiltGoal = { x: 0, y: 0 };

    /* ---------------- sizes: fit the width AND the screen height ---------------- */
    function measure() {
      var w = stage.clientWidth, h = window.innerHeight;
      var maxByHeight = ((h - (S.full ? 160 : 330)) * 16) / 9 * 2;
      var spreadW = Math.max(300, Math.min(w - 8, S.full ? 1600 : 1120, maxByHeight));
      dim = { spreadW: spreadW, pageW: spreadW / 2, pageH: (spreadW / 2) * 9 / 16 };
    }

    function setFlipped(v) {
      var f = clamp(typeof v === "function" ? v(S.flipped) : v, 0, LEAVES);
      S.from = S.flipped;
      S.flipped = f;
    }

    /* ---------------- render the whole state ---------------- */
    var px = function (v) { return v + "px"; };
    function render() {
      var W = dim.spreadW, P = dim.pageW, H = dim.pageH, o = S.opened;
      stage.style.height = px(H + 90);
      book.style.width = px(W); book.style.height = px(H); book.style.marginLeft = px(-W / 2);
      book.classList.toggle("is-awake", S.awake);
      book.classList.toggle("is-fanning", S.fanning);
      book.classList.toggle("is-peek", !!S.peek);
      book.classList.toggle("is-drag", S.dragLeaf >= 0);
      shadow.classList.toggle("is-awake", S.awake);
      shadow.style.top = px(H + 46);
      shadow.style.width = px((o ? W : P) * 0.95);

      boards.style.top = "-6px"; boards.style.height = px(H + 12); boards.style.transform = "translateZ(-2px)";
      boards.style.left = px(o ? -8 : P / 2); boards.style.width = px(o ? W + 16 : P);
      blockL.style.top = "0px"; blockL.style.height = px(H + 3); blockL.style.left = px(o ? -4 : P); blockL.style.width = px(o ? P + 4 : 0);
      blockR.style.top = "0px"; blockR.style.height = px(H + 3); blockR.style.left = px(P); blockR.style.width = px(o ? P + 4 : 0);
      first.style.width = px(P); first.style.height = px(H);
      first.style.transform = "translateZ(0.5px) rotateY(" + (o ? 0 : 90) + "deg)";
      end.style.left = px(P); end.style.width = px(P); end.style.height = px(H);
      end.style.transform = "translateZ(0.5px) rotateY(" + (o ? 0 : -90) + "deg)";
      leaves.forEach(function (L) { L.el.style.left = px(P); L.el.style.width = px(P); L.el.style.height = px(H); });
      ribbon.style.left = px(P - 7); ribbon.style.top = px(H - 6); ribbon.style.transform = "translateZ(20px)";
      ribbon.style.height = o ? "54px" : "0px";
      [doorL, doorR].forEach(function (d, k) {
        var left = k === 0;
        d.style.left = px(left ? P / 2 : P); d.style.width = px(P / 2); d.style.height = px(H);
        d.style.transform = "translateZ(" + (o ? 40 : 30) + "px) rotateY(" + (o ? (left ? -115 : 115) : 0) + "deg)";
        d.style.opacity = o ? "0" : "1";
        d.style.transitionDelay = "0s, " + (o ? "0.55s" : "0s");
        d.style.pointerEvents = o ? "none" : "auto";
      });

      // leaf targets (riffle in order on multi-page jumps; fan open right after opening)
      var delays = [];
      for (var i = 0; i < LEAVES; i++) delays[i] = 0;
      if (S.flipped > S.from) for (i = S.from; i < S.flipped; i++) delays[i] = (i - S.from) * 90;
      else for (i = S.flipped; i < S.from; i++) delays[i] = (S.from - 1 - i) * 90;
      leaves.forEach(function (L, i) {
        if (S.dragLeaf === i) return; // follows the pointer
        var t = i < S.flipped ? -180 : 0;
        if (S.dragLeaf < 0 && S.peek === "next" && i === S.flipped) t = -16;
        if (S.dragLeaf < 0 && S.peek === "prev" && i === S.flipped - 1) t = -164;
        if (S.fanning) t = -(18 + ((i + 0.5) / LEAVES) * 144);
        if (!o) t = -90;
        aim(L, t, S.fanning ? i * 70 : delays[i]);
      });

      openBtn.hidden = !(!o && S.awake);
      hint.hidden = !(S.hinted && o && S.flipped === 0 && S.dragLeaf < 0);
      hint.style.right = "calc(50% - " + P + "px + 14px)";

      btnPrev.disabled = !o;
      btnZoom.disabled = !o;
      btnClose.disabled = !o;
      btnNext.disabled = S.flipped === LEAVES;
      dots.forEach(function (d, i) { d.classList.toggle("is-active", o && S.flipped === i); });
      label.textContent = o ? SPREADS[S.flipped] : "Cover";
      scheduleAuto();
    }

    /* ---------------- autoplay: turns pages while on screen, loops ---------------- */
    var autoT = 0;
    function scheduleAuto() {
      clearTimeout(autoT);
      if (!S.opened || S.fanning || !S.onScreen || S.userHold || S.hovering || S.zoom !== null || S.dragLeaf >= 0 || reduce) return;
      autoT = setTimeout(function () {
        setFlipped(function (f) { return f >= LEAVES ? 0 : f + 1; });
        render();
      }, S.flipped >= LEAVES ? 3200 : 3600);
    }

    /* ---------------- navigation ---------------- */
    function go(n) { S.userHold = true; S.opened = true; setFlipped(n); render(); }
    function next() {
      S.userHold = true;
      if (!S.opened) S.opened = true;
      else setFlipped(function (f) { return Math.min(LEAVES, f + 1); });
      render();
    }
    function prev() {
      S.userHold = true;
      if (S.opened && S.flipped === 0) S.opened = false;
      else setFlipped(function (f) { return Math.max(0, f - 1); });
      render();
    }
    function closeBook() {
      var wait = S.flipped > 0 ? 700 : 0;
      setFlipped(0);
      render();
      setTimeout(function () { S.opened = false; render(); }, wait);
    }

    /* ---------------- reader (zoom one page) ---------------- */
    function showReader(i) {
      if (!reader) return;
      S.zoom = clamp(i, 0, PAGES.length - 1);
      readerImg.src = PAGES[S.zoom];
      readerImg.alt = "Booklet page " + (PAGES[S.zoom].match(/page_(\d+)/) || [0, ""])[1].replace(/^0/, "");
      reader.querySelector('[data-bk-reader="-1"]').hidden = S.zoom === 0;
      reader.querySelector('[data-bk-reader="1"]').hidden = S.zoom === PAGES.length - 1;
    }
    function openReader(i) {
      showReader(i);
      if (reader.hidden) Arka.openModal("booklet-reader");
      render();
    }
    if (reader) {
      reader.addEventListener("click", function (e) {
        var b = e.target.closest("[data-bk-reader]");
        if (b) showReader(S.zoom + Number(b.getAttribute("data-bk-reader")));
      });
      reader.addEventListener("ak:close", function () { S.zoom = null; render(); });
    }

    /* ---------------- pointer: click / drag a page, peek near the edges ---------------- */
    var drag = null;
    var centreX = function () { var r = stage.getBoundingClientRect(); return r.left + r.width / 2; };
    book.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      if (!S.opened) { S.opened = true; render(); return; }
      var right = e.clientX > centreX();
      if (right && S.flipped < LEAVES) drag = { x: e.clientX, leaf: S.flipped, dir: 1, moved: false };
      else if (!right && S.flipped > 0) drag = { x: e.clientX, leaf: S.flipped - 1, dir: -1, moved: false };
      else return;
      S.userHold = true;
      try { book.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });
    book.addEventListener("pointermove", function (e) {
      var d = drag;
      if (!d) {
        if (!S.opened) return;
        var rel = (e.clientX - centreX()) / dim.pageW;
        var pk = rel > 0.7 && rel < 1.05 && S.flipped < LEAVES ? "next" : rel < -0.7 && rel > -1.05 && S.flipped > 0 ? "prev" : null;
        if (pk !== S.peek) { S.peek = pk; render(); }
        return;
      }
      var dx = e.clientX - d.x;
      if (!d.moved && Math.abs(dx) > 6) {
        d.moved = true;
        S.peek = null;
        dragAngle = d.dir === 1 ? 0 : -180;
        S.dragLeaf = d.leaf;
        leaves[d.leaf].goal = null;
        render();
      }
      if (d.moved) {
        var k = (dx / dim.spreadW) * 180 * 1.15;
        dragAngle = clamp(d.dir === 1 ? k : -180 + k, -180, 0);
        leaves[d.leaf].target = dragAngle;
        kick();
      }
    });
    var up = function () {
      var d = drag;
      drag = null;
      if (!d) return;
      if (!d.moved) { if (d.dir === 1) next(); else prev(); return; }
      if (d.dir === 1 && dragAngle < -55) setFlipped(function (f) { return f + 1; });
      else if (d.dir === -1 && dragAngle > -125) setFlipped(function (f) { return f - 1; });
      else S.from = S.flipped;
      S.dragLeaf = -1;
      render();
    };
    book.addEventListener("pointerup", up);
    book.addEventListener("pointercancel", up);

    // the end page's "Read up close" must not start a page drag
    root.querySelectorAll("[data-bk-inspect]").forEach(function (b) {
      b.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
      b.addEventListener("click", function (e) { e.stopPropagation(); openReader(Number(b.getAttribute("data-bk-inspect"))); });
    });

    /* cursor tilt + hover pause */
    stage.addEventListener("mousemove", function (e) {
      if (reduce || drag) return;
      var r = stage.getBoundingClientRect();
      tiltGoal.y = ((e.clientX - r.left) / r.width - 0.5) * 6;
      tiltGoal.x = -((e.clientY - r.top) / r.height - 0.5) * 5;
      kick();
    });
    stage.addEventListener("mouseenter", function () { S.hovering = true; render(); });
    stage.addEventListener("mouseleave", function () {
      S.hovering = false; tiltGoal.x = 0; tiltGoal.y = 0; S.peek = null; kick(); render();
    });

    /* controls */
    openBtn.addEventListener("click", function () { S.opened = true; render(); });
    btnPrev.addEventListener("click", prev);
    btnNext.addEventListener("click", next);
    btnClose.addEventListener("click", closeBook);
    btnZoom.addEventListener("click", function () {
      var leftIdx = S.flipped * 2, rightIdx = S.flipped * 2 + 1 < PAGES.length ? S.flipped * 2 + 1 : null;
      openReader(rightIdx !== null ? rightIdx : leftIdx);
    });
    dots.forEach(function (d) { d.addEventListener("click", function () { go(Number(d.getAttribute("data-bk-go"))); }); });

    /* keyboard: arrows turn pages while the book is on screen; in the reader they change page */
    window.addEventListener("keydown", function (e) {
      if (S.zoom !== null) {
        if (e.key === "ArrowRight") showReader(S.zoom + 1);
        if (e.key === "ArrowLeft") showReader(S.zoom - 1);
        return;
      }
      if (!S.onScreen || /input|textarea|select/i.test((e.target && e.target.tagName) || "")) return;
      if (document.documentElement.classList.contains("ak-locked")) return;
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
    });

    /* fullscreen */
    var onFull = btnFull.querySelector("[data-bk-full-on]"), offFull = btnFull.querySelector("[data-bk-full-off]");
    btnFull.addEventListener("click", function () {
      if (!document.fullscreenElement) { if (fs.requestFullscreen) fs.requestFullscreen().catch(function () {}); }
      else document.exitFullscreen().catch(function () {});
    });
    document.addEventListener("fullscreenchange", function () {
      S.full = document.fullscreenElement === fs;
      fs.classList.toggle("is-full", S.full);
      onFull.hidden = S.full; offFull.hidden = !S.full;
      measure(); render();
    });

    /* resize */
    var onResize = function () { measure(); render(); };
    if ("ResizeObserver" in window) new ResizeObserver(onResize).observe(stage);
    window.addEventListener("resize", onResize);

    /* intro: rise off the desk, open from the centre, fan the pages, then show the drag hint */
    var started = false;
    var intro = function () {
      if (started) return;
      started = true;
      if (reduce) { S.awake = true; S.opened = true; render(); setTimeout(function () { S.hinted = true; render(); }, 4200); return; }
      setTimeout(function () { S.awake = true; render(); }, 100);
      setTimeout(function () { S.opened = true; render(); }, 1000);
      setTimeout(function () { S.fanning = true; render(); }, 1500);
      setTimeout(function () { S.fanning = false; render(); }, 3300);
      setTimeout(function () { S.hinted = true; render(); }, 4200);
    };
    if ("IntersectionObserver" in window) {
      var io1 = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { intro(); io1.disconnect(); } }, { threshold: 0.45 });
      io1.observe(root);
      new IntersectionObserver(function (en) { S.onScreen = en[0].isIntersecting; render(); }, { threshold: 0.3 }).observe(root);
    } else { S.onScreen = true; intro(); }

    measure();
    leaves.forEach(paintLeaf);
    render();
  }

  Arka.onReady(init);
})();
