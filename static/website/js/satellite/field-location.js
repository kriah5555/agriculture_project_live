/*
 * GeoLenz page — field location shared by the demos (design: components/satellite/fieldLocation.ts).
 * Starts on farmland near Bengaluru; "Use my location" (or an already-granted browser
 * permission) moves the map, pin and plot points to the visitor's position.
 * API: window.ArkaField = { get(), status(), subscribe(fn), locateMe(), fmt, coordLabel, plotCorners }
 */
(function () {
  "use strict";
  var BENGALURU = { lat: 13.139, lon: 77.487, name: "Bengaluru, Karnataka", mine: false };
  var current = BENGALURU;
  var status = "idle"; // idle | locating | denied | unavailable
  var subs = [];
  var emit = function () { subs.slice().forEach(function (f) { f(current, status); }); };

  var fmt = function (n) { return n.toFixed(5); };
  var coordLabel = function (l) { return fmt(l.lat) + ", " + fmt(l.lon); };

  /* 4 corner points of a square plot of `sizeM` metres centred on the location */
  function plotCorners(l, sizeM) {
    var half = sizeM / 2;
    var dLat = half / 111320;
    var dLon = half / (111320 * Math.cos((l.lat * Math.PI) / 180));
    return [
      { lat: l.lat + dLat, lon: l.lon - dLon }, // NW
      { lat: l.lat + dLat, lon: l.lon + dLon }, // NE
      { lat: l.lat - dLat, lon: l.lon - dLon }, // SW
      { lat: l.lat - dLat, lon: l.lon + dLon }, // SE
    ];
  }

  function locateMe() {
    if (!navigator.geolocation) { status = "unavailable"; emit(); return; }
    status = "locating"; emit();
    navigator.geolocation.getCurrentPosition(
      function (p) {
        current = { lat: p.coords.latitude, lon: p.coords.longitude, name: "Your current location", mine: true };
        status = "idle"; emit();
      },
      function (err) {
        status = err.code === err.PERMISSION_DENIED ? "denied" : "unavailable"; emit();
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
    );
  }

  /* if the visitor already allowed location for this site, use it without asking again */
  var checked = false;
  function autoLocate() {
    if (checked) return;
    checked = true;
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: "geolocation" }).then(function (r) {
        if (r.state === "granted") locateMe();
      }).catch(function () {});
    }
  }

  window.ArkaField = {
    get: function () { return current; },
    status: function () { return status; },
    subscribe: function (f) { subs.push(f); autoLocate(); return function () { subs = subs.filter(function (x) { return x !== f; }); }; },
    locateMe: locateMe,
    fmt: fmt,
    coordLabel: coordLabel,
    plotCorners: plotCorners,
  };
})();
