// Le Mot en morceaux : téléphones posés et partagés, deux équipes tirées au sort. Les lettres d'un mot sont dispersées sur les téléphones ;
// l'équipe dont c'est le tour trouve le mot et touche ses lettres dans l'ordre. Chaque équipe a son mot, de la même longueur : la plus rapide gagne la manche.
// L'hôte arbitre : il attend un peu avant de juger une touche, pour remettre dans l'ordre celles de deux téléphones différents.
(() => {
  const EQUIPES = 6000, ANNONCE = 3500, BILAN = 3800, MANCHE = 4200, REPRISE = 2600;
  const LIMITE = 45000;            // temps pour un mot
  const PENALITE = 3000;           // par erreur
  const INDICES = [12000, 7000];   // première lettre montrée après…, puis une de plus toutes les…
  const TRI = 250;                 // attente avant de juger une touche
  const ENSEMBLE = 150;            // écart sous lequel l'ordre de deux touches n'est pas sûr
  const REPIT = 700;               // plusieurs doigts se trompent ensemble : une seule erreur
  const NOMS = ["Les Rouges", "Les Bleus"];      // mêmes équipes que Territoire
  const LONGUEURS = [5, 6, 6, 7, 7, 8];          // selon la manche
  const PAR_TELEPHONE = 4;
  // Sans accents. Aucun de ces mots n'a d'anagramme en français (vérifié avec un dictionnaire) : un autre mot juste serait refusé. Entre 5 et 8 lettres.
  const MOTS = {
    "Un animal": "ELEPHANT PIEUVRE PAPILLON COCHON MOUTON BALEINE DAUPHIN REQUIN ECUREUIL ZEBRE PANTHERE HIBOU AUTRUCHE PINGOUIN PHOQUE CREVETTE HOMARD ESCARGOT CHEVRE CHEVAL VACHE DINDON BLAIREAU HAMSTER CRAPAUD CIGOGNE FLAMANT PANDA KOALA",
    "Ça se mange": "BANANE POMME CITRON ABRICOT ANANAS PASTEQUE CAROTTE BROCOLI SALADE OIGNON YAOURT BEURRE JAMBON POULET PIZZA GAUFRE BISCUIT GATEAU BONBON CHOCOLAT BRIOCHE MOUTARDE KETCHUP OMELETTE RACLETTE FONDUE COUSCOUS NOUILLE NOUGAT SUSHI",
    "Dans la maison": "FAUTEUIL CANAPE COMMODE BUFFET BUREAU CUISINE SALON CHAMBRE FENETRE PLAFOND RIDEAU OREILLER COUETTE BOUGIE MIROIR HORLOGE TABLEAU FRIGO LAVABO DOUCHE BALAI COUTEAU CUILLERE POUBELLE PLACARD TIROIR",
    "Un métier": "BOUCHER POLICIER DOCTEUR PLOMBIER MACON AVOCAT MARIN PECHEUR FERMIER CHANTEUR CLOWN MAGICIEN",
    "Ça roule, ça vole ou ça flotte": "VOITURE SCOOTER AUTOBUS TRAMWAY PLANEUR BATEAU PAQUEBOT PEDALO RADEAU REMORQUE",
    "On le porte sur soi": "CHEMISE PANTALON MANTEAU ANORAK SANDALE BASKET BOTTE BONNET CHAPEAU CRAVATE PYJAMA CULOTTE TUNIQUE GILET LUNETTES COLLIER GANTS MOUFLE",
    "Dehors": "MONTAGNE VOLCAN RIVIERE DESERT FALAISE COLLINE JARDIN CHAMP NUAGE ORAGE COMETE TEMPETE CAILLOU ROCHER",
    "Un sport ou un jeu": "FOOTBALL RUGBY TENNIS ESCRIME KARATE MARATHON VOLLEY ESCALADE PLONGEON BOWLING PETANQUE DOMINO PUZZLE MARELLE POUPEE TOBOGGAN CROQUET"
  };
  const LISTE = Object.entries(MOTS).flatMap(([theme, l]) => l.split(" ").map(mot => ({ theme, mot })));
  const sortis = new Set();        // mots déjà joués depuis l'ouverture du jeu

  function tirerMot(longueur, hasard = Math.random) {
    const bons = LISTE.filter(x => x.mot.length === longueur);
    let libres = bons.filter(x => !sortis.has(x.mot));
    if (!libres.length) { bons.forEach(x => sortis.delete(x.mot)); libres = bons; }
    const x = libres[Math.floor(hasard() * libres.length)];
    sortis.add(x.mot);
    return x;
  }
  // une lettre par téléphone tant qu'il y en a assez ; null s'il manque de la place
  function disperser(mot, tels, melanger) {
    const places = [0, 1, 2, 3].flatMap(() => melanger(tels)), prises = {};
    if (mot.length > tels.length * PAR_TELEPHONE) return null;
    return melanger([...mot]).map((l, i) => {
      const tel = places[i], deja = prises[tel] ||= melanger([0, 1, 2, 3]);
      return { l, tel, i: deja.pop() };
    });
  }

  GAMES.morceaux = {
    name: "Le Mot en morceaux",
    partage: true,
    plateau: true,
    min: 2,
    reglages: { manches: 3 },
    consigne: "En équipe : trouvez le mot et touchez ses lettres dans l'ordre.",
    regles: ({ manches }) => ({
      geste: "choisir",
      faire: ["À ton équipe : trouvez le mot et touchez ses lettres dans l'ordre !"],
      savoir: [["Équipes", "Chacune son tour, chacune son mot."],
        ["Indices", "Le thème, puis des lettres."],
        ["Erreur", `Une mauvaise lettre : ${PENALITE / 1000} s de plus.`],
        ["Manches", `${manches}. La plus rapide la gagne.`]]
    }),
    LISTE, tirerMot, disperser,
    creer(api) {
      const s = SOCLE(api);
      let equipes = [[], []], tour = null, avance = null, maj = () => {};

      // ---- arbitrage, chez l'hôte ----
      let n = 0, manche = 0, rang = 0, temps = [null, null], limite, recues = [], faits = [], erreurs = 0, derniereErreur = 0, enJeu = false, debut = 0;
      const score = [0, 0], vues = new Set();
      const equipe = () => (manche + rang) % 2;      // chacune commence à son tour
      // pas la peine de continuer une fois le temps de l'autre équipe dépassé
      const permis = () => Math.min(LIMITE, temps[1 - equipe()] ?? LIMITE);
      function lancer() {
        const tels = s.presents(), longueur = Math.min(LONGUEURS[Math.min(manche, LONGUEURS.length - 1)], Math.max(5, tels.length * PAR_TELEPHONE));
        const { mot, theme } = tirerMot(longueur), lettres = disperser(mot, tels, s.melanger);
        if (!lettres) return void s.dire({ type: "arret", texte: "Il n'y a plus assez de téléphones allumés." });
        n++;
        recues = [];
        faits = [];
        vues.clear();
        erreurs = derniereErreur = 0;
        enJeu = true;
        const fin = s.dire({ type: "tour", n, manche: manche + 1, e: equipe(), mot, theme, lettres, permis: permis(), battre: temps[1 - equipe()] != null }, ANNONCE + permis());
        debut = fin - permis();
        armer();
      }
      function armer() {
        clearTimeout(limite);
        limite = s.arbitre(debut + permis() - erreurs * PENALITE + TRI + 150, () => finir(null));
      }
      function juger() {
        if (!enJeu) return;
        const h = HORLOGE.heure(), mures = recues.filter(x => x.h <= h - TRI).sort((a, b) => a.h - b.h);
        recues = recues.filter(x => x.h > h - TRI);
        const avant = faits.length + erreurs;
        let rate;
        // deux touches presque ensemble sur deux téléphones : leurs horloges ne permettent pas de dire laquelle est la première, la bonne passe devant
        const attendue = x => tour.lettres[x.i].l === tour.mot[faits.length] && !faits.includes(x.i);
        const avancer = x => { const i = [...mures, ...recues].find(y => attendue(y) && Math.abs(y.h - x.h) < ENSEMBLE); return i && !attendue(x) ? i : null; };
        for (const x of mures) {
          for (let y; !faits.includes(x.i) && faits.length < tour.mot.length && (y = avancer(x));) faits.push(y.i);
          if (faits.includes(x.i) || x.h >= debut + permis() - erreurs * PENALITE) continue;
          if (tour.lettres[x.i].l === tour.mot[faits.length]) faits.push(x.i);
          else if (x.h - derniereErreur > REPIT) { erreurs++; derniereErreur = x.h; rate = x.i; }
          if (faits.length === tour.mot.length) { annoncer(rate); return finir(x.h - debut + erreurs * PENALITE); }
        }
        if (faits.length + erreurs === avant) return;
        if (rate !== undefined) armer();
        annoncer(rate);
      }
      function annoncer(rate) {
        const m = { type: "avance", n, faits: [...faits], erreurs, rate };
        api.diffuser(m);
        s.arbitre(HORLOGE.heure() + 250, () => { if (enJeu && n === m.n) api.diffuser(m); });
      }
      function finir(ms) {
        if (!enJeu) return;
        enJeu = false;
        clearTimeout(limite);
        const e = equipe();
        temps[e] = ms;
        const suite = () => {
          if (!rang) { rang = 1; return lancer(); }
          const [a, b] = temps.map(t => t ?? Infinity), gagnante = a === b ? null : a < b ? 0 : 1;
          if (gagnante !== null) score[gagnante]++;
          const t = [...temps];
          manche++;
          rang = 0;
          temps = [null, null];
          s.arbitre(s.dire({ type: "manche", manche, gagnante, temps: t, score: [...score], equipes }, MANCHE), manche < api.manches ? lancer : () => s.dire({ type: "fin", score, equipes }));
        };
        s.arbitre(s.dire({ type: "bilan", e, mot: tour.mot, ms, erreurs }, BILAN), suite);
      }

      const secondes = ms => s.virgule(ms, 1) + " s", drapeau = e => `--c:${COULEURS[e]}`;
      return s.jeu({
        lancer() {
          const ordre = s.melanger(s.ids), moitie = Math.ceil(ordre.length / 2);
          s.arbitre(s.dire({ type: "equipes", equipes: [ordre.slice(0, moitie), ordre.slice(moitie)] }, EQUIPES), lancer);
        },
        sorti(id) {
          if (!enJeu || !tour?.lettres.some((l, i) => l.tel === id && !faits.includes(i))) return;
          enJeu = false;
          clearTimeout(limite);
          s.arbitre(s.dire({ type: "reprise", texte: "Un téléphone est sorti du jeu. Nouveau mot !" }, REPRISE), lancer);
        },
        etapes: {
          equipes(m) {
            equipes = m.equipes;
            s.afficher("equipes", equipes.map((ids, e) => `<div style="${drapeau(e)}"><h2>${NOMS[e]}</h2><ul${ids.length > 4 ? ' class="dense"' : ""}>` +
              ids.map(id => `<li>${s.badge(id)}<span>${s.nom(id)}</span></li>`).join("") + "</ul></div>").join("") + "<p>Posez tous les téléphones sur la table.</p>");
          },
          tour(m) {
            tour = m;
            avance = { faits: [], erreurs: 0 };
            maj = () => {};
            const depart = m.a + ANNONCE;
            s.afficher("a-vous", `<h2>${NOMS[m.e]}, à vous !</h2><p>${m.mot.length} lettres</p><h3>${m.theme}</h3>${m.battre ? `<p>Temps à battre : ${secondes(m.permis)}</p>` : ""}`);
            s.zone.style.setProperty("--c", COULEURS[m.e]);
            s.plan(depart, () => {
              s.afficher("grille quatre morceaux", '<div class="tuile"></div><div class="tuile"></div><div class="barre"><div class="epelle"></div><p></p><b class="chiffre"></b></div><div class="tuile"></div><div class="tuile"></div>');
              s.zone.style.setProperty("--c", COULEURS[m.e]);
              s.zone.querySelector("p").textContent = m.theme;
              const tuiles = s.zone.querySelectorAll(".tuile"), mot = s.zone.querySelector(".epelle"), chiffre = s.zone.querySelector(".chiffre"), terme = () => depart + m.permis - avance.erreurs * PENALITE;
              m.lettres.forEach((x, i) => {
                if (x.tel !== s.moi) return;
                const el = tuiles[x.i];
                el.classList.add("lettre");
                el.dataset.i = i;
                el.innerHTML = `<b>${x.l}</b>`;
                el.onpointerdown = e => {
                  e.preventDefault();
                  if (avance.faits.includes(i) || HORLOGE.heure() > terme()) return;
                  el.classList.add("appui");
                  s.apres(300, () => el.classList.remove("appui"));
                  navigator.vibrate?.(30);
                  const touche = { type: "lettre", n: m.n, i, h: HORLOGE.heure() };
                  api.diffuser(touche);
                  s.apres(180, () => api.diffuser(touche));
                };
              });
              if (s.zone.querySelector(".lettre")) SONS.surgir();
              let connus = 0;
              maj = rate => {
                mot.innerHTML = [...m.mot].map((l, k) => `<i class="${k < avance.faits.length ? "ok" : k < connus ? "indice" : ""}">${k < Math.max(connus, avance.faits.length) ? l : ""}</i>`).join("");
                for (const i of avance.faits) {
                  const el = s.zone.querySelector(`.lettre[data-i="${i}"]:not(.trouvee)`);
                  if (el) { el.classList.add("trouvee"); DESSINS.scintiller(el, "#00c46a"); SONS.jouer(660); }
                }
                if (rate === undefined) return;
                const el = s.zone.querySelector(`.lettre[data-i="${rate}"]`);
                if (el) { el.classList.add("rate"); SONS.jouer(220, 165); s.apres(450, () => el.classList.remove("rate")); }
                chiffre.animate([{ transform: "none" }, { transform: "scale(1.6) rotate(-8deg)", offset: .3 }, { transform: "none" }], 500);
              };
              maj();
              (function montre() {
                const h = HORLOGE.heure(), indices = Math.min(m.mot.length, h - depart < INDICES[0] ? 0 : 1 + Math.floor((h - depart - INDICES[0]) / INDICES[1]));
                if (indices !== connus) { connus = indices; maj(); }
                chiffre.textContent = Math.max(0, Math.ceil((terme() - h) / 1000));
                s.apres(200, montre);
              })();
            });
          },
          bilan(m) {
            maj = () => {};
            s.afficher("a-vous", `<h2>${m.mot}</h2><h3>${m.ms == null ? "Trop tard !" : secondes(m.ms)}</h3>${m.erreurs ? `<p>${m.erreurs} ${m.erreurs > 1 ? "erreurs" : "erreur"} : +${m.erreurs * PENALITE / 1000} s</p>` : ""}`);
            s.zone.style.setProperty("--c", COULEURS[m.e]);
            if (m.ms == null) SONS.jouer(220, 165); else SONS.jouer(523, 659, 784);
          },
          manche(m) {
            const animaux = (e, classe) => DESSINS.membres(m.equipes[e].map(s.joueur), s.moi, classe);
            s.afficher("a-vous", `<h2>${m.gagnante === null ? "Manche nulle" : `Manche aux ${NOMS[m.gagnante].slice(4)} !`}</h2>${m.gagnante === null ? "" : animaux(m.gagnante)}<div class="score">${DESSINS.badgeEquipe(0)}<b>${m.score[0]}</b><b>${m.score[1]}</b>${DESSINS.badgeEquipe(1)}</div>` +
              m.temps.map((t, e) => `<p>${NOMS[e]} : ${t == null ? "pas trouvé à temps" : secondes(t)}</p>${e === m.gagnante ? "" : animaux(e, "petite")}`).join("") + `<p>Manche ${m.manche} sur ${api.manches}</p>`);
            s.zone.style.setProperty("--c", m.gagnante === null ? "#5c6470" : COULEURS[m.gagnante]);
          },
          reprise(m) { maj = () => {}; s.afficher("info", `<h2>On rejoue !</h2><p>${m.texte}</p>`); },
          fin(m) {
            const [r, b] = m.score, ordre = b > r ? [1, 0] : [0, 1];
            s.fin(r === b ? "Égalité !" : NOMS[ordre[0]] + " gagnent !", ordre.map((e, k) => ({ c: e, toi: m.equipes[e].includes(s.moi), membres: m.equipes[e], nom: NOMS[e], pts: m.score[e], unite: m.score[e] > 1 ? "manches" : "manche", rang: r === b ? 1 : k + 1 })));
          }
        },
        etat: () => [{ type: "groupes", equipes }, tour && { type: "avance", n: tour.n, faits: [...faits], erreurs }].filter(Boolean),
        autres(m) {
          if (m.type === "groupes") { equipes = m.equipes; return; }
          if (m.n !== tour?.n) return;
          if (m.type === "avance") {
            if (m.faits.length + m.erreurs <= avance.faits.length + avance.erreurs) return;
            const nouvelle = m.erreurs > avance.erreurs;
            avance = { faits: m.faits, erreurs: m.erreurs };
            maj(nouvelle ? m.rate : undefined);
          } else if (m.type === "lettre" && s.hote && enJeu) {
            const cle = m.i + "/" + m.h;
            if (vues.has(cle)) return;
            vues.add(cle);
            recues.push(m);
            s.arbitre(Math.max(HORLOGE.heure(), m.h + TRI) + 5, juger);
          }
        }
      });
    }
  };
})();
