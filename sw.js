// Diário de Partidas MTG: guarda o app para funcionar sem internet.
// Ao publicar uma versão nova, mude VERSION para o app oferecer a atualização.
const VERSION = "2026-12-17-2";
const CACHE = "diario-mtg-" + VERSION;
const FILES = [
  "./", "./index.html", "./manifest.webmanifest",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/maskable-512.png", "./icons/apple-touch-icon.png",
   "./fonts/BricolageGrotesque-600-latin-ext.woff2",  "./fonts/BricolageGrotesque-600-latin.woff2",  "./fonts/IBMPlexMono-400-latin-ext.woff2",  "./fonts/IBMPlexMono-400-latin.woff2",  "./fonts/IBMPlexMono-500-latin-ext.woff2",  "./fonts/IBMPlexMono-500-latin.woff2",  "./fonts/IBMPlexSans-400-latin-ext.woff2",  "./fonts/IBMPlexSans-400-latin.woff2",
];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("diario-mtg-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("message", e => { if (e.data === "skipWaiting") self.skipWaiting(); });
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return; // API da Anthropic e afins vão direto para a rede
  if (req.mode === "navigate") {
    e.respondWith(caches.match("./index.html").then(r => r || fetch(req)));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req)));
});
