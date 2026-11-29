/* /soil-partners hero — see templates/website/partials/soil_partners/_hero.html
 * Design: PartnersHero. Three phones orbit the SoiLenz hub on a tilted ring; every 3.8s the
 * ring turns 120deg so the next product comes to the front (spring: stiffness 40, damping 14).
 * The stage tilts with the mouse (spring 50/14). The product list follows the front phone and
 * clicking one turns the ring to it. */
(function () {
  "use strict";

  /** Tiny spring integrator (mass 1), like Motion's useSpring. */
  function Spring(stiffness, damping) {
    this.k = stiffness; this.c = damping; this.x = 0; this.v = 0; this.target = 0;
  }
  Spring.prototype.step = function (dt) {
    // sub-steps keep the integration stable on slow frames
    var n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
    for (var i = 0; i < n; i++) {
      var a = -this.k * (this.x - this.target) - this.c * this.v;
      this.v += a * h;
      this.x += this.v * h;
    }
    return Math.abs(this.x - this.target) > 0.01 || Math.abs(this.v) > 0.01;
  };

  function init() {
    var stage = document.querySelector("[data-sp-stage]");
    if (!stage) return;
    var orbit = stage.querySelector("[data-sp-orbit]");
    var phones = Array.prototype.slice.call(stage.querySelectorAll("[data-sp-phone]"));
    var picks = Array.prototype.slice.call(document.querySelectorAll("[data-sp-pick]"));
    var reduce = Arka.reduceMotion;

    var angle = 0;
    var spin = new Spring(40, 14);
    var mx = new Spring(50, 14);
    var front = 0;

    function frontOf(a) { return ((Math.round(-a / 120) % 3) + 3) % 3; }

    function place() {
      phones.forEach(function (el, i) {
        var r = ((spin.x + i * 120) * Math.PI) / 180;
        var x = Math.round(Math.sin(r) * 230);
        var z = Math.round(Math.cos(r) * 160);
        var y = Math.round(Math.cos(r) * 30);
        var scale = Math.round((0.835 + (z / 160) * 0.215) * 100) / 100;
        var opacity = Math.round((0.775 + (z / 160) * 0.225) * 100) / 100;
        var rotY = Math.round(-Math.sin(r) * 28);
        el.style.transform = "translate(" + x + "px," + y + "px) scale(" + scale + ") rotateY(" + rotY + "deg)";
        el.style.opacity = String(opacity);
        el.style.zIndex = String(Math.round(z + 200));
      });
      orbit.style.transform = "rotateY(" + (mx.x * 10).toFixed(2) + "deg)";
    }

    function markFront() {
      front = frontOf(angle);
      picks.forEach(function (b, i) {
        var on = i === front;
        b.setAttribute("aria-pressed", String(on));
        b.style.borderColor = on ? b.getAttribute("data-color") : "rgba(6,78,59,0.1)";
        b.querySelector("[data-sp-glow]").hidden = !on;
        var bar = b.querySelector("[data-sp-bar]");
        bar.hidden = !on;
        if (on) {
          // restart the 3.8s progress fill
          var fill = bar.firstElementChild;
          var clone = fill.cloneNode(true);
          bar.replaceChild(clone, fill);
        }
      });
      phones.forEach(function (el, i) {
        var scan = el.querySelector("[data-sp-scan]");
        if (scan) scan.hidden = i !== front;
      });
    }

    var running = false, last = 0;
    function tick(t) {
      var dt = Math.min(0.064, (t - last) / 1000 || 0.016);
      last = t;
      var a = spin.step(dt);
      var b = mx.step(dt);
      place();
      if (a || b) requestAnimationFrame(tick);
      else running = false;
    }
    function kick() {
      if (running) return;
      running = true;
      last = performance.now();
      requestAnimationFrame(tick);
    }
    function setAngle(a) {
      angle = a;
      spin.target = a;
      if (reduce) { spin.x = a; spin.v = 0; place(); } else kick();
      markFront();
    }

    picks.forEach(function (b, i) {
      b.addEventListener("click", function () { setAngle(-i * 120 + Math.round(angle / 360) * 360); });
    });

    stage.addEventListener("mousemove", function (e) {
      var r = stage.getBoundingClientRect();
      mx.target = (e.clientX - r.left) / r.width - 0.5;
      if (!reduce) kick();
    });
    stage.addEventListener("mouseleave", function () { mx.target = 0; if (!reduce) kick(); });

    if (!reduce) setInterval(function () { if (!document.hidden) setAngle(angle - 120); }, 3800);
    place();
    markFront();
  }

  Arka.onReady(init);
})();
