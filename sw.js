// Fa aprire l'app anche senza rete. Con la rete si usa sempre la versione online, quindi gli aggiornamenti arrivano da soli.
// Non tocca mai le chiamate al backend: niente dati dei cantieri in memoria, solo i file del sito.
const CACHE = "segnala-cantiere-1"; // cambia il numero se cambiano le librerie qui sotto
const LIBRERIE = [
  "https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/babel-standalone/7.26.2/babel.min.js",
];
const SITO = ["./", "aziende/serena-infissi.json", "aziende/serena-infissi-logo.gif", "manifest.webmanifest", "icone/icona-192.png"];

self.addEventListener("install", e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.addAll(SITO.map(u => new Request(u, { cache: "no-cache" })));
  await c.addAll(LIBRERIE);
  self.skipWaiting();
})()));

self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("segnala-cantiere-") && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET") return;
  if (LIBRERIE.includes(r.url)) { e.respondWith(caches.match(r.url).then(x => x || fetch(r))); return; }
  if (u.origin !== location.origin || !u.pathname.startsWith(new URL("./", location.href).pathname)) return;
  // La pagina si salva senza parametri: il link di invito contiene il codice del segnalatore
  const chiave = r.mode === "navigate" ? new URL("./", location.href).href : u.origin + u.pathname;
  const rete = fetch(r.mode === "navigate" ? r.url : r, { cache: "no-cache" }).then(async x => {
    if (x.ok) { const copia = x.clone(); await (await caches.open(CACHE)).put(chiave, copia); }
    return x;
  });
  e.waitUntil(rete.catch(() => {}));
  e.respondWith((async () => {
    const salvata = await caches.match(chiave);
    if (!salvata) return rete;
    const attesa = new Promise(ok => setTimeout(() => ok(salvata), 5000)); // segnale debole: dopo 5 secondi apro quella salvata
    return Promise.race([rete.then(x => x.ok ? x : salvata, () => salvata), attesa]);
  })());
});
