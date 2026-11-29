/* /soil-partners product stories — see templates/website/partials/soil_partners/_product_story.html
 * Design: ProductStory. When a story is 25% visible its phones swing in and the result chip pops
 * out and counts up (1.8s, ease [0.22,1,0.36,1]); the text slides in at 40%. While the story
 * crosses the viewport the two phones drift with scroll (60 -> -60px and 120 -> -40px). */
(function () {
  "use strict";

  function ease(t) {
    // cubic-bezier(0.22, 1, 0.36, 1) solved numerically for x -> y
    var lo = 0, hi = 1, x1 = 0.22, y1 = 1, x2 = 0.36, y2 = 1, s = 0.5;
    var bx = function (u) { return 3 * x1 * u * (1 - u) * (1 - u) + 3 * x2 * u * u * (1 - u) + u * u * u; };
    for (var i = 0; i < 24; i++) { s = (lo + hi) / 2; if (bx(s) < t) lo = s; else hi = s; }
    return 3 * y1 * s * (1 - s) * (1 - s) + 3 * y2 * s * s * (1 - s) + s * s * s;
  }

  function format(el, v) {
    var d = Number(el.getAttribute("data-decimals") || 0);
    el.textContent = (el.getAttribute("data-prefix") || "") +
      v.toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d }) +
      (el.getAttribute("data-suffix") || "");
  }

  function countUp(el) {
    var to = Number(el.getAttribute("data-sp-count"));
    if (Arka.reduceMotion) { format(el, to); return; }
    var t0 = performance.now();
    var step = function (t) {
      var p = Math.min(1, (t - t0) / 1800);
      format(el, to * ease(p));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function once(els, amount, fn) {
    if (!("IntersectionObserver" in window)) { els.forEach(fn); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        fn(en.target);
      });
    }, { threshold: amount });
    els.forEach(function (el) { io.observe(el); });
  }

  function init() {
    var stories = Array.prototype.slice.call(document.querySelectorAll("[data-sp-story]"));
    if (!stories.length) return;

    // counters start from 0 (the HTML holds the final value for no-JS)
    stories.forEach(function (s) { s.querySelectorAll("[data-sp-count]").forEach(function (c) { format(c, 0); }); });

    once(stories, 0.25, function (s) {
      s.classList.add("is-shown");
      s.querySelectorAll("[data-sp-count]").forEach(countUp);
    });
    once(stories.map(function (s) { return s.querySelector("[data-sp-text]"); }), 0.4, function (t) { t.classList.add("is-in"); });

    if (Arka.reduceMotion) return;

    // scroll parallax: progress 0 when the story's top meets the viewport bottom, 1 when its bottom leaves the top
    var queued = false;
    var update = function () {
      queued = false;
      var vh = window.innerHeight;
      stories.forEach(function (s) {
        var r = s.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        var p = Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
        var a = s.querySelector('[data-sp-par="a"]');
        var b = s.querySelector('[data-sp-par="b"]');
        if (a) a.style.transform = "translateY(" + (60 - 120 * p).toFixed(1) + "px)";
        if (b) b.style.transform = "translateY(" + (120 - 160 * p).toFixed(1) + "px)";
      });
    };
    var onScroll = function () { if (!queued) { queued = true; requestAnimationFrame(update); } };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
  }

  Arka.onReady(init);
})();
