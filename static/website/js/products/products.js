/* Products page script — see templates/website/products.html and partials/products/.
 * Design: ProductsShowcase (Next.js). Replaces its Motion pieces:
 *   - HeroCarousel: autoplay every 3.8s, dots, dark/white stage behind the image
 *   - whileInView reveals (.pp-reveal + data-pp-rv; stagger groups via data-pp-stagger/data-pp-base)
 *   - the shimmer band sweeping across each product image (GSAP)
 * Styles: static/website/css/products.css */
(function () {
  "use strict";

  var reduce = window.Arka ? Arka.reduceMotion : window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- hero carousel ---------------- */
  function initCarousel() {
    var root = document.querySelector("[data-pp-carousel]");
    if (!root) return;
    var stage = root.querySelector("[data-pp-stage]");
    var slides = Array.prototype.slice.call(root.querySelectorAll("[data-pp-slide]"));
    var dots = Array.prototype.slice.call(root.querySelectorAll("[data-pp-dot]"));
    var caption = root.querySelector("[data-pp-caption]");
    var tagEl = root.querySelector("[data-pp-tag]");
    var nameEl = root.querySelector("[data-pp-name]");
    var DARK = ["bg-[#0b2a28]"];
    var LIGHT = ["bg-white", "border", "border-slate-200"];
    var DOT_ON = ["w-6", "bg-[#fff]"];
    var DOT_OFF = ["w-2", "bg-[#fff]/50"];
    var cur = 0;
    var capTimer = null;

    function setClasses(el, add, remove) {
      remove.forEach(function (c) { el.classList.remove(c); });
      add.forEach(function (c) { el.classList.add(c); });
    }

    function show(i) {
      if (i === cur) return;
      var prev = slides[cur];
      var next = slides[i];
      // exit the old slide (opacity 0, scale .96, x -40), then park it back at the entry state
      prev.classList.remove("is-active");
      prev.classList.add("is-leaving");
      prev.setAttribute("aria-hidden", "true");
      setTimeout(function () {
        if (prev.classList.contains("is-active")) return;
        prev.classList.add("pp-no-tr");
        prev.classList.remove("is-leaving");
        void prev.offsetWidth;
        prev.classList.remove("pp-no-tr");
      }, 820);
      // enter the new one (from opacity 0, scale 1.08, x 40)
      next.classList.remove("is-leaving", "pp-no-tr");
      next.classList.add("is-active");
      next.removeAttribute("aria-hidden");

      var light = next.getAttribute("data-light") === "1";
      setClasses(stage, light ? LIGHT : DARK, light ? DARK : LIGHT);

      dots.forEach(function (d, k) {
        setClasses(d, k === i ? DOT_ON : DOT_OFF, k === i ? DOT_OFF : DOT_ON);
        if (k === i) d.setAttribute("aria-current", "true");
        else d.removeAttribute("aria-current");
      });

      // caption: out (up), swap text, in (from below)
      clearTimeout(capTimer);
      caption.classList.add("is-out");
      capTimer = setTimeout(function () {
        tagEl.textContent = next.getAttribute("data-tag");
        nameEl.textContent = next.getAttribute("data-name");
        caption.classList.remove("is-out");
        caption.classList.add("is-pre");
        void caption.offsetWidth;
        caption.classList.remove("is-pre");
      }, reduce ? 0 : 400);

      cur = i;
    }

    dots.forEach(function (d) {
      d.addEventListener("click", function () { show(Number(d.getAttribute("data-pp-dot"))); });
    });
    // like the design: a steady 3.8s interval (a dot click does not restart it)
    setInterval(function () {
      if (document.hidden) return;
      show((cur + 1) % slides.length);
    }, 3800);
  }

  /* ---------------- reveal on scroll ---------------- */
  function initReveal() {
    var els = Array.prototype.slice.call(document.querySelectorAll(".pp-reveal"));
    // stagger groups: delay = base + index * step
    document.querySelectorAll("[data-pp-stagger]").forEach(function (g) {
      var step = parseFloat(g.getAttribute("data-pp-stagger")) || 0;
      var base = parseFloat(g.getAttribute("data-pp-base")) || 0;
      var k = 0;
      Array.prototype.forEach.call(g.children, function (c) {
        if (!c.classList.contains("pp-reveal") || c.getAttribute("data-pp-rv") === "line") return;
        c.style.setProperty("--pp-d", (base + k * step).toFixed(2) + "s");
        k += 1;
      });
    });
    if (reduce || !("IntersectionObserver" in window)) {
      els.forEach(function (el) { el.classList.add("is-in"); });
      return;
    }
    var make = function (threshold) {
      return new IntersectionObserver(function (entries, io) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          en.target.classList.add("is-in");
          io.unobserve(en.target);
        });
      }, { threshold: threshold });
    };
    var ioImage = make(0.3);   // image cards: viewport amount 0.3
    var ioCard = make(0.2);    // upcoming cards: amount 0.2
    var ioAny = make(0);       // specs, chips, line: any pixel
    els.forEach(function (el) {
      var kind = el.getAttribute("data-pp-rv");
      (kind === "left" || kind === "right" ? ioImage : kind === "rise" ? ioCard : ioAny).observe(el);
    });
    // once revealed, drop the stagger delay so hover transitions are instant
    els.forEach(function (el) {
      el.addEventListener("transitionend", function () { if (el.classList.contains("is-in")) el.style.removeProperty("--pp-d"); });
    });
  }

  /* ---------------- shimmer over the product images ---------------- */
  function initShimmer() {
    if (reduce || !window.gsap) return;
    document.querySelectorAll("[data-pp-shimmer]").forEach(function (el) {
      var idx = Number(el.getAttribute("data-pp-shimmer")) || 0;
      window.gsap.fromTo(el, { left: "-30%" }, { left: "130%", duration: 3.5, ease: "sine.inOut", repeat: -1, repeatDelay: 4 + idx });
    });
  }

  function init() {
    initCarousel();
    initReveal();
    initShimmer();
  }

  if (window.Arka) Arka.onReady(init);
  else document.addEventListener("DOMContentLoaded", init);
})();
