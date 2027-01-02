const $ = id => document.getElementById(id);
const STYLES = DESSINS.teintes.map(t => [t]);   // une couleur par joueur, 16 joueurs au plus
let moi = Math.random().toString(36).slice(2, 10);      // gardé quand le joueur revient après une sortie accidentelle
let client, salon, canal, pseudo = "", hote = false, joueurs = [], enCours = false, jeu, mode = "rush";

// règles affichées avant la partie : { id, duree, zones, manches }, ou null ; prets : ceux qui ont touché « J'ai compris »
// départ de la partie en cours ; téléphones cachés (écran éteint, autre application) ; joueurs absents : heure de leur disparition
let departEnCours = null, hoteSilencieux = false;
const caches = new Set(), absents = new Map(), couleurs = new Map();
const PATIENCE = 8000;      // un joueur qui disparaît garde sa place et son animal pendant ce temps
let regles = null, prets = new Set(), entre = false, dernierDepart, annonce = 0, reglesFinies = 0;

for (const [titre, partage] of [["Téléphones posés sur la table", true], ["Chacun son téléphone", false]]) {
  const groupe = document.createElement("optgroup");
  groupe.label = titre;
  for (const [id, g] of Object.entries(GAMES)) if (!!g.partage === partage) groupe.append(new Option(g.name, id));
  $("mode").append(groupe);
}
$("mode").value = mode;   // le navigateur peut avoir gardé l'ancien choix
$("mode").onchange = e => {
  // un jeu déclare les réglages dont il se sert, avec leur valeur de départ : reglages: { manches: 3 }
  const choisis = GAMES[$("mode").value].reglages || {};
  document.querySelectorAll("[data-reglage]").forEach(e => {
    e.hidden = !(e.dataset.reglage in choisis);
    if (!e.hidden) $(e.dataset.reglage).value = choisis[e.dataset.reglage];
  });
  etat("");
  if (!e.sansEnvoi) majJoueurs();           // les autres téléphones affichent la règle du jeu choisi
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
    VEILLE.activer();     // ici, pendant la touche : certains téléphones l'exigent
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

// victoire : seulement pour la page de fin d'un jeu sans rang (équipes, tous ensemble)
function ecran(nom, victoire) {
  for (const e of ["accueil", "partage", "installation", "scan", "entree", "revenir", "salle", "regles", "jeu", "fin"]) $(e).hidden = e !== nom;
  SUIVI.ecran(nom);
  couleurPage(nom);
  scrollTo(0, 0);
  if (nom === "fin") FETE.fin(victoire, joueurs.length);
  else FETE.arreter();
}
// salle, règles et attentes : la page prend la couleur du joueur, pour qu'il la retienne avant de jouer
function couleurPage(nom) {
  const j = ["salle", "regles", "jeu"].includes(nom) && monStyle(), page = document.documentElement;
  page.classList.toggle("ma-couleur", !!j);
  const { fond, encre } = j ? DESSINS.page(j.c) : { fond: "#ffd60a" };
  if (j) { page.style.setProperty("--moi", fond); page.style.setProperty("--encre", encre); }
  document.querySelector('meta[name="theme-color"]').content = fond;   // barre du haut du téléphone
}
function etat(texte) { document.querySelectorAll(".etat").forEach(e => { e.textContent = texte; }); }
function compte(n) {
  $("compte").hidden = !n;
  $("compte").innerHTML = `<span>${n || ""}</span>`;
  if (n) SONS.jouer(n === 1 ? 660 : 440);
}
const JEU_VIDE = $("jeu").innerHTML;
function envoyer(msg) { canal.send({ type: "broadcast", event: "m", payload: msg }); }
// envoie à tous, y compris à soi-même
function diffuser(msg) {
  envoyer(msg);
  recevoir(msg);
}
function monStyle() { return joueurs.find(j => j.id === moi); }

function afficherAttente() {
  const j = monStyle();
  if (!$("salle").hidden) couleurPage("salle");
  $("badge").innerHTML = j ? DESSINS.badge(j.c) : "";
  $("nom").textContent = j ? DESSINS.nom(j) : "En attente…";
  SONS.besoin(true);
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
  if (m.type === "joueurs") { if (m.v < annonce) return; annonce = m.v; joueurs = m.liste; mode = m.mode; SUIVI.salle(GAMES[mode].name, joueurs.length); afficherAttente(); suivreRegles(m); }
  else if (m.type === "pret") { if (regles?.id === m.r) { prets.add(m.id); afficherPrets(); } }
  else if (m.type === "revenir") { if (hote) accueillir(m); }
  else if (m.type === "retablir") { if (m.pour === moi) reprendrePartie(m); }
  else if (m.type === "revenu") { if (!hote && (hoteSilencieux || (!enCours && departEnCours))) demanderReprise(); }      // l'hôte est de retour
  else if (m.type === "arretee") { if (!hote) arreterPartie("Le téléphone de l'hôte est sorti du jeu : la partie s'est arrêtée."); }
  else if (m.type === "quitte") { absents.set(m.id, -Infinity); if (hote) majJoueurs(); }
  else if (m.type === "sorti") { caches.add(m.id); if (enCours && hote) jeu.sorti?.(m.id); }
  else if (m.type === "depart") {
    if (m.a === dernierDepart || !m.joueurs.some(j => j.id === moi)) return;   // envoyé plusieurs fois
    dernierDepart = m.a;
    departEnCours = m;
    hoteSilencieux = false;
    enCours = true;
    regles = null;
    reglesFinies = m.r;
    ecran("jeu");
    if (hote) SUIVI.compter(m.mode, GAMES[m.mode].name, m.joueurs.length, m.joueurs.map(j => j.nom || ""));   // statistiques d'admin.html
    // aucun reste du jeu précédent (tuiles, classes, éléments ajoutés)
    $("jeu").innerHTML = JEU_VIDE;
    delete $("jeu").dataset.equipe;
    $("jeu").dataset.mode = m.mode;
    $("jeu").classList.toggle("plein", !!GAMES[m.mode].plateau);
    $("temps").textContent = m.mode === "rush" ? m.duree : "";
    jeu = GAMES[m.mode].creer({ hote, moi, joueurs: m.joueurs, styles: STYLES, diffuser, ecran, zones: m.zones, manches: m.manches, duree: m.duree, points: m.points,
      presents: () => {
        const la = Object.keys(canal.presenceState()), vus = la.filter(id => !caches.has(id));
        return GAMES[m.mode].partage && vus.length ? vus : la;      // sur la table, rien sur un téléphone à l'écran éteint
      } });
    VEILLE.activer();
    // tous les téléphones suivent la même horloge, quel que soit leur retard réseau
    HORLOGE.secours(m.h);
    const debut = m.a + 3000;
    if (m.reprise && HORLOGE.heure() >= debut) { compte(0); return jeu.demarrer(m.duree, debut); }      // revenu en cours de partie
    $("compte").hidden = false;
    $("compte").textContent = "";
    HORLOGE.a(m.a, function pas() {
      const n = Math.ceil((debut - HORLOGE.heure()) / 1000 - .02);
      if (n <= 0) { compte(0); return jeu.demarrer(m.duree, debut); }
      compte(Math.min(3, n));
      HORLOGE.a(debut - (n - 1) * 1000, pas);
    });
  }
  else if (enCours) {
    if (m.type === "ecran" && !m.cache) caches.delete(m.id);
    jeu.recevoir(m);
  } else if (m.type === "ecran" && !m.cache) caches.delete(m.id);
}

// ---- sortie accidentelle et retour dans la partie (voir retour.js) ----
// Le téléphone demande à l'hôte où en est la partie ; l'hôte répond avec le départ et l'étape en cours.
let demandes = [], essaiReprise;
function demanderReprise(echec, succes) {
  demandes.push({ echec, succes });
  if (demandes.length > 1) return;
  let n = 0;
  (function essai() {
    if (n++ === 4) { const d = demandes; demandes = []; return d.forEach(x => x.echec?.()); }
    envoyer({ type: "revenir", id: moi, neuf: dernierDepart === undefined });      // neuf : la page a été rechargée
    essaiReprise = setTimeout(essai, 1500);
  })();
}
function accueillir({ id, neuf }) {
  caches.delete(id);
  absents.delete(id);
  const dedans = enCours && departEnCours.joueurs.some(j => j.id === id);
  envoyer({ type: "retablir", pour: id, ...(dedans && { depart: { ...departEnCours, h: HORLOGE.heure() }, finie: !$("fin").hidden, suite: jeu.reprise?.(id, neuf) || [] }) });
  if (!enCours) majJoueurs();
}
function reprendrePartie({ depart, finie, suite }) {
  clearTimeout(essaiReprise);
  const d = demandes;
  demandes = [];
  hoteSilencieux = false;
  if (!depart) {                       // l'hôte est dans la salle : la partie est finie, ou pas commencée
    if (!$("revenir").hidden || (enCours && !$("jeu").hidden)) arreterPartie("");
  } else if (depart.a !== dernierDepart) {
    joueurs = depart.joueurs;
    mode = depart.mode;
    recevoir({ ...depart, reprise: true });
    suite.forEach(m => jeu.recevoir(m));
    const depot = avant?.depot;
    if (depot?.a === depart.a) jeu.recevoir(depot.m);
  } else if (enCours) suite.forEach(m => { if (!m.rendu) jeu.recevoir(m); });
  else if (!finie) return location.reload();      // sorti de la partie par erreur : elle est reprise au chargement
  d.forEach(x => x.succes?.());
}
// retour à la salle sans passer par les résultats
function arreterPartie(texte) {
  const jouait = enCours || !$("revenir").hidden;
  enCours = false;
  SOCLE.courant?.arreter();
  if (!jouait) return;
  compte(0);
  ecran("salle");
  afficherAttente();
  etat(texte);
}
// l'hôte n'a rien dit depuis trop longtemps : lui demander avant d'annoncer une connexion perdue
window.hoteMuet = (echec, succes) => hote ? succes() : demanderReprise(() => { hoteSilencieux = true; echec(); }, succes);

// La page est de nouveau visible. Connexion coupée pendant l'absence, ou peut-être morte sans le savoir : en ouvrir une neuve.
RETOUR.suivre(() => {
  if (!canal) return;
  // gardé aussi dans ce téléphone : un message envoyé pendant que la page se ferme peut se perdre
  const depot = enCours && jeu.deposer?.();
  RETOUR.noter({ depot: depot && { a: dernierDepart, m: { ...depot, rendu: true } } });
  diffuser({ type: "sorti", id: moi });
}, duree => {
  if (!canal || !entre) return;
  if (duree > 5000 || client.realtime?.isConnected?.() === false) relier(); else annoncerRetour();
});
function annoncerRetour() {
  diffuser({ type: "ecran", id: moi, cache: false });
  if (hote) envoyer({ type: "revenu" }); else demanderReprise();
}
function quitter() {
  RETOUR.oublier();
  if (canal) envoyer({ type: "quitte", id: moi });
  setTimeout(() => location.replace(location.pathname), 120);      // le temps que le message parte
}

window.retourSalle = () => {
  enCours = false;
  if (!hoteSilencieux) departEnCours = null;      // sinon la partie continue peut-être : y revenir quand l'hôte répond
  ecran("salle");
  if (hote) majJoueurs();
};

// l'hôte attribue les couleurs
function majJoueurs() {
  if (enCours) return;
  const etats = canal.presenceState(), presents = Object.keys(etats);
  const liste = joueurs.filter(j => presents.includes(j.id) || performance.now() - (absents.get(j.id) ?? -Infinity) < PATIENCE);
  for (const id of presents) {
    if (liste.length >= STYLES.length || liste.some(j => j.id === id)) continue;
    const libre = i => !liste.some(j => j.c === i), avant = couleurs.get(id);      // un joueur qui revient retrouve son animal
    const c = avant !== undefined && libre(avant) ? avant : STYLES.findIndex((_, i) => libre(i));
    liste.push({ id, c, nom: etats[id][0]?.nom });
  }
  for (const j of liste) couleurs.set(j.id, j.c);
  RETOUR.noter({ joueurs: liste, mode: $("mode").value });
  diffuser({ type: "joueurs", liste, mode: $("mode").value, regles, prets: [...prets], v: HORLOGE.heure() });
}
// note qui disparaît et qui revient, même pendant une partie
function suivrePresences() {
  const la = Object.keys(canal.presenceState());
  for (const j of joueurs) {
    if (la.includes(j.id)) { absents.delete(j.id); continue; }
    if (!absents.has(j.id)) absents.set(j.id, performance.now());
    else if (absents.get(j.id) !== -Infinity) continue;
    if (enCours) jeu.sorti?.(j.id); else setTimeout(majJoueurs, PATIENCE + 100);
  }
}
// renvoyé une fois, au cas où le message se perde
function majRegles() { majJoueurs(); setTimeout(majJoueurs, 500); }

// ---- règles du jeu, affichées à tous avant chaque partie ----
// L'état des règles voyage avec la liste des joueurs : un téléphone qui arrive en retard les voit aussi.
function suivreRegles(m) {
  if (m.regles && m.regles.id <= reglesFinies) return;   // la partie a déjà démarré : message en retard
  if (m.regles && monStyle()) {
    if (regles?.id !== m.regles.id || $("regles").hidden) montrerRegles(m.regles);
    m.prets.forEach(id => prets.add(id));
    afficherPrets();
  } else if (!$("regles").hidden) {      // l'hôte est revenu à la salle
    regles = null;
    ecran("salle");
  }
}
function montrerRegles(r) {
  if (regles?.id !== r.id) prets = new Set();
  regles = r;
  enCours = false;
  setTimeout(FETE.preparer, 400);
  const g = GAMES[mode];
  $("titreregles").textContent = g.name;
  $("postes").textContent = g.partage ? "Posez tous les téléphones sur la table." : "Chacun garde son téléphone en main.";
  // le joueur voit quel symbole est le sien, dans tous les jeux
  const j = monStyle(), symbole = $("monsymbole");
  symbole.hidden = !j;
  $("garde").textContent = g.partage ? "Pose ce téléphone, tu es" : "Garde ce téléphone, tu es";
  $("postes").hidden = !symbole.hidden;
  if (j) {
    symbole.style.setProperty("--c", STYLES[j.c][0]);
    symbole.querySelector("span").innerHTML = DESSINS.badge(j.c);
    symbole.querySelector("b").textContent = DESSINS.nom(j);
  }
  // ce que le joueur fait à l'écran d'abord, en grand ; le reste (points, manches…) à part. Un simple tableau de textes : tout est « à savoir »
  let textes = typeof g.regles === "function" ? g.regles(r) : g.regles || {};
  if (Array.isArray(textes)) textes = { savoir: textes.map(t => ["", t]) };
  const balise = (nom, texte) => Object.assign(document.createElement(nom), { textContent: texte });
  $("geste").innerHTML = DESSINS.geste(textes.geste);
  $("faire").replaceChildren(...(textes.faire || [g.consigne]).map(t => balise("p", t)));
  $("savoir").replaceChildren(...(textes.savoir || []).map(([titre, texte]) => {
    const li = document.createElement("li");
    if (titre) li.append(balise("b", titre));
    li.append(balise("p", texte));
    return li;
  }));
  $("forcer").hidden = !hote;
  $("renoncerregles").textContent = hote ? "Retour" : "Quitter";
  $("pret").disabled = false;
  $("pret").textContent = "J'ai compris";
  ecran("regles");
}
function afficherPrets() {
  const n = joueurs.filter(j => prets.has(j.id)).length;
  $("prets").textContent = `${n} / ${joueurs.length} ${n > 1 ? "prêts" : "prêt"}`;
  if (hote && regles && !enCours && n === joueurs.length) partir();
}
$("pret").onclick = () => {
  const r = regles.id;
  $("pret").disabled = true;
  $("pret").textContent = "On attend les autres…";
  diffuser({ type: "pret", id: moi, r });
  // renvoyé une fois, au cas où le message se perde
  setTimeout(() => { if (regles?.id === r) diffuser({ type: "pret", id: moi, r }); }, 1500);
};
$("forcer").onclick = () => partir();
$("renoncerregles").onclick = () => {
  if (!hote) return quitter();
  regles = null;
  ecran("salle");
  majRegles();
};
// départ un peu dans le futur, le temps que le message arrive partout ; envoyé trois fois, au cas où il se perde
function partir() {
  if (!regles || enCours) return;
  const h = HORLOGE.heure(), { duree, zones, manches, points } = regles;
  const depart = { type: "depart", r: regles.id, mode, duree, zones, manches, points, joueurs: joueurs.slice(0, GAMES[mode].max), h, a: h + 1000 };
  diffuser(depart);
  for (const d of [200, 450]) setTimeout(envoyer, d, { ...depart, h: h + d });
}

function connecter(code) {
  if (!window.supabase || !CONFIG.url || !CONFIG.key) return etat("Supabase non chargé ou config.js incomplet.");
  $("creer").disabled = $("rejoindre").disabled = true;
  etat("Connexion…");
  salon = code;
  RETOUR.noter({ code, moi, pseudo, hote, ...(hote && { origine: HORLOGE.origine() }) });
  relier();
}
// ouvre la connexion à la salle ; rappelée si elle est morte pendant que la page était cachée
function relier() {
  const code = salon, ancienClient = client, ancien = canal;
  client = supabase.createClient(CONFIG.url, CONFIG.key);
  const actuel = canal = client.channel("rush:" + code, { config: { presence: { key: moi } } });
  ancienClient?.removeChannel?.(ancien);
  canal
    .on("broadcast", { event: "m" }, ({ payload }) => recevoir(payload))
    .on("presence", { event: "sync" }, () => {
      if (!hote || canal !== actuel) return;
      suivrePresences();
      majJoueurs();
      SUIVI.presents(Object.values(canal.presenceState()).map(e => e[0]?.nom || ""));   // même pendant une partie
    })
    .subscribe(async statut => {
      if (canal !== actuel) return;
      if (statut === "SUBSCRIBED") {
        await canal.track({ moi, nom: pseudo });
        HORLOGE.demarrer({ envoyer, moi, hote });
        etat("");
        if (entre) return annoncerRetour();   // reconnexion : garder l'écran en cours
        entre = true;
        if (hote) SUIVI.demarrer(client);   // pour admin.html
        const revient = !$("revenir").hidden;
        if (revient && hote) envoyer({ type: "arretee" });      // la partie vivait dans la page de l'hôte : elle est perdue, pas la salle
        if (revient && !hote) setTimeout(() => {                // le temps de régler l'horloge
          envoyer({ type: "ecran", id: moi, cache: false });
          demanderReprise(() => { if ($("revenir").hidden) return; RETOUR.oublier(); location.replace(location.pathname); });
        }, 400);
        else if (!regles) ecran("salle");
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
        etat(entre ? "Connexion coupée, nouvel essai…" : "Connexion impossible : vérifie config.js et recharge la page.");
      }
    });
}

$("lancer").onclick = () => {
  const min = GAMES[$("mode").value].min || 1;
  if (joueurs.length < min) return etat(`Il faut au moins ${min} joueurs.`);
  const max = GAMES[$("mode").value].max || STYLES.length;
  if (joueurs.length > max) return etat(`Ce jeu se joue à ${max} au plus, vous êtes ${joueurs.length}.`);
  etat("");
  const duree = Math.min(300, Math.max(10, Number($("duree").value) || 30));
  const manches = Math.min(20, Math.max(3, Math.round(Number($("manches").value)) || 3));
  regles = { id: Date.now(), duree, zones: Number($("zones").value), manches, points: Number($("points").value) };
  prets = new Set();
  majRegles();            // affiche les règles sur tous les téléphones
};
$("retour").onclick = () => window.retourSalle();
$("quitter").onclick = $("abandonner").onclick = quitter;
// lien ouvert depuis l'appareil photo du téléphone : entrée directe dans la salle
const entrer = () => { if (invite) demanderPseudo(invite.trim().toUpperCase()); };
// page rechargée ou rouverte juste après une sortie : retour dans la même salle, avec le même animal
const avant = RETOUR.ancienne();
if (!avant || location.search.includes("installer") || (invite && invite.trim().toUpperCase() !== avant.code)) entrer();
else RETOUR.libre(avant.moi).then(oui => {
  if (!oui) return entrer();
  ({ moi, pseudo, hote } = avant);
  if (hote) {
    HORLOGE.reprendre(avant.origine);
    joueurs = avant.joueurs || [];
    for (const j of joueurs) { couleurs.set(j.id, j.c); absents.set(j.id, performance.now()); }
    if (GAMES[avant.mode]) { $("mode").value = mode = avant.mode; $("mode").onchange.call(null, { sansEnvoi: true }); }
    setTimeout(() => majJoueurs(), PATIENCE + 100);
  }
  ecran("revenir");
  connecter(avant.code);
});
