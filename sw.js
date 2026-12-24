/* Tocca e Colora — offline service worker.
   Album covers and plates are separate files under assets/albums/;
   they are cached as they are opened, so opened drawings stay
   available offline. The page file alone holds no album images. */
"use strict";

var CACHE = "tocca-e-colora-v4";

/* Works whether this file is served from assets/ or from the app root. */
var APP_ROOT = self.location.pathname
  .replace(/assets\/sw\.js$/, "")
  .replace(/sw\.js$/, "");

var PRECACHE = [
  APP_ROOT + "index.html",
  APP_ROOT,
  APP_ROOT + "assets/manifest.webmanifest",
  APP_ROOT + "assets/icon-192.png",
  APP_ROOT + "assets/icon-512.png",
  APP_ROOT + "assets/icon-maskable-512.png",
  APP_ROOT + "assets/apple-touch-icon.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(
        PRECACHE.map(function (url) {
          return cache.add(url).catch(function () { /* optional asset */ });
        })
      );
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE; })
            .map(function (k) { return caches.delete(k); })
      );
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);

  /* Page navigation: fresh copy when online, cached app when offline. */
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) {
          cache.put(APP_ROOT + "index.html", copy);
        });
        return res;
      }).catch(function () {
        return caches.match(APP_ROOT + "index.html", { ignoreSearch: true })
          .then(function (hit) { return hit || caches.match(APP_ROOT); });
      })
    );
    return;
  }

  /* Same-origin files (icons, manifest): cache first, refresh behind. */
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req, { ignoreSearch: true }).then(function (hit) {
        var network = fetch(req).then(function (res) {
          if (res && res.ok) {
            var copy = res.clone();
            caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
          }
          return res;
        }).catch(function () { return hit; });
        return hit || network;
      })
    );
    return;
  }

  /* Cross-origin (web fonts): stale-while-revalidate so text keeps
     its rounded look offline after the first visit. */
  event.respondWith(
    caches.match(req).then(function (hit) {
      var network = fetch(req).then(function (res) {
        if (res && (res.ok || res.type === "opaque")) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || network;
    })
  );
});
