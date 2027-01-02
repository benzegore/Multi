// Le Coffre-fort : tous ensemble, téléphones posés sur la table. Chaque écran montre deux touches numérotées
// et un morceau du code (« 2e : 47 »). Il faut toucher les numéros dans l'ordre avant l'alarme. L'hôte arbitre.
(() => {
  const AVANCE = 500;               // une étape est annoncée un peu avant, pour absorber le retard réseau
  const REACTION = 120;             // même chose pour une touche, plus court pour rester vif
  const COFFRES = 5;
  const ANNONCE = 3200;             // « Coffre 2 sur 5 »
  const OUVERT = 2200;              // « Ouvert ! »
  const BASE = 8000;                // temps pour un coffre : BASE…
  const PAR_NUMERO = [3500, 2300];  // …plus ce temps par numéro, au premier puis au dernier coffre
  const PENALITE = 5000;            // temps perdu par erreur
  const TRI = 400;                  // une touche fausse attend un peu : la bonne, faite avant, peut arriver après
  const REPIT = 1200;               // une seule erreur comptée par REPIT ms, si plusieurs doigts se trompent ensemble
  const REBOND = 500;               // deux contacts rapprochés sur la même touche comptent pour un
  const ABSENT = 3000;              // téléphone disparu : on redistribue le code
  const $ = id => document.getElementById(id);
  const ieme = n => n === 1 ? "1er" : n + "e";
  // plus de 8 téléphones : le code est déjà long, seul le temps diminue
  const longueur = (n, rang) => n > 8 ? n : Math.max(3, n) + rang - 1;
  const duree = (l, rang) => BASE + l * (PAR_NUMERO[0] + (PAR_NUMERO[1] - PAR_NUMERO[0]) * (rang - 1) / (COFFRES - 1));
  const melanger = l => {
    for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; }
    return l;
  };
  const COFFRE = ouvert => `<svg viewBox="0 0 100 100"><g stroke="#111" stroke-width="4" stroke-linejoin="round"><path fill="#111" d="M16 88h14v8H16zM70 88h14v8H70z"/><rect x="6" y="8" width="88" height="82" rx="7" fill="#7d8a99"/>` +
    (ouvert ? `<rect x="17" y="19" width="66" height="60" fill="#2a2f36"/><path fill="#ffd60a" d="M24 79v-9h14v9zM31 70v-9h14v9zM40 79v-9h14v9zM56 79l5-15h12l5 15z"/><path fill="#aeb9c5" d="M83 19 97 28v60L83 79z"/>`
      : `<rect x="17" y="19" width="66" height="60" fill="#aeb9c5"/><circle cx="50" cy="49" r="19" fill="#ffd60a"/><path fill="none" stroke-linecap="round" d="M50 34v30M35 49h30"/><circle cx="50" cy="49" r="6" fill="#e3202b"/>`) + `</g></svg>`;

  GAMES.coffre = {
    name: "Le Coffre-fort",
    consigne: "Tous ensemble : trouvez les numéros et touchez-les dans l'ordre.",
    partage: true,
    regles: {
      geste: "choisir",
      faire: ["Lisez à voix haute les morceaux de code, par exemple « 2e : 47 ».", "Touchez les numéros dans l'ordre : le 1er, puis le 2e…"],
      savoir: [["Ensemble", "Vous jouez tous dans la même équipe."],
        ["Erreur", `Elle fait perdre ${PENALITE / 1000} secondes.`],
        ["Fin", `Ouvrez ${COFFRES} coffres avant l'alarme !`]]
    },
    creer({ hote, moi, joueurs, diffuser, ecran, presents }) {
      const cases = [...document.querySelectorAll(".moitie")];
      let minuteurs = [], garde, vu = 0, applique = 0, courant = null, ouvert = false, terme = 0, dernier = [0, 0];
      const plan = (h, f) => minuteurs.push(HORLOGE.a(h, f));
      const annoncer = m => { for (const d of [0, 200, 500]) setTimeout(diffuser, d, m); };

      // ---- affichage ----
      function vider() {
        minuteurs.forEach(clearTimeout);
        minuteurs = [];
        ouvert = false;
        $("annonce").hidden = true;
        $("annonce").className = "";
        $("qui").innerHTML = $("phase").textContent = $("temps").textContent = "";
        $("temps").classList.remove("perdu");
        cases.forEach(el => { el.className = "moitie"; el.innerHTML = ""; });
      }
      function plein(html) {
        $("annonce").innerHTML = html;
        $("annonce").hidden = false;
      }
      // l'hôte a quitté ou perdu la connexion : ne pas laisser les autres bloqués
      function surveiller(h) {
        clearTimeout(garde);
        garde = HORLOGE.a(h + 8000, () => window.hoteMuet(() => {
          vider();
          plein(`<h2>Connexion perdue</h2><p>L'hôte ne répond plus.</p><button class="btn prim">Retour à la salle</button>`);
          $("annonce").querySelector("button").onclick = () => { vider(); window.retourSalle(); };
        }, () => { if (!$("jeu").hidden) surveiller(HORLOGE.heure()); }));
      }
      function chrono() {
        clearTimeout(chrono.suite);
        const reste = Math.max(0, Math.ceil((terme - HORLOGE.heure()) / 1000 - .02));
        $("temps").textContent = reste;
        if (!reste) { ouvert = false; return; }
        minuteurs.push(chrono.suite = HORLOGE.a(terme - (reste - 1) * 1000, chrono));
      }
      function avancement(pas) {
        $("phase").textContent = pas < courant.code.length ? `${ieme(pas + 1)} numéro ?` : "";
        $("qui").querySelectorAll("span").forEach(e => e.classList.toggle("fait", Number(e.dataset.rang) < pas));
      }

      cases.forEach((el, i) => {
        el.onpointerdown = e => {
          e.preventDefault();
          const h = HORLOGE.heure();
          if (!ouvert || h - dernier[i] < REBOND) return;
          dernier[i] = h;
          navigator.vibrate?.(40);
          SONS.jouer(660);
          diffuser({ type: "coffre-touche", n: courant.n, tel: moi, i, h });
        };
      });

      function montrerCoffre(m) {
        vider();
        courant = m;
        terme = m.terme;
        const mien = m.zones[moi];
        plein(COFFRE(false) + `<h2>Coffre ${m.rang} sur ${COFFRES}</h2><p>${m.code.length} numéros, ${Math.round((m.terme - m.s) / 1000)} secondes</p>` +
          (m.redonne ? "<p>Un téléphone est parti : nouveau code.</p>" : ""));
        plan(m.s, () => {
          $("annonce").hidden = true;
          if (mien) cases.forEach((el, i) => { el.innerHTML = `<b class="numero">${mien[i]}</b>`; });
          $("qui").innerHTML = m.code.map((z, k) => m.indices[k] === moi ? `<span data-rang="${k}">${ieme(k + 1)} : <b>${m.zones[z.tel][z.i]}</b></span>` : "").join("");
          avancement(m.pas || 0);              // pas : téléphone revenu alors que le code est commencé
          ouvert = true;
          chrono();
        });
      }
      function montrerPas(m) {
        if (!courant || m.n !== courant.n || !ouvert) return;
        if (m.tel === moi && !m.faute) DESSINS.scintiller(cases[m.i], "#00a86b");
        if (m.k < applique) return;
        applique = m.k;
        if (m.faute) {
          $("temps").classList.remove("perdu");
          void $("temps").offsetWidth;            // relance l'animation
          $("temps").classList.add("perdu");
          SONS.jouer(220, 165);
        }
        terme = m.terme;
        avancement(m.pas);
        chrono();
      }
      function montrerOuvert(m) {
        vider();
        plein(COFFRE(true) + `<h2>Ouvert !</h2><p>${m.rang < COFFRES ? "Le suivant est plus dur…" : "C'était le dernier !"}</p>`);
        SONS.jouer(523, 659, 784);
      }
      function montrerFin(m) {
        clearTimeout(garde);
        vider();
        const gagne = m.ouverts === COFFRES;
        $("verdict").textContent = gagne ? "Tous les coffres sont ouverts !" : "L'alarme a sonné !";
        const ligne = (r, c, image, nom, pts, petit) => `<li class="r${r}" style="--c:${c};--r:${r - 1}">${image ? `<span class="perso">${image}</span>` : ""}` +
          `<span class="nom">${nom}</span><b class="pts">${pts}<small>${petit}</small></b></li>`;
        $("classement").innerHTML = ligne(1, gagne ? "#7bd36b" : "#6cc8ff", COFFRE(gagne), "Coffres ouverts", m.ouverts, `sur ${COFFRES}`) +
          ligne(2, "#ffb3a0", "", "Numéros trouvés", m.trouves, "au total") +
          ligne(3, "#ff8c00", "", "Erreurs", m.erreurs, m.erreurs ? `−${m.erreurs * PENALITE / 1000} s` : "bravo");
        ecran("fin", gagne);
        if (gagne) SONS.jouer(523, 659, 784, 1046); else SONS.jouer(440, 330, 440, 330);
      }
      const montrer = { coffre: montrerCoffre, "coffre-ouvert": montrerOuvert, "coffre-fin": montrerFin };

      // ---- arbitrage, chez l'hôte seulement ----
      let etape = 0, numero = 0, rang = 0, jeu = null, trouves = 0, erreurs = 0, ronde, derniere = null;

      function telephones() {
        const la = presents(), tels = joueurs.map(j => j.id).filter(id => la.includes(id));
        return tels.length ? tels : joueurs.map(j => j.id);   // coupure de l'hôte : liste des présents inconnue
      }
      function preparer(redonne) {
        const tels = telephones(), l = longueur(tels.length, rang);
        const nombres = melanger(Array.from({ length: 99 }, (_, k) => k + 1).filter(k => /[23457]/.test(k)));   // 6, 9, 68… se lisent autrement à l'envers, de l'autre côté de la table
        const zones = Object.fromEntries(tels.map(id => [id, [nombres.pop(), nombres.pop()]]));
        const toutes = tels.flatMap(tel => [{ tel, i: 0 }, { tel, i: 1 }]), code = [];
        let sac = [];
        while (code.length < l) {                 // une touche ne revient qu'une fois toutes les autres passées…
          if (!sac.length) {
            sac = melanger([...toutes]);
            const d = code.at(-1), p = sac.at(-1);  // …et jamais deux fois de suite
            if (d && d.tel === p.tel && d.i === p.i) sac.reverse();
          }
          code.push(sac.pop());
        }
        // chaque écran reçoit un morceau du code avant qu'un écran en reçoive un deuxième
        let main = [];
        const indices = code.map(() => { if (!main.length) main = melanger([...tels]); return main.pop(); });
        const a = HORLOGE.heure() + AVANCE, s = a + ANNONCE;
        jeu = { n: ++numero, code, pas: 0, terme: s + duree(l, rang), attente: [], faute: 0, valide: null, absents: {}, tels };
        annoncer({ type: "coffre", k: ++etape, n: numero, rang, code, indices, zones, redonne, a, s, terme: jeu.terme });
        programmerAlarme();
      }
      function programmerAlarme() {
        clearTimeout(jeu.alarme);
        const n = jeu.n;
        // les dernières touches faites à temps peuvent encore arriver
        jeu.alarme = HORLOGE.a(jeu.terme + TRI, () => { if (jeu?.n === n) terminer(); });
      }
      function dire(plus) {
        const m = { type: "coffre-pas", k: ++etape, n: jeu.n, pas: jeu.pas, terme: jeu.terme, a: HORLOGE.heure() + REACTION, ...plus };
        diffuser(m);
        clearTimeout(dire.renvoi);                // un pas plus récent contient déjà celui-ci
        dire.renvoi = setTimeout(diffuser, 800, m);
      }
      function noter(m) {
        if (!jeu || m.n !== jeu.n || m.h > jeu.terme + 100) return;
        const v = jeu.valide;
        if (v && v.tel === m.tel && v.i === m.i && m.h - v.h < REBOND * 2) return;   // plusieurs doigts sur la bonne touche
        jeu.attente.push(m);
        if (examiner()) return;
        const n = jeu.n;
        setTimeout(() => {
          if (jeu?.n !== n || !jeu.attente.includes(m)) return;
          jeu.attente = jeu.attente.filter(x => x !== m);
          if (m.h - jeu.faute < REPIT) return;
          jeu.faute = m.h;
          erreurs++;
          jeu.terme -= PENALITE;
          programmerAlarme();
          dire({ faute: true, tel: m.tel, i: m.i });
        }, TRI);
      }
      // valide les touches en attente qui suivent le code ; renvoie true si le coffre s'ouvre
      function examiner() {
        for (;;) {
          const z = jeu.code[jeu.pas], t = jeu.attente.find(x => x.tel === z.tel && x.i === z.i);
          if (!t) return false;
          jeu.attente = jeu.attente.filter(x => x !== t && !(x.tel === t.tel && x.i === t.i && Math.abs(x.h - t.h) < REBOND * 2));
          jeu.valide = t;
          jeu.pas++;
          trouves++;
          dire({ tel: t.tel, i: t.i });
          if (jeu.pas < jeu.code.length) continue;
          clearTimeout(jeu.alarme);
          jeu = null;
          const a = HORLOGE.heure() + AVANCE;
          annoncer({ type: "coffre-ouvert", k: ++etape, rang, a, terme: a + OUVERT });
          HORLOGE.a(a + OUVERT, () => { if (rang === COFFRES) terminer(true); else { rang++; preparer(); } });
          return true;
        }
      }
      function terminer(gagne) {
        clearInterval(ronde);
        if (jeu) clearTimeout(jeu.alarme);
        jeu = null;
        const a = HORLOGE.heure() + AVANCE;
        annoncer({ type: "coffre-fin", k: ++etape, ouverts: gagne ? COFFRES : rang - 1, trouves, erreurs, a, terme: a });
      }
      // un téléphone parti emporte ses touches : sans nouveau code, le coffre serait impossible à ouvrir
      function verifier() {
        if (!jeu) return;
        const la = presents(), t = HORLOGE.heure();
        if (!la.length) return;
        for (const id of jeu.tels) {
          if (la.includes(id)) { delete jeu.absents[id]; continue; }
          jeu.absents[id] ??= t;
          if (t - jeu.absents[id] < ABSENT) continue;
          clearTimeout(jeu.alarme);
          return preparer(true);
        }
      }

      vider();
      return {
        reprise: () => !derniere ? [] : derniere.type !== "coffre" || !jeu || jeu.n !== derniere.n ? [derniere]
          : [{ ...derniere, pas: jeu.pas, terme: jeu.terme }, { type: "coffre-pas", k: etape, n: jeu.n, pas: jeu.pas, terme: jeu.terme, a: HORLOGE.heure() }],
        demarrer(_, debut) {
          surveiller(debut);
          if (!hote) return;
          rang = 1;
          preparer();
          ronde = setInterval(verifier, 1000);
        },
        recevoir(m) {
          if (m.type === "coffre-touche") { if (hote) noter(m); return; }
          if (m.type === "coffre-pas") {
            if (m.k <= vu) return;
            vu = m.k;
            HORLOGE.a(m.a, () => montrerPas(m));
            return;
          }
          if (!montrer[m.type] || m.k <= vu) return;
          vu = m.k;
          derniere = m;
          surveiller(m.terme);
          HORLOGE.a(m.a, () => montrer[m.type](m));
        }
      };
    }
  };
})();
