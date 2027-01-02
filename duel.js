// Duel : face-à-face en 2 manches gagnantes. Après une attente imprévisible, les deux couleurs
// s'allument en même temps ; la plus vite touchée l'emporte. Tournoi jusqu'au dernier joueur.
// Chaque téléphone mesure le temps écoulé depuis l'allumage de sa zone : le réseau ne fausse pas le résultat.
(() => {
  const AVANCE = 500;               // une étape est annoncée un peu avant, pour absorber le retard réseau
  const GAGNANTES = 2;              // 2 manches gagnantes, donc 3 au plus
  const ANNONCE = 5000;             // « Demi-finale : Léa contre Tom »
  const ATTENTE = [1500, 6500];     // délai aléatoire avant l'allumage
  const HUMAIN = 100;               // plus rapide que HUMAIN ms : le doigt était déjà parti
  const BLOCAGE = 500;              // une zone touchée trop tôt ne répond plus pendant BLOCAGE ms
  const LIMITE = 5000;              // personne n'a touché : on rejoue la manche
  const TRI = 700;                  // attente de l'autre touche, qui peut être plus rapide mais arriver plus tard
  const VIDES = 3;                  // manches de suite sans aucune touche avant d'arrêter la partie
  const RESULTAT = 2600, VAINQUEUR = 4000;
  const $ = id => document.getElementById(id);
  const secondes = ms => (ms / 1000).toFixed(3).replace(".", ",") + " s";
  const COCHE = '<svg class="coche" viewBox="0 0 100 100"><path d="M18 54 41 76 83 27"/></svg>';

  // type de match selon le nombre de joueurs encore en jeu (16 au plus)
  const type = n => n <= 2 ? "Finale" : n <= 4 ? "Demi-finale" : n <= 8 ? "Quart de finale" : "Huitième de finale";
  const gagne = t => ({ "Finale": "gagne la finale !", "Demi-finale": "gagne la demi-finale !", "Quart de finale": "gagne le quart de finale !" })[t]
    || "gagne le huitième de finale !";

  GAMES.duel = {
    name: "Duel",
    min: 2,
    partage: true,
    consigne: "À ton duel, touche ton animal dès qu'il apparaît.",
    regles: {
      geste: "taper",
      faire: ["À ton duel, touche ton animal dès qu'il apparaît, avant ton adversaire."],
      savoir: [["Attention", "Si tu touches l'animal de l'autre, il compte pour lui."],
        ["Duel", "Deux joueurs s'affrontent. Il faut gagner 2 manches."],
        ["Éliminé", "Le perdant. On continue jusqu'à la finale."]]
    },
    type,
    creer({ hote, moi, joueurs, styles, diffuser, ecran, presents }) {
      const cases = [...document.querySelectorAll(".moitie")];
      const joueur = id => joueurs.find(j => j.id === id);
      const couleur = id => joueur(id).c;
      const nom = id => DESSINS.nomHtml(joueur(id));
      const badge = id => DESSINS.badge(couleur(id));
      let minuteurs = [], garde, vu = 0, manche = 0, attentive = false;
      let allumees = [null, null], tropTot = [-Infinity, -Infinity];
      const plan = (h, f) => minuteurs.push(HORLOGE.a(h, f));
      // envoyé trois fois : un message perdu bloquerait un téléphone, un doublon est ignoré
      const annoncer = m => { for (const d of [0, 200, 450]) setTimeout(diffuser, d, m); };

      // ---- affichage, identique sur tous les téléphones ----
      function eteindre(i) {
        allumees[i] = null;
        cases[i].querySelector(".cible")?.remove();
        cases[i].classList.remove("on", "touchee");
      }
      function vider() {
        minuteurs.forEach(clearTimeout);
        minuteurs = [];
        attentive = false;
        cases.forEach((_, i) => eteindre(i));
        $("annonce").hidden = true;
        $("annonce").className = "";
      }
      function plein(classe, html, c) {
        $("annonce").className = classe;
        if (c !== undefined) $("annonce").style.setProperty("--c", styles[c][0]);
        $("annonce").innerHTML = html;
        $("annonce").hidden = false;
      }
      function bandeau(titre, a, b, score) {
        $("phase").textContent = titre;
        $("qui").innerHTML = `${badge(a)}<b>${score[a]} - ${score[b]}</b>${badge(b)}`;
      }
      function sortie(titre, texte) {
        SUIVI.arretee();
        vider();
        plein("", `<h2>${titre}</h2><p>${texte}</p><button class="btn prim">Retour à la salle</button>`);
        $("annonce").querySelector("button").onclick = () => { vider(); window.retourSalle(); };
      }
      // l'hôte a quitté ou perdu la connexion : ne pas laisser les autres bloqués
      function surveiller(h) {
        clearTimeout(garde);
        garde = HORLOGE.a(h + 8000, () => window.hoteMuet(() => sortie("Connexion perdue", "L'hôte ne répond plus."),
          () => { if (!$("jeu").hidden) surveiller(HORLOGE.heure()); }));
      }

      cases.forEach((el, i) => {
        el.onpointerdown = e => {
          e.preventDefault();
          if (!attentive) return;
          // heure du contact, pas celle du traitement par le navigateur
          const t = performance.now(), contact = e.timeStamp > 0 && e.timeStamp <= t ? e.timeStamp : t;
          const z = allumees[i];
          // tapoter les zones noires au hasard ne sert à rien : elles se bloquent
          if (!z || contact - z.apparu < HUMAIN) { tropTot[i] = contact; return; }
          if (z.touchee || contact - tropTot[i] < BLOCAGE) return;
          z.touchee = true;
          navigator.vibrate?.(40);
          SONS.jouer(660);
          el.classList.add("touchee");
          DESSINS.scintiller(el, couleur(z.id));
          minuteurs.push(setTimeout(() => { el.querySelector(".cible")?.remove(); el.classList.remove("on", "touchee"); }, 300));
          annoncer({ type: "touche", n: manche, id: z.id, ms: contact - z.apparu });
        };
      });

      function montrerMatch(m) {
        vider();
        bandeau(m.titre, m.j1, m.j2, { [m.j1]: 0, [m.j2]: 0 });
        plein("versus", `<h2>${m.titre}</h2>${m.sur > 1 ? `<p>Match ${m.rang} sur ${m.sur}</p>` : ""}` +
          `<div class="affrontement"><div>${badge(m.j1)}<b>${nom(m.j1)}</b></div><strong>VS</strong><div>${badge(m.j2)}<b>${nom(m.j2)}</b></div></div>` +
          (m.repeche ? `<p class="repeche">Repêchage : ${nom(m.repeche)} rejoue !</p>` : `<p>${GAGNANTES} manches gagnantes</p>`));
        SONS.jouer(440, 554);
      }
      function montrerManche(m) {
        vider();
        manche = m.n;
        attentive = true;
        tropTot = [-Infinity, -Infinity];
        bandeau(m.titre, m.j1, m.j2, m.score);
        plan(m.s, () => requestAnimationFrame(() => {
          if (manche !== m.n || !attentive) return;
          for (const z of m.zones) {
            if (z.tel !== moi) continue;
            const c = couleur(z.id), el = cases[z.i];
            el.style.setProperty("--c", styles[c][0]);
            el.classList.add("on");
            el.insertAdjacentHTML("afterbegin", `<div class="cible">${DESSINS.cible(c)}</div>`);
            allumees[z.i] = { id: z.id, apparu: HORLOGE.surgie(m.s) };
            SONS.surgir();
          }
        }));
      }
      function montrerResultat(m) {
        vider();
        bandeau(m.titre, m.j1, m.j2, m.score);
        if (!m.gagnant) return plein("", `<h2>${m.sorti ? "Un téléphone est sorti du jeu" : m.egalite ? "Égalité !" : "Personne n'a touché !"}</h2><p>On rejoue la manche.</p>`);
        const perdant = m.gagnant === m.j1 ? m.j2 : m.j1;
        plein("gagne", COCHE + badge(m.gagnant) + `<h2>${nom(m.gagnant)}</h2>` +
          (m.fini ? `<p>${gagne(m.titre)}</p>` : `<p>${secondes(m.ms)}</p>`) +
          `<p class="score">${m.score[m.gagnant]} - ${m.score[perdant]}</p>`, couleur(m.gagnant));
        if (m.fini && m.titre === "Finale" && m.gagnant === moi) FETE.lancer({ teinte: styles[couleur(m.gagnant)][0], epargner: "#annonce>*" });
        if (m.fini) SONS.jouer(523, 659, 784); else SONS.jouer(523, 659);
      }
      function montrerFin(m) {
        vider();
        clearTimeout(garde);
        const premier = m.classement[0].id;
        $("verdict").textContent = DESSINS.nom(joueur(premier)) + " remporte la finale !";
        $("classement").innerHTML = m.classement.map((l, k) =>
          `<li class="r${k + 1}${l.id === moi ? " toi" : ""}" style="--c:${styles[couleur(l.id)][0]};--r:${k}"><b class="rang">${l.rang}</b>` +
          `<span class="perso">${badge(l.id)}</span><span class="nom">${nom(l.id)}</span>` +
          `<b class="pts">${l.duels}<small>${l.duels > 1 ? "duels gagnés" : "duel gagné"}</small></b></li>`).join("");
        ecran("fin");
        SONS.jouer(523, 659, 784, 1046);
      }
      const montrer = { match: montrerMatch, manche: montrerManche, resultat: montrerResultat, fin: montrerFin,
        arret: () => { clearTimeout(garde); sortie("Partie arrêtée", "Plus personne ne touche les écrans."); } };

      // ---- arbitrage, chez l'hôte seulement ----
      const melanger = l => {
        for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; }
        return l;
      };
      const duels = Object.fromEntries(joueurs.map(j => [j.id, 0])), chute = {};   // tour de l'élimination
      let etape = 0, tour = 0, numero = 0, vides = 0, derniere = null, cibles = [];
      let vivants, matchs, rang, vainqueurs, perdants, match, touches = null, limite, tri;

      // suite : durée de l'étape, avant la prochaine
      function dire(m, duree) {
        const a = HORLOGE.heure() + AVANCE;
        annoncer({ ...m, k: ++etape, a, suite: a + duree });
        return a + duree;
      }
      function lancerTour() {
        if (vivants.length === 1) return terminer();
        tour++;
        rang = 0;
        vainqueurs = [];
        perdants = [];
        const ordre = melanger([...vivants]);
        matchs = [];
        while (ordre.length) matchs.push(ordre.splice(0, 2));   // nombre impair : le dernier est seul
        lancerMatch();
      }
      function lancerMatch() {
        if (rang === matchs.length) {
          vivants = vainqueurs;
          return lancerTour();
        }
        let [a, b] = matchs[rang++], repeche;
        if (!b) {
          // repêchage : le perdant du tour qui a été le plus rapide sur une manche rejoue
          perdants.sort((x, y) => x.ms - y.ms || 0);
          b = repeche = perdants[0].id;
          delete chute[b];
        }
        match = { a, b, titre: type(vivants.length), score: { [a]: 0, [b]: 0 }, record: { [a]: Infinity, [b]: Infinity } };
        HORLOGE.a(dire({ type: "match", j1: a, j2: b, titre: match.titre, rang, sur: matchs.length, repeche }, ANNONCE), lancerManche);
      }
      function lancerManche() {
        const la = presents();
        let tels = joueurs.filter(j => la.includes(j.id));
        if (!tels.length) tels = joueurs;    // coupure de l'hôte : liste des présents inconnue
        tels = melanger(tels.map(j => j.id));
        // deux téléphones différents ; s'il n'en reste qu'un, ses deux moitiés
        const cote = Math.random() < .5 ? 0 : 1;
        const zones = [{ id: match.a, tel: tels[0], i: cote },
          { id: match.b, tel: tels[1] || tels[0], i: tels[1] ? (Math.random() < .5 ? 0 : 1) : 1 - cote }];
        cibles = zones;
        const delai = ATTENTE[0] + Math.random() * (ATTENTE[1] - ATTENTE[0]);
        const s = HORLOGE.heure() + AVANCE + delai;
        numero++;
        touches = {};
        const { a, b, titre, score } = match;
        dire({ type: "manche", n: numero, j1: a, j2: b, titre, score: { ...score }, zones, s }, delai + LIMITE);
        limite = HORLOGE.a(s + LIMITE, juger);
      }
      // le téléphone qui montre une cible pas encore touchée sort du jeu : la manche serait injuste, on la rejoue
      function sorti(id) {
        if (!touches || !cibles.some(z => z.tel === id && !(z.id in touches))) return;
        clearTimeout(limite);
        clearTimeout(tri);
        touches = null;
        const { a, b, titre, score } = match;
        HORLOGE.a(dire({ type: "resultat", j1: a, j2: b, titre, gagnant: null, sorti: true, score: { ...score }, fini: false }, RESULTAT), lancerManche);
      }
      function noter(m) {
        if (!touches || m.n !== numero || !(m.id in match.score) || m.id in touches) return;
        touches[m.id] = m.ms;
        if (Object.keys(touches).length === 2) juger();
        else tri = setTimeout(juger, TRI);
      }
      function juger() {
        clearTimeout(limite);
        clearTimeout(tri);
        const { a, b, titre, score, record } = match;
        const ta = touches[a] ?? Infinity, tb = touches[b] ?? Infinity;
        touches = null;
        record[a] = Math.min(record[a], ta);
        record[b] = Math.min(record[b], tb);
        const gagnant = ta === tb ? null : ta < tb ? a : b;
        vides = ta === Infinity && tb === Infinity ? vides + 1 : 0;
        if (vides === VIDES) return void dire({ type: "arret" }, 0);
        if (gagnant) score[gagnant]++;
        const fini = !!gagnant && score[gagnant] === GAGNANTES;
        if (fini) {
          const perdant = gagnant === a ? b : a;
          duels[gagnant]++;
          vainqueurs.push(gagnant);
          perdants.push({ id: perdant, ms: record[perdant] });
          chute[perdant] = tour;
        }
        const h = dire({ type: "resultat", j1: a, j2: b, titre, gagnant, egalite: ta === tb && ta < Infinity, ms: Math.min(ta, tb), score: { ...score }, fini },
          fini ? VAINQUEUR : RESULTAT);
        HORLOGE.a(h, fini ? lancerMatch : lancerManche);
      }
      function terminer() {
        const valeur = id => chute[id] ?? Infinity;
        const ids = joueurs.map(j => j.id);
        const classement = ids.map(id => ({ id, duels: duels[id], rang: 1 + ids.filter(x => valeur(x) > valeur(id)).length }))
          .sort((x, y) => x.rang - y.rang || y.duels - x.duels);
        dire({ type: "fin", classement }, 0);
      }

      vider();
      $("qui").innerHTML = $("phase").textContent = $("temps").textContent = "";
      return {
        sorti,
        reprise: () => derniere ? [derniere] : [],
        demarrer(_, debut) {
          if (!vu) surveiller(debut);
          if (!hote) return;
          vivants = joueurs.map(j => j.id);
          lancerTour();
        },
        recevoir(m) {
          if (m.type === "touche") { if (hote) noter(m); return; }
          if (!montrer[m.type] || m.k <= vu) return;
          vu = m.k;
          derniere = m;
          surveiller(m.suite);
          HORLOGE.a(m.a, () => { if (vu === m.k) montrer[m.type](m); });
        }
      };
    }
  };
})();
