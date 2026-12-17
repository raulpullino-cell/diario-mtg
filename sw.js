// Diário de Partidas MTG: guarda o app para funcionar sem internet.
// Ao publicar uma versão nova, mude VERSION para o app oferecer a atualização.
const VERSION = "2026-12-17-9";
const CACHE = "diario-mtg-" + VERSION;
const FILES = [
  "./", "./index.html", "./contador.js", "./contador.css", "./sync.js", "./firebase-config.js", "./manifest.webmanifest",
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
    // Com internet, busca a página mais nova (espera no máximo 3 s); sem internet ou com sinal ruim, usa a cópia guardada.
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 3000);
        const res = await fetch("./index.html", { cache: "no-cache", signal: ctl.signal });
        clearTimeout(t);
        if (res.ok) { cache.put("./index.html", res.clone()); return res; }
      } catch {}
      return (await cache.match("./index.html")) || (await caches.match("./index.html")) || Response.error();
    })());
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req)));
});
