// Le dernier en jeu : toutes les zones clignotent, puis tout s'arrête et l'animal de chaque joueur surgit sur un des téléphones
// posés sur la table. Chacun touche le sien ; le dernier à le faire est éliminé, et on recommence avec ceux qui restent.
// Le clignotement ne demande aucun message : l'hôte annonce l'heure de l'arrêt et la place de chaque animal, le reste est
// calculé par chaque téléphone. L'arrêt a lieu à la même heure commune partout, et chaque téléphone mesure le temps depuis
// l'apparition réelle sur SON écran : ni le réseau ni l'affichage n'avantagent un joueur.
(() => {
  const ECLAIR = 520;            // un clignotement, noir compris (ms) : moins de 2 par seconde, sans danger pour les yeux sensibles
  const ALLUME = 110, PLEIN = 130, ETEINT = 130;   // la zone se remplit de pixels, reste pleine, puis se défait
  const ECLAIRS = [3, 8];        // nombre de clignotements, tiré au sort : l'arrêt ne se devine pas
  const NOIR = [250, 800];       // noir juste avant l'arrêt
  const CALME = 120;             // trop tôt pour être un réflexe : le joueur tapait au hasard
  const LIMITE = 8000;           // temps pour trouver son animal
  const MARGE = 1000;            // attente des réponses en route avant de juger
  const SORTIE = 2800, FINALE = 3200, REPRISE = 2600;
  const VIDES = 3;               // manches de suite sans aucune touche avant d'arrêter
  const JAUNE = "#f4ff3a", CASE = 15;   // CASE : côté d'un pixel

  // une place par joueur : un seul animal par téléphone tant qu'il y a assez de téléphones ; null s'il manque de la place
  function placer(vivants, telephones, melanger) {
    const un = melanger(telephones).map(tel => ({ tel, zone: Math.random() < .5 ? 0 : 1 }));
    const places = [...un, ...melanger(un).map(p => ({ tel: p.tel, zone: 1 - p.zone }))];
    return places.length < vivants.length ? null : melanger(vivants).map((qui, i) => ({ qui, ...places[i] }));
  }
  // temps : { id: ms } de ceux qui ont touché. Sort le plus lent, ou tous ceux qui n'ont rien touché ; liste vide = manche à rejouer
  function eliminer(vivants, temps) {
    const muets = vivants.filter(id => !(id in temps));
    if (muets.length) return muets.length === vivants.length ? [] : muets;
    return [vivants.reduce((a, b) => temps[b] > temps[a] ? b : a)];
  }

  // dessin en gros pixels qui apparaissent ou disparaissent dans le désordre ; de et vers : part des pixels allumés
  function pixels(zone, couleur, de, vers, ms) {
    let toile = zone.querySelector("canvas");
    if (!toile) {
      toile = zone.insertBefore(document.createElement("canvas"), zone.firstChild);
      toile.width = Math.max(4, Math.round(zone.clientWidth / CASE));
      toile.height = Math.max(4, Math.round(zone.clientHeight / CASE));
    }
    const ctx = toile.getContext("2d"), { width: l, height: h } = toile;
    const seuils = Array.from({ length: l * h }, () => Math.random()), debut = performance.now();
    cancelAnimationFrame(toile.image);
    ctx.fillStyle = couleur;
    (function image() {
      const t = Math.min(1, (performance.now() - debut) / ms), part = de + (vers - de) * t;
      ctx.clearRect(0, 0, l, h);
      seuils.forEach((s, i) => { if (s < part) ctx.fillRect(i % l, Math.floor(i / l), 1, 1); });
      if (t < 1) toile.image = requestAnimationFrame(image);
    })();
  }

  GAMES.dernier = {
    name: "Le dernier en jeu",
    partage: true,
    plateau: true,
    min: 2,
    consigne: "Ça clignote, puis stop : touche vite ton animal. Le dernier est éliminé.",
    regles: {
      geste: "taper",
      faire: ["Ça clignote, puis stop : trouve ton animal sur un des téléphones et touche-le vite."],
      savoir: [["Éliminé", "Le dernier à toucher son animal."],
        ["Attention", "Toucher l'animal d'un autre, c'est le sauver."],
        ["Finale", "Quand il ne reste que deux joueurs."],
        ["Fin", "Le dernier en jeu gagne."]]
    },
    placer, eliminer,
    // écrans « éliminé », « Finale ! » et « On rejoue ! », communs avec La Bombe sur table
    ecrans(s) {
      const fondTexte = id => { const { fond, encre } = DESSINS.page(s.couleur(id)); return `--c:${fond};--encre:${encre}`; };
      return {
        sortie(m) {
          const un = m.sortis.length === 1;
          s.afficher("dehors", `<div class="croix">${croix()}</div>` +
            `<div class="tetes">${m.sortis.map(s.badge).join("")}</div>` +
            m.sortis.slice(0, un ? 1 : 0).map(id => `<h2 style="${fondTexte(id)}">${s.nom(id)}</h2>`).join("") +
            `<h3>${un ? "est éliminé !" : m.sortis.length + " éliminés !"}</h3>`);
          s.zone.style.setProperty("--c", un ? s.teinte(m.sortis[0]) : "#e3202b");
          SONS.jouer(220, 165);
        },
        finale(m) {
          s.afficher("finale", `<h2>Finale !</h2><div class="tetes">${m.vivants.map(s.badge).join("")}</div><h3>${m.vivants.map(s.nom).join(" contre ")}</h3>`);
          SONS.jouer(523, 659, 784);
        },
        reprise(m) { s.afficher("info", `<h2>On rejoue !</h2><p>${m.texte}</p>`); }
      };
    },
    creer(api) {
      const s = SOCLE(api), ecrans = GAMES.dernier.ecrans(s);

      // ---- arbitrage, chez l'hôte ----
      let vivants = [...s.ids], tuiles = [], temps = null, manche = 0, vides = 0, limite, bientot;
      const chute = {}, meilleur = {}, caches = new Set();   // caches : téléphones en veille ou passés sur une autre application
      const allumes = () => s.presents().filter(id => !caches.has(id));

      function lancer() {
        if (vivants.length === 1) return terminer();
        manche++;
        temps = {};
        tuiles = placer(vivants, allumes(), s.melanger);
        if (!tuiles) return void s.dire({ type: "arret", texte: "Il n'y a plus assez de téléphones allumés." });
        const [min, max] = ECLAIRS, n = min + Math.floor(Math.random() * (max - min + 1));
        const duree = 300 + n * ECLAIR + NOIR[0] + Math.random() * (NOIR[1] - NOIR[0]);
        const fin = s.dire({ type: "manche", n: manche, eclairs: n, duree, tuiles }, duree + LIMITE + MARGE);
        limite = s.arbitre(fin, juger);
      }
      function juger() {
        if (!temps) return;
        clearTimeout(limite);
        clearTimeout(bientot);
        bientot = 0;
        const recus = temps, la = allumes();
        temps = null;
        // un animal resté sur un téléphone éteint ou déconnecté ne pouvait pas être touché
        if (tuiles.some(t => !(t.qui in recus) && !la.includes(t.tel))) return reprendre("Un téléphone s'est éteint.");
        const sortis = eliminer(vivants, recus);
        vides = sortis.length ? 0 : vides + 1;
        if (vides === VIDES) return void s.dire({ type: "arret" });
        if (!sortis.length) return reprendre("Personne n'a touché son animal.");
        for (const id in recus) meilleur[id] = Math.min(meilleur[id] ?? Infinity, recus[id]);
        for (const id of sortis) chute[id] = manche;
        vivants = vivants.filter(id => !sortis.includes(id));
        s.arbitre(s.dire({ type: "sortie", sortis }, SORTIE), vivants.length === 2 ? finale : lancer);
      }
      // le téléphone qui montre un animal pas encore touché sort du jeu : son joueur serait éliminé sans y être pour rien
      function sorti(id) {
        if (!temps || !tuiles.some(t => t.tel === id && !(t.qui in temps))) return;
        clearTimeout(limite);
        clearTimeout(bientot);
        bientot = 0;
        temps = null;
        reprendre("Un téléphone est sorti du jeu.");
      }
      function reprendre(texte) { s.arbitre(s.dire({ type: "reprise", texte }, REPRISE), lancer); }
      function finale() { s.arbitre(s.dire({ type: "finale", vivants }, FINALE), lancer); }
      function terminer() {
        const v = id => chute[id] ?? Infinity;
        s.dire({ type: "fin", lignes: s.ids.map(id => ({ id, ms: meilleur[id], rang: 1 + s.ids.filter(x => v(x) > v(id)).length })).sort((a, b) => a.rang - b.rang) });
      }

      // l'hôte ne place pas d'animal sur un téléphone dont l'écran est éteint
      document.addEventListener("visibilitychange", function signaler() {
        if (SOCLE.courant !== s) return document.removeEventListener("visibilitychange", signaler);
        api.diffuser({ type: "ecran", id: s.moi, cache: document.hidden });
      });

      // ---- affichage ----
      // la tuile a été touchée : elle devient jaune, puis se défait en pixels
      function prendre(zone, tuile, n, depart, e) {
        const ms = s.contact(e) - depart;
        if (ms < CALME || zone.classList.contains("prise")) return;
        zone.classList.add("prise");
        zone.querySelector(".cible").remove();
        pixels(zone, JAUNE, 1, 1, 0);
        s.apres(160, () => pixels(zone, JAUNE, 1, 0, 200));
        DESSINS.scintiller(zone, s.couleur(tuile.qui));
        navigator.vibrate?.(40);
        SONS.jouer(660);
        s.repondre({ type: "touche", n, qui: tuile.qui, ms }, s.ids.length > 8 ? [450] : [250, 650]);   // perdue, elle éliminerait un innocent
      }

      return s.jeu({
        lancer: () => vivants.length === 2 ? finale() : lancer(),
        sorti,
        etapes: {
          manche(m) {
            s.afficher("dernier", '<div class="zone"></div><div class="zone"></div>');
            const zones = [...s.zone.children];
            for (let i = 0; i < m.eclairs; i++) s.plan(m.a + 300 + i * ECLAIR, () => {
              if (HORLOGE.heure() > m.a + 300 + i * ECLAIR + 250) return;       // téléphone en retard : ne pas rattraper les éclairs
              const zone = zones[Math.random() < .5 ? 0 : 1];
              pixels(zone, JAUNE, 0, 1, ALLUME);
              s.apres(ALLUME + PLEIN, () => pixels(zone, JAUNE, 1, 0, ETEINT));
              SONS.scene([{ f: 240, vers: 150, d: .06, forme: "triangle", v: .22 }]);
            });
            s.plan(m.a + m.duree, () => requestAnimationFrame(() => {
              const miennes = m.tuiles.filter(t => t.tel === s.moi);
              for (const t of miennes) {
                const zone = zones[t.zone];
                zone.style.setProperty("--c", s.teinte(t.qui));
                zone.classList.add("on");
                zone.insertAdjacentHTML("beforeend", `<div class="cible">${DESSINS.cible(s.couleur(t.qui))}</div>`);
                const depart = HORLOGE.surgie(m.a + m.duree);
                zone.onpointerdown = e => { e.preventDefault(); prendre(zone, t, m.n, depart, e); };
              }
              if (miennes.length) SONS.surgir();
            }));
          },
          ...ecrans,
          fin(m) { s.fin(s.gagnant(m.lignes[0].id), m.lignes.map(l => l.ms == null ? { ...l, pts: "–" } : { ...l, pts: s.virgule(l.ms), unite: "s" })); }
        },
        autres(m) {
          if (!s.hote) return;
          if (m.type === "ecran") { if (m.cache) { caches.add(m.id); sorti(m.id); } else caches.delete(m.id); return; }
          if (m.type !== "touche" || !temps || m.n !== manche || m.qui in temps || !vivants.includes(m.qui)) return;
          temps[m.qui] = m.ms;
          const reste = vivants.length - Object.keys(temps).length;
          if (!reste) juger();
          else if (reste === 1 && !bientot) bientot = s.arbitre(HORLOGE.heure() + MARGE, juger);   // le dernier est connu, sauf réponse encore en route
        }
      });
    }
  };
  // croix en gros pixels
  function croix() {
    const carres = [];
    for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) if (Math.abs(x - y) < 2 || Math.abs(x + y - 6) < 2) carres.push(`<rect x="${x}" y="${y}" width="1.02" height="1.02"/>`);
    return `<svg viewBox="-.5 -.5 8 8"><g stroke="#fff" stroke-width=".7">${carres.join("")}</g><g>${carres.join("")}</g></svg>`;
  }
})();
