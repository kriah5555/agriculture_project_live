/*
 * GeoLenz page — the Soil Partner app screen recording (design: components/satellite/AppRecording.tsx),
 * drawn frame by frame onto a canvas so the searched place reads "Bengaluru" instead of the city
 * typed in the original take. Regions and timings are in the video's own pixels (480 × 1046) and seconds.
 * The video only plays while the phone is on screen.
 */
(function () {
  "use strict";
  var W = 480, H = 1046;
  var TYPE_START = 14.95; // first letter appears in the search bar
  var TYPE_END = 15.55; // the typed word is complete
  var SUGGEST_START = 17.1; // suggestion row under the search bar
  var PICKED = 18.7; // the full place name is in the bar
  var BAR_END = 61.95; // the map screen closes

  var FIELD = { x: 140, y: 100, w: 258, h: 36, textX: 148, base: 124 };
  var ROW = { x: 76, y: 132, w: 374, h: 52 };
  var BG_SAMPLE = { x: 300, y: 100 };
  var ROW_SAMPLE = { x: 440, y: 166 };
  var NORMAL_LUMA = 19 * 0.3 + 33 * 0.59 + 55 * 0.11; // un-dimmed search bar colour

  var WORD = "Bengaluru";
  var PLACE = "Bengaluru, Karnataka";
  var FONT = '"DM Sans", "Inter", system-ui, sans-serif';

  function px(g, x, y) {
    var d = g.getImageData(x, y, 1, 1).data;
    return [d[0], d[1], d[2]];
  }

  function paint(g, t) {
    if (t < TYPE_START || t >= BAR_END) return;
    var bg = px(g, BG_SAMPLE.x, BG_SAMPLE.y);
    var dim = Math.min(1, (bg[0] * 0.3 + bg[1] * 0.59 + bg[2] * 0.11) / NORMAL_LUMA);
    var ink = function (a) { return "rgba(236,240,246," + (a * dim).toFixed(3) + ")"; };

    // search bar text
    g.fillStyle = "rgb(" + bg[0] + "," + bg[1] + "," + bg[2] + ")";
    g.fillRect(FIELD.x, FIELD.y, FIELD.w, FIELD.h);
    g.font = "500 17px " + FONT;
    g.textBaseline = "alphabetic";
    g.fillStyle = ink(0.95);
    if (t < PICKED) {
      var n = Math.max(1, Math.min(WORD.length, Math.ceil(((t - TYPE_START) / (TYPE_END - TYPE_START)) * WORD.length)));
      var text = WORD.slice(0, n);
      g.fillText(text, FIELD.textX, FIELD.base);
      // caret
      if (Math.floor(t * 2) % 2 === 0) g.fillRect(FIELD.textX + g.measureText(text).width + 2, FIELD.base - 15, 1.5, 19);
    } else {
      g.fillText(PLACE, FIELD.textX, FIELD.base);
    }

    // suggestion row
    if (t >= SUGGEST_START && t < PICKED) {
      var row = px(g, ROW_SAMPLE.x, ROW_SAMPLE.y);
      g.fillStyle = "rgb(" + row[0] + "," + row[1] + "," + row[2] + ")";
      g.fillRect(ROW.x, ROW.y, ROW.w, ROW.h);
      g.fillStyle = ink(0.95);
      g.font = "600 15px " + FONT;
      g.fillText(WORD, 82, 151);
      g.fillStyle = ink(0.5);
      g.font = "400 13px " + FONT;
      g.fillText("Bengaluru Urban, Karnataka", 82, 175);
    }
  }

  document.querySelectorAll("[data-app-recording]").forEach(function (wrap) {
    var v = wrap.querySelector("video");
    var c = wrap.querySelector("canvas");
    if (!v || !c) return;
    var g = c.getContext("2d", { willReadFrequently: true });
    if (!g) return;

    var draw = function () {
      if (v.readyState >= 2) {
        g.drawImage(v, 0, 0, W, H);
        paint(g, v.currentTime);
        c.style.opacity = "1";
      }
    };
    var hasVfc = "requestVideoFrameCallback" in v;
    var loop = function () {
      draw();
      if (hasVfc) v.requestVideoFrameCallback(loop);
      else requestAnimationFrame(loop);
    };
    loop();

    // only play while the phone is on screen
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
        else v.pause();
      }).observe(c);
    }
    v.addEventListener("seeked", draw);
    v.addEventListener("loadeddata", draw);
  });
})();
