const $ = id => document.getElementById(id);
const STYLES = [["#e8192c","★"],["#1e88ff","❄"],["#ff1493","✿"],["#ff8c00","☀"],
                ["#7b2ff7","♦"],["#00a86b","♣"],["#e0b000","♥"],["#00b8c4","●"]];
const moi = Math.random().toString(36).slice(2, 10);
let canal, hote = false, joueurs = [], enCours = false, jeu;

for (const [id, g] of Object.entries(GAMES)) $("mode").add(new Option(g.name, id));
const invite = new URLSearchParams(location.search).get("salon");
if (invite) { $("code").value = invite; $("creer").hidden = true; }

$("creer").onclick = () => { hote = true; connecter(Math.random().toString(36).slice(2, 6).toUpperCase()); };
$("rejoindre").onclick = () => connecter($("code").value.trim().toUpperCase());

function voile(texte, chiffre) {
  $("voile").hidden = false;
  $("voile").className = chiffre ? "chiffre" : "";
  $("voile").textContent = texte;
}
// envoie à tous, y compris à soi-même
function diffuser(msg) {
  canal.send({ type: "broadcast", event: "m", payload: msg });
  recevoir(msg);
}
function monStyle() { return joueurs.find(j => j.id === moi); }

function afficherAttente() {
  const j = monStyle();
  $("badge").textContent = j ? STYLES[j.c][1] : "…";
  $("badge").style.background = j ? STYLES[j.c][0] : "none";
  $("info").textContent = `${joueurs.length} joueur(s) dans la salle`;
}

function recevoir(m) {
  if (m.type === "joueurs") { joueurs = m.liste; afficherAttente(); }
  else if (m.type === "depart") {
    if (!monStyle()) return;
    enCours = true;
    $("salon").hidden = true;
    $("jeu").hidden = false;
    jeu = GAMES[m.mode].creer({ hote, moi, joueurs: m.joueurs, styles: STYLES, diffuser, voile });
    navigator.wakeLock?.request("screen").catch(() => {});
    let n = 3;
    voile(n, true);
    const t = setInterval(() => {
      if (--n) return voile(n, true);
      clearInterval(t);
      $("voile").hidden = true;
      jeu.demarrer(m.duree);
    }, 1000);
  }
  else if (enCours) jeu.recevoir(m);
}

window.retourSalle = () => {
  enCours = false;
  $("voile").hidden = $("jeu").hidden = true;
  $("salon").hidden = false;
  if (hote) majJoueurs();
};

// l'hôte attribue les couleurs
function majJoueurs() {
  if (enCours) return;
  const presents = Object.keys(canal.presenceState());
  const liste = joueurs.filter(j => presents.includes(j.id));
  for (const id of presents) {
    if (liste.length >= STYLES.length || liste.some(j => j.id === id)) continue;
    const c = STYLES.findIndex((_, i) => !liste.some(j => j.c === i));
    liste.push({ id, c });
  }
  diffuser({ type: "joueurs", liste });
}

function connecter(code) {
  const etat = t => $("etat").textContent = t;
  if (!code) return etat("Indique le code de la salle.");
  if (!window.supabase || !CONFIG.url || !CONFIG.key) return etat("Supabase non chargé ou config.js incomplet.");
  $("creer").disabled = $("rejoindre").disabled = true;
  etat("Connexion…");
  canal = supabase.createClient(CONFIG.url, CONFIG.key)
    .channel("rush:" + code, { config: { presence: { key: moi } } });
  canal
    .on("broadcast", { event: "m" }, ({ payload }) => recevoir(payload))
    .on("presence", { event: "sync" }, () => { if (hote) majJoueurs(); })
    .subscribe(async statut => {
      if (statut === "SUBSCRIBED") {
        await canal.track({ moi });
        $("accueil").hidden = true;
        $("attente").hidden = false;
        etat("Salle " + code);
        if (hote) {
          $("hote").hidden = false;
          $("qr").replaceChildren();
          const lien = location.origin + location.pathname + "?salon=" + code;
          if (window.QRCode) new QRCode($("qr"), { text: lien, width: 200, height: 200 });
        }
      } else if (statut === "CHANNEL_ERROR" || statut === "TIMED_OUT") {
        etat("Connexion impossible : vérifie config.js et recharge la page.");
      }
    });
}

$("lancer").onclick = () => {
  const duree = Math.min(300, Math.max(10, Number($("duree").value) || 30));
  diffuser({ type: "depart", mode: $("mode").value, duree, joueurs });
};
