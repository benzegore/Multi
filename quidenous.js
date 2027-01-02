// Qui de nous ? : une question, chacun vote en secret pour un joueur (soi-même compris).
// On marque un point si on a voté comme le plus grand nombre.
(() => {
  const VOTER = 30000;
  const CHANGER = 1500;                       // tous ont voté : court délai pour changer d'avis
  const RESULTAT = n => n > 8 ? 9000 : 7500;
  const VIDES = 3;

  // Gentilles et jouables en famille : ni physique, ni argent, ni santé, ni couple.
  const QUESTIONS = `arrive toujours en retard ?
s'endort en premier devant un film ?
rirait au pire moment ?
mangerait la dernière part de pizza sans demander ?
se perdrait avec un GPS ?
survivrait le plus longtemps sur une île déserte ?
parlerait à un chat comme à une personne ?
oublierait où est son téléphone en l'ayant dans la main ?
gagnerait un concours de grimaces ?
ferait le meilleur super-héros ?
ferait le méchant le plus drôle dans un film ?
crierait le plus fort dans une maison hantée ?
chante sous la douche ?
danserait en premier à une fête ?
raconte les pires blagues ?
rit de ses propres blagues avant la fin ?
enverrait un message à la mauvaise personne ?
lirait la fin d'un livre en premier ?
adopterait dix chiens ?
deviendrait ami avec un extraterrestre ?
partirait vivre dans une cabane dans les bois ?
mettrait du ketchup sur tout ?
ferait brûler des pâtes ?
gagnerait une émission de cuisine ?
oublierait un anniversaire ?
prépare sa valise à la dernière minute ?
emporte beaucoup trop de choses en vacances ?
se ferait passer pour un guide dans un musée ?
serait le premier à toucher le bouton « Ne pas toucher » ?
triche aux jeux de société ?
est le plus mauvais perdant ?
relirait les règles du jeu pour avoir raison ?
gagnerait à cache-cache ?
se cacherait si bien qu'on l'oublierait ?
tiendrait le plus longtemps sans parler ?
tiendrait le moins longtemps sans son téléphone ?
regarderait dix épisodes d'affilée ?
connaît toutes les paroles des chansons ?
invente les paroles des chansons ?
ferait la meilleure imitation ?
serait le meilleur espion ?
serait le pire espion ?
révélerait une surprise sans faire exprès ?
garde le mieux un secret ?
croirait encore à une blague le lendemain ?
ferait le meilleur poisson d'avril ?
répondrait à un robot au téléphone par politesse ?
dit « j'arrive » en étant encore au lit ?
appuie dix fois sur le bouton de l'ascenseur ?
parle en dormant ?
se lèverait la nuit pour manger ?
cache des biscuits ?
aurait le plus peur d'une petite araignée ?
sauverait l'araignée au lieu de crier ?
ferait un discours sans l'avoir préparé ?
serait le meilleur président d'une planète ?
serait choisi pour aller sur Mars ?
oublierait le chemin du retour depuis Mars ?
apprendrait à parler dauphin ?
ferait du camping sous la pluie avec le sourire ?
se réveillerait de bonne humeur à 5 heures du matin ?
a le plus besoin d'une sieste maintenant ?
mettrait le réveil et l'éteindrait six fois ?
ferait les meilleurs cadeaux ?
emballe le plus mal les cadeaux ?
pleure devant les dessins animés ?
saurait réparer n'importe quoi ?
casserait l'objet en voulant le réparer ?
monterait un meuble sans lire la notice ?
se retrouverait avec trois vis en trop ?
gagnerait un marathon de jeux vidéo ?
gagnerait une bataille de boules de neige ?
gagnerait une bataille de polochons ?
tomberait à l'eau en montant dans une barque ?
ferait le tour du monde à vélo ?
se tromperait de train ?
parlerait à tout le monde dans un train ?
apprivoiserait un dragon ?
serait le meilleur pirate ?
trouverait un trésor et oublierait où il l'a mis ?
résoudrait une enquête avant le détective ?
serait suspect dans un film policier ?
ouvrirait la porte dans un film d'horreur ?
ferait un sandwich pendant une invasion de zombies ?
organiserait toute la défense contre les zombies ?
deviendrait célèbre par accident ?
écrirait le livre de sa vie en trois tomes ?
gagnerait un concours de rots ?
ferait la plus grosse bêtise sans surveillance ?
dirait « ce n'est pas moi » avant même qu'on demande ?
range le mieux ses affaires ?
met ses affaires n'importe où ?
retrouve toujours les objets des autres ?
aurait le jardin le plus fou ?
donne un nom à ses plantes ?
parle à sa voiture ou à son vélo ?
ferait la plus belle cabane avec des coussins ?
finit toujours son assiette ?
goûterait un plat bizarre sans hésiter ?
commande toujours la même chose au restaurant ?
met une heure à choisir un film ?
pose le plus de questions pendant un film ?
a toujours un mouchoir ou un pansement sur lui ?
est la première personne à appeler en cas de problème ?
donne les meilleurs conseils ?
remonte le mieux le moral ?
met la meilleure ambiance ?
ferait une excellente maîtresse ou un excellent maître d'école ?
serait puni en premier à l'école ?
aurait un perroquet qui répète ses bêtises ?
ferait le meilleur animateur de radio ?
gagnerait un concours de danse ridicule ?
porterait un déguisement toute l'année ?
ferait un vœu absurde devant un génie ?
utiliserait une machine à voyager dans le temps pour manger deux fois le même repas ?
rencontrerait un dinosaure et voudrait le caresser ?
réussirait à se perdre dans un magasin ?
reste le plus longtemps dans la salle de bains ?
fait le plus de bruit en essayant d'être discret ?
applaudirait au mauvais moment d'un spectacle ?`.split("\n").map(q => "Qui " + q.trim().replace(/ ([?!»])/g, "\u00a0$1").replace("« ", "«\u00a0"));
  const vues = new Set();

  // votes : { votant: choisi }. Sans majorité (personne n'a deux voix), aucun point ;
  // à égalité en tête, les votes pour chacun des premiers comptent.
  function depouiller(votes) {
    const voix = {};
    for (const v of Object.values(votes)) voix[v] = (voix[v] || 0) + 1;
    const max = Math.max(0, ...Object.values(voix));
    const elus = max < 2 ? [] : Object.keys(voix).filter(id => voix[id] === max);
    return { voix, elus, gagnants: Object.keys(votes).filter(id => elus.includes(votes[id])) };
  }
  function question() {
    let libres = QUESTIONS.filter(q => !vues.has(q));
    if (!libres.length) { vues.clear(); libres = QUESTIONS; }
    const q = libres[Math.floor(Math.random() * libres.length)];
    vues.add(q);
    return q;
  }

  GAMES.quidenous = {
    name: "Qui de nous ?",
    plateau: true,
    min: 3,
    reglages: { manches: 8 },
    consigne: "Garde ton téléphone en main. Vote en secret comme la majorité !",
    regles: {
      geste: "choisir",
      faire: ["Lis la question et touche le joueur qui lui correspond le mieux."],
      savoir: [["Secret", "Personne ne voit ton vote. Tu peux voter pour toi."],
        ["Points", "+1 si tu as voté comme le plus grand nombre."],
        ["Égalité", "En tête, les deux réponses comptent. Si tous les votes diffèrent : 0 point."]]
    },
    depouiller, QUESTIONS,
    creer(api) {
      const s = SOCLE(api), manches = api.manches;

      // ---- arbitrage, chez l'hôte ----
      const scores = Object.fromEntries(s.ids.map(id => [id, 0]));
      let manche = 0, votes = null, rangs, texte, limite, cloture, vides = 0;
      function lancer() {
        if (manche === manches) return void s.dire({ type: "fin", scores });
        manche++;
        votes = {};
        rangs = {};
        texte = question();
        limite = s.arbitre(s.dire({ type: "question", n: manche, texte, duree: VOTER }, VOTER) + 500, compter);
      }
      function compter() {
        clearTimeout(limite);
        clearTimeout(cloture);
        const v = votes, r = depouiller(v);
        votes = null;
        vides = Object.keys(v).length ? 0 : vides + 1;
        if (vides === VIDES) return void s.dire({ type: "arret" });
        for (const id of r.gagnants) scores[id]++;
        s.arbitre(s.dire({ type: "resultat", n: manche, texte, votes: v, ...r, scores: { ...scores } }, RESULTAT(s.ids.length)), lancer);
      }

      return s.jeu({
        lancer,
        etapes: {
          question(m) {
            s.afficher("choix question", `<div class="barre"><p>Question ${m.n} / ${manches}</p><b class="chiffre"></b></div><h3>${m.texte}</h3><div class="cases${s.ids.length > 8 ? " dense" : ""}">` +
              s.joueurs.map(j => `<button data-id="${j.id}">${DESSINS.badge(j.c)}<span>${j.id === s.moi ? "Moi" : DESSINS.nomHtml(j)}</span></button>`).join("") + "</div>");
            s.rebours(s.zone.querySelector(".chiffre"), m.a + m.duree);
            let v = Math.round(HORLOGE.heure());       // plus grand à chaque retour dans la partie
            s.zone.querySelectorAll(".cases button").forEach(b => {
              b.onclick = () => {
                s.zone.querySelector(".choisi")?.classList.remove("choisi");
                b.classList.add("choisi");
                navigator.vibrate?.(40);
                SONS.jouer(660);
                const rang = ++v, message = { type: "avis", n: m.n, id: s.moi, pour: b.dataset.id, v: rang };
                api.diffuser(message);
                s.apres(1200, () => { if (rang === v) api.diffuser(message); });
              };
            });
            SONS.jouer(440, 554);
          },
          resultat(m) {
            const titre = !m.elus.length ? "Pas de majorité !" : m.elus.length > 2 ? "Égalité !" : m.elus.map(s.nom).join(" et ") + " !";
            s.afficher("liste question", `<p>${m.texte}</p><div class="elus">${m.elus.map(s.badge).join("")}</div><h2>${titre}</h2>` +
              s.tableau(s.parPoints(m.scores)[1].map(({ id, pts }) => ({ id, total: pts, gain: m.gagnants.includes(id) ? "+1" : "",
                info: (m.voix[id] || 0) + " voix, " + (m.votes[id] ? "vote : " + (m.votes[id] === id ? "soi-même" : s.nom(m.votes[id])) : "n'a pas voté") }))));
            SONS.jouer(...(m.elus.length ? [523, 659, 784] : [220, 165]));
          },
          fin(m) { s.fin(...s.parPoints(m.scores)); }
        },
        autres(m) {
          if (m.type !== "avis" || !s.hote || !votes || m.n !== manche || !(m.id in scores) || !(m.pour in scores)) return;
          if ((rangs[m.id] || 0) >= m.v) return;             // doublon, ou vote déjà changé
          rangs[m.id] = m.v;
          votes[m.id] = m.pour;
          if (!s.presents().every(id => id in votes)) return;
          clearTimeout(cloture);
          cloture = s.arbitre(HORLOGE.heure() + CHANGER, compter);
        }
      });
    }
  };
})();
