/* /school-innovation-lab/ page script — see templates/website/school_innovation_lab.html
 * Design: app/school-innovation-lab/page.tsx + school/SnapScroll, PortalScreens3D,
 * StudentDashboardShowcase, SchoolCertificate. (The booklet lives in booklet.js,
 * the enquiry dialog in enquiry.js.) Uses window.Arka from site.js. */
(function () {
  "use strict";

  var reduce = false;

  function onView(el, opts, fn) {
    if (!("IntersectionObserver" in window)) { fn(true); return null; }
    var io = new IntersectionObserver(function (en) { fn(en[0].isIntersecting, io); }, opts);
    io.observe(el);
    return io;
  }

  /* ---------------- every section snaps into one frame (SnapScroll) ----------------
     CSS scroll-snap and Lenis' smooth wheel fight each other, so this page uses native scrolling. */
  function initSnap() {
    if (Arka.lenis) {
      try { Arka.lenis.destroy(); } catch (e) { /* ignore */ }
    }
    document.documentElement.classList.add("snap-y", "snap-proximity", "lg:snap-mandatory", "scroll-pt-20");
  }

  /* ---------------- hero: portal screens in 3D ---------------- */
  var POS = [
    { left: "0%", top: "26%", z: 60, b: 1, r: 0 },
    { left: "8%", top: "13%", z: -50, b: 0.78, r: 1.5 },
    { left: "16%", top: "0%", z: -140, b: 0.6, r: 3 },
  ];
  function initPortal() {
    var root = document.querySelector("[data-portal]");
    if (!root) return;
    var tilt = root.querySelector("[data-portal-tilt]");
    var chips = root.querySelector("[data-portal-chips]");
    var screens = root.querySelectorAll("[data-portal-screen]");
    var n = screens.length, front = 0, hover = false, timer = 0;

    var layout = function () {
      screens.forEach(function (s, i) {
        var depth = (i - front + n) % n;
        var p = POS[depth];
        s.setAttribute("data-depth", String(depth));
        s.style.left = p.left;
        s.style.top = p.top;
        s.style.zIndex = String(10 - depth);
        s.style.transform = "translateZ(" + p.z + "px) rotateZ(" + p.r + "deg)";
        s.style.filter = "brightness(" + p.b + ")";
      });
    };
    var schedule = function () {
      clearInterval(timer);
      if (hover || reduce) return;
      timer = setInterval(function () { front = (front + 1) % n; layout(); }, 4200);
    };
    screens.forEach(function (s, i) { s.addEventListener("click", function () { front = i; layout(); }); });
    layout();
    schedule();

    // tilt toward the cursor (springy follow)
    var mx = 0, my = 0, tx = 0, ty = 0, raf = 0;
    var tick = function () {
      raf = 0;
      mx += (tx - mx) * 0.08;
      my += (ty - my) * 0.08;
      if (Math.abs(tx - mx) < 0.001 && Math.abs(ty - my) < 0.001) { mx = tx; my = ty; }
      tilt.style.transform = "rotateY(" + (-14 + mx * 12) + "deg) rotateX(" + (8 - my * 8) + "deg)";
      chips.style.transform = "translate(" + mx * 18 + "px," + my * 14 + "px)";
      if (mx !== tx || my !== ty) raf = requestAnimationFrame(tick);
    };
    var kick = function () { if (!raf) raf = requestAnimationFrame(tick); };
    root.addEventListener("mousemove", function (e) {
      if (reduce) return;
      var r = root.getBoundingClientRect();
      tx = (e.clientX - r.left) / r.width - 0.5;
      ty = (e.clientY - r.top) / r.height - 0.5;
      kick();
    });
    root.addEventListener("mouseenter", function () { hover = true; schedule(); });
    root.addEventListener("mouseleave", function () { hover = false; tx = 0; ty = 0; kick(); schedule(); });
  }

  /* ---------------- student dashboard ---------------- */
  function initDashboard() {
    var sec = document.querySelector("[data-dash]");
    if (!sec) return;
    var tabs = sec.querySelectorAll("[data-dash-tab]");
    var pill = sec.querySelector("[data-dash-pill]");
    var shots = sec.querySelectorAll("[data-dash-shot]");
    var enlarge = sec.querySelector("[data-dash-enlarge]");
    var nodes = sec.querySelectorAll("[data-journey]");
    var progress = sec.querySelector("[data-dash-progress]");
    var count = sec.querySelector("[data-count]");
    var active = 0, hold = false, inView = false, swapT = 0, stepT = 0, step = 0;
    var labels = Array.prototype.map.call(tabs, function (t) { return t.textContent.trim(); });

    var placePill = function () {
      var t = tabs[active];
      pill.style.left = t.offsetLeft + "px";
      pill.style.width = t.offsetWidth + "px";
    };
    var show = function (i) {
      if (i === active) return;
      var old = shots[active], nu = shots[i];
      old.classList.remove("is-active");
      old.classList.add("is-out");
      nu.classList.add("no-anim");
      nu.classList.remove("is-out");
      void nu.offsetWidth;
      nu.classList.remove("no-anim");
      nu.classList.add("is-active");
      setTimeout(function () { if (!old.classList.contains("is-active")) { old.classList.add("no-anim"); old.classList.remove("is-out"); void old.offsetWidth; old.classList.remove("no-anim"); } }, 950);
      active = i;
      tabs.forEach(function (t, k) { t.setAttribute("aria-pressed", String(k === i)); });
      enlarge.setAttribute("aria-label", "Enlarge " + labels[i]);
      placePill();
    };
    tabs.forEach(function (t, i) { t.addEventListener("click", function () { hold = true; show(i); schedule(); }); });
    window.addEventListener("resize", placePill);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(placePill);
    placePill();

    var schedule = function () {
      clearInterval(swapT);
      if (!inView || hold || reduce) return;
      swapT = setInterval(function () { show((active + 1) % shots.length); }, 4500);
    };

    // 8-step journey lighting up step by step while on screen
    var renderSteps = function () {
      var lit = Math.min(step, nodes.length);
      nodes.forEach(function (nd, i) {
        nd.classList.toggle("is-on", i < lit);
        var now = i === lit - 1;
        if (now && !nd.classList.contains("is-now")) { nd.classList.add("is-now"); }
        else if (!now) nd.classList.remove("is-now");
      });
      progress.style.width = (Math.max(0, lit - 1) / (nodes.length - 1)) * 88 + "%";
    };
    var runSteps = function () {
      clearInterval(stepT);
      if (!inView) return;
      if (reduce) { step = nodes.length; renderSteps(); return; }
      stepT = setInterval(function () { step = (step + 1) % (nodes.length + 2); renderSteps(); }, 900);
    };

    // farms-advised counter
    var counted = false;
    var countUp = function () {
      if (counted || !count) return;
      counted = true;
      var to = Number(count.getAttribute("data-count"));
      if (reduce) { count.textContent = String(to); return; }
      var t0 = performance.now();
      var f = function (t) {
        var p = Math.min(1, (t - t0) / 1400);
        var eased = 1 - Math.pow(1 - p, 4);
        count.textContent = String(Math.round(to * eased));
        if (p < 1) requestAnimationFrame(f);
      };
      count.textContent = "0";
      requestAnimationFrame(f);
    };

    if (!("IntersectionObserver" in window)) { sec.classList.add("is-in"); inView = true; schedule(); runSteps(); return; }
    // entrance (once)
    onView(sec, { threshold: 0.3 }, function (vis, io) {
      if (!vis) return;
      sec.classList.add("is-in");
      countUp();
      if (io) io.disconnect();
    });
    // autoplay only while on screen
    onView(sec, { threshold: 0.35 }, function (vis) {
      inView = vis;
      schedule();
      runSteps();
    });

    // enlarge dialog
    enlarge.addEventListener("click", function () {
      document.querySelectorAll("[data-dash-zoom]").forEach(function (im) { im.hidden = Number(im.getAttribute("data-dash-zoom")) !== active; });
      Arka.openModal("dash-zoom");
    });
  }

  /* ---------------- certificate entrance ---------------- */
  function initCertificate() {
    var sec = document.querySelector("[data-cert]");
    if (!sec) return;
    if (reduce) { sec.classList.add("is-in"); return; }
    var io = onView(sec, { threshold: 0.3 }, function (vis, o) {
      if (!vis) return;
      sec.classList.add("is-in");
      if (o) o.disconnect();
    });
    if (!io) sec.classList.add("is-in");
  }

  function init() {
    reduce = Arka.reduceMotion;
    initSnap();
    initPortal();
    initDashboard();
    initCertificate();
  }
  Arka.onReady(init);
})();
