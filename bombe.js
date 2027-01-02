// La Bombe : on touche un joueur pour lui envoyer la bombe, ou la bombe pour l'envoyer au hasard. Celui chez qui elle explose est éliminé.
// Une seule bombe : chaque passage porte un numéro, et seul le téléphone qui tient la bombe peut créer
// le numéro suivant. Un message en retard ou en double porte un numéro déjà vu, donc il est ignoré.
(() => {
  const VOL = 350;               // temps de trajet entre deux téléphones
  const DUREE = 16000;           // durée d'une mèche à vitesse moyenne
  const FLAMBEE = 160;           // la mèche part d'un coup : trop court pour réagir en la voyant
  const SURSIS = [550, 1000];    // à l'arrivée, temps au hasard sans explosion ; il fond avec la mèche
  const PLANCHER = 500;          // mais jamais moins : une bombe qui revient doit toujours se voir avant d'exploser
  const MINI = 5000;             // aucune bombe n'explose avant, comptées depuis son apparition ; rien ne l'indique à l'écran
  const VIEILLE = 25000;         // au-delà, la bombe finit vite, même si tout le monde est très rapide
  // Seul le téléphone qui tient la bombe sait si elle a explosé ou s'il l'a renvoyée : l'hôte attend son message.
  const GRACE = 900;             // attente si ce téléphone a quitté la partie
  const PATIENCE = 7000;         // attente s'il est là mais muet (réseau coupé, téléphone verrouillé)
  const ANNONCE = 3000, BOUM = 3800;

  // ---- mèche ----
  // La longueur affichée et le moment de l'explosion viennent d'une graine reçue avec la bombe : tous les
  // téléphones voient la même mèche sans aucun message de plus. Le danger existe dès le début, augmente quand
  // la mèche raccourcit, et ne donne jamais de moment sûr : la mèche peut flamber jusqu'au bout à tout instant,
  // et de fausses flambées, identiques au début, s'arrêtent en route.
  function hasard(graine) {                    // mulberry32 : même suite sur tous les téléphones
    let g = graine >>> 0;
    return () => {
      g = g + 0x6D2B79F5 | 0;
      let t = Math.imul(g ^ g >>> 15, 1 | g);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 2 ** 32;
    };
  }
  const VITESSES = [.15, .4, 1, 1, 1.8, 3];
  // points [t, longueur] ; longueur de 1 à presque 0, t en ms depuis l'arrivée de la bombe
  function tresser(graine) {
    const h = hasard(graine), points = [[0, 1]];
    let t = 0, l = 1;
    while (t < 60000) {
      if (h() < .15) { t += FLAMBEE; l *= 1 - (.1 + .3 * h()); }      // fausse flambée
      else {
        const d = 250 + 1100 * h();
        t += d;
        l -= d / DUREE * VITESSES[Math.floor(h() * VITESSES.length)] * Math.min(1, l / .3);
      }
      l = Math.max(.05, l);
      points.push([t, l]);
    }
    return points;
  }
  function longueur(meche, t) {
    let i = 1;
    while (i < meche.length - 1 && meche[i][0] < t) i++;
    const [t0, l0] = meche[i - 1], [t1, l1] = meche[i];
    return l0 + (l1 - l0) * Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
  }
  // risque d'explosion par ms
  const danger = (l, t) => (.05 + .7 * (1 - l) * (1 - l)) / 1000 * (t > VIEILLE ? 6 : 1);
  function sursis(meche, graine, n, t) {
    const l = longueur(meche, t);
    const plancher = PLANCHER * Math.min(1, Math.max(0, (VIEILLE + 17000 - t) / 10000));   // s'efface après 32 s, pour finir à coup sûr
    return t > VIEILLE ? plancher : Math.max(plancher, (SURSIS[0] + (SURSIS[1] - SURSIS[0]) * hasard(graine + 7919 * (n + 1))()) * Math.min(1, .35 + l));
  }
  // danger accumulé entre t et fin ; s'arrête au seuil et donne alors l'heure de l'explosion
  function bruler(meche, cumul, t, fin, seuil) {
    const PAS = 10;
    for (; t < fin; t += PAS) {
      cumul += danger(longueur(meche, t), t) * Math.min(PAS, fin - t);
      if (cumul >= seuil) return { cumul, explose: t + PAS };
    }
    return { cumul };
  }
  // vue : apparition de la bombe chez ce téléphone. tenue : { n, a, cumul } ; heures en ms depuis l'arrivée de la bombe
  function echeance(meche, graine, seuil, { n, a, cumul }, vue = 0) {
    const debut = Math.max(vue + MINI, a + sursis(meche, graine, n, a));
    return { debut, fin: bruler(meche, cumul, debut, Infinity, seuil).explose + FLAMBEE };
  }
  const allumer = () => ({ graine: Math.floor(Math.random() * 2 ** 32), seuil: -Math.log(1 - Math.random()) });

  const COURBE = "M65 66C70 50 90 58 91 43S66 38 63 26 80 6 94 14";
  const BOMBE = `<svg viewBox="0 0 110 134"><path d="${COURBE}" fill="none" stroke="#0003" stroke-width="2.5" stroke-dasharray="2 4" stroke-linecap="round"/>` +
    `<path class="meche" d="${COURBE}" pathLength="1" fill="none" stroke="#111" stroke-width="10"/><path class="meche" d="${COURBE}" pathLength="1" fill="none" stroke="#e9c98f" stroke-width="5"/>` +
    '<g class="flamme"><g class="etincelle"><polygon points="0,-13 3,-5 11,-6 5,0 10,7 2,5 -2,12 -4,4 -12,4 -6,-1 -9,-9 -2,-5" fill="#ffd60a" stroke="#e3202b" stroke-width="2.5"/></g></g>' +
    '<rect x="55" y="60" width="20" height="15" rx="3" transform="rotate(24 65 68)" fill="#444" stroke="#111" stroke-width="3"/><circle cx="48" cy="97" r="34" fill="#24202c" stroke="#111" stroke-width="4"/><path d="M25 93c2-11 9-17 18-19" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/></svg>';

  GAMES.bombe = {
    name: "La Bombe",
    plateau: true,
    min: 2,
    consigne: "Garde ton téléphone en main. Envoie vite la bombe à un autre !",
    regles: {
      geste: "taper",
      faire: ["Tu as la bombe ? Touche vite un joueur pour la lui envoyer.", "Ou touche la bombe : elle part au hasard."],
      savoir: [["Attention", "Sa mèche peut brûler d'un coup : n'attends pas !"],
        ["Éliminé", "Celui qui a la bombe quand elle explose."],
        ["Fin", "Le dernier en jeu gagne."]]
    },
    allumer, tresser, longueur, sursis, bruler, echeance, FLAMBEE, VOL,
    creer(api) {
      const s = SOCLE(api);
      let bombe = null, vivants = [], feu = null, image, visee;   // feu : { graine, seuil, debut, meche }

      // ---- bombe, suivie par tous les téléphones ----
      // redessine la mèche à chaque image, tant que cette bombe est à l'écran
      function animer() {
        cancelAnimationFrame(image);
        const svg = s.zone.querySelector(".engin svg");
        if (!svg || !bombe) return;
        const t = HORLOGE.heure() - feu.debut, reste = bombe.fin - feu.debut - t;
        let l = longueur(feu.meche, t);
        // la vraie flambée ne se voit que chez celui qui tient la bombe : ailleurs, un renvoi de dernière seconde peut être en route
        if (bombe.qui === s.moi && reste < FLAMBEE) l = longueur(feu.meche, bombe.fin - feu.debut - FLAMBEE) * Math.max(0, reste / FLAMBEE);
        const meches = svg.querySelectorAll(".meche"), bout = meches[0].getPointAtLength(l * meches[0].getTotalLength());
        meches.forEach(m => { m.style.strokeDasharray = l + " 2"; });
        svg.querySelector(".flamme").setAttribute("transform", `translate(${bout.x} ${bout.y})`);
        image = requestAnimationFrame(animer);
      }
      function dessiner(b) {
        const mienne = b.qui === s.moi;
        s.afficher(mienne ? "bombe mienne" : "bombe", mienne ? chezMoi(b) :
          `<p>${vivants.includes(s.moi) ? "La bombe est chez" : "Tu es éliminé. La bombe est chez"}</p><div class="porteur">${s.badge(b.qui)}</div><h2>${s.nom(b.qui)}</h2><div class="engin loin">${BOMBE}</div>`);
        animer();
        if (!mienne) return;
        const engin = s.zone.querySelector(".engin");
        // place au hasard : il faut regarder pour la toucher
        engin.style.left = 4 + Math.random() * 92 + "%";
        engin.style.top = 4 + Math.random() * 92 + "%";
        engin.style.translate = `-${engin.style.left} -${engin.style.top}`;
        navigator.vibrate?.(60);
        SONS.jouer(330);
        engin.onpointerdown = e => { e.preventDefault(); passer(b); };
        s.zone.querySelector(".viser").onpointerdown = e => {
          e.preventDefault();
          const choix = e.target.closest("[data-id]");
          if (choix) passer(b, choix.dataset.id, choix);
        };
      }
      const autresLa = () => { const autres = vivants.filter(id => id !== s.moi), la = s.presents(vivants).filter(id => id !== s.moi); return la.length ? la : autres; };
      // qui l'envoie, la bombe, puis les autres joueurs en jeu, toujours dans le même ordre
      function chezMoi(b) {
        const autres = autresLa();
        return `<p class="de">${b.de ? `${s.badge(b.de)}<span>${s.nom(b.de)} te ${b.de === visee ? "la renvoie" : "l'envoie"} !</span>` : "<span>Elle commence chez toi !</span>"}</p>` +
          `<div class="aire-bombe"><button class="engin" aria-label="Bombe, envoyer au hasard">${BOMBE}</button></div>` +
          `<div class="viser" style="--n:${autres.length < 5 ? autres.length : autres.length < 9 ? 4 : 5}">` +
          autres.map(id => `<button data-id="${id}">${s.badge(id)}<span>${s.nom(id)}</span></button>`).join("") + "</div>";
      }
      function passer(b, cible, bouton) {
        const h = HORLOGE.heure();
        if (bombe !== b || b.sautee || h >= b.fin - FLAMBEE) return;             // la mèche flambe : trop tard
        const la = autresLa();
        visee = la.includes(cible) ? cible : s.auHasard(la);
        bouton?.classList.add("choisi");
        // au hasard parmi tous les autres, y compris celui qui vient de l'envoyer : interdire le retour imposerait l'ordre à trois
        const suivante = { type: "passe", ...tenir({ b: b.b, n: b.n + 1, de: s.moi, qui: visee, a: h + VOL,
          cumul: bruler(feu.meche, b.cumul, b.calme - feu.debut, h - feu.debut, Infinity).cumul }) };
        DESSINS.scintiller(s.zone, s.couleur(s.moi));
        SONS.jouer(660);
        api.diffuser(suivante);
        // répété tant que personne n'a renvoyé la bombe plus loin : sur un réseau qui coupe, un envoi perdu ferait exploser la bombe ici
        for (const d of s.ids.length > 8 ? [300, 1300, 3300] : [250, 800, 1800, 3500])
          s.apres(d, () => { if (bombe?.b === suivante.b && bombe.n === suivante.n) api.diffuser(suivante); });
      }
      // complète une bombe qui arrive : calme = fin du sursis, fin = explosion si personne ne la renvoie
      // Arrivée en retard : son temps commence quand elle s'affiche, pas avant.
      function tenir(b) {
        b.a = Math.max(b.a, HORLOGE.heure());
        const { debut, fin } = echeance(feu.meche, feu.graine, feu.seuil, { n: b.n, a: b.a - feu.debut, cumul: b.cumul }, feu.vue);
        return { ...b, calme: feu.debut + debut, fin: feu.debut + fin };
      }
      // renvoie false si cette bombe, ou une plus récente, est déjà connue
      function poser(b) {
        if (!bombe || bombe.finie || b.b !== bombe.b || b.n <= bombe.n) return false;
        suivre(tenir({ b: b.b, n: b.n, de: b.de, qui: b.qui, a: b.a, cumul: b.cumul }));
        return true;
      }
      function suivre(b) {
        bombe = b;
        if (b.de === s.moi) s.zone.classList.add("partie");
        s.plan(b.a, () => { if (bombe === b) dessiner(b); });
        if (b.qui === s.moi) s.plan(b.fin, () => {
          if (bombe !== b) return;
          b.sautee = true;
          s.afficher("bombe eclate", `<h2>BOUM !</h2><h3>Elle a explosé chez toi</h3>` + (b.de ? `<p>${s.nom(b.de)} te l'avait ${b.de === visee ? "renvoyée" : "envoyée"}</p>` : ""));
          navigator.vibrate?.([200, 80, 300]);
          SONS.jouer(110, 90, 70);
          s.repondre({ ...b, type: "boum" });
        });
        if (s.hote) {
          clearTimeout(limite);
          limite = s.arbitre(b.fin + GRACE, function verifier() {
            if (bombe !== b) return;
            if (api.presents().includes(b.qui) && HORLOGE.heure() < b.fin + PATIENCE) limite = s.arbitre(HORLOGE.heure() + 300, verifier);
            else exploser(b);
          });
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
        const debut = HORLOGE.heure() + 500 + ANNONCE;
        s.dire({ type: "bombe", b: tour, vivants, qui: s.auHasard(vivants), debut, ...allumer() }, ANNONCE + 60000);
      }
      function exploser(b) {
        if (bombe !== b || b.finie) return;
        b.finie = true;
        clearTimeout(limite);
        chute[b.qui] = tour;
        vivants = vivants.filter(id => id !== b.qui);
        const h = s.dire({ type: "explosion", qui: b.qui, n: b.n, reste: vivants.length }, BOUM);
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
            feu = { graine: m.graine, seuil: m.seuil, debut: m.debut, meche: tresser(m.graine), vue: Math.max(0, HORLOGE.heure() - m.debut) };   // vue > 0 : annonce reçue en retard
            bombe = visee = null;
            suivre(tenir({ b: m.b, n: 0, qui: m.qui, a: m.debut, cumul: 0 }));
          },
          explosion(m) {
            const moi = m.qui === s.moi, perdu = moi && bombe?.de === s.moi && bombe.n > m.n;   // muet trop longtemps
            bombe = null;
            s.afficher("bombe eclate", `<h2>BOUM !</h2><div class="porteur">${s.badge(m.qui)}</div><h3>${s.nom(m.qui)} est éliminé</h3>` +
              (perdu ? "<p>Ta connexion a coupé : ton envoi n'est pas parti.</p>" : "") +
              (m.reste > 1 ? `<p>Encore ${m.reste} joueurs</p>` : ""));
            if (m.qui !== s.moi) SONS.jouer(110, 90, 70);
          },
          fin(m) { s.fin(s.gagnant(m.lignes[0].id), m.lignes.map(l => ({ ...l, pts: l.passes, unite: l.passes > 1 ? "renvois" : "renvoi" }))); }
        },
        etat: () => bombe && !bombe.finie && bombe.n ? [{ type: "passe", b: bombe.b, n: bombe.n, de: bombe.de, qui: bombe.qui, a: bombe.a, cumul: bombe.cumul }] : [],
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
