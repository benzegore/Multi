const $ = id => document.getElementById(id);
const STYLES = [["#e8192c","★"],["#1e88ff","❄"],["#ff1493","✿"],["#ff8c00","☀"],
                ["#7b2ff7","♦"],["#00a86b","♣"],["#e0b000","♥"],["#00b8c4","●"],
                // à partir du 9e joueur
                ["#a6e800","⚡"],["#8e0f4f","☾"],["#b8d8ff","✚"],["#8a4b1c","♛"],
                ["#5c6470","🐟"],["#ffb3a0","🍄"],["#6b7a1a","⧗"],["#a03ac0","🐱"]];
const moi = Math.random().toString(36).slice(2, 10);
let canal, pseudo = "", hote = false, joueurs = [], enCours = false, jeu, mode = "rush";

for (const [id, g] of Object.entries(GAMES)) $("mode").add(new Option(g.name, id));
$("mode").value = mode;   // le navigateur peut avoir gardé l'ancien choix
$("mode").onchange = () => {
  // chaque réglage indique son jeu dans data-jeu (index.html)
  document.querySelectorAll("[data-jeu]").forEach(e => { e.hidden = e.dataset.jeu !== $("mode").value; });
  etat("");
  majJoueurs();           // les autres téléphones affichent la règle du jeu choisi
};
const invite = new URLSearchParams(location.search).get("salon");
$("affiche").innerHTML = DESSINS.affiche();

$("creer").onclick = () => { hote = true; demanderPseudo(Math.random().toString(36).slice(2, 6).toUpperCase()); };
$("rejoindre").onclick = $("reessayer").onclick = scanner;
$("annuler").onclick = () => { SCANNER.arreter(); ecran("accueil"); };
$("saisie").onsubmit = e => {
  e.preventDefault();
  const code = $("code").value.trim().toUpperCase();
  if (!code) return void ($("messagescan").textContent = "Indique le code de la salle.");
  SCANNER.arreter();
  demanderPseudo(code);
};
// passage obligé avant d'entrer dans une salle ; le dernier pseudo est proposé
function demanderPseudo(code) {
  try { $("pseudo").value = localStorage.getItem("rush-pseudo") || ""; } catch {}
  ecran("entree");
  $("pseudo").focus();
  $("formpseudo").onsubmit = e => {
    e.preventDefault();
    pseudo = $("pseudo").value.trim();
    if (!pseudo) { $("pseudo").value = ""; return void $("formpseudo").reportValidity(); }
    try { localStorage.setItem("rush-pseudo", pseudo); } catch {}
    ecran("accueil");
    connecter(code);
  };
}
$("renoncer").onclick = () => { hote = false; ecran("accueil"); };
// l'appareil photo ne reste pas allumé quand on quitte l'application
document.addEventListener("visibilitychange", () => {
  if (document.hidden && !$("scan").hidden) { SCANNER.arreter(); ecran("accueil"); }
});

function scanner() {
  ecran("scan");
  $("reessayer").hidden = true;
  $("secours").open = false;
  const message = t => { if ($("messagescan").textContent !== t) $("messagescan").textContent = t; };
  SCANNER.demarrer({
    message,
    trouve(code) { navigator.vibrate?.(80); demanderPseudo(code); },
    echec(t) { message(t); $("reessayer").hidden = false; $("secours").open = true; }
  });
}

function ecran(nom) {
  for (const e of ["accueil", "partage", "installation", "scan", "entree", "salle", "jeu", "fin"]) $(e).hidden = e !== nom;
  scrollTo(0, 0);
}
function etat(texte) { document.querySelectorAll(".etat").forEach(e => { e.textContent = texte; }); }
function compte(n) {
  $("compte").hidden = !n;
  $("compte").innerHTML = `<span>${n || ""}</span>`;
  if (n) SONS.jouer(n === 1 ? 660 : 440);
}
function envoyer(msg) { canal.send({ type: "broadcast", event: "m", payload: msg }); }
// envoie à tous, y compris à soi-même
function diffuser(msg) {
  envoyer(msg);
  recevoir(msg);
}
function monStyle() { return joueurs.find(j => j.id === moi); }

function afficherAttente() {
  const j = monStyle();
  $("badge").innerHTML = j ? DESSINS.badge(j.c) : "";
  $("nom").textContent = j ? DESSINS.nom(j) : "En attente…";
  SONS.besoin(!!GAMES[mode].son);
  $("consigne").textContent = j ? GAMES[mode].consigne : "Tu joueras dès que l'hôte te donne une place.";
  $("info").textContent = joueurs.length + (joueurs.length > 1 ? " joueurs dans la salle" : " joueur dans la salle");
  // ne recrée que les nouveaux badges, pour n'animer que les arrivées
  const groupe = $("groupe");
  for (const li of [...groupe.children]) if (!joueurs.some(p => p.id === li.dataset.id)) li.remove();
  for (const p of joueurs) {
    if ([...groupe.children].some(li => li.dataset.id === p.id)) continue;
    const li = document.createElement("li");
    li.dataset.id = p.id;
    li.className = p.id === moi ? "toi" : "";
    li.innerHTML = DESSINS.badge(p.c) + `<span>${DESSINS.nomHtml(p)}</span>`;
    groupe.append(li);
  }
}

function recevoir(m) {
  if (HORLOGE.recevoir(m)) return;
  if (m.type === "joueurs") { joueurs = m.liste; mode = m.mode; afficherAttente(); }
  else if (m.type === "depart") {
    if (!monStyle()) return;
    enCours = true;
    ecran("jeu");
    $("jeu").dataset.mode = m.mode;
    $("temps").textContent = m.mode === "rush" ? m.duree : "";
    jeu = GAMES[m.mode].creer({ hote, moi, joueurs: m.joueurs, styles: STYLES, diffuser, ecran, zones: m.zones, manches: m.manches,
      presents: () => Object.keys(canal.presenceState()) });
    navigator.wakeLock?.request("screen").catch(() => {});
    // tous les téléphones suivent la même horloge, quel que soit leur retard réseau
    HORLOGE.secours(m.h);
    const debut = m.a + 3000;
    $("compte").hidden = false;
    $("compte").textContent = "";
    HORLOGE.a(m.a, function pas() {
      const n = Math.ceil((debut - HORLOGE.heure()) / 1000 - .02);
      if (n <= 0) { compte(0); return jeu.demarrer(m.duree, debut); }
      compte(Math.min(3, n));
      HORLOGE.a(debut - (n - 1) * 1000, pas);
    });
  }
  else if (enCours) jeu.recevoir(m);
}

window.retourSalle = () => {
  enCours = false;
  ecran("salle");
  if (hote) majJoueurs();
};

// l'hôte attribue les couleurs
function majJoueurs() {
  if (enCours) return;
  const etats = canal.presenceState(), presents = Object.keys(etats);
  const liste = joueurs.filter(j => presents.includes(j.id));
  for (const id of presents) {
    if (liste.length >= STYLES.length || liste.some(j => j.id === id)) continue;
    const c = STYLES.findIndex((_, i) => !liste.some(j => j.c === i));
    liste.push({ id, c, nom: etats[id][0]?.nom });
  }
  diffuser({ type: "joueurs", liste, mode: $("mode").value });
}

function connecter(code) {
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
        await canal.track({ moi, nom: pseudo });
        HORLOGE.demarrer({ envoyer, moi, hote });
        etat("");
        if ($("accueil").hidden) return;   // reconnexion : garder l'écran en cours
        ecran("salle");
        afficherAttente();
        $("codesalle").textContent = code;
        if (hote) {
          $("hote").hidden = $("qr").hidden = false;
          $("attente").textContent = "Scanne pour rejoindre";
          $("qr").replaceChildren();
          const lien = location.origin + location.pathname + "?salon=" + code;
          if (window.QRCode) new QRCode($("qr"), { text: lien, width: 400, height: 400 });
        }
      } else if (statut === "CHANNEL_ERROR" || statut === "TIMED_OUT") {
        etat("Connexion impossible : vérifie config.js et recharge la page.");
      }
    });
}

$("lancer").onclick = () => {
  const min = GAMES[$("mode").value].min || 1;
  if (joueurs.length < min) return etat(`Il faut au moins ${min} joueurs.`);
  etat("");
  const duree = Math.min(300, Math.max(10, Number($("duree").value) || 30));
  const manches = Math.min(20, Math.max(3, Math.round(Number($("manches").value)) || 3));
  // départ un peu dans le futur, le temps que le message arrive partout
  const h = HORLOGE.heure();
  diffuser({ type: "depart", mode: $("mode").value, duree, zones: Number($("zones").value), manches, joueurs, h, a: h + 800 });
};
$("retour").onclick = () => window.retourSalle();
$("quitter").onclick = () => location.replace(location.pathname);
// lien ouvert depuis l'appareil photo du téléphone : entrée directe dans la salle
if (invite) demanderPseudo(invite.trim().toUpperCase());
