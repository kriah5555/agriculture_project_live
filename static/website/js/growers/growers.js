/* /growers/ page script — see templates/website/growers.html and partials/growers/
 * Design: app/growers/page.tsx + growers/MethodsJourney, LivingProtocolViewer, GrowerStories.
 *   - one selected protocol shared by the journey path and the protocol viewer
 *   - journey: path draws with scroll, steps pop in
 *   - viewer: ribbon / prev / next, batch dosage scaler, field / garden toggle, full-size photo dialog
 *   - field-guide accordions, golden-rule cards flip in
 * Uses the shared API in site.js (window.Arka). */
(function () {
  "use strict";

  var reduce = window.Arka ? Arka.reduceMotion : false;

  /* ---------------- selection shared by journey + viewer ---------------- */
  var viewer, panels, picks, steps, glow;
  var selected = null;
  var scaleKey = "1acre";
  var appMode = "field";

  var PICK_ON = ["border-emerald-600", "bg-white", "shadow-md", "scale-105", "ring-2", "ring-emerald-500/40"];
  var PICK_OFF = ["border-emerald-900/10", "bg-white/70", "hover:border-emerald-600/40", "hover:bg-white"];

  function ids() { return Array.prototype.map.call(panels, function (p) { return Number(p.getAttribute("data-panel")); }); }
  function panelFor(id) { return viewer.querySelector('[data-panel="' + id + '"]'); }

  function select(id) {
    id = Number(id);
    if (id === selected) return;
    var prev = selected !== null ? panelFor(selected) : null;
    var next = panelFor(id);
    if (!next) return;
    selected = id;

    picks.forEach(function (b) {
      var on = Number(b.getAttribute("data-select")) === id;
      b.setAttribute("aria-pressed", String(on));
      (on ? PICK_OFF : PICK_ON).forEach(function (c) { b.classList.remove(c); });
      (on ? PICK_ON : PICK_OFF).forEach(function (c) { b.classList.add(c); });
      if (on) {
        // keep the chosen thumbnail visible inside the ribbon (horizontal only)
        var r = b.parentElement;
        var left = b.offsetLeft - r.offsetLeft;
        if (left < r.scrollLeft || left + b.offsetWidth > r.scrollLeft + r.clientWidth) {
          r.scrollTo({ left: Math.max(0, left - (r.clientWidth - b.offsetWidth) / 2), behavior: reduce ? "auto" : "smooth" });
        }
      }
    });
    steps.forEach(function (s) {
      var on = Number(s.getAttribute("data-journey-step")) === id;
      s.classList.toggle("is-selected", on);
      if (on) s.setAttribute("aria-current", "true"); else s.removeAttribute("aria-current");
    });
    if (glow) glow.style.background = next.getAttribute("data-glow");

    applyScale(next, false);
    applyApp(next);

    var show = function () {
      if (prev) { prev.hidden = true; prev.classList.remove("is-leaving", "is-entering"); }
      next.hidden = false;
      if (!reduce) {
        next.classList.remove("is-entering");
        void next.offsetWidth;
        next.classList.add("is-entering");
      }
    };
    if (prev && prev !== next && !reduce) {
      prev.classList.remove("is-entering");
      prev.classList.add("is-leaving");
      setTimeout(show, 180);
    } else show();
  }

  function step(dir) {
    var list = ids();
    var i = list.indexOf(selected);
    select(list[(i + dir + list.length) % list.length]);
  }

  /* ---------------- batch dosage scaler (same maths as the design) ---------------- */
  var MULT = { "1acre": 1, "2.5acres": 2.5, "5acres": 5, garden: 0.05 };
  function scaleQty(qty, key) {
    var mult = MULT[key] || 1;
    var m = qty.match(/^([\d.]+)\s*(kg|g|L|ml|tonnes|handful|mash|mashed)?(.*)$/i);
    if (!m) return qty;
    var val = parseFloat(m[1]);
    if (isNaN(val)) return qty;
    var unit = m[2] || "";
    var rest = m[3] || "";
    var v = val * mult;
    var formatted = v < 1 ? v.toFixed(2) : v.toFixed(1);
    if (formatted.slice(-2) === ".0") formatted = formatted.slice(0, -2);
    if (key === "garden" && unit.toLowerCase() === "kg" && v < 1) return (Math.round(v * 1000) + " g " + rest).trim();
    if (key === "garden" && unit.toLowerCase() === "l" && v < 1) return (Math.round(v * 1000) + " ml " + rest).trim();
    return (formatted + " " + unit + " " + rest).replace(/\s+/g, " ").trim();
  }
  function applyScale(panel, animate) {
    panel.querySelectorAll("[data-scale]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-scale") === scaleKey));
    });
    panel.querySelectorAll("[data-qty]").forEach(function (q) {
      q.textContent = scaleQty(q.getAttribute("data-qty"), scaleKey);
    });
    if (animate && !reduce) {
      panel.querySelectorAll(".pv-ing").forEach(function (t) {
        t.classList.remove("is-pop");
        void t.offsetWidth;
        t.classList.add("is-pop");
      });
    }
  }
  function applyApp(panel) {
    panel.querySelectorAll("[data-app]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-app") === appMode));
    });
    panel.querySelectorAll("[data-app-text]").forEach(function (p) {
      p.hidden = p.getAttribute("data-app-text") !== appMode;
    });
  }

  /* ---------------- full-size photo dialog ---------------- */
  function openZoom(src) {
    var modal = document.querySelector('[data-modal="protocol-photo"]');
    if (!modal) return;
    var out = function (k) { return modal.querySelector('[data-zoom-out="' + k + '"]'); };
    var img = out("img");
    img.src = src.getAttribute("data-zoom-src");
    img.alt = src.getAttribute("data-zoom-alt") || "";
    out("id").textContent = src.getAttribute("data-zoom-id") || "";
    out("name").textContent = src.getAttribute("data-zoom-name") || "";
    out("title").textContent = src.getAttribute("data-zoom-title") || "";
    out("dims").textContent = src.getAttribute("data-zoom-dims") || "";
    Arka.openModal("protocol-photo");
  }

  function initViewer() {
    viewer = document.querySelector("[data-viewer]");
    if (!viewer) return;
    panels = viewer.querySelectorAll("[data-panel]");
    picks = viewer.querySelectorAll("[data-select]");
    steps = document.querySelectorAll("[data-journey-step]");
    glow = viewer.querySelector("[data-viewer-glow]");
    panels.forEach(function (p) { if (!p.hidden && selected === null) selected = Number(p.getAttribute("data-panel")); });

    viewer.addEventListener("click", function (e) {
      var t;
      if ((t = e.target.closest("[data-select]"))) select(t.getAttribute("data-select"));
      else if ((t = e.target.closest("[data-step]"))) step(Number(t.getAttribute("data-step")));
      else if ((t = e.target.closest("[data-scale]"))) {
        if (t.getAttribute("data-scale") === scaleKey) return;
        scaleKey = t.getAttribute("data-scale");
        applyScale(t.closest("[data-panel]"), true);
      } else if ((t = e.target.closest("[data-app]"))) {
        appMode = t.getAttribute("data-app");
        applyApp(t.closest("[data-panel]"));
      } else if ((t = e.target.closest("[data-zoom]"))) openZoom(t);
    });
    viewer.addEventListener("keydown", function (e) {
      var t = e.target.closest('[data-zoom][role="button"]');
      if (t && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openZoom(t); }
    });
  }

  /* ---------------- journey: draw the path with scroll, pop the steps in ---------------- */
  function initJourney() {
    var stage = document.querySelector("[data-journey-stage]");
    if (!stage) return;
    var path = stage.querySelector("[data-journey-path]");
    var stepEls = stage.querySelectorAll("[data-journey-step]");

    stage.addEventListener("click", function (e) {
      var b = e.target.closest("[data-journey-step]");
      if (!b) return;
      select(b.getAttribute("data-journey-step"));
      var target = document.getElementById("protocol-viewer");
      if (target) {
        var header = document.querySelector("[data-site-header]");
        var y = target.getBoundingClientRect().top + window.scrollY - (header ? header.offsetHeight : 0);
        Arka.scrollTo(Math.max(0, y), 1.2);
      }
    });

    if (reduce || !("IntersectionObserver" in window)) {
      stepEls.forEach(function (s) { s.classList.add("is-in"); });
      if (path) path.setAttribute("stroke-dashoffset", "0");
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add("is-in");
        io.unobserve(en.target);
      });
    }, { threshold: 0.8, rootMargin: "0px 0px -15% 0px" });
    stepEls.forEach(function (s) { io.observe(s); });

    // scroll progress: 0 when the stage top is at 80% of the viewport, 1 when its bottom is at 70%
    if (!path) return;
    var current = 0, target = 0, raf = 0;
    var measure = function () {
      var r = stage.getBoundingClientRect();
      var vh = window.innerHeight;
      var start = r.top - vh * 0.8;           // 0 at "start 80%"
      var end = r.bottom - vh * 0.7;          // 0 at "end 70%"
      var p = start >= 0 ? 0 : end <= 0 ? 1 : -start / (end - start);
      target = Math.min(1, Math.max(0, p));
      if (!raf) raf = requestAnimationFrame(tick);
    };
    var tick = function () {
      raf = 0;
      current += (target - current) * 0.12;      // springy follow, like useSpring
      if (Math.abs(target - current) < 0.0005) current = target;
      path.setAttribute("stroke-dashoffset", String(1 - current));
      if (current !== target) raf = requestAnimationFrame(tick);
    };
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    measure();
  }

  /* ---------------- field guide accordions (one open per crop) ---------------- */
  function initAccordions() {
    document.querySelectorAll("[data-acc-group]").forEach(function (group) {
      var btns = group.querySelectorAll("[data-acc]");
      var set = function (b, on) {
        b.setAttribute("aria-expanded", String(on));
        var p = document.getElementById(b.getAttribute("aria-controls"));
        if (p) p.classList.toggle("is-open", on);
      };
      btns.forEach(function (b) {
        b.addEventListener("click", function () {
          var was = b.getAttribute("aria-expanded") === "true";
          btns.forEach(function (o) { set(o, false); });
          if (!was) set(b, true);
        });
      });
    });
  }

  /* ---------------- golden rules ---------------- */
  function initRules() {
    var cards = document.querySelectorAll(".gr-card");
    if (reduce || !("IntersectionObserver" in window)) {
      cards.forEach(function (c) { c.classList.add("is-in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add("is-in");
        io.unobserve(en.target);
      });
    }, { threshold: 0.3 });
    cards.forEach(function (c) { io.observe(c); });
  }

  function init() {
    reduce = Arka.reduceMotion;
    initViewer();
    initJourney();
    initAccordions();
    initRules();
  }
  if (window.Arka) Arka.onReady(init);
  else document.addEventListener("DOMContentLoaded", function () { if (window.Arka) Arka.onReady(init); });
})();
