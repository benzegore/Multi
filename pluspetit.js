// Le Plus Petit : chacun choisit un nombre en secret. Le plus petit nombre choisi par une seule personne gagne.
// Si aucun nombre n'est unique, le point reste en jeu et s'ajoute à la manche suivante.
(() => {
  const CHOISIR = 25000;
  const CHANGER = 1500;                       // tous ont choisi : court délai pour changer d'avis
  const RESULTAT = n => n > 8 ? 9000 : 7000;
  const VIDES = 3;
  const MAXIMUM = n => Math.max(6, n + 2);    // de 1 à 6 jusqu'à 4 joueurs, de 1 à 18 à 16 joueurs

  // choix : { id: nombre } ; renvoie l'id du gagnant, ou null si aucun nombre n'est unique
  function gagnant(choix) {
    const l = Object.entries(choix).filter(([id, x]) => !Object.entries(choix).some(([i, y]) => i !== id && x === y));
    return l.length ? l.reduce((a, b) => b[1] < a[1] ? b : a)[0] : null;
  }

  GAMES.pluspetit = {
    name: "Le Plus Petit",
    plateau: true,
    min: 3,
    reglages: { manches: 8 },
    consigne: "Garde ton téléphone en main. Choisis le plus petit nombre que personne d'autre ne prendra !",
    regles: {
      geste: "choisir",
      faire: ["Choisis en secret le plus petit nombre que personne d'autre ne prendra."],
      savoir: [["Points", "Le plus petit nombre choisi par une seule personne gagne le point."],
        ["Exemple", "1, 1, 2 et 4 : le 1 est pris deux fois, donc le 2 gagne."],
        ["Personne", "Si aucun nombre n'est unique, le point passe à la manche suivante."]]
    },
    gagnant,
    creer(api) {
      const s = SOCLE(api), manches = api.manches, maximum = MAXIMUM(s.ids.length);

      // ---- arbitrage, chez l'hôte ----
      const scores = Object.fromEntries(s.ids.map(id => [id, 0]));
      let manche = 0, choix = null, rangs, enjeu = 1, limite, cloture, vides = 0;
      function lancer() {
        if (manche === manches) return void s.dire({ type: "fin", scores });
        manche++;
        choix = {};
        rangs = {};
        limite = s.arbitre(s.dire({ type: "nombre", n: manche, enjeu, duree: CHOISIR }, CHOISIR) + 500, compter);
      }
      function compter() {
        clearTimeout(limite);
        clearTimeout(cloture);
        const c = choix, g = gagnant(c), gain = enjeu;
        choix = null;
        vides = Object.keys(c).length ? 0 : vides + 1;
        if (vides === VIDES) return void s.dire({ type: "arret" });
        if (g) { scores[g] += enjeu; enjeu = 1; } else enjeu++;
        s.arbitre(s.dire({ type: "resultat", n: manche, choix: c, gagnant: g, gain, dernier: manche === manches, enjeu, scores: { ...scores } }, RESULTAT(s.ids.length)), lancer);
      }

      return s.jeu({
        lancer,
        etapes: {
          nombre(m) {
            s.afficher("choix nombre", `<div class="barre"><p>Manche ${m.n} / ${manches}</p><b class="chiffre"></b></div><h2>Ton nombre ?</h2>` +
              (m.enjeu > 1 ? `<p class="enjeu">Cette manche vaut ${m.enjeu} points !</p>` : "") +
              `<div class="nombres${maximum > 9 ? " dense" : ""}">` + Array.from({ length: maximum }, (_, i) => `<button>${i + 1}</button>`).join("") + "</div>");
            s.rebours(s.zone.querySelector(".chiffre"), m.a + m.duree);
            let v = Math.round(HORLOGE.heure());       // plus grand à chaque retour dans la partie
            s.zone.querySelectorAll(".nombres button").forEach((b, i) => {
              b.onclick = () => {
                s.zone.querySelector(".choisi")?.classList.remove("choisi");
                b.classList.add("choisi");
                navigator.vibrate?.(40);
                SONS.jouer(660);
                const rang = ++v, message = { type: "mise", n: m.n, id: s.moi, x: i + 1, v: rang };
                api.diffuser(message);
                s.apres(1200, () => { if (rang === v) api.diffuser(message); });
              };
            });
            SONS.jouer(440, 554);
          },
          resultat(m) {
            const par = {};
            for (const [id, x] of Object.entries(m.choix)) (par[x] ||= []).push(id);
            const bon = m.gagnant && m.choix[m.gagnant];
            s.afficher("liste nombre", `<h2>${m.gagnant ? `${s.nom(m.gagnant)} gagne avec le ${bon} !` : "Aucun nombre unique !"}</h2>` +
              (m.gagnant || m.dernier ? "" : `<p class="enjeu">La prochaine manche vaut ${m.enjeu} points.</p>`) +
              `<div class="tirage">${Object.keys(par).map(Number).sort((a, b) => a - b).map(x => `<div class="${x === bon ? "bon" : par[x].length > 1 ? "double" : ""}"><b>${x}</b>${par[x].map(s.badge).join("")}</div>`).join("")}</div>` +
              s.tableau(s.parPoints(m.scores)[1].map(({ id, pts }) => ({ id, total: pts, gain: id === m.gagnant ? "+" + m.gain : "",
                info: m.choix[id] ? "a choisi " + m.choix[id] : "n'a pas choisi" }))));
            SONS.jouer(...(m.gagnant ? [523, 659, 784] : [220, 165]));
          },
          fin(m) { s.fin(...s.parPoints(m.scores)); }
        },
        autres(m) {
          if (m.type !== "mise" || !s.hote || !choix || m.n !== manche || !(m.id in scores) || !(m.x >= 1 && m.x <= maximum)) return;
          if ((rangs[m.id] || 0) >= m.v) return;             // doublon, ou choix déjà changé
          rangs[m.id] = m.v;
          choix[m.id] = m.x;
          if (!s.presents().every(id => id in choix)) return;
          clearTimeout(cloture);
          cloture = s.arbitre(HORLOGE.heure() + CHANGER, compter);
        }
      });
    }
  };
})();
