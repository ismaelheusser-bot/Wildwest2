/* Dusty Gulch – macht das Spiel installierbar und ohne Internet spielbar.
   Mit Internet wird immer nach der neusten Fassung gefragt, ohne Internet kommt die gespeicherte. */
const LAGER = "dusty-gulch-stadt";
const DATEIEN = ["index.html","engine.js","figuren.js","bild.js","welt.js","norden.js","wetter.js","tiere.js","ton.js","boxen.js","saloon.js", "dynamik.js","zuzweit.js","spiel.js","menue.js","bewegung.js","gesetz.js","leben.js","handwerk.js","ereignisse.js","felsen.js","haeuser.js","redrock.js","mimik.js","geschichte.js","klang-geraeusche.js","klang-natur.js","klang-musik.js","manifest.webmanifest","icon-192.png","icon-512.png","icon-rund-512.png","icon-180.png"];

self.addEventListener("install", ev => {
  ev.waitUntil(caches.open(LAGER).then(c => c.addAll(DATEIEN.map(d => new Request(d, { cache: "no-cache" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", ev => ev.waitUntil(self.clients.claim()));

self.addEventListener("fetch", ev => {
  const r = ev.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  ev.respondWith((async () => {
    const lager = await caches.open(LAGER), schluessel = u.pathname.endsWith("/") ? "index.html" : u.origin + u.pathname;
    const alt = await lager.match(schluessel);
    const netz = fetch(u.href, { cache: "no-cache" }).then(a => { if (a.ok) lager.put(schluessel, a.clone()); return a; });
    if (!alt) return netz;
    /* schlechte Verbindung: nach 4 Sekunden die gespeicherte Fassung nehmen */
    netz.catch(() => {});
    return Promise.race([netz.then(a => a.ok ? a : alt).catch(() => alt), new Promise(f => setTimeout(() => f(alt), 4000))]);
  })());
});
