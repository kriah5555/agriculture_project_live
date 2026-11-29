/*
 * GeoLenz page — "from tickets to maps" steps (design: components/satellite/GeoLenzNutrientMaps.tsx).
 * Hover or click a step to show its image; the old image fades out, then the new one
 * fades in from a slight zoom (AnimatePresence mode="wait").
 */
(function () {
  "use strict";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var EXIT_MS = reduce ? 0 : 450;

  document.querySelectorAll("[data-geolenz]").forEach(function (root) {
    var steps = Array.prototype.slice.call(root.querySelectorAll("[data-geo-step]"));
    var view = root.querySelector("[data-geo-view]");
    var active = 0;
    var token = 0;

    var show = function (k) {
      if (k === active) return;
      active = k;
      steps.forEach(function (b, i) {
        b.classList.toggle("is-on", i === k);
        b.setAttribute("aria-pressed", i === k ? "true" : "false");
      });
      var b = steps[k];
      var my = ++token;
      view.querySelectorAll(".geo-layer").forEach(function (l) { l.classList.remove("is-in"); l.classList.add("is-out"); });
      setTimeout(function () {
        if (my !== token) return;
        view.textContent = "";
        var layer = document.createElement("div");
        layer.className = "geo-layer absolute inset-0";
        var img = document.createElement("img");
        img.src = b.dataset.img;
        img.alt = "GeoLenz: " + b.dataset.title;
        img.className = "absolute inset-0 h-full w-full object-contain";
        img.style.objectPosition = b.dataset.pos;
        layer.appendChild(img);
        view.appendChild(layer);
        void layer.offsetWidth;
        layer.classList.add("is-in");
      }, EXIT_MS);
    };

    steps.forEach(function (b, i) {
      b.addEventListener("click", function () { show(i); });
      b.addEventListener("mouseenter", function () { show(i); });
    });
  });
})();
