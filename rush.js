// Rush : toute touche sur une cible donne un point au propriétaire de la couleur.
// Chaque téléphone tire lui-même ses symboles et garde toujours au moins une de ses deux zones allumée :
// la moitié des zones de la table porte donc un symbole à tout instant, sans aucun message.
const VIE = 1600;   // durée d'affichage d'un symbole (ms) au rythme normal
const RYTHMES = {
  normal: { vie: VIE, duree: [4000, 7000] },
  rapide: { vie: VIE / 1.5, duree: [4000, 6000], double: [100, 900] },   // plus vite, et souvent les deux zones ; double : attente avant d'allumer la 2e (ms)
  lent: { vie: VIE * 1.2, duree: [3000, 5000] }
};
const AVANCE = 300; // la fin est annoncée un peu avant, pour absorber le retard réseau
const ENVOI = 10000; // chaque téléphone envoie ses points toutes les ENVOI ms, puis à la fin de la manche
const GRACE = 1500; // temps laissé aux derniers points pour arriver chez l'hôte

// suite des rythmes d'une manche : [{ fin, vie, double }], fin en ms depuis le début.
// Même graine, donc même suite sur tous les téléphones : ils accélèrent ensemble.
function rythmer(graine, total) {
  let g = Math.floor(graine) >>> 0;
  const hasard = () => {                   // mulberry32
    g = g + 0x6D2B79F5 | 0;
    let t = Math.imul(g ^ g >>> 15, 1 | g);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 2 ** 32;
  };
  const phases = [];
  let fin = 0, sac = ["rapide"];           // au moins une accélération par manche
  const ajouter = nom => {
    const { duree: [min, max], ...reste } = RYTHMES[nom];
    fin += min + hasard() * (max - min);
    phases.push({ nom, fin, ...reste });
  };
  while (fin < total) {
    ajouter("normal");
    if (!sac.length) sac = hasard() < .5 ? ["rapide", "lent"] : ["lent", "rapide"];
    ajouter(sac.pop());
  }
  return phases;
}

GAMES.rush = {
  name: "Rush (vitesse)",
  partage: true,
  reglages: { duree: 30 },
  consigne: "Touche seulement ton animal.",
  regles: {
    geste: "taper",
    faire: ["Touche ton animal dès qu'il apparaît, sur n'importe quel téléphone."],
    savoir: [["Points", "+1 à chaque touche. Si tu touches l'animal d'un autre, le point est pour lui."],
      ["Fin", "Le plus de points à la fin du temps gagne."]]
  },
  rythmer,
  creer({ hote, moi, joueurs, styles, diffuser, ecran }) {
    const cases = [...document.querySelectorAll(".moitie")];
    const affiche = [null, null];          // cible visible sur chaque moitié
    const recus = {};                      // hôte : derniers points reçus de chaque téléphone
    const scores = Object.fromEntries(joueurs.map(j => [j.id, 0]));
    const touches = {};                    // points marqués sur ce téléphone, par joueur, depuis le début
    let phases = [], origine = 0, sac = [], doubler, horloge, envoi, finie = false, envoyees = 0, total = 0, conclu = false, resultat = null, finVue = false;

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
        if (!affiche[1 - i]) allumer(1 - i);   // l'autre zone : un second doigt au même endroit ne touche pas le nouveau symbole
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

    const rythme = () => {
      const t = HORLOGE.heure() - origine;
      return phases.find(p => t < p.fin) || phases.at(-1);
    };
    // chaque couleur passe une fois avant qu'une autre revienne : autant de chances pour tous
    function tirer() {
      if (!sac.length) sac = joueurs.map(j => j.id);
      return sac.splice(Math.floor(Math.random() * sac.length), 1)[0];
    }
    function allumer(i) {
      if (finie) return;
      effacer(i);
      const qui = tirer(), c = joueurs.find(j => j.id === qui).c;
      cases[i].style.setProperty("--c", styles[c][0]);
      cases[i].classList.add("on");
      cases[i].insertAdjacentHTML("afterbegin", `<div class="cible">${DESSINS.cible(c)}</div>`);
      SONS.surgir();
      affiche[i] = { qui, minuteur: setTimeout(() => {
        effacer(i);
        if (!affiche[1 - i]) allumer(Math.random() < .5 ? 0 : 1);   // jamais les deux zones vides
      }, rythme().vie) };
    }
    // pendant une accélération, allume aussi la zone libre
    function surcharger() {
      const [min, max] = rythme().double || [];
      if (min !== undefined) {
        const libre = affiche.findIndex(x => !x);
        if (libre >= 0) allumer(libre);
      }
      doubler = setTimeout(surcharger, min === undefined ? 200 : min + Math.random() * (max - min));
    }

    // même instant sur tous les téléphones : plus de cible, plus de touche
    function arreter() {
      finie = true;
      clearTimeout(doubler);
      clearInterval(envoi);
      clearTimeout(horloge);
      cases.forEach((_, i) => effacer(i));
    }

    function fin() {
      if (finVue) return;
      finVue = true;
      arreter();
      const classement = joueurs
        .map(j => ({ ...j, pts: scores[j.id] }))
        .sort((a, b) => b.pts - a.pts);
      const [premier, second] = classement;
      document.getElementById("verdict").textContent =
        second && second.pts === premier.pts ? "Égalité !" :
        premier.id === moi ? "Tu gagnes la manche !" : DESSINS.nom(premier) + " gagne la manche !";
      document.getElementById("classement").innerHTML = classement.map((j, r) =>
        `<li class="r${r + 1}${j.id === moi ? " toi" : ""}" style="--c:${styles[j.c][0]};--r:${r}"><b class="rang">${r + 1}</b>` +
        `<span class="perso">${DESSINS.badge(j.c)}</span>` +
        `<span class="nom">${DESSINS.nomHtml(j)}</span><b class="pts">${j.pts}</b></li>`).join("");
      ecran("fin", joueurs.length > 1 && premier.pts > classement.at(-1).pts);
      SONS.jouer(523, 659, 784, 1046);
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
        origine = debut;
        phases = rythmer(debut, duree * 1000);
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
        if (hote) HORLOGE.a(terme + GRACE, conclure);
        allumer(Math.random() < .5 ? 0 : 1);
        surcharger();
      },
      deposer() { envoyerPoints(finie); return { type: "points", de: moi, touches }; },
      // téléphone revenu : ses points déjà comptés, et la fin si elle a été annoncée
      reprise: (id, neuf) => [neuf && recus[id] && { ...recus[id], rendu: true }, resultat].filter(Boolean),
      recevoir(m) {
        if (m.rendu) {
          const n = Object.values(m.touches).reduce((a, n) => a + n, 0);
          if (m.de !== moi || n <= total) return;
          Object.assign(touches, m.touches);
          total = n;
        } else if (m.type === "points" && hote) {
          recus[m.de] = m;
          if (joueurs.every(j => recus[j.id]?.dernier)) conclure();
        } else if (m.type === "fin") {
          resultat = m;
          Object.assign(scores, m.scores);
          HORLOGE.a(m.a, fin);
        }
      }
    };
  }
};
