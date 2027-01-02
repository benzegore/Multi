// Le Bonneteau : téléphones posés et partagés. Une pièce se cache sous un gobelet, les gobelets s'échangent, puis chacun mise avec son animal.
// Le jeu ne sait pas où sont les téléphones sur la table. Un échange entre deux téléphones se suit donc à la couleur : les deux gobelets
// s'enfoncent dans un cercle de même couleur et de même signe, et chacun ressort à la place de l'autre. Sur un même téléphone, ils se croisent.
// Toute la manche est annoncée d'un coup : les échanges se font à la même heure partout, sans message.
(() => {
  const MONTRER = 2600;            // la pièce se montre
  const CACHER = 700;              // les gobelets retombent
  const LENT = 1250, VITE = 600;   // durée d'un échange : au premier de la partie, au plus court
  const MISE = 20000;              // temps pour miser
  const DERNIERE = 1600;           // tout le monde a misé : le temps de changer d'avis
  const VERDICT = 3200, POINTS = 4200, REPRISE = 2600;
  const VIDES = 3;
  const SIGNES = [["#ff4fa3", "★"], ["#35c7ff", "●"]];      // cercles : jamais la couleur seule

  const GOBELET = '<svg viewBox="0 0 100 110"><g stroke="#111" stroke-width="5" stroke-linejoin="round"><path d="M24 8h52l16 90q-42 12-84 0z" fill="#e3202b"/><path d="M19 38h62l4 20H15z" fill="#ffd60a"/><path d="M22 6h56v10H22z" fill="#b3121d"/></g></svg>';
  const PIECE = '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="#ffd60a" stroke="#111" stroke-width="6"/><circle cx="50" cy="50" r="31" fill="none" stroke="#b98a00" stroke-width="5"/><path d="M50 28l6.500 14 15 1.800-11 10.400 3 15L50 62l-13.500 7.200 3-15-11-10.400 15-1.800z" fill="#b98a00"/></svg>';

  // gobelets : [téléphone, place] ; deux par téléphone quand il y en a peu, sinon la pièce serait trop facile à suivre
  const gobelets = (tels, joueurs) => tels.flatMap(tel => tels.length === 1 || tels.length <= 4 && joueurs <= 6 ? [[tel, 0], [tel, 1]] : [[tel, 0]]);
  // échanges : listes d'une ou deux paires simultanées ; la pièce bouge plus d'une fois sur deux, et toujours au premier et au dernier
  function melange(n, piece, manche, hasard = Math.random) {
    const tours = Math.min(13, 3 + 2 * manche), liste = [], un = l => l[Math.floor(hasard() * l.length)];
    for (let t = 0; t < tours; t++) {
      const tous = [...Array(n).keys()], autres = tous.filter(i => i !== piece), avec = n === 2 || !t || t === tours - 1 || hasard() < .6;
      const a = avec ? piece : un(autres), b = un((avec ? autres : autres.filter(i => i !== a))), paires = [[a, b]];
      const reste = tous.filter(i => i !== a && i !== b);
      if (manche >= 3 && reste.length >= 2 && hasard() < .5) { const c = un(reste); paires.push([c, un(reste.filter(i => i !== c))]); }
      for (const [x, y] of paires) piece = piece === x ? y : piece === y ? x : piece;
      liste.push(hasard() < .5 ? paires : paires.reverse());      // la couleur ne dit pas où est la pièce
    }
    return { liste, piece };
  }
  const duree = (manche, t) => Math.max(VITE, LENT - 110 * (manche - 1) - 25 * t);

  GAMES.bonneteau = {
    name: "Le Bonneteau",
    partage: true,
    plateau: true,
    min: 2,
    reglages: { manches: 5 },
    consigne: "Suis des yeux le gobelet qui cache la pièce, puis mise dessus.",
    regles: ({ manches }) => ({
      geste: "choisir",
      faire: ["Ne quitte pas des yeux le gobelet qui cache la pièce.", "À l'arrêt, touche ton animal à côté du bon gobelet."],
      savoir: [["Échange", "Deux cercles de même couleur : ces gobelets changent de place."],
        ["Points", "1 si la pièce est dessous."],
        ["Mise", "Tu peux changer d'avis jusqu'à la dernière mise."],
        ["Manches", `${manches} manches, de plus en plus vite.`]]
    }),
    gobelets, melange, duree,
    creer(api) {
      const s = SOCLE(api);
      let mises = {}, courante = 0, rendre = () => {};      // mises : { joueur: { g: gobelet, h: heure } }

      // ---- arbitrage, chez l'hôte ----
      let manche = 0, essai = 0, vides = 0, ouverte = false, bonne, limite, bientot;
      const points = Object.fromEntries(s.ids.map(id => [id, 0]));
      function lancer() {
        essai++;
        const tels = s.presents(), g = gobelets(s.melanger(tels), s.ids.length), piece = Math.floor(Math.random() * g.length);
        const { liste, piece: finale } = melange(g.length, piece, manche + 1);
        bonne = finale;
        ouverte = true;
        bientot = 0;
        const total = MONTRER + CACHER + liste.reduce((t, _, i) => t + duree(manche + 1, i) + 180, 0);
        limite = s.arbitre(s.dire({ type: "manche", n: essai, manche: manche + 1, g, piece, liste, total }, total + MISE), juger);
      }
      function juger() {
        if (!ouverte) return;
        ouverte = false;
        clearTimeout(limite);
        clearTimeout(bientot);
        vides = Object.keys(mises).length ? 0 : vides + 1;
        if (vides === VIDES) return void s.dire({ type: "arret" });
        manche++;
        const justes = s.ids.filter(id => mises[id]?.g === bonne);
        for (const id of justes) points[id]++;
        s.arbitre(s.dire({ type: "verdict", n: essai, bonne, mises, justes, points: { ...points }, manche }, VERDICT + POINTS), manche < api.manches ? lancer : terminer);
      }
      function sorti(id) {
        if (!ouverte || !s.ids.includes(id)) return;
        ouverte = false;
        clearTimeout(limite);
        clearTimeout(bientot);
        s.arbitre(s.dire({ type: "reprise", texte: "Un téléphone est sorti du jeu." }, REPRISE), lancer);
      }
      function terminer() { const [titre, lignes] = s.parPoints(points); s.dire({ type: "fin", titre: lignes[1]?.rang === 1 ? titre : "", lignes }); }

      const grille = g => `<div class="parieurs" style="--k:${s.ids.length > 8 ? 4 : s.ids.length > 4 ? 3 : 2}">${s.ids.map(id => `<button data-id="${id}" data-g="${g}">${s.badge(id)}</button>`).join("")}</div>`;
      const mesGobelets = m => m.g.map(([tel, i], g) => ({ tel, i, g })).filter(x => x.tel === s.moi);

      // ---- un échange, vu par ce téléphone ----
      function echanger(m, paires, ms) {
        let bruit = false;
        paires.forEach(([a, b], k) => {
          const els = [a, b].map(g => s.zone.querySelector(`.gobelet[data-g="${g}"]`));
          if (!els[0] && !els[1]) return;
          bruit = true;
          if (els[0] && els[1]) {        // même téléphone : ils se croisent, l'un devant l'autre
            const [r, t] = els.map(e => e.getBoundingClientRect()), dx = t.left - r.left, dy = t.top - r.top, cote = Math.min(70, innerWidth * .17);
            els.forEach((el, i) => {
              const sens = i ? -1 : 1, x = sens * dx, y = sens * dy, plat = Math.abs(dx) > Math.abs(dy);
              el.animate([{ transform: "none" }, { transform: `translate(${x / 2 + (plat ? 0 : sens * cote)}px,${y / 2 + (plat ? sens * cote : 0)}px)` }, { transform: `translate(${x}px,${y}px)` }], { duration: ms, easing: "ease-in-out" });
            });
            return;
          }
          const el = els[0] || els[1], [couleur, signe] = SIGNES[k];
          el.insertAdjacentHTML("beforebegin", `<div class="trou" style="--c:${couleur}">${signe}</div>`);
          const trou = el.previousElementSibling;
          trou.animate([{ transform: "scale(0)" }, { transform: "none", offset: .2 }, { transform: "none", offset: .8 }, { transform: "scale(0)" }], { duration: ms, fill: "both" }).onfinish = () => trou.remove();
          el.animate([{ transform: "none" }, { transform: "translateY(-12%)", offset: .15 }, { transform: "scale(0) rotate(160deg)", offset: .45 }, { transform: "scale(0) rotate(-160deg)", offset: .55 }, { transform: "translateY(-12%)", offset: .85 }, { transform: "none" }], { duration: ms, easing: "ease-in-out" });
        });
        if (bruit) SONS.scene([{ vers: 900, d: .12, v: .25 }, { f: 320, vers: 180, d: .09, forme: "triangle", v: .25, t: ms * .0008 }]);
      }
      const table = miens => s.afficher(`bonneteau${miens.length > 1 ? " deux" : ""}`, miens.map(x => `<div class="feutre"><div class="scene"><div class="gobelet" data-g="${x.g}">${GOBELET}</div></div></div>`).join("") || "<h2>…</h2>");

      return s.jeu({
        lancer,
        sorti,
        // page rechargée en pleine manche : ses gobelets ont perdu le fil
        etat(id, neuf) { if (neuf) sorti(id); return []; },
        etapes: {
          manche(m) {
            courante = m.n;
            mises = {};
            rendre = () => {};
            if (HORLOGE.heure() > m.a + 1500) return s.afficher("info", "<h2>Ça reprend…</h2>");      // l'hôte fait rejouer la manche
            const miens = mesGobelets(m);
            table(miens);
            const mien = s.zone.querySelector(`.gobelet[data-g="${m.piece}"]`);
            mien?.insertAdjacentHTML("beforebegin", `<div class="piece">${PIECE}</div>`);
            const tous = [...s.zone.querySelectorAll(".gobelet")];
            tous.forEach(el => el.classList.add("leve"));
            if (mien) SONS.surgir();
            s.plan(m.a + MONTRER, () => tous.forEach(el => el.classList.remove("leve")));
            s.plan(m.a + MONTRER + CACHER - 150, () => s.zone.querySelector(".piece")?.remove());
            let h = m.a + MONTRER + CACHER;
            m.liste.forEach((paires, i) => {
              const ms = duree(m.manche, i);
              s.plan(h, () => echanger(m, paires, ms));
              h += ms + 180;
            });
            s.plan(m.a + m.total, () => {
              s.zone.classList.add("mise");
              s.zone.querySelectorAll(".feutre").forEach((el, i) => el.insertAdjacentHTML("beforeend", grille(miens[i].g)));
              const boutons = [...s.zone.querySelectorAll(".parieurs button")];
              boutons.forEach(b => b.onpointerdown = e => {
                e.preventDefault();
                const { id, g } = b.dataset;
                if (mises[id]?.g === +g) return;
                navigator.vibrate?.(30);
                SONS.jouer(550);
                const mise = { type: "mise", n: m.n, qui: id, g: +g, h: HORLOGE.heure() };
                api.diffuser(mise);
                for (const d of s.ids.length > 8 ? [700] : [300, 900]) s.apres(d, () => { if (mises[id]?.h === mise.h) api.diffuser(mise); });
              });
              rendre = () => boutons.forEach(b => {
                const g = mises[b.dataset.id]?.g;
                b.className = g === undefined ? "" : g === +b.dataset.g ? "choisi" : "ailleurs";
              });
              rendre();
              SONS.jouer(440, 660);
            });
          },
          verdict(m) {
            const la = s.zone.querySelectorAll(".bonneteau .gobelet").length;
            if (!la) s.afficher("info", "<h2>…</h2>");
            s.zone.querySelectorAll(".gobelet").forEach(el => {
              const g = +el.dataset.g;
              if (g === m.bonne) {
                el.insertAdjacentHTML("beforebegin", `<div class="piece">${PIECE}</div>`);
                el.closest(".feutre").classList.add("bonne");
                DESSINS.scintiller(el.closest(".feutre"), "#00c46a");
                SONS.jouer(523, 659, 784);
              }
              el.classList.add("leve");
            });
            mises = m.mises;
            rendre();
            s.zone.querySelectorAll("button").forEach(b => { b.disabled = true; });
            s.apres(VERDICT, () => {
              const l = s.ids.map(id => ({ id, gain: m.justes.includes(id) ? "+1" : "0", total: m.points[id] })).sort((a, b) => b.total - a.total);
              s.afficher("liste", `<h2>Manche ${m.manche} sur ${api.manches}</h2>${s.tableau(l)}`);
            });
          },
          reprise(m) { rendre = () => {}; s.afficher("info", `<h2>On rejoue !</h2><p>${m.texte}</p>`); },
          fin(m) { s.fin(m.titre || s.gagnant(m.lignes[0].id), m.lignes.map(l => ({ ...l, unite: l.pts > 1 ? "points" : "point" }))); }
        },
        autres(m) {
          if (m.type !== "mise" || m.n !== courante || mises[m.qui]?.h >= m.h) return;
          mises[m.qui] = { g: m.g, h: m.h };
          rendre();
          if (!s.hote || !ouverte || Object.keys(mises).length < s.ids.length) return;
          clearTimeout(bientot);
          bientot = s.arbitre(HORLOGE.heure() + DERNIERE, juger);
        }
      });
    }
  };
})();
