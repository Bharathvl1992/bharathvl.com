// Keeps the apps working offline. Pages come from the network first, so updates arrive at once.
const NAME = "apps-1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith("apps-") && n !== NAME).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("message", (e) => { if (e.data?.keep) e.waitUntil(caches.open(NAME).then((c) => Promise.all(e.data.keep.map(async (u) => { if (new URL(u).origin === location.origin && !(await c.match(u))) await c.add(u).catch(() => {}); })))); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.endsWith(".apk") || e.request.headers.has("range")) return;
  const fresh = fetch(e.request).then((r) => { if (r.ok && r.status === 200) { const k = r.clone(); e.waitUntil(caches.open(NAME).then((c) => c.put(e.request, k))); } return r; });
  const kept = () => caches.match(e.request, { ignoreSearch: e.request.mode === "navigate" });
  e.respondWith(fresh.catch(async () => (await kept()) || Response.error()));
});
