// There is no service worker on this site. This file exists only so that a
// browser still holding one from an earlier build (it keeps asking for /sw.js)
// installs this empty worker, which unregisters itself and reloads the open
// tabs, instead of logging a 404 on every visit.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    self.registration
      .unregister()
      .then(() => self.clients.matchAll({ type: "window" }))
      .then((clients) => clients.forEach((client) => client.navigate(client.url))),
  );
});
