// La Bombe sur table : téléphones posés et partagés, deux zones par téléphone. Une bombe surgit dans une zone au hasard, avec l'animal
// d'un joueur ; il doit la toucher pour qu'elle reparte, dans une autre zone au hasard, avec l'animal d'un autre. Elle explose : son joueur est éliminé.
// L'heure de l'explosion est tirée au départ et voyage avec la bombe. Chaque passage porte un numéro : un message en retard ou
// en double est ignoré. Seul le téléphone qui montre la bombe sait si elle a été touchée à temps : c'est lui qui annonce la suite.
(() => {
  const DUREE = [5000, 16000];   // de l'apparition à l'explosion, au hasard ; jamais moins de 5 s
  const NOIR = [900, 2200];      // écrans noirs avant l'apparition
  const VOL = 350;               // trajet entre deux téléphones
  const CALME = 120;             // trop tôt pour être un réflexe : le doigt vient de la bombe précédente
  const PLANCHER = 1200;         // une bombe qui arrive reste au moins ce temps, pour pouvoir être trouvée…
  const FONTE = .85;             // …mais un peu moins à chaque fois, pour finir à coup sûr
  // clignotements par seconde. Ne pas atteindre 3 : au-delà, risque de crise chez une personne photosensible
  const LENT = .8, VITE = 2.9;
  const FOLIE = 2500;            // le rythme ne monte plus : l'instant exact de l'explosion ne se devine pas
  const PATIENCE = 4000;         // attente d'un téléphone muet avant de rejouer
  const SORTIE = 2800, FINALE = 3200, REPRISE = 2600;

  const entre = ([min, max]) => min + Math.random() * (max - min);
  // reste : ms avant l'explosion
  const rythme = reste => LENT + (VITE - LENT) * Math.min(1, Math.max(0, 1 - (reste - FOLIE) / 12000)) ** 1.5;
  // une bombe qui arrive à l'heure a : l'explosion recule si le joueur n'avait aucune chance de la trouver
  function arriver(b, a) {
    const mini = a + PLANCHER * FONTE ** b.rab;
    return mini > b.fin ? { ...b, a, fin: mini, rab: b.rab + 1 } : { ...b, a };
  }

  const ENGIN = '<svg viewBox="0 0 200 236"><path d="M132 48C136 18 160 34 172 14" fill="none" stroke="#111" stroke-width="15" stroke-linecap="round"/>' +
    '<path d="M132 48C136 18 160 34 172 14" fill="none" stroke="#e9c98f" stroke-width="7" stroke-linecap="round"/>' +
    '<rect x="100" y="36" width="52" height="34" rx="6" transform="rotate(20 126 53)" fill="#444" stroke="#111" stroke-width="6"/>' +
    '<circle cx="96" cy="140" r="90" fill="#24202c" stroke="#fff" stroke-width="10"/><circle cx="96" cy="140" r="87" fill="#24202c" stroke="#111" stroke-width="8"/>' +
    '<path d="M28 112c6-22 20-36 40-43" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"/>' +
    '<g transform="translate(174 14) scale(1.9)"><g class="etincelle"><polygon points="0,-13 3,-5 11,-6 5,0 10,7 2,5 -2,12 -4,4 -12,4 -6,-1 -9,-9 -2,-5" fill="#ffd60a" stroke="#e3202b" stroke-width="2.5"/></g></g></svg>';

  GAMES.bombetable = {
    name: "La Bombe sur table",
    partage: true,
    plateau: true,
    min: 2,
    consigne: "La bombe surgit avec ton animal : touche-la vite, elle repart chez un autre !",
    regles: {
      geste: "taper",
      faire: ["La bombe porte ton animal ? Trouve-la et touche-la : elle part chez un autre."],
      savoir: [["Danger", "Plus l'animal clignote vite, plus l'explosion approche."],
        ["Éliminé", "Le joueur affiché quand la bombe explose."],
        ["Finale", "Quand il ne reste que deux joueurs."],
        ["Fin", "Le dernier en jeu gagne."]]
    },
    rythme, arriver,
    creer(api) {
      const s = SOCLE(api), ecrans = GAMES.dernier.ecrans(s);
      // bombe : { b, n, qui, tel, zone, a, fin, rab, compte } ; b = manche, n = passage, zone = 0 ou 1, compte = renvois de chaque joueur
      let bombe = null, finie = 0, vivants = [...s.ids], image;      // finie : dernière manche close, ses messages en retard sont ignorés
      const caches = new Set();      // téléphones en veille ou passés sur une autre application
      const allumes = () => { const la = s.presents(), vus = la.filter(id => !caches.has(id)); return vus.length ? vus : la; };
      // une zone au hasard parmi toutes celles de la table, sauf celle que le joueur vient de toucher
      const tirer = b => s.auHasard(allumes().flatMap(tel => [{ tel, zone: 0 }, { tel, zone: 1 }]).filter(z => z.tel !== b?.tel || z.zone !== b.zone));
      const vider = () => s.afficher("bombetable", '<div class="zone"></div><div class="zone"></div>');

      // ---- bombe, suivie par tous les téléphones ----
      function suivre(b) {
        bombe = b;
        if (b.tel !== s.moi) return;
        s.plan(b.a, () => { if (bombe === b) montrer(b); });
      }
      function montrer(b) {
        Object.assign(b, arriver(b, HORLOGE.heure()));      // reçue en retard : son temps commence quand elle s'affiche
        if (!s.zone.classList.contains("bombetable")) vider();
        const zone = s.zone.children[b.zone];
        zone.className = "zone on";
        zone.style.setProperty("--c", s.teinte(b.qui));
        zone.innerHTML = `<div class="machine">${ENGIN}<span>${s.badge(b.qui)}</span></div>`;
        const machine = zone.firstChild, animal = machine.querySelector("span");
        zone.onpointerdown = e => { e.preventDefault(); passer(b, zone); };
        SONS.surgir();
        navigator.vibrate?.(60);
        let phase = 0, avant = performance.now(), allume = true;
        cancelAnimationFrame(image);
        (function clignoter() {
          if (bombe !== b || b.sautee || !machine.isConnected) return;
          const t = performance.now();
          phase += (t - avant) / 1000 * rythme(b.fin - HORLOGE.heure());
          avant = t;
          const on = phase % 1 < .6;
          if (on !== allume) {
            allume = on;
            animal.classList.toggle("eteint", !on);
            if (on) SONS.scene([{ f: 900, vers: 700, d: .035, forme: "square", v: .16 }]);      // tic-tac au même rythme
          }
          image = requestAnimationFrame(clignoter);
        })();
        s.plan(b.fin, () => {
          if (bombe !== b) return;
          b.sautee = true;
          s.afficher("bombe eclate", "<h2>BOUM !</h2>");
          navigator.vibrate?.([200, 80, 300]);
          SONS.jouer(110, 90, 70);
          s.repondre({ ...b, type: "boum" }, [250, 800, 2000]);
        });
      }
      function passer(b, zone) {
        const h = HORLOGE.heure();
        if (bombe !== b || b.sautee || h < b.a + CALME || h >= b.fin) return;
        const suivante = { type: "passe", ...arriver({ b: b.b, n: b.n + 1, qui: s.auHasard(vivants.filter(id => id !== b.qui)), ...tirer(b),
          fin: b.fin, rab: b.rab, compte: { ...b.compte, [b.qui]: (b.compte[b.qui] || 0) + 1 } }, h + VOL) };
        DESSINS.scintiller(zone, s.couleur(b.qui));
        zone.onpointerdown = null;
        zone.firstChild.classList.add("partie");
        s.apres(VOL - 60, () => { zone.className = "zone"; zone.querySelector(".machine")?.remove(); });
        navigator.vibrate?.(40);
        SONS.jouer(660);
        api.diffuser(suivante);
        // répété tant que la bombe n'est pas repartie plus loin : un envoi perdu la ferait disparaître
        for (const d of s.ids.length > 8 ? [300, 1300] : [200, 600, 1500])
          s.apres(d, () => { if (bombe?.b === suivante.b && bombe.n === suivante.n) api.diffuser(suivante); });
      }

      // ---- arbitrage, chez l'hôte ----
      let manche = 0, limite;
      const chute = {}, renvois = Object.fromEntries(s.ids.map(id => [id, 0]));
      function lancer() {
        if (vivants.length === 1) return terminer();
        manche++;
        const noir = entre(NOIR), duree = entre(DUREE);
        s.dire({ type: "bombe", b: manche, vivants, qui: s.auHasard(vivants), ...tirer(), noir, duree }, noir + duree + 15000);
        surveiller();
      }
      // téléphone éteint, parti ou muet alors qu'il montre la bombe : personne ne pouvait la toucher, on rejoue
      function surveiller() {
        clearTimeout(limite);
        limite = s.arbitre(HORLOGE.heure() + 500, () => {
          if (bombe?.b === manche) {
            if (!allumes().includes(bombe.tel)) return reprendre();
            if (HORLOGE.heure() > bombe.fin + PATIENCE) { api.diffuser({ type: "ecran", id: bombe.tel, cache: true }); return reprendre(); }
          }
          surveiller();
        });
      }
      function clore() {
        clearTimeout(limite);
        for (const id in bombe.compte) renvois[id] += bombe.compte[id];
        finie = manche;
        bombe = null;
      }
      function reprendre() {
        clore();
        s.arbitre(s.dire({ type: "reprise", b: manche, texte: "Un téléphone s'est éteint." }, REPRISE), lancer);
      }
      function exploser({ qui }) {
        clore();
        chute[qui] = manche;
        vivants = vivants.filter(id => id !== qui);
        // le temps de voir l'explosion sur le téléphone qui portait la bombe
        s.arbitre(HORLOGE.heure() + 400, () => s.arbitre(s.dire({ type: "sortie", b: manche, sortis: [qui] }, SORTIE), vivants.length === 2 ? finale : lancer));
      }
      function finale() { s.arbitre(s.dire({ type: "finale", vivants }, FINALE), lancer); }
      function terminer() {
        const v = id => chute[id] ?? Infinity;
        s.dire({ type: "fin", lignes: s.ids.map(id => ({ id, renvois: renvois[id], rang: 1 + s.ids.filter(x => v(x) > v(id)).length })).sort((a, b) => a.rang - b.rang) });
      }

      // aucune bombe n'est envoyée à un téléphone dont l'écran est éteint
      document.addEventListener("visibilitychange", function signaler() {
        if (SOCLE.courant !== s) return document.removeEventListener("visibilitychange", signaler);
        api.diffuser({ type: "ecran", id: s.moi, cache: document.hidden });
      });

      return s.jeu({
        lancer: () => vivants.length === 2 ? finale() : lancer(),
        etapes: {
          bombe(m) {
            vivants = m.vivants;
            vider();
            // un passage a pu arriver avant cette annonce
            if (!bombe || bombe.b < m.b) suivre({ b: m.b, n: 0, qui: m.qui, tel: m.tel, zone: m.zone, a: m.a + m.noir, fin: m.a + m.noir + m.duree, rab: 0, compte: {} });
            else suivre(bombe);
          },
          sortie(m) { bombe = null; finie = m.b; ecrans.sortie(m); },
          finale: ecrans.finale,
          reprise(m) { bombe = null; finie = m.b; ecrans.reprise(m); },
          fin(m) { s.fin(s.gagnant(m.lignes[0].id), m.lignes.map(l => ({ ...l, pts: l.renvois, unite: l.renvois > 1 ? "renvois" : "renvoi" }))); }
        },
        etat: id => [bombe && bombe.n && { type: "passe", b: bombe.b, n: bombe.n, qui: bombe.qui, tel: bombe.tel, zone: bombe.zone, a: bombe.a, fin: bombe.fin, rab: bombe.rab, compte: bombe.compte },
          ...[...caches].filter(x => x !== id).map(x => ({ type: "ecran", id: x, cache: true }))].filter(Boolean),
        autres(m) {
          if (m.type === "ecran") return void (m.cache ? caches.add(m.id) : caches.delete(m.id));
          if (m.type !== "passe" && m.type !== "boum") return;
          const { b, n, qui, tel, zone, a, fin, rab, compte } = m, connue = bombe?.b === b && bombe.n >= n;
          if (b <= finie || s.hote && b !== manche || bombe && b < bombe.b) return;
          if (m.type === "passe") { if (bombe?.b === b && !connue) suivre({ b, n, qui, tel, zone, a, fin, rab, compte }); }
          else if (s.hote && bombe && n >= bombe.n) { bombe = { b, n, qui, tel, zone, a, fin, rab, compte }; exploser(m); }
        }
      });
    }
  };
})();
