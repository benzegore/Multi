// Rush : toute touche sur une cible donne un point au propriétaire de la couleur.
GAMES.rush = {
  name: "Rush (vitesse)",
  creer({ hote, moi, joueurs, styles, diffuser, voile }) {
    const cases = [...document.querySelectorAll(".moitie")];
    const affiche = [null, null];          // cible visible sur chaque moitié
    const actives = new Map();             // hôte : cibles en jeu
    const scores = Object.fromEntries(joueurs.map(j => [j.id, 0]));
    let boucle, numero = 0;

    function effacer(i) {
      clearTimeout(affiche[i]?.minuteur);
      affiche[i] = null;
      cases[i].textContent = "";
      cases[i].style.background = "#000";
    }
    cases.forEach((el, i) => {
      effacer(i);
      el.onpointerdown = e => {
        e.preventDefault();
        const cible = affiche[i];
        if (!cible) return;
        effacer(i);
        navigator.vibrate?.(40);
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
      setTimeout(() => actives.delete(cible.n), vie);
      diffuser(cible);
    }

    function fin() {
      clearInterval(boucle);
      cases.forEach((_, i) => effacer(i));
      const classement = joueurs
        .map(j => ({ ...j, pts: scores[j.id] }))
        .sort((a, b) => b.pts - a.pts);
      voile("");
      for (const [rang, j] of classement.entries()) {
        const ligne = document.createElement("div");
        ligne.style.cssText = `background:${styles[j.c][0]};width:80%;margin:.2rem;border-radius:.5rem`;
        ligne.textContent = `${rang + 1}. ${styles[j.c][1]}  ${j.pts} pt${j.id === moi ? " (toi)" : ""}`;
        document.getElementById("voile").append(ligne);
      }
      const retour = document.createElement("button");
      retour.textContent = "Retour à la salle";
      retour.onclick = window.retourSalle;
      document.getElementById("voile").append(retour);
    }

    return {
      demarrer(duree) {
        if (!hote) return;
        const debut = Date.now();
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
          const [fond, icone] = styles[joueurs.find(j => j.id === m.qui).c];
          cases[m.i].style.background = fond;
          cases[m.i].textContent = icone;
          affiche[m.i] = { n: m.n, minuteur: setTimeout(() => effacer(m.i), m.vie) };
        } else if (m.type === "touche" && hote) {
          const cible = actives.get(m.n);
          if (!cible) return;
          actives.delete(m.n);
          scores[cible.qui]++;
        } else if (m.type === "fin") {
          Object.assign(scores, m.scores);
          fin();
        }
      }
    };
  }
};
