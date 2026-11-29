/*
 * GeoLenz page — TerraMap soil map demo (design: components/satellite/SoilMapDemo.tsx).
 * The app flow animated on real satellite imagery:
 *   search → drop reference pin → plot box (50 m / 100 m) → Analyse (satellite scan) → Soil Analysis.
 * Auto-plays while at least 30% of it is on screen, then loops. With reduced motion it opens on
 * the result and does not auto-play. Values are the sample result shown in the app video.
 * Needs field-location.js (window.ArkaField) and sat-tiles.js (window.ArkaSatTiles).
 */
(function () {
  "use strict";
  var root = document.querySelector("[data-soil]");
  if (!root || !window.ArkaField || !window.ArkaSatTiles) return;

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var F = window.ArkaField;

  var NUTRIENTS = [
    { k: "Phosphorus (P)", v: 20.3, u: "kg/ha", s: "Low", c: "#f59e0b", p: 0.3 },
    { k: "Potassium (K)", v: 258.9, u: "kg/ha", s: "Med", c: "#38bdf8", p: 0.6 },
    { k: "Organic Carbon", v: 0.298, u: "%", s: "Low", c: "#a3a3a3", p: 0.25, d: 3 },
    { k: "Sulfur (S)", v: 14.6, u: "ppm", s: "Low", c: "#facc15", p: 0.35 },
    { k: "Iron (Fe)", v: 6.249, u: "ppm", s: "Low", c: "#f97316", p: 0.3, d: 3 },
    { k: "Copper (Cu)", v: 1.397, u: "ppm", s: "Low", c: "#2dd4bf", p: 0.3, d: 3 },
    { k: "Manganese (Mn)", v: 5.863, u: "ppm", s: "Low", c: "#a855f7", p: 0.35, d: 3 },
    { k: "Boron (B)", v: 0.453, u: "ppm", s: "Low", c: "#dc2626", p: 0.25, d: 3 },
  ];
  var ENV = [
    { k: "NDVI", v: 0.55, d: 3, u: "", c: "#4ade80" },
    { k: "Temp", v: 26.9, d: 1, u: "°C", c: "#fbbf24" },
    { k: "Rainfall", v: 732, d: 0, u: "mm", c: "#60a5fa" },
    { k: "Elevation", v: 245, d: 0, u: "m", c: "#4ade80" },
    { k: "Clay", v: 42.2, d: 1, u: "%", c: "#cbd5e1" },
    { k: "Sand", v: 19.7, d: 1, u: "%", c: "#fb923c" },
  ];
  var ORDER = ["search", "pin", "box", "scan", "result"];
  var DURATION = { search: 2200, pin: 1600, box: 1800, scan: 2600, result: 9000 };

  var $ = function (s) { return root.querySelector(s); };
  var el = {
    tiles: $("[data-soil-tiles]"),
    search: $("[data-soil-search]"),
    caret: $("[data-soil-caret]"),
    locate: $("[data-soil-locate]"),
    locateIcon: $("[data-soil-locate-icon]"),
    locateLabel: $("[data-soil-locate-label]"),
    chips: root.querySelectorAll("[data-soil-chip]"),
    anchor: $("[data-soil-anchor]"),
    coord: $("[data-soil-coord]"),
    boxBtns: root.querySelectorAll("[data-soil-box]"),
    plot: $("[data-soil-plot]"),
    pin: $("[data-soil-pin]"),
    scan: $("[data-soil-scan]"),
    grid: $("[data-soil-grid]"),
    corners: $("[data-soil-corners]"),
    status: $("[data-soil-status]"),
    clear: $("[data-soil-clear]"),
    analyse: $("[data-soil-analyse]"),
    bars: root.querySelectorAll("[data-soil-bar]"),
    labels: root.querySelectorAll("[data-soil-label]"),
    waiting: $("[data-soil-waiting]"),
    how: root.querySelectorAll("[data-soil-how]"),
    result: $("[data-soil-result]"),
    place: $("[data-soil-result-place]"),
    nutrients: $("[data-soil-nutrients]"),
    env: $("[data-soil-env]"),
  };

  var state = { phase: reduce ? "result" : "search", box: 50, typed: "", inView: false };
  var loc = F.get();
  var timer = 0, typer = 0, swapTimer = 0;
  var shownPanel = null; // "waiting" | "result"

  /* ---------- helpers ---------- */
  // show/hide with an enter class (is-shown) and an exit delay before [hidden]
  function toggle(node, on, exitMs) {
    clearTimeout(node._t);
    if (on) {
      if (node.hidden) { node.hidden = false; void node.offsetWidth; }
      node.classList.add("is-shown");
    } else if (!node.hidden) {
      node.classList.remove("is-shown");
      if (reduce || !exitMs) node.hidden = true;
      else node._t = setTimeout(function () { node.hidden = true; }, exitMs);
    }
  }

  // cubic-bezier(0.22, 1, 0.36, 1) — the count-up easing of the design
  function bezier(x1, y1, x2, y2) {
    var cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    var cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    var sx = function (t) { return ((ax * t + bx) * t + cx) * t; };
    var sy = function (t) { return ((ay * t + by) * t + cy) * t; };
    var dx = function (t) { return (3 * ax * t + 2 * bx) * t + cx; };
    return function (x) {
      var t = x;
      for (var i = 0; i < 8; i++) {
        var e = sx(t) - x;
        if (Math.abs(e) < 1e-5) break;
        var d = dx(t);
        if (Math.abs(d) < 1e-6) break;
        t -= e / d;
      }
      return sy(Math.min(1, Math.max(0, t)));
    };
  }
  var ease = bezier(0.22, 1, 0.36, 1);

  function countUp(node, to, d) {
    if (reduce) { node.textContent = to.toFixed(d); return; }
    var start = performance.now();
    var tick = function (now) {
      if (!node.isConnected) return;
      var p = Math.min(1, (now - start) / 1300);
      node.textContent = (to * ease(p)).toFixed(d);
      if (p < 1) requestAnimationFrame(tick);
    };
    node.textContent = (0).toFixed(d);
    requestAnimationFrame(tick);
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* ---------- result card contents (rebuilt each time so the animations replay) ---------- */
  function buildResult() {
    el.place.textContent = (loc.mine ? "Your location" : loc.name) + " · " + F.coordLabel(loc);
    el.nutrients.innerHTML = NUTRIENTS.map(function (n, i) {
      var low = n.s === "Low";
      return '<div class="soil-card rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2" style="--d:' + (0.15 + i * 0.07).toFixed(2) + 's">' +
        '<div class="flex items-center justify-between text-[11px]">' +
          '<span class="flex items-center gap-1.5 text-white/85"><span class="h-2 w-2 rounded-full" style="background:' + n.c + '"></span> ' + esc(n.k) + '</span>' +
          '<span class="soil-tag rounded px-1.5 font-mono text-[9px] ' + (low ? "is-low" : "is-med") + '">' + n.s + '</span>' +
        '</div>' +
        '<div class="mt-1 font-mono text-sm font-bold" style="color:' + n.c + '"><span data-num="' + n.v + '" data-d="' + (n.d == null ? 1 : n.d) + '">0</span> <span class="text-[10px] font-normal text-white/50">' + esc(n.u) + '</span></div>' +
        '<div class="mt-1 h-1 rounded-full bg-white/10"><div class="soil-fill h-full rounded-full" style="background:' + n.c + ';--w:' + n.p * 100 + '%;--d:' + (0.3 + i * 0.07).toFixed(2) + 's"></div></div>' +
      '</div>';
    }).join("");
    el.env.innerHTML = ENV.map(function (e, i) {
      return '<div class="soil-env rounded-xl border border-white/10 bg-white/[0.04] py-2 text-center" style="--d:' + (0.8 + i * 0.07).toFixed(2) + 's">' +
        '<div class="font-mono text-base font-bold" style="color:' + e.c + '"><span data-num="' + e.v + '" data-d="' + e.d + '">0</span>' + esc(e.u) + '</div>' +
        '<div class="font-mono text-[9px] uppercase text-white/50">' + esc(e.k) + '</div>' +
      '</div>';
    }).join("");
    root.querySelectorAll("[data-num]").forEach(function (n) {
      countUp(n, parseFloat(n.getAttribute("data-num")), parseInt(n.getAttribute("data-d"), 10));
    });
  }

  function buildGrid() {
    var html = "";
    for (var i = 0; i < 108; i++) {
      var delay = (i % 12) * 0.05 + Math.floor(i / 12) * 0.04;
      html += '<span class="soil-cell ' + (i % 3 ? "is-amber" : "is-green") + '" style="animation-delay:' + delay.toFixed(2) + 's"></span>';
    }
    el.grid.innerHTML = html;
  }

  /* waiting card ↔ result card, one leaves before the other enters (AnimatePresence mode="wait") */
  function swapPanel(want) {
    if (shownPanel === want) return;
    var prev = shownPanel;
    shownPanel = want;
    var out = want === "result" ? el.waiting : el.result;
    var inn = want === "result" ? el.result : el.waiting;
    clearTimeout(swapTimer);
    var enter = function () {
      out.hidden = true;
      out.classList.remove("is-shown");
      if (want === "result") buildResult();
      inn.hidden = false;
      void inn.offsetWidth;
      inn.classList.add("is-shown");
    };
    if (prev === null || reduce) { enter(); return; }
    out.classList.remove("is-shown");
    swapTimer = setTimeout(enter, 300);
  }

  /* ---------- render the current state ---------- */
  var lastBox = null, lastStep = -1;
  function render() {
    var phase = state.phase;
    var step = ORDER.indexOf(phase);
    var status = F.status();

    el.search.textContent = phase === "search" ? state.typed : loc.name;
    el.caret.hidden = phase !== "search";

    el.locateIcon.classList.toggle("animate-spin", status === "locating");
    el.locateLabel.textContent = status === "locating" ? "Locating…" : loc.mine ? "Located" : "Use my location";

    el.chips.forEach(function (c) { c.classList.toggle("is-on", step >= parseInt(c.getAttribute("data-soil-chip"), 10)); });

    toggle(el.anchor, step >= 2, 300);
    el.coord.textContent = F.coordLabel(loc);
    el.boxBtns.forEach(function (b) {
      var on = parseInt(b.getAttribute("data-soil-box"), 10) === state.box;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });

    // plot box: re-pops when it appears or the size changes (design: key={box})
    var boxPct = state.box === 50 ? 16 : 26;
    el.plot.style.width = boxPct + "vmin";
    el.plot.style.height = boxPct + "vmin";
    if (step >= 2 && (lastStep < 2 || lastBox !== state.box) && !el.plot.hidden) {
      el.plot.classList.remove("is-shown");
      void el.plot.offsetWidth;
    }
    toggle(el.plot, step >= 2, 300);
    lastBox = state.box;

    toggle(el.pin, step >= 1, 300);

    var scanning = phase === "scan";
    if (scanning && el.scan.hidden) buildGrid();
    toggle(el.scan, scanning, 300);

    var showCorners = step >= 2 && step < 4;
    if (showCorners) {
      el.corners.innerHTML = '<li class="mb-1 uppercase tracking-wider text-botanical">' + state.box + " m plot · 4 points</li>" +
        F.plotCorners(loc, state.box).map(function (c, i) {
          return '<li><span class="text-botanical">P' + (i + 1) + "</span> " + F.fmt(c.lat) + ", " + F.fmt(c.lon) + "</li>";
        }).join("");
    }
    toggle(el.corners, showCorners, 300);

    var bad = status === "denied" || status === "unavailable";
    el.status.hidden = !bad;
    if (bad) el.status.textContent = status === "denied" ? "Location permission is off — showing Bengaluru." : "Location not available — showing Bengaluru.";

    el.analyse.classList.toggle("is-ready", step === 2);

    el.bars.forEach(function (b, i) { b.classList.toggle("is-on", i <= step); });
    el.labels.forEach(function (l, i) {
      l.classList.toggle("text-botanical", i === step);
      l.classList.toggle("text-white/40", i !== step);
    });
    el.how.forEach(function (h, i) { h.classList.toggle("is-on", i <= step); });

    swapPanel(phase === "result" ? "result" : "waiting");
    lastStep = step;
  }

  /* ---------- flow ---------- */
  function schedule() {
    clearTimeout(timer);
    if (!state.inView || reduce) return;
    timer = setTimeout(function () {
      var i = ORDER.indexOf(state.phase);
      setPhase(ORDER[(i + 1) % ORDER.length]);
    }, DURATION[state.phase]);
  }

  // typing effect in the search bar
  function startTyping() {
    clearInterval(typer);
    var text = loc.name, i = 0;
    state.typed = "";
    typer = setInterval(function () {
      i++;
      state.typed = text.slice(0, i);
      if (state.phase === "search") el.search.textContent = state.typed;
      if (i >= text.length) clearInterval(typer);
    }, 55);
  }

  function setPhase(p, force) {
    if (p === state.phase && !force) return;
    state.phase = p;
    if (p === "search") startTyping();
    else clearInterval(typer);
    render();
    schedule();
  }

  /* ---------- events ---------- */
  el.locate.addEventListener("click", function () { F.locateMe(); });
  el.clear.addEventListener("click", function () { setPhase("search"); });
  el.analyse.addEventListener("click", function () { setPhase("scan"); });
  el.boxBtns.forEach(function (b) {
    b.addEventListener("click", function () { state.box = parseInt(b.getAttribute("data-soil-box"), 10); render(); });
  });

  function drawTiles() { window.ArkaSatTiles.render(el.tiles, loc.lat, loc.lon, 16, 5); }

  // a new location restarts the flow there
  F.subscribe(function (l) {
    var moved = l.lat !== loc.lat || l.lon !== loc.lon;
    loc = l;
    if (moved) {
      drawTiles();
      if (!reduce) { setPhase("search", true); return; }
    }
    render();
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        state.inView = en.isIntersecting;
        schedule();
      });
    }, { threshold: 0.3 }).observe(root);
  }

  // the TerraMap tab mounts the demo afresh, as in the design
  var panel = root.closest("[data-sat-panel]");
  if (panel) {
    panel.addEventListener("sat:panel-shown", function () {
      state.box = 50;
      lastStep = -1;
      [el.anchor, el.plot, el.pin, el.scan, el.corners, el.waiting, el.result].forEach(function (n) {
        clearTimeout(n._t);
        n.hidden = true;
        n.classList.remove("is-shown");
      });
      clearTimeout(swapTimer);
      shownPanel = null;
      setPhase(reduce ? "result" : "search", true);
    });
  }

  drawTiles();
  if (state.phase === "search") startTyping();
  render();
})();
