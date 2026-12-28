// Rush : toute touche sur une cible donne un point au propriétaire de la couleur.
GAMES.rush = {
  name: "Rush (vitesse)",
  creer({ hote, moi, joueurs, styles, diffuser, ecran }) {
    const cases = [...document.querySelectorAll(".moitie")];
    const affiche = [null, null];          // cible visible sur chaque moitié
    const actives = new Map();             // hôte : cibles en jeu
    const tardives = new Map();            // hôte : cibles tout juste expirées, le temps du trajet réseau
    const scores = Object.fromEntries(joueurs.map(j => [j.id, 0]));
    let boucle, horloge, numero = 0;

    function effacer(i) {
      clearTimeout(affiche[i]?.minuteur);
      affiche[i] = null;
      cases[i].querySelector(".cible")?.remove();
      cases[i].classList.remove("on");
    }
    // onomatopée au moment de la touche
    function mot(i, qui) {
      const bon = qui === moi;
      const el = document.createElement("div");
      el.className = bon ? "mot" : "mot rate";
      el.textContent = bon ? DESSINS.mots[Math.floor(Math.random() * DESSINS.mots.length)] : "Oups !";
      const detail = document.createElement("small");
      detail.textContent = bon ? "+1 pour toi" : "+1 pour " + DESSINS.noms[joueurs.find(j => j.id === qui).c];
      el.append(detail);
      cases[i].querySelector(".mot")?.remove();
      cases[i].append(el);
      setTimeout(() => el.remove(), 620);
      bon ? SONS.jouer(660, 990) : SONS.jouer(220, 150);
    }
    cases.forEach((el, i) => {
      effacer(i);
      el.onpointerdown = e => {
        e.preventDefault();
        const cible = affiche[i];
        if (!cible) return;
        effacer(i);
        navigator.vibrate?.(40);
        mot(i, cible.qui);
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
      const cible = { type: "cible", n: ++numero, ...place, qui: couleur.id, vie };
      actives.set(cible.n, cible);
      setTimeout(() => {
        if (!actives.delete(cible.n)) return;
        tardives.set(cible.n, cible);
        setTimeout(() => tardives.delete(cible.n), 500);
      }, vie);
      diffuser(cible);
    }

    function fin() {
      clearInterval(boucle);
      clearInterval(horloge);
      cases.forEach((_, i) => effacer(i));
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
      demarrer(duree) {
        const debut = Date.now();
        horloge = setInterval(() => {
          document.getElementById("temps").textContent = Math.max(0, Math.ceil(duree - (Date.now() - debut) / 1000));
        }, 200);
        if (!hote) return;
        let prochaine = 0;
        boucle = setInterval(() => {
          const t = Date.now(), avance = (t - debut) / (duree * 1000);
          if (avance >= 1) return diffuser({ type: "fin", scores });
          const vie = 2000 - 1400 * avance;   // de 2 s à 0,6 s
          if (t < prochaine) return;
          prochaine = t + vie / Math.max(2, joueurs.length * 0.8);
          if (actives.size < joueurs.length) apparaitre(vie);
        }, 50);
      },
      recevoir(m) {
        if (m.type === "cible" && m.tel === moi) {
          effacer(m.i);
          const c = joueurs.find(j => j.id === m.qui).c;
          cases[m.i].style.setProperty("--c", styles[c][0]);
          cases[m.i].classList.add("on");
          cases[m.i].insertAdjacentHTML("afterbegin", `<div class="cible">${DESSINS.cible(c)}</div>`);
          affiche[m.i] = { n: m.n, qui: m.qui, minuteur: setTimeout(() => effacer(m.i), m.vie) };
        } else if (m.type === "touche" && hote) {
          const cible = actives.get(m.n) || tardives.get(m.n);
          if (!cible) return;
          actives.delete(m.n);
          tardives.delete(m.n);
          scores[cible.qui]++;
        } else if (m.type === "fin") {
          Object.assign(scores, m.scores);
          fin();
        }
      }
    };
  }
};
