// Réseau d'abord : une mise à jour du dépôt est visible dès l'ouverture suivante.
// Le cache ne sert que si le réseau ne répond pas.
const PREFIXE = "rush-";
const CACHE = PREFIXE + "v34";
const FICHIERS = ["./", "style.css", "bangers.woff2", "comic-neue.woff2", "config.js", "dessins.js", "fete.js", "horloge.js", "veille.js", "scanner.js", "jsqr.js", "rush.js", "memory.js", "reflexe.js", "duel.js", "suivi.js", "retour.js", "socle.js", "bombe.js", "intrus.js", "chrono.js", "territoire.js", "imposteur.js", "taupe.js", "taupe-taupe.webp", "taupe-herisson.webp", "taupe-foret1.webp", "taupe-foret2.webp", "coffre.js", "sangfroid.js", "dessin.js", "quidenous.js", "brasdefer.js", "pluspetit.js", "equilibriste.js", "pasdeuxfois.js", "dernier.js", "bombetable.js", "chaises.js", "doigts.js", "bonneteau.js", "morceaux.js", "app.js", "installer.js", "manifest.webmanifest", "icon-192.png"];
const CDN = ["https://cdn.jsdelivr.net", "https://cdnjs.cloudflare.com"];

self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c =>
    c.addAll(FICHIERS.map(f => new Request(f, { cache: "no-cache" })))));
});

self.addEventListener("activate", e => {
  // le domaine github.io est partagé avec les autres dépôts : ne supprimer que nos caches
  e.waitUntil(caches.keys()
    .then(noms => Promise.all(noms.filter(n => n.startsWith(PREFIXE) && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (e.request.url.startsWith(self.registration.scope)) e.respondWith(reseauDabord(e.request, url));
  else if (CDN.includes(url.origin)) e.respondWith(cacheDabord(e.request));
  // tout le reste (Supabase) passe sans interception
});

async function reseauDabord(requete, url) {
  const cache = await caches.open(CACHE);
  const cle = url.origin + url.pathname;   // sans ?salon=CODE
  try {
    const reponse = await fetch(requete.url, { cache: "no-cache" });
    if (reponse.ok) await cache.put(cle, reponse.clone());
    return reponse;
  } catch (erreur) {
    const copie = await cache.match(cle);
    if (copie) return copie;
    throw erreur;
  }
}

// les bibliothèques ont leur version dans l'adresse : leur contenu ne change pas
async function cacheDabord(requete) {
  const cache = await caches.open(CACHE);
  const copie = await cache.match(requete.url);
  if (copie) return copie;
  const reponse = await fetch(requete.url).catch(() => fetch(requete));
  if (reponse.ok) await cache.put(requete.url, reponse.clone());
  return reponse;
}
