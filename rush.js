// Rush : toute touche sur une cible donne un point au propriétaire de la couleur.
const VIE = 2000;   // durée d'affichage d'une cible (ms), constante pendant toute la manche
const AVANCE = 300; // une cible est annoncée un peu avant d'apparaître, pour absorber le retard réseau
const GRACE = 600;  // temps laissé aux dernières touches pour arriver chez l'hôte
GAMES.rush = {
  name: "Rush (vitesse)",
  consigne: "Touche seulement ta couleur.",
  creer({ hote, moi, joueurs, styles, diffuser, ecran }) {
    const cases = [...document.querySelectorAll(".moitie")];
    const affiche = [null, null];          // cible visible sur chaque moitié
    const actives = new Map();             // hôte : cibles en jeu
    const tardives = new Map();            // hôte : cibles tout juste expirées, le temps du trajet réseau
    const scores = Object.fromEntries(joueurs.map(j => [j.id, 0]));
    let boucle, horloge, finie = false, numero = 0;
    const attente = new Set();             // cibles annoncées, pas encore visibles

    function effacer(i) {
      clearTimeout(affiche[i]?.minuteur);
      affiche[i] = null;
      cases[i].querySelector(".cible")?.remove();
      cases[i].classList.remove("on");
    }
    cases.forEach((el, i) => {
      effacer(i);
      el.onpointerdown = e => {
        e.preventDefault();
        const cible = affiche[i];
        if (!cible) return;
        effacer(i);
        navigator.vibrate?.(40);
        SONS.jouer(660);
        diffuser({ type: "touche", n: cible.n });
      };
    });

    function apparaitre(vie) {
      const libres = [];
      for (const j of joueurs)
        for (const i of [0, 1])
          if (![...actives.values()].some(c => c.tel === j.id && c.i === i)) libres.push({ tel: j.id, i });
      if (!libres.length) return;
      const place = libres[Math.floor(Math.random() * libres.length)];
      const couleur = joueurs[Math.floor(Math.random() * joueurs.length)];
      const cible = { type: "cible", n: ++numero, ...place, qui: couleur.id, vie, a: HORLOGE.heure() + AVANCE };
      actives.set(cible.n, cible);
      setTimeout(() => {
        if (!actives.delete(cible.n)) return;
        tardives.set(cible.n, cible);
        setTimeout(() => tardives.delete(cible.n), GRACE);
      }, AVANCE + vie);
      diffuser(cible);
    }

    // même instant sur tous les téléphones : plus de cible, plus de touche
    function arreter() {
      finie = true;
      clearInterval(boucle);
      clearTimeout(horloge);
      attente.forEach(clearTimeout);
      cases.forEach((_, i) => effacer(i));
    }

    function fin() {
      arreter();
      const classement = joueurs
        .map(j => ({ ...j, pts: scores[j.id] }))
        .sort((a, b) => b.pts - a.pts);
      const [premier, second] = classement;
      document.getElementById("verdict").textContent =
        second && second.pts === premier.pts ? "Égalité !" :
        premier.id === moi ? "Tu gagnes la manche !" : DESSINS.noms[premier.c] + " gagne la manche !";
      document.getElementById("classement").innerHTML = classement.map((j, r) =>
        `<li class="r${r + 1}" style="--c:${styles[j.c][0]};--r:${r}"><b class="rang">${r + 1}</b>` +
        `<span class="perso">${DESSINS.badge(j.c)}</span>` +
        `<span class="nom">${j.id === moi ? "Toi" : DESSINS.noms[j.c]}</span><b class="pts">${j.pts}</b></li>`).join("");
      ecran("fin");
      SONS.jouer(523, 659, 784, 1046);
    }

    return {
      demarrer(duree, debut) {
        const terme = debut + duree * 1000;
        (function seconde() {
          const reste = Math.max(0, Math.ceil((terme - HORLOGE.heure()) / 1000 - .02));
          document.getElementById("temps").textContent = reste;
          if (!reste) return arreter();
          horloge = HORLOGE.a(terme - (reste - 1) * 1000, seconde);
        })();
        if (!hote) return;
        HORLOGE.a(terme + GRACE, () => diffuser({ type: "fin", scores, a: HORLOGE.heure() + AVANCE }));
        let prochaine = 0;
        boucle = setInterval(() => {
          const t = HORLOGE.heure();
          if (t < prochaine || t + AVANCE >= terme) return;
          prochaine = t + VIE / Math.max(2, joueurs.length * 0.8);
          if (actives.size < joueurs.length) apparaitre(VIE);
        }, 50);
      },
      recevoir(m) {
        if (m.type === "cible" && m.tel === moi) {
          const minuteur = HORLOGE.a(m.a, () => {
            attente.delete(minuteur);
            const reste = m.a + m.vie - HORLOGE.heure();
            if (finie || reste <= 0) return;
            effacer(m.i);
            const c = joueurs.find(j => j.id === m.qui).c;
            cases[m.i].style.setProperty("--c", styles[c][0]);
            cases[m.i].classList.add("on");
            cases[m.i].insertAdjacentHTML("afterbegin", `<div class="cible">${DESSINS.cible(c)}</div>`);
            affiche[m.i] = { n: m.n, minuteur: setTimeout(() => effacer(m.i), reste) };
          });
          attente.add(minuteur);
        } else if (m.type === "touche" && hote) {
          const cible = actives.get(m.n) || tardives.get(m.n);
          if (!cible) return;
          actives.delete(m.n);
          tardives.delete(m.n);
          scores[cible.qui]++;
        } else if (m.type === "fin") {
          Object.assign(scores, m.scores);
          HORLOGE.a(m.a, fin);
        }
      }
    };
  }
};
