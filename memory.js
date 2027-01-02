// Memory : à tour de rôle, retoucher dans l'ordre les zones où son symbole est apparu.
// L'hôte arbitre. Qui se trompe est éliminé, puis on ajoute une zone à chaque tour de table.
(() => {
  const AVANCE = 500;      // chaque étape est annoncée un peu avant, pour absorber le retard réseau
  const ANNONCE = 2100;    // « À toi, Étoile ! » avant la suite
  const PAS = 800;         // une zone toutes les PAS ms…
  const VUE = 550;         // …visible VUE ms : le noir entre deux distingue une zone répétée
  const VERDICT = 1450;
  const BILAN = 2400;
  const TRI = 250;         // attente avant de juger une touche, pour remettre dans l'ordre celles de deux téléphones
  const REBOND = 120;      // deux contacts plus rapprochés sur la même zone comptent pour un
  // une note par zone, sur toute la partie : gamme sans demi-ton, pour bien les distinguer (8 téléphones = 16 zones)
  const GAMME = [0, 2, 4, 7, 9];
  const note = k => 261.63 * 2 ** (Math.floor(k / 5) + GAMME[k % 5] / 12);
  // plus de 8 téléphones : gamme majeure, partant plus bas, pour que 32 notes restent agréables à entendre
  const MAJEURE = [0, 2, 4, 5, 7, 9, 11];
  const noteGrande = k => 196 * 2 ** (Math.floor(k / 7) + MAJEURE[k % 7] / 12);
  const temps = n => 6000 + 2000 * n;   // temps pour répondre
  const zones = n => n + (n > 1 ? " zones" : " zone");
  const $ = id => document.getElementById(id);

  GAMES.memory = {
    name: "Memory",
    partage: true,
    reglages: { zones: 3 },
    consigne: "À ton tour, retiens où passe ton symbole.",
    regles: ({ zones }) => ({
      geste: "taper",
      faire: [`À ton tour, regarde ton animal passer sur ${zones} zones.`, "Puis retouche ces zones dans le même ordre."],
      savoir: [["Attention", "Une même zone peut revenir. Le temps est limité."],
        ["Éliminé", "Si tu te trompes de zone."],
        ["Manches", "Une zone de plus à chaque tour de table."],
        ["Fin", "Le dernier en jeu gagne."]]
    }),
    creer({ hote, moi, joueurs, styles, diffuser, ecran, presents, zones: depart }) {
      const cases = [...document.querySelectorAll(".moitie")];
      const couleur = id => joueurs.find(j => j.id === id).c;
      const maNote = i => (joueurs.length > 8 ? noteGrande : note)(2 * joueurs.findIndex(j => j.id === moi) + i);
      const joueur = id => joueurs.find(j => j.id === id);
      let minuteurs = [], ouvert = null, dernier = [0, 0];
      const plan = (h, f) => minuteurs.push(HORLOGE.a(h, f));

      // ---- affichage, identique sur tous les téléphones ----
      function vider() {
        minuteurs.forEach(clearTimeout);
        minuteurs = [];
        ouvert = null;
        $("temps").textContent = "";
        $("annonce").hidden = true;
        cases.forEach((el, i) => { eteindre(i); el.classList.remove("saisie"); });
      }
      function eteindre(i) { cases[i].querySelector(".cible")?.remove(); }
      function allumer(i, c, duree) {
        eteindre(i);
        cases[i].insertAdjacentHTML("afterbegin", `<div class="cible">${DESSINS.badge(c)}</div>`);
        const dessin = cases[i].firstElementChild;
        minuteurs.push(setTimeout(() => dessin.remove(), duree));
      }
      function annoncer(ids, titre, texte) {
        $("annonce").innerHTML = `<div class="tetes">${ids.map(id => DESSINS.badge(couleur(id))).join("")}</div><h2>${titre}</h2><p>${texte}</p>`;
        $("annonce").hidden = false;
      }

      cases.forEach((el, i) => {
        el.onpointerdown = e => {
          e.preventDefault();
          const h = HORLOGE.heure();
          if (!ouvert || h - dernier[i] < REBOND) return;
          dernier[i] = h;
          if (ouvert.zones.has(i)) DESSINS.scintiller(el);
          navigator.vibrate?.(40);
          SONS.note(maNote(i));
          diffuser({ type: "touche", n: ouvert.n, tel: moi, i, h });
        };
      });

      function montrerPassage(m) {
        vider();
        const c = couleur(m.qui), nom = DESSINS.nomHtml(joueur(m.qui));
        const suite = m.a + ANNONCE, saisie = suite + m.suite.length * PAS, terme = saisie + m.temps;
        plan(m.a, () => {
          $("qui").innerHTML = DESSINS.badge(c);
          $("phase").textContent = "Regarde";
          cases.forEach(el => el.style.setProperty("--c", styles[c][0]));
          annoncer([m.qui], `À toi, ${nom} !`, `Retiens ${zones(m.suite.length)}, dans l'ordre.`);
        });
        plan(suite - 400, () => { $("annonce").hidden = true; });
        m.suite.forEach((z, k) => {
          if (z.tel !== moi) return;
          plan(suite + k * PAS, () => {
            const reste = suite + k * PAS + VUE - HORLOGE.heure();
            if (reste <= 0) return;
            allumer(z.i, c, reste);
            SONS.note(maNote(z.i));
          });
        });
        plan(saisie, () => {
          $("annonce").hidden = true;
          ouvert = { n: m.n, zones: new Set(m.suite.filter(z => z.tel === moi).map(z => z.i)) };
          $("phase").textContent = "Touche !";
          cases.forEach(el => el.classList.add("saisie"));
          (function seconde() {
            const reste = Math.max(0, Math.ceil((terme - HORLOGE.heure()) / 1000 - .02));
            $("temps").textContent = reste;
            if (reste) plan(terme - (reste - 1) * 1000, seconde);
            else fermer();
          })();
        });
      }
      function fermer() {
        ouvert = null;
        cases.forEach(el => el.classList.remove("saisie"));
      }
      function montrerVerdict(m) {
        fermer();
        plan(m.a, () => {
          vider();
          $("phase").textContent = "";
          const nom = DESSINS.nomHtml(joueur(m.qui));
          if (m.sorti) return annoncer([m.qui], "On recommence !", `Un téléphone est sorti du jeu. ${nom} rejoue.`);
          annoncer([m.qui], m.ok ? "Réussi !" : m.tard ? "Temps écoulé !" : "Raté !",
            m.ok ? `${nom} a retrouvé ${zones(m.taille)}.` : `${nom} avait ${zones(m.taille)} à retrouver.`);
          if (m.ok) SONS.jouer(523, 659, 784); else SONS.jouer(220, 165);
        });
      }
      function montrerBilan(m) {
        plan(m.a, () => {
          vider();
          $("qui").innerHTML = "";
          const suite = m.rejouer ? `On rejoue avec ${zones(m.taille)}.` : `On passe à ${zones(m.taille)}.`;
          if (m.elimines.length) annoncer(m.elimines, m.elimines.length > 1 ? "Éliminés !" : "Éliminé !", suite);
          else annoncer(m.vivants, m.rejouer ? "Personne n'a réussi !" : "Tout le monde continue !", suite);
        });
      }
      function montrerFin(m) {
        plan(m.a, () => {
          vider();
          const premier = m.classement[0];
          $("verdict").textContent =
            joueurs.length === 1 ? (premier.record ? `Tu as retenu ${zones(premier.record)} !` : "Raté, réessaie !") :
            premier.id === moi ? "Tu gagnes la partie !" : DESSINS.nom(joueur(premier.id)) + " gagne la partie !";
          $("classement").innerHTML = m.classement.map((j, k) => {
            const c = couleur(j.id);
            return `<li class="r${k + 1}${j.id === moi ? " toi" : ""}" style="--c:${styles[c][0]};--r:${k}"><b class="rang">${j.rang}</b>` +
              `<span class="perso">${DESSINS.badge(c)}</span>` +
              `<span class="nom">${DESSINS.nomHtml(joueur(j.id))}</span><b class="pts">${j.record}<small>${j.record > 1 ? "zones" : "zone"}</small></b></li>`;
          }).join("");
          ecran("fin");
          SONS.jouer(523, 659, 784, 1046);
        });
      }

      // ---- arbitrage, chez l'hôte seulement ----
      let taille = depart, vivants = joueurs.map(j => j.id), file = [], rates = [], manche = 1;
      let passage = null, numero = 0;
      const record = {}, sortie = {};       // meilleur nombre de zones, tour de table de l'élimination

      function tirer(n) {
        const la = presents();
        let tels = joueurs.filter(j => la.includes(j.id));
        if (!tels.length) tels = joueurs;   // coupure de l'hôte : liste des présents inconnue
        const toutes = tels.flatMap(j => [{ tel: j.id, i: 0 }, { tel: j.id, i: 1 }]);
        // au hasard à chaque fois : une même zone peut revenir, même deux fois de suite
        return Array.from({ length: n }, () => toutes[Math.floor(Math.random() * toutes.length)]);
      }
      function suivant() {
        if (!file.length) return bilan();
        const a = HORLOGE.heure() + AVANCE;
        passage = { type: "passage", n: ++numero, qui: file.shift(), suite: tirer(taille), temps: temps(taille), a };
        passage.touches = [];
        passage.trouvees = 0;
        const { touches, trouvees, ...message } = passage;
        const n = numero, terme = a + ANNONCE + taille * PAS + message.temps;
        passage.limite = HORLOGE.a(terme + 600, () => { if (passage?.n === n) juger(false, true); });
        diffuser(message);
      }
      function juger(ok, tard = false) {
        clearTimeout(passage.limite);
        const { qui, n } = passage;
        passage = null;
        if (ok) record[qui] = taille; else rates.push(qui);
        const a = HORLOGE.heure() + AVANCE;
        diffuser({ type: "verdict", n, qui, ok, tard, taille, a });
        HORLOGE.a(a + VERDICT, suivant);
      }
      // un téléphone sort alors que le joueur doit encore y toucher une zone : ce n'est pas sa faute, il rejoue
      function sorti(id) {
        if (!passage?.suite.slice(passage.trouvees).some(z => z.tel === id)) return;
        clearTimeout(passage.limite);
        const { qui, n } = passage, a = HORLOGE.heure() + AVANCE;
        passage = null;
        file.unshift(qui);
        diffuser({ type: "verdict", n, qui, sorti: true, taille, a });
        HORLOGE.a(a + VERDICT + 600, suivant);
      }
      function toucher(m) {
        if (passage?.n !== m.n) return;
        passage.touches.push(m);
        setTimeout(() => {
          if (passage?.n !== m.n) return;
          // la plus ancienne touche en attente, quel que soit l'ordre d'arrivée
          passage.touches.sort((x, y) => x.h - y.h);
          const t = passage.touches.shift(), z = passage.suite[passage.trouvees];
          if (t.tel !== z.tel || t.i !== z.i) return juger(false);
          if (++passage.trouvees === passage.suite.length) juger(true);
        }, TRI);
      }
      function bilan() {
        const reste = vivants.filter(id => !rates.includes(id));
        const seul = joueurs.length === 1;
        const rejouer = !reste.length && !seul;   // tous ont raté : personne n'est éliminé
        const elimines = rejouer ? [] : rates;
        elimines.forEach(id => { sortie[id] = manche; });
        if (!rejouer) vivants = reste;
        const a = HORLOGE.heure() + AVANCE;
        if (vivants.length === (seul ? 0 : 1)) return diffuser({ type: "fin", classement: classer(), a });
        if (!rejouer) taille++;
        manche++;
        rates = [];
        file = [...vivants];
        diffuser({ type: "bilan", elimines, vivants, rejouer, taille, a });
        HORLOGE.a(a + BILAN, suivant);
      }
      function classer() {
        const valeur = id => sortie[id] ?? Infinity;
        return joueurs.map(j => j.id)
          .sort((x, y) => valeur(x) === valeur(y) ? 0 : valeur(y) > valeur(x) ? 1 : -1)
          .map((id, _, liste) => ({ id, record: record[id] || 0, rang: 1 + liste.filter(x => valeur(x) > valeur(id)).length }));
      }

      let derniere = null;                  // étape en cours, redonnée à un téléphone qui revient
      vider();
      $("qui").innerHTML = $("phase").textContent = "";
      return {
        sorti,
        reprise: () => derniere ? [derniere] : [],
        demarrer() {
          if (!hote) return;
          file = [...vivants];
          suivant();
        },
        recevoir(m) {
          if (["passage", "verdict", "bilan", "fin"].includes(m.type)) derniere = m;
          if (m.type === "passage") montrerPassage(m);
          else if (m.type === "touche") { if (hote) toucher(m); }
          else if (m.type === "verdict") montrerVerdict(m);
          else if (m.type === "bilan") montrerBilan(m);
          else if (m.type === "fin") montrerFin(m);
        }
      };
    }
  };
})();
