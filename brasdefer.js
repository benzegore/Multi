// Tir à la corde : tournoi à élimination. Deux joueurs tapent chacun sur leur téléphone pour tirer la corde,
// les autres regardent. Chaque téléphone compte ses tapes par tranches de 250 ms et n'envoie que le compte :
// tout le monde rejoue la même corde, et le retard du réseau ne change pas le vainqueur.
(() => {
  const TRANCHE = 250;
  const DUREE = 12000;                        // au bout du temps, la corde est du côté de celui qui mène
  const ECART = 20;                           // tapes d'avance pour gagner tout de suite
  const ANNONCE = 4500, PRET = 2500, RESULTAT = 4000;
  const GRACE = 1800;                         // temps laissé aux derniers comptes pour arriver
  const DOIGTS = 2;                           // doigts comptés en même temps ; les autres sont ignorés
  const OUBLI = 700;                          // doigt posé depuis plus longtemps : il ne tape plus, sa place se libère (levée perdue par le navigateur)
  const MINIMUM = 40;                         // deux tapes plus rapprochées : une seule compte
  const EGALITES = 2, VIDES = 3;              // égalités avant tirage au sort ; matchs sans aucune tape avant d'arrêter
  const ENVOI = n => n > 8 ? 500 : 250;       // limite de messages de Supabase
  const TRANCHES = DUREE / TRANCHE;
  const gagne = { "Finale": "gagne la finale !", "Demi-finale": "gagne la demi-finale !", "Quart de finale": "gagne le quart de finale !", "Huitième de finale": "gagne le huitième de finale !" };

  // a, b : totaux de tapes à la fin de chaque tranche. complet : traiter les tranches manquantes comme sans tape.
  // Renvoie l'avance de a, et le vainqueur (1 : a, -1 : b, 0 : égalité) quand le match est joué.
  function corde(a, b, complet) {
    const n = complet ? TRANCHES : Math.min(a.length, b.length, TRANCHES), de = (l, i) => l[Math.min(i, l.length - 1)] || 0;
    let avance = 0;
    for (let i = 0; i < n; i++) {
      avance = de(a, i) - de(b, i);
      if (Math.abs(avance) >= ECART) return { avance: ECART * Math.sign(avance), vainqueur: Math.sign(avance) };
    }
    return { avance, vainqueur: n >= TRANCHES ? Math.sign(avance) : undefined };
  }

  GAMES.brasdefer = {
    name: "Tir à la corde",
    plateau: true,
    min: 2,
    consigne: "Garde ton téléphone en main. À ton match, tape le plus vite possible, avec 2 doigts au maximum !",
    regles: {
      geste: "marteler",
      faire: ["À ton match, tape le plus vite possible sur ton écran, avec 2 doigts au maximum."],
      savoir: [["Match", `Gagne avec ${ECART} tapes d'avance, ou en menant après ${DUREE / 1000} secondes.`],
        ["Attention", "Un troisième doigt ne compte pas."],
        ["Éliminé", "Le perdant, jusqu'à la finale. Nombre impair : un perdant est repêché."]]
    },
    corde,
    creer(api) {
      const s = SOCLE(api), type = GAMES.duel.type;
      const doigts = new Map();             // doigts comptés, encore posés : numéro du doigt, heure du contact
      let match = null, tirs = {}, tape = null;

      const dessinCorde = m => `<div class="arene"><i></i><div class="corde"><div class="tireur">${s.badge(m.j1)}</div><span></span><b></b><span></span><div class="tireur">${s.badge(m.j2)}</div></div></div>` +
        `<div class="noms"><b>${s.nom(m.j1)}</b><b>${s.nom(m.j2)}</b></div>`;
      function tirer() {
        const el = s.zone.querySelector(".corde");
        if (el && match) el.style.setProperty("--x", -corde(tirs[match.j1], tirs[match.j2]).avance / ECART);
      }

      s.zone.onpointerdown = e => {
        if (!tape || SOCLE.courant !== s) return;
        e.preventDefault();
        const t = s.contact(e), i = Math.floor((t - tape.depart) / TRANCHE);
        for (const [d, h] of doigts) if (t - h > OUBLI) doigts.delete(d);
        if (doigts.size >= DOIGTS) return;            // troisième doigt : ignoré, sans gêner les deux autres
        doigts.set(e.pointerId, t);
        try { s.zone.setPointerCapture(e.pointerId); } catch {}   // la levée arrive ici même si l'élément touché a disparu
        if (t - tape.derniere < MINIMUM || i < 0 || i >= TRANCHES) return;
        tape.derniere = t;
        tape.total++;
        tape.par[i] = (tape.par[i] || 0) + 1;
        const el = s.zone.querySelector(".tapes");
        if (el) { el.textContent = tape.total; el.animate([{ transform: "scale(1.25)" }, { transform: "none" }], 90); }
        DESSINS.scintiller(s.zone, s.couleur(s.moi));
      };
      s.zone.onpointerup = s.zone.onpointercancel = e => doigts.delete(e.pointerId);
      function jouerMatch(m) {
        doigts.clear();
        const actuel = tape = { depart: HORLOGE.surgie(m.debut), derniere: -Infinity, total: 0, par: [] };
        // téléphone revenu en cours de match : ses tapes déjà reçues par les autres
        tirs[s.moi].forEach((n, i, c) => { actuel.par[i] = n - (c[i - 1] || 0); actuel.total = n; });
        s.zone.querySelector(".tapes").textContent = actuel.total;
        (function envoyer() {
          if (tape !== actuel) return;
          // seulement les tranches terminées
          const finies = Math.min(TRANCHES, Math.floor((performance.now() - actuel.depart) / TRANCHE)), c = [];
          for (let i = 0, somme = 0; i < finies; i++) c.push(somme += actuel.par[i] || 0);
          if (finies) api.diffuser({ type: "tire", n: m.n, id: s.moi, c });
          if (finies < TRANCHES) s.apres(ENVOI(s.ids.length), envoyer);
          else { for (const d of [250, 700]) s.apres(d, () => api.diffuser({ type: "tire", n: m.n, id: s.moi, c })); }
        })();
      }

      // ---- arbitrage, chez l'hôte ----
      const duels = Object.fromEntries(s.ids.map(id => [id, 0])), chute = {};
      let vivants = [...s.ids], matchs = [], vainqueurs = [], perdants = [], rang = 0, tour = 0, numero = 0, vides = 0, enCours = null, limite;
      function lancerTour() {
        if (vivants.length === 1) return terminer();
        tour++;
        rang = 0;
        vainqueurs = [];
        perdants = [];
        const ordre = s.melanger(vivants);
        matchs = [];
        while (ordre.length) matchs.push(ordre.splice(0, 2));   // nombre impair : le dernier est seul
        lancerMatch();
      }
      function lancerMatch() {
        if (rang === matchs.length) { vivants = vainqueurs; return lancerTour(); }
        let [a, b] = matchs[rang++], repeche;
        if (!b) {
          // repêchage : le perdant du tour qui a tapé le plus vite rejoue
          perdants.sort((x, y) => y.vitesse - x.vitesse);
          b = repeche = perdants[0].id;
          delete chute[b];
        }
        enCours = { a, b, titre: type(vivants.length), egalites: 0, c: null };
        s.arbitre(s.dire({ type: "match", j1: a, j2: b, titre: enCours.titre, rang, sur: matchs.length, repeche }, ANNONCE), lancerManche);
      }
      function lancerManche() {
        const { a, b, titre } = enCours, debut = HORLOGE.heure() + 500 + PRET;
        numero++;
        enCours.c = { [a]: [], [b]: [] };
        s.dire({ type: "manche", n: numero, j1: a, j2: b, titre, debut }, PRET + DUREE + GRACE);
        limite = s.arbitre(debut + DUREE + GRACE, () => juger(corde(enCours.c[a], enCours.c[b], true).vainqueur));
      }
      function juger(v) {
        clearTimeout(limite);
        const { a, b, titre, c } = enCours, total = id => c[id].at(-1) || 0, nul = !total(a) && !total(b);
        enCours.c = null;
        let sort = false;
        if (!v && ++enCours.egalites <= EGALITES && !nul)
          return void s.arbitre(s.dire({ type: "egalite", j1: a, j2: b, titre }, 2500), lancerManche);
        vides = nul ? vides + 1 : 0;
        if (vides === VIDES) return void s.dire({ type: "arret" });
        if (!v) { v = Math.random() < .5 ? 1 : -1; sort = true; }
        const gagnant = v > 0 ? a : b, perdant = v > 0 ? b : a;
        duels[gagnant]++;
        chute[perdant] = tour;
        vainqueurs.push(gagnant);
        perdants.push({ id: perdant, vitesse: total(perdant) / (c[perdant].length || 1) });
        s.arbitre(s.dire({ type: "resultat", gagnant, perdant, titre, sort, tapes: { [a]: total(a), [b]: total(b) } }, RESULTAT), lancerMatch);
      }
      function terminer() {
        const v = id => chute[id] ?? Infinity;
        s.dire({ type: "fin", lignes: s.ids.map(id => ({ id, pts: duels[id], rang: 1 + s.ids.filter(x => v(x) > v(id)).length }))
          .sort((x, y) => x.rang - y.rang || y.pts - x.pts) });
      }

      return s.jeu({
        lancer: lancerTour,
        etapes: {
          match(m) {
            tape = match = null;
            s.afficher("bras versus", `<h2>${m.titre}</h2>${m.sur > 1 ? `<p>Match ${m.rang} sur ${m.sur}</p>` : ""}` +
              `<div class="affrontement"><div>${s.badge(m.j1)}<b>${s.nom(m.j1)}</b></div><strong>VS</strong><div>${s.badge(m.j2)}<b>${s.nom(m.j2)}</b></div></div>` +
              (m.repeche ? `<p class="enjeu">Repêchage : ${s.nom(m.repeche)} rejoue !</p>` : "") +
              (m.j1 === s.moi || m.j2 === s.moi ? "<h3>C'est ton match !</h3>" : "<p>Regarde le match.</p>"));
            SONS.jouer(440, 554);
          },
          manche(m) {
            tape = null;
            match = m;
            tirs = { [m.j1]: [], [m.j2]: [] };
            const joue = m.j1 === s.moi || m.j2 === s.moi;
            s.afficher("bras" + (joue ? " joue" : ""), `<div class="barre"><p>${m.titre}</p><b class="chiffre"></b></div>` + dessinCorde(m) +
              (joue ? '<h2 class="ordre">Prépare-toi…</h2><b class="tapes">0</b>' : '<h3 class="ordre">Ça va commencer…</h3>'));
            if (joue) s.zone.style.setProperty("--c", s.teinte(s.moi));
            s.plan(m.debut, () => {
              s.zone.querySelector(".ordre").textContent = joue ? "TAPE !" : "Tirez !";
              s.zone.classList.add("go");
              s.rebours(s.zone.querySelector(".chiffre"), m.debut + DUREE);
              SONS.jouer(880);
              if (joue) jouerMatch(m);
              s.plan(m.debut + DUREE, () => { s.zone.querySelector(".ordre").textContent = "Stop !"; s.zone.classList.remove("go"); });
            });
          },
          egalite(m) {
            tape = null;
            s.afficher("bras", `<p>${m.titre}</p><h2>Égalité !</h2><p>On recommence.</p>`);
            SONS.jouer(440, 440);
          },
          resultat(m) {
            tape = match = null;
            s.afficher("bras vainqueur", `<div class="porteur">${s.badge(m.gagnant)}</div><h2>${s.nom(m.gagnant)}</h2><p>${gagne[m.titre]}</p>` +
              `<p>${m.sort ? "Tirage au sort" : `${m.tapes[m.gagnant]} tapes contre ${m.tapes[m.perdant]}`}</p>`);
            s.zone.style.setProperty("--c", s.teinte(m.gagnant));
            if (m.titre === "Finale" && m.gagnant === s.moi) FETE.lancer({ teinte: s.teinte(m.gagnant), epargner: "#plateau>*" });
            SONS.jouer(523, 659, 784);
          },
          fin(m) {
            tape = match = null;
            s.fin(DESSINS.nom(s.joueur(m.lignes[0].id)) + " remporte la finale !", m.lignes.map(l => ({ ...l, unite: l.pts > 1 ? "victoires" : "victoire" })));
          }
        },
        etat: () => match ? Object.entries(tirs).filter(([, c]) => c.length).map(([id, c]) => ({ type: "tire", n: match.n, id, c })) : [],
        autres(m) {
          if (m.type !== "tire") return;
          if (match?.n === m.n && m.c.length > (tirs[m.id]?.length ?? Infinity)) { tirs[m.id] = m.c; tirer(); }
          if (!s.hote || !enCours?.c || m.n !== numero || m.c.length <= (enCours.c[m.id]?.length ?? Infinity)) return;
          enCours.c[m.id] = m.c;
          const { vainqueur } = corde(enCours.c[enCours.a], enCours.c[enCours.b]);
          if (vainqueur !== undefined) juger(vainqueur);
        }
      });
    }
  };
})();
