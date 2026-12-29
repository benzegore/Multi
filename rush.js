// Rush : toute touche sur une cible donne un point au propriétaire de la couleur.
const VIE = 2000;   // durée d'affichage d'une cible (ms), constante pendant toute la manche
const AVANCE = 300; // une cible est annoncée un peu avant d'apparaître, pour absorber le retard réseau
const LOT = 1000;   // les cibles sont annoncées par lots d'une seconde : un message par cible dépasserait la limite de Supabase à 16
const ENVOI = 10000; // chaque téléphone envoie ses points toutes les ENVOI ms, puis à la fin de la manche
const GRACE = 1500; // temps laissé aux derniers points pour arriver chez l'hôte
GAMES.rush = {
  name: "Rush (vitesse)",
  consigne: "Touche seulement ta couleur.",
  creer({ hote, moi, joueurs, styles, diffuser, ecran }) {
    const cases = [...document.querySelectorAll(".moitie")];
    const affiche = [null, null];          // cible visible sur chaque moitié
    const occupees = new Map();            // hôte : heure à laquelle chaque zone redevient libre
    const recus = {};                      // hôte : derniers points reçus de chaque téléphone
    const scores = Object.fromEntries(joueurs.map(j => [j.id, 0]));
    const touches = {};                    // points marqués sur ce téléphone, par joueur, depuis le début
    let boucle, horloge, envoi, finie = false, envoyees = 0, total = 0, conclu = false;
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
        DESSINS.scintiller(el, joueurs.find(j => j.id === cible.qui).c);
        navigator.vibrate?.(40);
        SONS.jouer(660);
        touches[cible.qui] = (touches[cible.qui] || 0) + 1;
        total++;
      };
    });

    // total depuis le début : si un message se perd, le suivant le rattrape
    function envoyerPoints(dernier) {
      if (!dernier && total === envoyees) return;
      envoyees = total;
      diffuser({ type: "points", de: moi, touches: { ...touches }, dernier });
    }

    function choisir(a) {                  // cible qui apparaît à l'heure a
      const libres = [];
      for (const j of joueurs)
        for (const i of [0, 1])
          if ((occupees.get(j.id + i) || 0) <= a + 1) libres.push({ tel: j.id, i });
      const place = libres[Math.floor(Math.random() * libres.length)];
      const couleur = joueurs[Math.floor(Math.random() * joueurs.length)];
      occupees.set(place.tel + place.i, a + VIE);
      return { ...place, qui: couleur.id, a };
    }

    // même instant sur tous les téléphones : plus de cible, plus de touche
    function arreter() {
      finie = true;
      clearTimeout(boucle);
      clearInterval(envoi);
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
        premier.id === moi ? "Tu gagnes la manche !" : DESSINS.nom(premier) + " gagne la manche !";
      document.getElementById("classement").innerHTML = classement.map((j, r) =>
        `<li class="r${r + 1}" style="--c:${styles[j.c][0]};--r:${r}"><b class="rang">${r + 1}</b>` +
        `<span class="perso">${DESSINS.badge(j.c)}</span>` +
        `<span class="nom">${DESSINS.nomHtml(j)}</span><b class="pts">${j.pts}</b></li>`).join("");
      ecran("fin");
      SONS.jouer(523, 659, 784, 1046);
    }

    function programmer(z) {
      const minuteur = HORLOGE.a(z.a, () => {
        attente.delete(minuteur);
        const reste = z.a + VIE - HORLOGE.heure();
        if (finie || reste <= 0) return;
        effacer(z.i);
        const c = joueurs.find(j => j.id === z.qui).c;
        cases[z.i].style.setProperty("--c", styles[c][0]);
        cases[z.i].classList.add("on");
        cases[z.i].insertAdjacentHTML("afterbegin", `<div class="cible">${DESSINS.cible(c)}</div>`);
        affiche[z.i] = { qui: z.qui, minuteur: setTimeout(() => effacer(z.i), reste) };
      });
      attente.add(minuteur);
    }

    // hôte : additionne les points, dès que tous les téléphones ont répondu ou à la fin du délai
    function conclure() {
      if (conclu) return;
      conclu = true;
      for (const { touches } of Object.values(recus))
        for (const [id, n] of Object.entries(touches)) if (id in scores) scores[id] += n;
      diffuser({ type: "fin", scores, a: HORLOGE.heure() + AVANCE });
    }

    return {
      demarrer(duree, debut) {
        const terme = debut + duree * 1000;
        (function seconde() {
          const reste = Math.max(0, Math.ceil((terme - HORLOGE.heure()) / 1000 - .02));
          document.getElementById("temps").textContent = reste;
          if (!reste) { arreter(); return envoyerPoints(true); }
          horloge = HORLOGE.a(terme - (reste - 1) * 1000, seconde);
        })();
        // décalés d'un téléphone à l'autre, pour ne pas tous envoyer au même instant
        const rang = joueurs.findIndex(j => j.id === moi);
        setTimeout(() => {
          if (!finie) envoi = setInterval(envoyerPoints, ENVOI);
        }, rang * ENVOI / joueurs.length);
        if (!hote) return;
        HORLOGE.a(terme + GRACE, conclure);
        const ecart = VIE / Math.max(2, joueurs.length * 0.8);
        let prochaine = HORLOGE.heure() + AVANCE;
        (function lot() {
          const limite = Math.min(terme, HORLOGE.heure() + AVANCE + LOT), liste = [];
          prochaine = Math.max(prochaine, HORLOGE.heure() + AVANCE / 2);   // pas de rafale si l'hôte a pris du retard
          for (; prochaine < limite; prochaine += ecart) liste.push(choisir(prochaine));
          if (liste.length) diffuser({ type: "cibles", liste });
          boucle = setTimeout(lot, LOT);
        })();
      },
      recevoir(m) {
        if (m.type === "cibles") m.liste.filter(z => z.tel === moi).forEach(programmer);
        else if (m.type === "points" && hote) {
          recus[m.de] = m;
          if (joueurs.every(j => recus[j.id]?.dernier)) conclure();
        } else if (m.type === "fin") {
          Object.assign(scores, m.scores);
          HORLOGE.a(m.a, fin);
        }
      }
    };
  }
};
