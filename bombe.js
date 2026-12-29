// La Bombe : on touche la bombe pour l'envoyer chez un autre. Celui chez qui elle explose est éliminé.
// Une seule bombe : chaque passage porte un numéro, et seul le téléphone qui tient la bombe peut créer
// le numéro suivant. Un message en retard ou en double porte un numéro déjà vu, donc il est ignoré.
(() => {
  const MECHE = [8000, 20000];   // durée secrète avant l'explosion
  const VOL = 350;               // temps de trajet entre deux téléphones
  const SURSIS = 1200;           // mèche finie : celui qui reçoit la bombe a quand même un court instant…
  const PRESSE = 150;            // …réduit à chaque passage suivant, donc elle finit toujours par exploser
  const GRACE = 900;             // l'hôte attend un dernier passage en route avant de déclarer l'explosion
  const ANNONCE = 3000, BOUM = 3800;
  const BOMBE = '<svg viewBox="0 0 100 100"><path d="M62 28c4-14 14-18 24-13" fill="none" stroke="#111" stroke-width="9" stroke-linecap="round"/><path d="M62 28c4-14 14-18 24-13" fill="none" stroke="#e9c98f" stroke-width="4" stroke-linecap="round"/><g class="etincelle"><polygon points="88,2 91,10 99,9 93,15 98,22 90,20 86,27 84,19 76,19 82,14 79,6 86,10" fill="#ffd60a" stroke="#e3202b" stroke-width="2.5"/></g><rect x="51" y="22" width="20" height="15" rx="3" transform="rotate(24 61 30)" fill="#444" stroke="#111" stroke-width="3"/><circle cx="45" cy="61" r="34" fill="#24202c" stroke="#111" stroke-width="4"/><path d="M22 57c2-11 9-17 18-19" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/></svg>';

  GAMES.bombe = {
    name: "La Bombe",
    plateau: true,
    min: 2,
    consigne: "Garde ton téléphone en main. Touche la bombe pour t'en débarrasser !",
    regles: [
      "Une bombe saute de téléphone en téléphone.",
      "Si elle arrive chez toi, touche-la vite pour l'envoyer chez un autre.",
      "Elle explose sans prévenir. Celui qui l'a à ce moment-là est éliminé.",
      "Le dernier en jeu gagne."
    ],
    creer(api) {
      const s = SOCLE(api);
      let bombe = null, vivants = [];

      // ---- bombe, suivie par tous les téléphones ----
      function dessiner(b) {
        const mienne = b.qui === s.moi;
        s.afficher(mienne ? "bombe mienne" : "bombe", mienne ? `<button class="engin" aria-label="Bombe">${BOMBE}</button>` :
          `<p>${vivants.includes(s.moi) ? "La bombe est chez" : "Tu es éliminé. La bombe est chez"}</p><div class="porteur">${s.badge(b.qui)}</div><h2>${s.nom(b.qui)}</h2>`);
        if (!mienne) return;
        const engin = s.zone.querySelector(".engin");
        // place au hasard : il faut regarder pour la toucher
        engin.style.left = 4 + Math.random() * 92 + "%";
        engin.style.top = 4 + Math.random() * 92 + "%";
        engin.style.translate = `-${engin.style.left} -${engin.style.top}`;
        navigator.vibrate?.(60);
        SONS.jouer(330);
        engin.onpointerdown = e => { e.preventDefault(); passer(b); };
      }
      function passer(b) {
        const h = HORLOGE.heure();
        if (bombe !== b || h >= b.fin) return;
        const la = s.presents(vivants).filter(id => id !== s.moi);
        const autres = la.length ? la : vivants.filter(id => id !== s.moi);
        const sansRetour = autres.filter(id => id !== b.de);        // pas de renvoi direct, sauf à deux
        const a = h + VOL, presse = a + SURSIS > b.meche ? b.presse + 1 : 0;
        const suivante = { type: "passe", b: b.b, n: b.n + 1, de: s.moi, qui: s.auHasard(sansRetour.length ? sansRetour : autres), a, meche: b.meche, presse,
          fin: presse ? Math.max(b.meche, a + Math.max(0, SURSIS - PRESSE * (presse - 1))) : b.meche };
        DESSINS.scintiller(s.zone, s.couleur(s.moi));
        SONS.jouer(660);
        api.diffuser(suivante);
        setTimeout(api.diffuser, 250, suivante);
      }
      // renvoie false si cette bombe, ou une plus récente, est déjà connue
      function poser(b) {
        if (!bombe || bombe.finie || b.b !== bombe.b || b.n <= bombe.n) return false;
        suivre(b);
        return true;
      }
      function suivre(b) {
        bombe = b;
        if (b.de === s.moi) s.zone.querySelector(".engin")?.classList.add("partie");
        s.plan(b.a, () => { if (bombe === b) dessiner(b); });
        if (b.qui === s.moi) s.plan(b.fin, () => {
          if (bombe !== b) return;
          s.afficher("bombe eclate", "<h2>BOUM !</h2>");
          navigator.vibrate?.([200, 80, 300]);
          SONS.jouer(110, 90, 70);
          s.repondre({ ...b, type: "boum" });
        });
        if (s.hote) {
          clearTimeout(limite);
          limite = s.arbitre(b.fin + GRACE, () => exploser(b));
        }
      }

      // ---- arbitrage, chez l'hôte ----
      let limite, tour = 0;
      const chute = {}, passes = Object.fromEntries(s.ids.map(id => [id, 0]));
      function lancerBombe() {
        const la = s.presents(vivants);
        for (const id of vivants) if (!la.includes(id)) chute[id] = tour;   // téléphones partis
        vivants = la;
        if (vivants.length === 1) return terminer();
        tour++;
        const debut = HORLOGE.heure() + 500 + ANNONCE, meche = debut + MECHE[0] + Math.random() * (MECHE[1] - MECHE[0]);
        s.dire({ type: "bombe", b: tour, vivants, qui: s.auHasard(vivants), debut, meche }, meche - debut + ANNONCE + 12000);
      }
      function exploser(b) {
        if (bombe !== b || b.finie) return;
        b.finie = true;
        clearTimeout(limite);
        chute[b.qui] = tour;
        vivants = vivants.filter(id => id !== b.qui);
        const h = s.dire({ type: "explosion", qui: b.qui, reste: vivants.length }, BOUM);
        s.arbitre(h, lancerBombe);
      }
      function terminer() {
        const v = id => chute[id] ?? Infinity;
        const lignes = s.ids.map(id => ({ id, passes: passes[id], rang: 1 + s.ids.filter(x => v(x) > v(id)).length })).sort((a, b) => a.rang - b.rang);
        s.dire({ type: "fin", lignes });
      }

      return s.jeu({
        lancer() { vivants = [...s.ids]; lancerBombe(); },
        etapes: {
          bombe(m) {
            vivants = m.vivants;
            s.afficher("info", `<h2>${vivants.length === 2 ? "Finale" : "Attention à la bombe !"}</h2><div class="tetes">${vivants.map(s.badge).join("")}</div>` +
              `<p>${vivants.length === 2 ? vivants.map(s.nom).join(" contre ") : vivants.length + " joueurs encore en jeu"}</p>`);
            suivre({ b: m.b, n: 0, qui: m.qui, a: m.debut, meche: m.meche, fin: m.meche, presse: 0 });
          },
          explosion(m) {
            bombe = null;
            s.afficher("bombe eclate", `<h2>BOUM !</h2><div class="porteur">${s.badge(m.qui)}</div><h3>${s.nom(m.qui)} est éliminé</h3>` +
              (m.reste > 1 ? `<p>Encore ${m.reste} joueurs</p>` : ""));
            if (m.qui !== s.moi) SONS.jouer(110, 90, 70);
          },
          fin(m) { s.fin(s.gagnant(m.lignes[0].id), m.lignes.map(l => ({ ...l, pts: l.passes, unite: l.passes > 1 ? "renvois" : "renvoi" }))); }
        },
        autres(m) {
          if (m.type === "passe") { if (poser(m)) passes[m.de]++; }
          else if (m.type === "boum" && s.hote) {
            poser(m);                                    // passage perdu en route : rattrapé ici
            if (bombe?.b === m.b && bombe.n === m.n) exploser(bombe);
          }
        }
      });
    }
  };
})();
