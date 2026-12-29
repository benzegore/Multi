// La Taupe : tous ensemble, téléphones posés sur la table. On ne sait pas qui touche : le score est commun.
// L'hôte annonce les bêtes par lots ; chaque téléphone compte ses touches et les envoie à la fin (voir rush.js).
(() => {
  const AVANCE = 400;               // une bête est annoncée un peu avant de sortir, pour absorber le retard réseau
  const LOT = 1000;                 // un message par seconde, quel que soit le nombre de téléphones
  const VIE = [1700, 900];          // temps passé hors du trou, au début puis à la fin de la partie (ms)
  const REPOS = 350;                // un trou reste vide au moins REPOS ms entre deux bêtes
  const CALME = 3000;               // pas de hérisson pendant les premières secondes
  const HERISSONS = .25;            // part de hérissons
  const MALUS = 3;                  // points perdus par hérisson touché
  const GRACE = 1500;               // temps laissé aux derniers comptes pour arriver chez l'hôte
  const $ = id => document.getElementById(id);

  const trait = 'stroke="#111" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  const croix = (x, y) => `<path fill="none" ${trait} d="M${x - 4} ${y - 4}l8 8m0-8-8 8"/>`;
  const yeux = (y, e) => `<g class="ouverts"><circle cx="${50 - e}" cy="${y}" r="4.500" fill="#111"/><circle cx="${50 + e}" cy="${y}" r="4.500" fill="#111"/><circle cx="${51.5 - e}" cy="${y - 1.5}" r="1.500" fill="#fff"/><circle cx="${51.5 + e}" cy="${y - 1.5}" r="1.500" fill="#fff"/></g><g class="fermes">${croix(50 - e, y)}${croix(50 + e, y)}</g>`;
  const TAUPE = `<path fill="#7a4a2b" ${trait} d="M24 100V52a26 28 0 0 1 52 0v48z"/><ellipse cx="50" cy="66" rx="17" ry="13" fill="#e9c39b" ${trait}/>${yeux(44, 11)}` +
    `<ellipse cx="50" cy="57" rx="7" ry="5" fill="#ff5c8a" ${trait}/><path fill="#fff" ${trait} d="M45 70h10v7H45z"/><path fill="none" stroke="#111" stroke-width="2" d="M50 70v7"/>` +
    `<path fill="#ffb3a0" ${trait} d="M17 84q8-10 15 0v10H17zM68 84q8-10 15 0v10H68z"/>`;
  const PIQUANTS = Array.from({ length: 23 }, (_, i) => {
    const a = Math.PI + i * Math.PI / 22, d = i % 2 ? 45 : 32;
    return `${(50 + d * Math.cos(a)).toFixed(1)} ${(60 + d * Math.sin(a)).toFixed(1)}`;
  }).join("L");
  const HERISSON = `<path fill="#e3202b" ${trait} d="M${PIQUANTS}L84 100H16z"/><path fill="#ffe0b8" ${trait} d="M29 100V64a21 20 0 0 1 42 0v36z"/>${yeux(61, 10)}` +
    `<circle cx="50" cy="73" r="5" fill="#111"/><path fill="none" ${trait} d="M42 83q8-6 16 0M33 51l9 4M67 51l-9 4"/>`;
  // la bête monte derrière le bord avant du trou
  const dessin = bete => `<svg viewBox="0 0 100 100"><defs><clipPath id="trou"><path d="M0 0H100V80A40 13 0 0 1 0 80z"/></clipPath></defs>` +
    `<ellipse cx="50" cy="80" rx="42" ry="13" fill="#3a2212" stroke="#111" stroke-width="3"/><g clip-path="url(#trou)"><g class="bete">${bete}</g></g>` +
    `<path fill="none" stroke="#8a5a2b" stroke-width="6" d="M8 81a42 13 0 0 0 84 0"/><path fill="none" stroke="#111" stroke-width="2.500" d="M5 82a45 16 0 0 0 90 0"/></svg>`;

  GAMES.taupe = {
    name: "La Taupe",
    consigne: "Tous ensemble : tapez les taupes, jamais les hérissons.",
    partage: true,
    reglages: { duree: 30 },
    regles: ["Tapez les taupes dès qu'elles sortent : 1 point pour l'équipe.",
      `Ne touchez pas les hérissons rouges : ${MALUS} points de moins.`,
      "Ça va de plus en plus vite. Le score est commun : battez votre record !"],
    creer({ hote, moi, joueurs, diffuser, ecran, presents }) {
      const cases = [...document.querySelectorAll(".moitie")];
      const dehors = [null, null];                    // bête visible dans chaque zone
      const compte = { taupes: 0, herissons: 0 };     // touches sur ce téléphone
      const recus = {}, occupees = new Map();         // hôte
      let minuteurs = [], finie = false, conclu = false, vu = false, annoncees = 0, duree = 30;
      const plan = (h, f) => minuteurs.push(HORLOGE.a(h, f));

      function rentrer(i, touchee) {
        const b = dehors[i];
        if (!b) return;
        dehors[i] = null;
        clearTimeout(b.minuteur);
        b.trou.classList.add(touchee ? "assommee" : "rentre");
        setTimeout(() => b.trou.remove(), touchee ? 320 : 160);
      }
      function sortir(z) {
        const reste = z.a + z.v - HORLOGE.heure();
        if (finie || reste <= 0) return;
        rentrer(z.i);
        cases[z.i].insertAdjacentHTML("beforeend", `<div class="trou">${dessin(z.h ? HERISSON : TAUPE)}</div>`);
        dehors[z.i] = { h: z.h, trou: cases[z.i].lastElementChild, minuteur: setTimeout(() => rentrer(z.i), reste) };
      }
      function vider() {
        finie = true;
        minuteurs.forEach(clearTimeout);
        minuteurs = [];
        [0, 1].forEach(i => rentrer(i));
      }

      cases.forEach((el, i) => {
        el.className = "moitie";
        el.innerHTML = `<div class="trou vide">${dessin("")}</div>`;
        el.onpointerdown = e => {
          e.preventDefault();
          const b = dehors[i];
          if (!b) return;
          compte[b.h ? "herissons" : "taupes"]++;
          if (!b.h) DESSINS.scintiller(el, 6);
          navigator.vibrate?.(40);
          SONS.jouer(660);
          rentrer(i, true);
        };
      });

      function montrerFin(m) {
        if (vu) return;
        vu = true;
        vider();
        cases.forEach(el => { el.innerHTML = ""; });
        $("verdict").textContent = m.nouveau ? "Nouveau record !" : m.score === m.record ? "Record égalé !" : "Bravo l'équipe !";
        const ligne = (r, c, image, nom, pts, petit) => `<li class="r${r}" style="--c:${c};--r:${r - 1}"><span class="perso">${image}</span>` +
          `<span class="nom">${nom}</span><b class="pts">${pts}<small>${petit}</small></b></li>`;
        const tete = b => `<svg viewBox="8 12 84 84">${b}</svg>`;
        $("classement").innerHTML =
          ligne(1, "#6cc8ff", tete(TAUPE), "Votre équipe", m.score, m.score > 1 ? "points" : "point") +
          ligne(2, "#7bd36b", tete(TAUPE), "Taupes tapées", m.taupes, "sur " + m.annoncees) +
          ligne(3, "#ff8c00", tete(HERISSON), "Hérissons", m.herissons, `Record : ${m.record}`);
        ecran("fin");
        SONS.jouer(523, 659, 784, 1046);
      }

      // ---- chez l'hôte seulement ----
      function choisir(a, vie, herissons) {
        const la = presents(), libres = [];
        let tels = joueurs.filter(j => la.includes(j.id));
        if (!tels.length) tels = joueurs;             // coupure de l'hôte : liste des présents inconnue
        for (const j of tels) for (const i of [0, 1])
          if ((occupees.get(j.id + i) || 0) <= a) libres.push({ tel: j.id, i });
        if (!libres.length) return null;
        const place = libres[Math.floor(Math.random() * libres.length)];
        occupees.set(place.tel + place.i, a + vie + REPOS);
        const h = herissons && Math.random() < HERISSONS ? 1 : 0;
        if (!h) annoncees++;
        return { ...place, a: Math.round(a), v: Math.round(vie), h };
      }
      function conclure() {
        if (conclu) return;
        conclu = true;
        let taupes = 0, herissons = 0;
        for (const r of Object.values(recus)) { taupes += r.taupes; herissons += r.herissons; }
        const score = Math.max(0, taupes - MALUS * herissons);
        // record de ce téléphone, pour ce nombre de téléphones et cette durée
        const cle = `rush-taupe-${joueurs.length}-${duree}`;
        let ancien = 0;
        try { ancien = Number(localStorage.getItem(cle)) || 0; } catch {}
        const record = Math.max(ancien, score);
        try { localStorage.setItem(cle, record); } catch {}
        const m = { type: "taupe-fin", score, taupes, herissons, annoncees, record, nouveau: score > ancien, a: HORLOGE.heure() + AVANCE };
        for (const d of [0, 300, 900]) setTimeout(diffuser, d, m);
      }

      return {
        demarrer(secondes, debut) {
          duree = secondes;
          const terme = debut + duree * 1000;
          (function seconde() {
            const reste = Math.max(0, Math.ceil((terme - HORLOGE.heure()) / 1000 - .02));
            $("temps").textContent = reste;
            if (!reste) {
              vider();
              return diffuser({ type: "taupe-compte", de: moi, ...compte });
            }
            plan(terme - (reste - 1) * 1000, seconde);
          })();
          // l'hôte a quitté ou perdu la connexion : ne pas laisser les autres bloqués
          HORLOGE.a(terme + GRACE + 7000, () => {
            if (vu || $("jeu").hidden) return;
            vu = true;
            $("verdict").textContent = "Connexion perdue";
            $("classement").innerHTML = "";
            ecran("fin");
          });
          if (!hote) return;
          HORLOGE.a(terme + GRACE, conclure);
          let prochaine = HORLOGE.heure() + AVANCE;
          (function lot() {
            if (finie) return;
            const limite = Math.min(terme - 600, HORLOGE.heure() + AVANCE + LOT), liste = [];
            prochaine = Math.max(prochaine, HORLOGE.heure() + AVANCE / 2);   // pas de rafale si l'hôte a pris du retard
            while (prochaine < limite) {
              const avancee = Math.min(1, Math.max(0, (prochaine - debut) / (terme - debut)));
              const vie = VIE[0] + (VIE[1] - VIE[0]) * avancee;
              const z = choisir(prochaine, Math.min(vie, terme - prochaine), prochaine - debut > CALME);
              if (z) liste.push(z);
              prochaine += vie / Math.max(1.200, joueurs.length * .65);
            }
            if (liste.length) diffuser({ type: "taupes", liste });
            minuteurs.push(setTimeout(lot, LOT));
          })();
        },
        recevoir(m) {
          if (m.type === "taupes") m.liste.filter(z => z.tel === moi).forEach(z => plan(z.a, () => sortir(z)));
          else if (m.type === "taupe-compte" && hote) {
            recus[m.de] = m;
            if (joueurs.every(j => recus[j.id])) conclure();
          } else if (m.type === "taupe-fin") HORLOGE.a(m.a, () => montrerFin(m));
        }
      };
    }
  };
})();
