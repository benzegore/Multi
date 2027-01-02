// Socle des jeux arbitrés par l'hôte : étapes annoncées à tous à une heure commune, réponses des
// téléphones, tableau des points, fin de partie. Un jeu qui s'en sert déclare `plateau: true`.
//
//   creer(api) {
//     const s = SOCLE(api);
//     return s.jeu({
//       etapes: { manche(m) { … } },      // affichage, sur TOUS les téléphones, à l'heure m.a
//       autres(m) { … },                  // tout autre message (réponses) ; tester s.hote si c'est pour l'arbitre
//       etat(id, neuf) { return [ … ] },  // facultatif : messages à redonner, après l'étape en cours, à un téléphone qui revient
//       sorti(id) { … },                  // facultatif, chez l'hôte : ce téléphone vient de sortir du jeu
//       deposer() { … },                  // facultatif : ce téléphone va sortir : envoyer ce qui ne l'est pas encore, et le renvoyer (return) pour le garder ici
//       lancer() { … }                    // chez l'hôte seulement, au début de la partie
//     });
//   }
window.SOCLE = ({ hote, moi, joueurs, styles, diffuser, ecran, presents }) => {
  const AVANCE = 500;          // une étape est annoncée un peu avant, pour absorber le retard réseau
  const zone = document.getElementById("plateau");
  let minuteurs = [], arbitrage = [], garde, vu = 0, numero = 0, derniere = null;

  const joueur = id => joueurs.find(j => j.id === id);
  const s = {
    hote, moi, zone, joueurs,
    ids: joueurs.map(j => j.id),
    joueur,
    couleur: id => joueur(id).c,                       // indice dans STYLES et DESSINS
    teinte: id => styles[joueur(id).c][0],
    nom: id => DESSINS.nomHtml(joueur(id)),            // à mettre dans du HTML
    badge: id => DESSINS.badge(joueur(id).c),
    virgule: (ms, n = 2) => (ms / 1000).toFixed(n).replace(".", ","),
    melanger(liste) {
      const l = [...liste];
      for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; }
      return l;
    },
    auHasard: l => l[Math.floor(Math.random() * l.length)],
    // ceux de la liste encore connectés ; toute la liste si la connexion ne permet pas de le savoir
    presents(ids = s.ids) {
      const la = presents(), r = ids.filter(id => la.includes(id));
      return r.length ? r : [...ids];
    },
    // heure du contact du doigt (performance.now), pas celle du traitement par le navigateur
    contact(e) {
      const t = performance.now();
      return e.timeStamp > 0 && e.timeStamp <= t ? e.timeStamp : t;
    },

    // ---- affichage ----
    plan(h, f) { minuteurs.push(HORLOGE.a(h, f)); },   // à l'heure commune h ; annulé à l'étape suivante
    apres(ms, f) { minuteurs.push(setTimeout(f, ms)); },
    vider() { minuteurs.forEach(clearTimeout); minuteurs = []; },
    afficher(classe, html) { zone.className = classe; zone.innerHTML = html; },
    // compte à rebours en secondes dans un élément, jusqu'à l'heure commune terme
    rebours(el, terme) {
      (function seconde() {
        const reste = Math.max(0, Math.ceil((terme - HORLOGE.heure()) / 1000 - .02));
        el.textContent = reste;
        if (reste) s.plan(terme - (reste - 1) * 1000, seconde);
      })();
    },
    // lignes : { id, info, gain, total, classe } ; info, gain et total sont facultatifs
    tableau: lignes => `<ol class="tableau${lignes.length > 8 ? " dense" : ""}" style="--l:${Math.ceil(lignes.length / 2)}">` + lignes.map(l =>
      `<li style="--c:${s.teinte(l.id)}" class="${l.classe || ""}${l.id === moi ? " toi" : ""}">${s.badge(l.id)}` +
      `<span><b>${s.nom(l.id)}</b>${l.info ?? ""}</span><strong>${l.gain ?? ""}</strong>` +
      (l.total === undefined ? "" : `<em>Total <b>${l.total}</b></em>`) + "</li>").join("") + "</ol>",
    // lignes déjà triées : { id, rang, pts, unite } ; ou { c, nom, toi, … } pour une équipe (toi : celle de ce téléphone, membres : ses joueurs)
    fin(titre, lignes) {
      s.arreter();
      document.getElementById("verdict").textContent = titre;
      document.getElementById("classement").innerHTML = lignes.map((l, k) => {
        const c = l.id ? s.couleur(l.id) : l.c;
        return `<li class="r${k + 1}${l.id === moi || l.toi ? " toi" : ""}${l.membres ? " equipe" : ""}" style="--c:${l.id ? styles[c][0] : COULEURS[c]};--r:${k}"><b class="rang">${l.rang}</b>` +
          `<span class="perso">${l.id ? DESSINS.badge(c) : DESSINS.badgeEquipe(c)}</span><span class="nom">${l.id ? s.nom(l.id) : l.nom}</span>` +
          `<b class="pts">${l.pts}${l.unite ? `<small>${l.unite}</small>` : ""}</b>${l.membres ? DESSINS.membres(l.membres.map(joueur), moi) : ""}</li>`;
      }).join("");
      ecran("fin");
      SONS.jouer(523, 659, 784, 1046);
    },
    gagnant: id => id === moi ? "Tu gagnes la partie !" : DESSINS.nom(joueur(id)) + " gagne la partie !",
    // classement par points : { id: points } ; les ex æquo ont le même rang
    parPoints(points, unite) {
      const l = s.ids.map(id => ({ id, pts: points[id], unite, rang: 1 + s.ids.filter(x => points[x] > points[id]).length }))
        .sort((a, b) => a.rang - b.rang);
      return [l[1]?.rang === 1 ? "Égalité !" : s.gagnant(l[0].id), l];
    },
    sortie(titre, texte) {
      SUIVI.arretee();
      s.arreter();
      s.afficher("info", `<h2>${titre}</h2><p>${texte}</p><button class="btn prim">Retour à la salle</button>`);
      zone.querySelector("button").onclick = () => window.retourSalle();
    },
    arreter() { s.vider(); arbitrage.forEach(clearTimeout); arbitrage = []; clearTimeout(garde); },

    // ---- arbitrage, chez l'hôte ----
    // Annonce une étape { type, … } et renvoie l'heure de sa fin prévue (duree après son affichage).
    // Envoyée trois fois : un message perdu bloquerait un téléphone, un doublon est ignoré.
    dire(m, duree = 0) {
      const a = HORLOGE.heure() + AVANCE, message = { ...m, k: ++numero, a, suite: a + duree };
      for (const d of [0, 200, 450]) setTimeout(diffuser, d, message);
      return a + duree;
    },
    // comme plan, mais survit aux changements d'étape
    arbitre(h, f) { const t = HORLOGE.a(h, f); arbitrage.push(t); return t; },
    // réponse d'un téléphone, renvoyée jusqu'à l'étape suivante ; l'arbitre doit ignorer les doublons
    // delais : renvois plus rapprochés quand une réponse perdue changerait le vainqueur
    repondre(m, delais = joueurs.length > 8 ? [1500] : [900, 2500]) {   // à plus de 8, limite de messages de Supabase
      const message = { ...m, id: moi };
      diffuser(message);
      for (const d of delais) s.apres(d, () => diffuser(message));
    },

    jeu({ etapes, autres, lancer, etat, sorti, deposer }) {
      const toutes = { arret: m => s.sortie("Partie arrêtée", m.texte || "Plus personne ne joue."), ...etapes };
      // l'hôte a quitté ou perdu la connexion : ne pas laisser les autres bloqués
      const surveiller = h => {
        clearTimeout(garde);
        garde = HORLOGE.a(h + 8000, () => window.hoteMuet(() => s.sortie("Connexion perdue", "L'hôte ne répond plus."),
          () => { if (SOCLE.courant === s && !document.getElementById("jeu").hidden) surveiller(HORLOGE.heure()); }));
      };
      s.afficher("info", "<h2>Prêt ?</h2>");
      return {
        demarrer(_, debut) {
          if (!vu) surveiller(debut);   // la première étape peut arriver juste avant : ne pas raccourcir son délai
          if (hote) lancer();
        },
        // chez l'hôte : de quoi remettre un téléphone dans la partie
        reprise: (id, neuf) => derniere ? [derniere, ...(etat?.(id, neuf) || [])] : [],
        sorti, deposer,
        recevoir(m) {
          if (!Object.hasOwn(toutes, m.type)) return autres?.(m);
          if (m.k <= vu) return;
          vu = m.k;
          derniere = m;
          surveiller(m.suite);
          const montrer = () => {
            if (vu !== m.k) return;
            s.vider();
            toutes[m.type](m);
          };
          // étape redonnée à un téléphone qui revient : tout de suite, les messages suivants en dépendent
          if (m.a <= HORLOGE.heure()) montrer(); else HORLOGE.a(m.a, montrer);
        }
      };
    }
  };
  SOCLE.courant?.arreter();
  return SOCLE.courant = s;
};
