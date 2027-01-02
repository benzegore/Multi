// L'Imposteur : tous voient le même symbole en secret, sauf un. On discute, puis on vote.
// Avant la révélation, rien ne distingue l'écran de l'imposteur : même texte, même son, et le secret
// n'apparaît que tant que le doigt reste posé sur la carte.
(() => {
  const DISCUTER = n => 60000 + 10000 * n;   // au plus ; s'arrête dès que tous sont prêts à voter
  const VOTER = 45000;
  const CHANGER = 1500;                      // tous ont voté : court délai pour changer d'avis
  const RESULTAT = 9000;
  const DEMASQUE = 1, CACHE = 2;             // points : bon vote quand l'imposteur est démasqué ; imposteur non démasqué

  // votes : { votant: accusé }. Démasqué seulement s'il a, seul, le plus de voix.
  function depouiller(votes, imposteur) {
    const voix = {};
    for (const v of Object.values(votes)) voix[v] = (voix[v] || 0) + 1;
    const demasque = !!voix[imposteur] && Object.entries(voix).every(([id, n]) => id === imposteur || n < voix[imposteur]);
    const gains = demasque ? Object.fromEntries(Object.entries(votes).filter(([, v]) => v === imposteur).map(([id]) => [id, DEMASQUE])) : { [imposteur]: CACHE };
    return { voix, demasque, gains };
  }

  GAMES.imposteur = {
    name: "L'Imposteur",
    plateau: true,
    min: 3,
    reglages: { manches: 3 },
    consigne: "Garde ton téléphone en main et cache ton écran. Démasque l'imposteur !",
    regles: {
      geste: "maintenir",
      faire: ["Garde le doigt posé pour voir ton symbole secret, sans le montrer.", "À ton tour, dis un mot dessus. Puis vote pour l'imposteur."],
      savoir: [["Imposteur", "Lui seul n'a pas de symbole. Il fait semblant de le connaître."],
        ["Points", "+1 si tu l'as trouvé et qu'il est démasqué. Sinon, +2 pour lui."]]
    },
    depouiller,
    creer(api) {
      const s = SOCLE(api), manches = api.manches;

      // ---- arbitrage, chez l'hôte ----
      const scores = Object.fromEntries(s.ids.map(id => [id, 0]));
      let manche = 0, phase = "", imposteur, secret, prets, votes, rangs, limite, cloture, anciens = [];
      function lancer() {
        if (manche === manches) return void s.dire({ type: "fin", scores });
        const la = s.presents();
        if (la.length < 3) return void s.dire({ type: "arret", texte: "Il faut au moins 3 joueurs." });
        manche++;
        imposteur = s.auHasard(la);
        secret = s.auHasard(NOMS.map((_, i) => i).filter(i => !anciens.includes(i)));
        anciens = [...anciens, secret].slice(-8);
        prets = new Set();
        phase = "secret";
        const duree = DISCUTER(la.length);
        limite = s.arbitre(s.dire({ type: "secret", n: manche, imposteur, secret, premier: s.auHasard(la), duree }, duree), voter);
      }
      function voter() {
        clearTimeout(limite);
        phase = "vote";
        votes = {};
        rangs = {};
        limite = s.arbitre(s.dire({ type: "vote", n: manche, duree: VOTER }, VOTER) + 500, compter);
      }
      function compter() {
        clearTimeout(limite);
        clearTimeout(cloture);
        phase = "";
        const r = depouiller(votes, imposteur);
        for (const id in r.gains) scores[id] += r.gains[id];
        s.arbitre(s.dire({ type: "resultat", n: manche, imposteur, secret, ...r, scores: { ...scores } }, RESULTAT), lancer);
      }

      return s.jeu({
        lancer,
        etapes: {
          secret(m) {
            s.afficher("secret", `<div class="barre"><p>Manche ${m.n} / ${manches}</p><b class="chiffre"></b></div>` +
              `<div class="carton" role="button" tabindex="0"><div><h2>Ton secret</h2><p>Garde le doigt posé ici pour le voir.</p></div></div>` +
              `<p>${s.nom(m.premier)} commence. Chacun dit un mot sur le symbole.</p><button class="btn prim">Prêt à voter</button>`);
            const carton = s.zone.querySelector(".carton"), dos = carton.innerHTML;
            carton.onpointerdown = e => {
              e.preventDefault();
              carton.innerHTML = m.imposteur === s.moi ? "<div><h2>Tu es l'imposteur</h2><p>Fais semblant de connaître le symbole.</p></div>" :
                `<div>${DESSINS.cible(m.secret)}<h2>${NOMS[m.secret]}</h2></div>`;
            };
            carton.onpointerup = carton.onpointercancel = carton.onpointerleave = () => { carton.innerHTML = dos; };
            carton.oncontextmenu = e => e.preventDefault();
            s.rebours(s.zone.querySelector(".chiffre"), m.a + m.duree);
            const pret = s.zone.querySelector(".btn");
            pret.onclick = () => {
              pret.disabled = true;
              pret.textContent = "On attend les autres…";
              s.repondre({ type: "pretvote", n: m.n });
            };
            SONS.jouer(440, 554);
          },
          vote(m) {
            const autres = s.joueurs.filter(j => j.id !== s.moi);
            s.afficher("choix", `<div class="barre"><p>Vote secret</p><b class="chiffre"></b></div><h2>Qui est l'imposteur ?</h2><div class="cases${autres.length > 8 ? " dense" : ""}">` +
              autres.map(j => `<button data-id="${j.id}">${DESSINS.badge(j.c)}<span>${DESSINS.nomHtml(j)}</span></button>`).join("") + "</div>");
            s.rebours(s.zone.querySelector(".chiffre"), m.a + m.duree);
            let v = Math.round(HORLOGE.heure());       // plus grand à chaque retour dans la partie
            s.zone.querySelectorAll("button").forEach(b => {
              b.onclick = () => {
                s.zone.querySelector(".choisi")?.classList.remove("choisi");
                b.classList.add("choisi");
                api.diffuser({ type: "voix", n: m.n, id: s.moi, pour: b.dataset.id, v: ++v });
                const rang = v;
                s.apres(1200, () => { if (rang === v) api.diffuser({ type: "voix", n: m.n, id: s.moi, pour: b.dataset.id, v: rang }); });
              };
            });
            SONS.jouer(554, 440);
          },
          resultat(m) {
            const lignes = s.parPoints(m.scores)[1].map(l => ({ id: l.id, total: l.pts, gain: m.gains[l.id] ? "+" + m.gains[l.id] : "",
              info: (m.voix[l.id] || 0) + " voix" + (l.id === m.imposteur ? ", imposteur" : "") }));
            s.afficher("liste", `<h2>${m.demasque ? "Démasqué !" : "L'imposteur s'en sort !"}</h2>` +
              `<div class="solution"><div>${s.badge(m.imposteur)}${s.nom(m.imposteur)}</div><div>${DESSINS.cible(m.secret)}Le secret : ${NOMS[m.secret]}</div></div>` + s.tableau(lignes));
            SONS.jouer(...(m.demasque ? [523, 659, 784] : [220, 165]));
          },
          fin(m) { s.fin(...s.parPoints(m.scores)); }
        },
        autres(m) {
          if (!s.hote || m.n !== manche || !(m.id in scores)) return;
          if (m.type === "pretvote" && phase === "secret") {
            prets.add(m.id);
            if (s.presents().every(id => prets.has(id))) voter();
          } else if (m.type === "voix" && phase === "vote" && m.pour in scores && m.pour !== m.id) {
            if ((rangs[m.id] || 0) >= m.v) return;           // doublon, ou vote déjà changé
            rangs[m.id] = m.v;
            votes[m.id] = m.pour;
            if (!s.presents().every(id => id in votes)) return;
            clearTimeout(cloture);
            cloture = s.arbitre(HORLOGE.heure() + CHANGER, compter);
          }
        }
      });
    }
  };
})();
