/*
 * GeoLenz page — real satellite imagery (Esri World Imagery tiles) centred on a lat/lon,
 * filling its parent, with a slow cinematic drift (design: components/satellite/SatTiles.tsx).
 * Markup: <div data-sat-tiles data-lat data-lon data-zoom data-span> (drawn on load), or call
 * window.ArkaSatTiles.render(el, lat, lon, zoom, span) to redraw (the soil map demo does).
 */
(function () {
  "use strict";
  var TILE = 256;
  var URL = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/";

  function tileXY(lat, lon, z) {
    var n = Math.pow(2, z);
    var x = ((lon + 180) / 360) * n;
    var r = (lat * Math.PI) / 180;
    var y = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n;
    return { x: x, y: y };
  }

  function render(el, lat, lon, zoom, span) {
    zoom = zoom || 16;
    span = span || 5;
    var p = tileXY(lat, lon, zoom);
    var cx = Math.floor(p.x), cy = Math.floor(p.y);
    var half = Math.floor(span / 2);
    // offset so the exact point sits in the middle of the mosaic
    var offX = (p.x - cx) * TILE, offY = (p.y - cy) * TILE;
    var size = span * TILE;

    var mosaic = document.createElement("div");
    mosaic.className = "sat-mosaic absolute left-1/2 top-1/2";
    mosaic.style.width = size + "px";
    mosaic.style.height = size + "px";
    mosaic.style.marginLeft = -(half * TILE + offX) + "px";
    mosaic.style.marginTop = -(half * TILE + offY) + "px";
    var k = 0;
    for (var j = -half; j <= half; j++) {
      for (var i = -half; i <= half; i++) {
        var img = document.createElement("img");
        img.src = URL + zoom + "/" + (cy + j) + "/" + (cx + i);
        img.alt = "";
        img.width = TILE;
        img.height = TILE;
        img.loading = "lazy";
        img.draggable = false;
        img.className = "absolute select-none";
        img.style.left = (k % span) * TILE + "px";
        img.style.top = Math.floor(k / span) * TILE + "px";
        mosaic.appendChild(img);
        k++;
      }
    }
    var credit = document.createElement("span");
    credit.className = "sat-credit pointer-events-none absolute bottom-1 right-2 font-mono text-[9px]";
    credit.textContent = "Imagery © Esri, Maxar, Earthstar Geographics";

    el.textContent = "";
    el.appendChild(mosaic);
    el.appendChild(credit);
  }

  window.ArkaSatTiles = { render: render };

  document.querySelectorAll("[data-sat-tiles]").forEach(function (el) {
    var d = el.dataset;
    render(el, parseFloat(d.lat), parseFloat(d.lon), parseInt(d.zoom, 10), parseInt(d.span, 10));
  });
})();
