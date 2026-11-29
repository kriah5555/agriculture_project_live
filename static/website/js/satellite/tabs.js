/*
 * GeoLenz page — hero entrance, the GeoLenz / TerraMap tabs and the phone reveal
 * (design: app/satellite/page.tsx). Panels swap like AnimatePresence mode="wait":
 * the open panel leaves (fade + up), then the new one enters (fade + rise).
 * Fires "sat:panel-shown" on the panel that becomes visible.
 */
(function () {
  "use strict";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var EXIT_MS = reduce ? 0 : 400;

  // hero text entrance (was motion initial/animate)
  requestAnimationFrame(function () { document.documentElement.classList.add("sat-ready"); });

  var list = document.querySelector("[data-sat-tabs]");
  if (list) {
    var tabs = Array.prototype.slice.call(list.querySelectorAll("[data-sat-tab]"));
    var pill = list.querySelector("[data-sat-tab-pill]");
    var current = "maps";
    var token = 0;

    var placePill = function () {
      var on = list.querySelector("[data-sat-tab].is-on");
      if (!on || !pill) return;
      pill.style.left = on.offsetLeft + "px";
      pill.style.top = on.offsetTop + "px";
      pill.style.width = on.offsetWidth + "px";
      pill.style.height = on.offsetHeight + "px";
    };

    var select = function (id, focus) {
      if (id === current) return;
      var from = document.querySelector('[data-sat-panel="' + current + '"]');
      var to = document.querySelector('[data-sat-panel="' + id + '"]');
      current = id;
      tabs.forEach(function (t) {
        var on = t.getAttribute("data-sat-tab") === id;
        t.classList.toggle("is-on", on);
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        if (on && focus) t.focus();
      });
      placePill();

      var my = ++token;
      from.classList.remove("is-in");
      from.classList.add("is-out");
      setTimeout(function () {
        if (my !== token) return;
        document.querySelectorAll("[data-sat-panel]").forEach(function (p) {
          if (p !== to) { p.hidden = true; p.classList.remove("is-out", "is-in"); }
        });
        to.classList.remove("is-out", "is-in");
        to.hidden = false;
        void to.offsetWidth; // start the entrance from its initial state
        to.classList.add("is-in");
        to.dispatchEvent(new CustomEvent("sat:panel-shown", { bubbles: true }));
      }, EXIT_MS);
    };

    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { select(t.getAttribute("data-sat-tab")); });
      t.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        var n = tabs[(i + d + tabs.length) % tabs.length];
        select(n.getAttribute("data-sat-tab"), true);
      });
    });

    placePill();
    // no transition on the first placement
    requestAnimationFrame(function () { if (pill) pill.classList.add("is-ready"); });
    window.addEventListener("resize", placePill);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(placePill);
    var first = document.querySelector('[data-sat-panel="maps"]');
    if (first) first.classList.add("is-in");
  }

  // phone: rises and settles at -2deg when 30% visible (was whileInView, once)
  var phone = document.querySelector("[data-sat-phone]");
  if (phone) {
    if (reduce || !("IntersectionObserver" in window)) phone.classList.add("is-in");
    else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { phone.classList.add("is-in"); io.disconnect(); }
        });
      }, { threshold: 0.3 });
      io.observe(phone);
    }
  }
})();
