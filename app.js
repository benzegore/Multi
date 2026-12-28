const $ = id => document.getElementById(id);
const dire = t => $("etat").textContent = t;

for (const [id, jeu] of Object.entries(GAMES)) $("jeu").add(new Option(jeu.name, id));
$("salon").value = new URLSearchParams(location.search).get("salon") || "";

$("entrer").onclick = () => {
  const pseudo = $("pseudo").value.trim();
  const code = $("salon").value.trim().toUpperCase();
  const id = $("jeu").value;
  if (!pseudo || !code) return dire("Indique un pseudo et un code de salon.");
  if (!CONFIG.url || !CONFIG.key) return dire("Complète config.js avec l'adresse et la clé publique Supabase.");
  if (!window.supabase) return dire("La bibliothèque Supabase n'a pas pu être chargée. Vérifie ta connexion.");

  $("entrer").disabled = true;
  dire("Connexion…");

  const moi = { id: Math.random().toString(36).slice(2, 10), pseudo };
  const canal = supabase.createClient(CONFIG.url, CONFIG.key)
    .channel(`salon:${id}:${code}`, { config: { presence: { key: moi.id } } });
  const ecouteurs = { message: [], joueurs: [] };
  let joueurs = [];

  // Interface commune à tous les jeux
  const api = {
    moi,
    joueurs: () => joueurs,
    envoyer: data => canal.send({ type: "broadcast", event: "jeu", payload: { de: moi.id, data } }),
    surMessage: f => ecouteurs.message.push(f),
    surJoueurs: f => { ecouteurs.joueurs.push(f); f(joueurs); }
  };
  GAMES[id].start($("zone"), api);

  canal
    .on("broadcast", { event: "jeu" }, ({ payload }) =>
      ecouteurs.message.forEach(f => f(payload.data, payload.de)))
    .on("presence", { event: "sync" }, () => {
      joueurs = Object.values(canal.presenceState()).map(p => p[0]);
      ecouteurs.joueurs.forEach(f => f(joueurs));
    })
    .subscribe(async statut => {
      if (statut === "SUBSCRIBED") {
        await canal.track(moi);
        $("accueil").hidden = true;
        dire(`Salon ${code}`);
      } else if (statut === "CHANNEL_ERROR" || statut === "TIMED_OUT") {
        dire("Connexion impossible. Vérifie config.js, puis recharge la page.");
      }
    });
};
