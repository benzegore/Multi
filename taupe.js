// La Taupe : deux équipes tirées au sort, téléphones posés sur la table. Les rouges jouent une manche, puis les bleus.
// On ne sait pas qui touche : c'est la manche en cours qui dit à quelle équipe vont les points.
// L'hôte annonce les bêtes par lots ; chaque téléphone compte ses touches et les envoie en fin de manche (voir rush.js).
// Décor et bêtes : images calculées à l'avance à partir de modèles 3D (taupe-*.webp, voir README.md).
(() => {
  const AVANCE = 400;               // une bête est annoncée un peu avant de sortir, pour absorber le retard réseau
  const LOT = 1000;                 // un message par seconde, quel que soit le nombre de téléphones
  const VIE = [1700, 900];          // temps passé hors du trou, au début puis à la fin de la manche (ms)
  const REPOS = 350;                // un trou reste vide au moins REPOS ms entre deux bêtes
  const CALME = 3000;               // pas de hérisson pendant les premières secondes
  const HERISSONS = .25;            // part de hérissons
  const MALUS = 3;                  // points perdus par hérisson touché
  const GRACE = 1500;               // temps laissé aux derniers comptes pour arriver chez l'hôte
  const INTRO = 7000;               // écran « Aux rouges ! », avec les deux équipes
  const PAUSE = 9000;               // score des rouges, puis les bleus prennent la place
  const EQUIPES = [{ nom: "Les rouges", c: 0, teinte: "#e8192c" }, { nom: "Les bleus", c: 1, teinte: "#1e88ff" }];
  const $ = id => document.getElementById(id);
  // Équipes tirées au sort à partir de l'heure de départ, la même partout : chaque téléphone trouve les mêmes sans message, même s'il revient en cours de partie.
  function tirer(joueurs, graine) {
    let x = (Math.round(graine) ^ 0x5bd1e995) >>> 0;
    const hasard = () => { x = (x + 0x6d2b79f5) >>> 0; let t = Math.imul(x ^ x >>> 15, 1 | x); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };
    const l = [...joueurs];
    for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(hasard() * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; }
    const moitie = Math.ceil(l.length / 2);
    return [l.slice(0, moitie), l.slice(moitie)];
  }

  // ---- planches d'images : 12 vues par bête, 4 par ligne ----
  const VUES = { sort: [0, 1, 2, 3], vit: [4, 5, 4, 6, 4, 7, 8, 7], rentre: [1, 0], assommee: [9, 10, 11] };
  const CADENCE = { sort: 45, vit: 140, rentre: 50, assommee: 85 };
  const PLANCHES = {};              // nom → image décodée
  let demandes;
  function charger() {
    return demandes ||= Promise.all([["taupe", "taupe-taupe.webp"], ["herisson", "taupe-herisson.webp"], ["foret1", "taupe-foret1.webp"], ["foret2", "taupe-foret2.webp"]].map(async ([nom, f]) => {
      const im = new Image();
      im.src = f;
      await im.decode();
      PLANCHES[nom] = im;
    })).catch(() => { demandes = null; });      // nouvel essai au prochain appel
  }
  function peindre(toile, bete, vue) {
    const c = toile.getContext("2d"), p = PLANCHES[bete];
    c.clearRect(0, 0, toile.width, toile.height);
    if (!p || vue < 0) return;
    const l = p.width / 4, h = p.height / 3;
    if (toile.width !== l || toile.height !== h) { toile.width = l; toile.height = h; }
    c.drawImage(p, vue % 4 * l, Math.floor(vue / 4) * h, l, h, 0, 0, l, h);
  }
  const PORTRAIT = '<canvas class="portrait" width="10" height="10"></canvas>';
  // la taupe dans son décor (même cadrage que .foret canvas dans style.css)
  const portraits = zone => charger().then(() => zone.querySelectorAll(".portrait").forEach(t => {
    peindre(t, "taupe", 4);
    const c = t.getContext("2d"), f = PLANCHES.foret1;
    if (!f) return;
    c.globalCompositeOperation = "destination-over";
    c.drawImage(f, f.width * .14, f.height * .08, f.width * .72, f.height * .72, 0, 0, t.width, t.height);
  }));
  const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;

  GAMES.taupe = {
    name: "La Taupe",
    consigne: "Rouges contre bleus, chacun sa manche : tapez les taupes, jamais les hérissons.",
    partage: true,
    reglages: { duree: 30 },
    regles: ({ duree }) => {
      charger();                    // pendant que tout le monde lit
      return {
        geste: "taper",
        faire: ["Quand c'est à ton équipe, tape les taupes sur tous les téléphones.", "Ne touche pas les hérissons !"],
        savoir: [["Équipes", "Les rouges contre les bleus, tirés au sort."],
          ["Manches", `Les rouges jouent seuls ${duree} s, puis les bleus, avec autant de taupes.`],
          ["Points", `+1 par taupe, −${MALUS} par hérisson. Le plus gros total gagne.`]]
      };
    },
    creer({ hote, moi, joueurs, diffuser, ecran, presents }) {
      const cases = [...document.querySelectorAll(".moitie")];
      const dehors = [null, null];                    // bête visible dans chaque zone
      let compte = { taupes: 0, herissons: 0 };       // touches sur ce téléphone, dans la manche
      let equipes = [[], []], manche = -1, jouee = false, minuteurs = [], garde, vu = false, duree = 30;
      const plan = (h, f) => minuteurs.push(HORLOGE.a(h, f));

      // ---- affichage ----
      charger();
      $("qui").innerHTML = "";
      cases.forEach((el, i) => {
        el.className = "moitie";
        el.innerHTML = `<div class="foret f${i + 1}"><canvas width="10" height="10"></canvas></div>`;
        const toile = el.querySelector("canvas");
        let boucle;
        el.animer = (bete, geste, ensuite) => {
          clearInterval(boucle);
          const vues = VUES[geste];
          let k = 0;
          peindre(toile, bete, vues[0]);
          boucle = setInterval(() => {
            if (++k < vues.length) return peindre(toile, bete, vues[k]);
            if (geste === "vit") return peindre(toile, bete, vues[k = 0]);
            clearInterval(boucle);
            ensuite ? ensuite() : peindre(toile, bete, -1);
          }, CADENCE[geste]);
        };
        el.onpointerdown = e => {
          e.preventDefault();
          const b = dehors[i];
          if (!b) return;
          compte[b.h ? "herissons" : "taupes"]++;
          if (!b.h) DESSINS.scintiller(el, EQUIPES[manche].teinte);
          navigator.vibrate?.(b.h ? [60, 40, 60] : 40);
          SONS.jouer(b.h ? 150 : 660);
          rentrer(i, true);
        };
      });
      function rentrer(i, touchee) {
        const b = dehors[i];
        if (!b) return;
        dehors[i] = null;
        clearTimeout(b.minuteur);
        cases[i].animer(b.nom, touchee ? "assommee" : "rentre");
        cases[i].dataset.bete = "";
      }
      function sortir(z) {
        const reste = z.a + z.v - HORLOGE.heure();
        if (!jouee || z.m !== manche || reste <= 0) return;
        rentrer(z.i);
        const nom = z.h ? "herisson" : "taupe";
        cases[z.i].animer(nom, "sort", () => cases[z.i].animer(nom, "vit"));
        cases[z.i].dataset.bete = nom;
        SONS.surgir();
        dehors[z.i] = { h: z.h, nom, minuteur: setTimeout(() => rentrer(z.i), reste) };
      }
      function vider() {
        jouee = false;
        minuteurs.forEach(clearTimeout);
        minuteurs = [];
        [0, 1].forEach(i => rentrer(i));
      }
      function annoncer(equipe, html, jusque) {
        const a = $("annonce");
        a.className = "";
        a.style.setProperty("--c", EQUIPES[equipe].teinte);
        a.innerHTML = html;
        a.hidden = false;
        portraits(a);
        const chiffre = a.querySelector(".dans");
        if (chiffre) (function seconde() {
          const reste = Math.max(0, Math.ceil((jusque - HORLOGE.heure()) / 1000 - .02));
          chiffre.textContent = reste;
          if (reste) plan(jusque - (reste - 1) * 1000, seconde);
        })();
      }
      function nettoyer() {
        vider();
        clearTimeout(garde);
        $("annonce").hidden = true;
        $("annonce").innerHTML = "";
        $("qui").innerHTML = $("phase").textContent = "";
        delete $("jeu").dataset.equipe;
        cases.forEach(el => { el.innerHTML = ""; el.onpointerdown = null; delete el.dataset.bete; });
      }
      // l'hôte a quitté ou perdu la connexion : ne pas laisser les autres bloqués
      function surveiller(h) {
        clearTimeout(garde);
        garde = HORLOGE.a(h, () => window.hoteMuet(() => {
          if (vu || $("jeu").hidden) return;
          vu = true;
          nettoyer();
          $("verdict").textContent = "Connexion perdue";
          $("classement").innerHTML = "";
          ecran("fin");
        }, () => { if (!vu && !$("jeu").hidden) surveiller(HORLOGE.heure() + 8000); }));
      }

      // une manche commence à l'heure commune debut ; score : celui des rouges, à battre par les bleus
      function preparer(n, debut, score) {
        if (n <= manche) return;                      // message envoyé plusieurs fois
        vider();
        manche = n;
        compte = { taupes: 0, herissons: 0 };
        surveiller(debut + duree * 1000 + GRACE + 7000);
        $("jeu").dataset.equipe = n;
        $("qui").innerHTML = `<b>${EQUIPES[n].nom}</b>`;
        $("phase").textContent = n ? "À battre : " + score : "";
        $("temps").textContent = duree;
        annoncer(n, (n ? `<p>Les rouges ont <b>${pluriel(score, "point")}</b></p>` : "") +
          `<h2>${n ? "Aux bleus !" : "Aux rouges !"}</h2>${DESSINS.membres(equipes[n], moi)}${PORTRAIT}<p>${n ? "Les bleus, prenez la place des rouges." : "Les bleus regardent, sans toucher."}</p>${n || !equipes[1].length ? "" : DESSINS.membres(equipes[1], moi, "petite")}<strong class="dans"></strong>`, debut);
        SONS.jouer(523, 659, 784);
        plan(debut, () => {
          $("annonce").hidden = true;
          jouee = true;
          SONS.jouer(880);
          const terme = debut + duree * 1000;
          (function seconde() {
            const reste = Math.max(0, Math.ceil((terme - HORLOGE.heure()) / 1000 - .02));
            $("temps").textContent = reste;
            if (reste) return plan(terme - (reste - 1) * 1000, seconde);
            vider();
            const m = { type: "taupe-compte", m: n, de: moi, ...compte };
            diffuser(m);
            setTimeout(diffuser, 500, m);             // un compte perdu fausserait le résultat
          })();
        });
        if (hote) arbitrer(n, debut);
      }

      function montrerFin(m) {
        if (vu) return;
        vu = true;
        nettoyer();
        const [r, b] = m.scores.map(s => s.score), ordre = b > r ? [1, 0] : [0, 1];
        $("verdict").textContent = r === b ? "Égalité !" : EQUIPES[ordre[0]].nom + " gagnent !";
        $("classement").innerHTML = ordre.map((e, k) => {
          const s = m.scores[e];
          return `<li class="r${k + 1} equipe" style="--c:${EQUIPES[e].teinte};--r:${k}"><span class="perso">${PORTRAIT}</span>` +
            `<span><span class="nom">${EQUIPES[e].nom}</span><b class="pts">${s.score}<small>${s.score > 1 ? "points" : "point"}</small></b>` +
            `<span class="detail">${pluriel(s.taupes, "taupe")} sur ${s.annoncees}<br>${pluriel(s.herissons, "hérisson")}</span></span>${equipes[e].length ? DESSINS.membres(equipes[e], moi) : ""}</li>`;
        }).join("");
        portraits($("classement"));
        ecran("fin", r !== b && equipes[ordre[0]].some(j => j.id === moi));      // la fête sur les téléphones des gagnants
        SONS.jouer(523, 659, 784, 1046);
      }

      // ---- chez l'hôte seulement ----
      const scores = [], modele = [];                 // modele : les bêtes des rouges, rejouées pour les bleus
      let partiels = {}, debutBleus = 0, derniere = null;      // partiels : touches d'un téléphone sorti en cours de manche
      let recus = {}, occupees = new Map(), annoncees = 0;
      // place libre au hasard ; à défaut, si attendre, celle qui se libère en premier
      function placer(a, attendre) {
        const la = presents();
        let tels = joueurs.filter(j => la.includes(j.id));
        if (!tels.length) tels = joueurs;             // coupure de l'hôte : liste des présents inconnue
        const places = tels.flatMap(j => [0, 1].map(i => ({ tel: j.id, i, l: occupees.get(j.id + i) || 0 })));
        const libres = places.filter(p => p.l <= a);
        if (libres.length) return { ...libres[Math.floor(Math.random() * libres.length)], a };
        if (!attendre) return null;
        const p = places.reduce((x, y) => y.l < x.l ? y : x);
        return { ...p, a: p.l };
      }
      function poser(p, n, vie, h) {
        occupees.set(p.tel + p.i, p.a + vie + REPOS);
        if (!h) annoncees++;
        return { tel: p.tel, i: p.i, m: n, a: Math.round(p.a), v: Math.round(vie), h };
      }
      function arbitrer(n, debut) {
        const terme = debut + duree * 1000;
        recus = {};
        partiels = {};
        occupees = new Map();
        annoncees = 0;
        HORLOGE.a(terme + GRACE, () => conclure(n));
        let prochaine = debut + AVANCE, rang = 0;
        const boucle = () => {
          if (vu || manche !== n) return;
          const maintenant = HORLOGE.heure(), limite = Math.min(terme - 600, maintenant + AVANCE + LOT), liste = [];
          if (n === 0) {
            prochaine = Math.max(prochaine, maintenant + AVANCE / 2);   // pas de rafale si l'hôte a pris du retard
            while (prochaine < limite) {
              const vie = VIE[0] + (VIE[1] - VIE[0]) * Math.min(1, Math.max(0, (prochaine - debut) / (terme - debut)));
              const v = Math.min(vie, terme - prochaine), p = placer(prochaine);
              if (p) {
                const h = prochaine - debut > CALME && Math.random() < HERISSONS ? 1 : 0;
                liste.push(poser(p, n, v, h));
                modele.push({ o: prochaine - debut, v, h });
              }
              prochaine += vie / Math.max(1.2, joueurs.length * .65);
            }
          } else for (; rang < modele.length && debut + modele[rang].o < limite; rang++) {
            const { o, v, h } = modele[rang], p = placer(Math.max(debut + o, maintenant + AVANCE / 2), true);
            if (p.a < terme - 400) liste.push(poser(p, n, Math.min(v, terme - p.a), h));
          }
          if (liste.length) diffuser({ type: "taupes", liste });
          if (maintenant < terme) setTimeout(boucle, LOT);
        };
        HORLOGE.a(debut - AVANCE, boucle);
      }
      function conclure(n) {
        if (scores[n]) return;
        let taupes = 0, herissons = 0;
        for (const r of Object.values({ ...partiels, ...recus })) { taupes += r.taupes; herissons += r.herissons; }
        scores[n] = { score: Math.max(0, taupes - MALUS * herissons), taupes, herissons, annoncees };
        const h = HORLOGE.heure(), m = n ? { type: "taupe-fin", scores, a: h + AVANCE } : { type: "taupe-suite", score: scores[0].score, debut: h + AVANCE + PAUSE };
        for (const d of [0, 300, 900]) setTimeout(diffuser, d, m);
      }

      return {
        demarrer(secondes, debut) {
          duree = secondes;
          equipes = tirer(joueurs, debut);
          preparer(0, debut + INTRO);
        },
        deposer() {
          const m = { type: "taupe-compte", m: manche, de: moi, ...compte, partiel: true };
          if (jouee && (compte.taupes || compte.herissons)) diffuser(m);
          return m;
        },
        reprise: (id, neuf) => [debutBleus && { type: "taupe-suite", score: scores[0].score, debut: debutBleus },
          neuf && partiels[id] && { ...partiels[id], rendu: true }, derniere].filter(Boolean),
        recevoir(m) {
          if (m.rendu) { if (m.de === moi && m.m === manche && m.taupes + m.herissons > compte.taupes + compte.herissons) compte = { taupes: m.taupes, herissons: m.herissons }; return; }
          if (m.partiel) { if (hote && m.m === manche) partiels[m.de] = m; return; }
          if (m.type === "taupe-suite") debutBleus = m.debut;
          if (m.type === "taupe-fin") derniere = m;
          if (m.type === "taupes") m.liste.filter(z => z.tel === moi).forEach(z => plan(z.a, () => sortir(z)));
          else if (m.type === "taupe-compte" && hote && m.m === manche) {
            recus[m.de] = m;
            if (joueurs.every(j => recus[j.id])) conclure(manche);
          } else if (m.type === "taupe-suite") preparer(1, m.debut, m.score);
          else if (m.type === "taupe-fin") HORLOGE.a(m.a, () => montrerFin(m));
        }
      };
    }
  };
})();
