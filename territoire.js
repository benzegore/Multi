// Territoire : deux équipes. Chaque touche fait changer la zone d'équipe ; le plus de zones à la fin gagne.
// Téléphones posés et partagés : on ne touche que les zones de l'autre équipe, pour les prendre.
(() => {
  const ZONES = 4;               // par téléphone
  const EQUIPES = 7000;          // affichage des équipes avant de jouer
  const FIGE = 600;              // une zone prise ne peut pas être reprise tout de suite
  const GRACE = 1500;            // temps laissé aux derniers états pour arriver chez l'hôte
  const NOMS = ["Les Rouges", "Les Bleus"];   // formes simples 0 et 1 de dessins.js, pour ne pas les confondre avec les animaux des joueurs

  GAMES.territoire = {
    name: "Territoire",
    plateau: true,
    partage: true,
    min: 2,
    reglages: { duree: 45 },
    consigne: "Deux équipes. Touche les zones adverses pour les prendre !",
    regles: {
      geste: "taper",
      faire: ["Touche les zones de l'autre équipe : elles passent à ta couleur."],
      savoir: [["Attention", "Si tu touches une zone à toi, tu la donnes à l'autre équipe !"],
        ["Équipes", "Les Rouges contre les Bleus, tirés au sort."],
        ["Fin", "L'équipe qui a le plus de zones à la fin du temps gagne."]]
    },
    creer(api) {
      const s = SOCLE(api);
      const duree = api.duree;
      let etats = {}, equipes, miennes = [], enJeu = false, envoye = "";

      const score = () => Object.values(etats).flat().reduce((t, e) => { t[e]++; return t; }, [0, 0]);
      function montrerScore() {
        const [r, b] = score();
        const el = s.zone.querySelector(".score");
        if (el) el.innerHTML = `${DESSINS.badgeEquipe(0)}<b>${r}</b><b>${b}</b>${DESSINS.badgeEquipe(1)}`;
      }
      function peindre(el, e) {
        el.style.setProperty("--c", COULEURS[e]);
        el.innerHTML = DESSINS.cibleEquipe(e);
      }
      // état complet, donc un message perdu est rattrapé par le suivant
      function envoyer(dernier) {
        const texte = miennes.join("");
        if (!dernier && texte === envoye) return;
        envoye = texte;
        api.diffuser({ type: "zones", id: s.moi, z: [...miennes], dernier });
      }

      // ---- arbitrage, chez l'hôte ----
      let finis = null;
      function conclure() {
        if (!finis) return;
        finis = null;
        s.dire({ type: "fin", score: score(), equipes });
      }

      return s.jeu({
        lancer() {
          const ordre = s.melanger(s.ids), moitie = Math.ceil(ordre.length / 2);
          // autant de zones pour chaque équipe au départ
          const depart = Object.fromEntries(s.presents().map(id => [id, s.melanger([0, 0, 1, 1])]));
          const debut = HORLOGE.heure() + 500 + EQUIPES, terme = debut + duree * 1000;
          finis = new Set();
          s.dire({ type: "equipes", equipes: [ordre.slice(0, moitie), ordre.slice(moitie)], depart, debut, terme }, EQUIPES + duree * 1000 + GRACE);
          s.arbitre(terme + GRACE, conclure);
        },
        etapes: {
          equipes(m) {
            equipes = m.equipes;
            etats = { ...m.depart };
            miennes = [...(m.depart[s.moi] || [])];
            const mienne = m.equipes[0].includes(s.moi) ? 0 : 1;
            s.afficher("equipes", m.equipes.map((ids, e) => `<div style="--c:${COULEURS[e]}"><h2>${NOMS[e]}</h2><ul${ids.length > 4 ? ' class="dense"' : ""}>` +
              ids.map(id => `<li>${s.badge(id)}<span>${s.nom(id)}</span></li>`).join("") + "</ul></div>").join("") +
              `<p>${DESSINS.nomHtml(s.joueur(s.moi))}, tu joues avec ${NOMS[mienne].toLowerCase()}. Pose ton téléphone.</p>`);
            if (!miennes.length) return;
            s.plan(m.debut, () => {
              s.afficher("grille quatre", '<div class="tuile"></div><div class="tuile"></div><div class="barre"><div class="score"></div><b class="chiffre"></b></div><div class="tuile"></div><div class="tuile"></div>');
              const pris = Array(ZONES).fill(-Infinity);
              enJeu = true;
              s.zone.querySelectorAll(".tuile").forEach((el, i) => {
                peindre(el, miennes[i]);
                el.onpointerdown = e => {
                  e.preventDefault();
                  const t = performance.now();
                  if (!enJeu || t - pris[i] < FIGE) return;
                  pris[i] = t;
                  miennes[i] = 1 - miennes[i];
                  etats[s.moi] = [...miennes];
                  peindre(el, miennes[i]);
                  DESSINS.scintiller(el, COULEURS[miennes[i]]);
                  navigator.vibrate?.(40);
                  SONS.jouer(miennes[i] ? 660 : 550);
                  montrerScore();
                };
              });
              montrerScore();
              s.rebours(s.zone.querySelector(".chiffre"), m.terme);
              // un message est reçu par tous : à 16, chacun n'envoie que toutes les 5 s, et pas en même temps
              const pas = Math.max(2000, s.ids.length * 320);
              (function boucle(d) { s.apres(d, () => { if (enJeu) { envoyer(); boucle(pas); } }); })(pas * (1 + s.ids.indexOf(s.moi) / s.ids.length));
              s.plan(m.terme, () => {
                enJeu = false;
                s.zone.classList.add("finie");
                envoyer(true);
                s.apres(500, () => envoyer(true));
              });
            });
          },
          fin(m) {
            enJeu = false;
            const [r, b] = m.score, ordre = b > r ? [1, 0] : [0, 1];
            s.fin(r === b ? "Égalité !" : NOMS[ordre[0]] + " gagnent !", ordre.map((e, k) => ({ c: e, toi: m.equipes[e].includes(s.moi), membres: m.equipes[e], nom: NOMS[e], pts: m.score[e], unite: m.score[e] > 1 ? "zones" : "zone", rang: r === b ? 1 : k + 1 })));
          }
        },
        deposer() { if (!enJeu) return; envoyer(); return { type: "zones", id: s.moi, z: miennes }; },
        etat: () => Object.entries(etats).map(([id, z]) => ({ type: "zones", id, z })),
        autres(m) {
          if (m.type !== "zones" || !(m.id in etats)) return;
          if (m.id === s.moi) {                // déjà à jour, sauf au retour dans la partie
            if (enJeu) return;
            miennes = [...m.z];
          }
          etats[m.id] = m.z;
          montrerScore();
          if (!s.hote || !m.dernier || !finis) return;
          finis.add(m.id);
          if (Object.keys(etats).every(id => finis.has(id))) conclure();
        }
      });
    }
  };
})();
