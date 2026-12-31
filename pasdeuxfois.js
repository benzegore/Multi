// Pas deux fois ! : à son tour, chacun pioche une carte ou s'arrête. Un numéro déjà reçu fait tout perdre pour la manche.
// La partie se joue chez l'hôte (partie, une fonction génératrice sans affichage) ; chaque étape envoyée
// contient toute la table, donc un téléphone qui a perdu un message se remet à jour à l'étape suivante.
(() => {
  const DECIDER = 25000;                      // sans réponse : le joueur s'arrête, ou la cible est tirée au sort
  const ABSENT = 1200;                        // joueur déconnecté : même chose, presque tout de suite
  const BILAN = n => n > 8 ? 11000 : 8000;
  const MUETTES = 2;                          // manches de suite sans aucune réponse : plus personne ne joue
  // temps de lecture d'une carte avant la suite ; les plus fréquentes passent vite
  const PAUSES = { pioche: 700, arrete: 500, bonus: 1000, joker: 1300, special: 1300, offert: 1500, perdu: 1500,
                   sauve: 2000, saute: 1800, sort: 1500, trois: 1300, differe: 1100, sept: 2200, vide: 2000 };
  const COULEUR = ["#5c6470","#a03ac0","#1597e5","#00a86b","#ff8c00","#e3202b","#7b2ff7","#00a0ac","#d81b7a","#6b7a1a","#8a4b1c","#1a56c4","#b3000c"];
  const SPECIALES = { stop: "Sortie", trois: "Triplette", joker: "Joker" };

  // 94 cartes : douze 12, onze 11… un seul 1, un 0 ; six bonus ; trois de chaque spéciale
  const PAQUET = [0, ...Array.from({ length: 12 }, (_, i) => Array(i + 1).fill(i + 1)).flat(),
    "x2", "+2", "+4", "+6", "+8", "+10", ...["stop", "trois", "joker"].flatMap(c => [c, c, c])];

  const numeros = main => main.filter(c => typeof c === "number");
  // ×2 ne double que les numéros ; 7 numéros différents : 15 points de plus
  function valeur(main) {
    const n = numeros(main), total = n.reduce((a, b) => a + b, 0) * (main.includes("x2") ? 2 : 1);
    return main.reduce((a, c) => typeof c === "string" && c[0] === "+" ? a + Number(c) : a, total) + (n.length === 7 ? 15 : 0);
  }

  // Donne des étapes { type, … } ; une question q reçoit sa réponse par next(reponse) :
  // « encore » ou « stop » à son tour (q.genre "tour"), l'identifiant d'un joueur pour une carte à donner ("cible").
  function* partie({ ids, objectif, melanger, premier }) {
    const totaux = Object.fromEntries(ids.map(id => [id, 0]));
    let pioche = melanger(PAQUET), defausse = [], donneur = premier, attente = null, manche = 0;
    let mains, etats, posees, finie;

    const actifs = () => ids.filter(id => etats[id] === "joue");
    const table = () => ({ n: manche, mains: Object.fromEntries(ids.map(id => [id, [...mains[id]]])), etats: { ...etats },
      totaux: { ...totaux }, reste: pioche.length });
    // un évènement attend l'étape suivante : s'il est suivi d'une question, les deux partent dans le même message
    function* montrer(evt) { yield* vider(); attente = { type: "table", evt, ...table() }; }
    function* vider() { const e = attente; attente = null; if (e) yield e; }
    function* demander(q) { const e = attente || { type: "table", ...table() }; attente = null; return yield { ...e, q }; }

    function tirer() {
      // les cartes devant les joueurs, même éliminés, ne sont pas remélangées
      if (!pioche.length) { pioche = melanger(defausse); defausse = []; }
      return pioche.pop();
    }
    // differees : spéciales sorties pendant une Triplette, appliquées après
    function* recevoir(id, c, differees) {
      const main = mains[id];
      if (typeof c === "number") {
        if (main.includes(c)) {
          if (main.includes("joker")) {
            main.splice(main.indexOf("joker"), 1);
            defausse.push(c, "joker");
            return yield* montrer({ t: "sauve", id, c });
          }
          main.push(c);
          etats[id] = "saute";
          return yield* montrer({ t: "saute", id, c });
        }
        main.push(c);
        finie = numeros(main).length === 7;
        return yield* montrer({ t: finie ? "sept" : "pioche", id, c });
      }
      if (!(c in SPECIALES)) { main.push(c); return yield* montrer({ t: "bonus", id, c }); }
      if (differees) { differees.push(c); return yield* montrer({ t: "differe", id, c }); }
      yield* appliquer(id, c);
    }
    function* choisir(id, c, cibles) {
      yield* montrer({ t: "special", id, c });
      if (cibles.length === 1) return cibles[0];
      return yield* demander({ genre: "cible", id, c, cibles });
    }
    function* appliquer(id, c) {
      if (c === "joker") {
        if (etats[id] === "joue" && !mains[id].includes(c)) { mains[id].push(c); return yield* montrer({ t: "joker", id, c }); }
        const cibles = actifs().filter(x => x !== id && !mains[x].includes(c));
        if (!cibles.length) { defausse.push(c); return yield* montrer({ t: "perdu", id, c }); }
        const a = yield* choisir(id, c, cibles);
        mains[a].push(c);
        return yield* montrer({ t: "offert", id, a, c });
      }
      posees.push(c);
      if (!actifs().length) return yield* montrer({ t: "perdu", id, c });
      const a = yield* choisir(id, c, actifs());
      if (c === "stop") { etats[a] = "stop"; return yield* montrer({ t: "sort", id, a, c }); }
      yield* montrer({ t: "trois", id, a, c });
      const differees = [];
      for (let i = 0; i < 3 && !finie && etats[a] === "joue"; i++) {
        const x = tirer();
        if (x === undefined) { finie = true; yield* montrer({ t: "vide" }); break; }
        yield* recevoir(a, x, differees);
      }
      for (const x of differees) if (finie) posees.push(x); else yield* appliquer(a, x);
    }

    for (;;) {
      manche++;
      finie = false;
      posees = [];
      mains = Object.fromEntries(ids.map(id => [id, []]));
      etats = Object.fromEntries(ids.map(id => [id, "joue"]));
      // le joueur après le donneur commence, le donneur joue en dernier
      const ordre = ids.map((_, i) => ids[(donneur + 1 + i) % ids.length]);
      while (!finie && actifs().length) for (const id of ordre) {
        if (finie) break;
        if (etats[id] !== "joue") continue;
        if ((yield* demander({ genre: "tour", id })) === "stop") {
          etats[id] = "stop";
          yield* montrer({ t: "arrete", id });
          continue;
        }
        const c = tirer();
        if (c === undefined) { finie = true; yield* montrer({ t: "vide" }); } else yield* recevoir(id, c);
      }
      yield* vider();
      const gains = Object.fromEntries(ids.map(id => [id, etats[id] === "saute" ? 0 : valeur(mains[id])]));
      for (const id of ids) totaux[id] += gains[id];
      const haut = Math.max(...Object.values(totaux)), tete = ids.filter(id => totaux[id] === haut);
      const gagnee = haut >= objectif && tete.length === 1;
      yield { type: "bilan", ...table(), gains, gagnee, egalite: haut >= objectif && !gagnee };
      if (gagnee) return totaux;
      defausse.push(...posees, ...ids.flatMap(id => mains[id]));
      donneur = (donneur + 1) % ids.length;
    }
  }

  // ---- dessins ----
  const PICTOS = {
    stop: '<path d="M4 3h9v4h-3v10h3v4H4z"/><path d="m14 7 7 5-7 5v-3.500H9v-3h5z"/>',
    trois: '<rect x="1.500" y="6" width="8" height="12" rx="1.500" transform="rotate(-14 5.500 12)"/><rect x="14.500" y="6" width="8" height="12" rx="1.500" transform="rotate(14 18.500 12)"/><rect x="7.500" y="4" width="9" height="14" rx="1.500" stroke="#111" stroke-width="1.500"/>',
    joker: '<path d="M12 21.500C5 17.500 3 13 3 5.500 7 5.500 10 4.500 12 2.500c2 2 5 3 9 3 0 7.500-2 12-9 16z"/>'
  };
  const ACCENT = { stop: "#e3202b", trois: "#ff8c00", joker: "#00a86b" };
  const nomCarte = c => typeof c === "number" ? "un " + c : c === "x2" ? "×2" : c in SPECIALES ? SPECIALES[c] : c;
  const carte = (c, classe = "") => c in SPECIALES
    ? `<div class="carte-jeu speciale ${classe}" style="--k:${ACCENT[c]}"><svg viewBox="0 0 24 24" width="24" height="24" fill="#fff">${PICTOS[c]}</svg><small>${SPECIALES[c]}</small></div>`
    : `<div class="carte-jeu ${typeof c === "number" ? "" : "prime "}${classe}" style="--k:${typeof c === "number" ? COULEUR[c] : "#ffd60a"}"><b>${c === "x2" ? "×2" : c}</b></div>`;

  GAMES.pasdeuxfois = {
    name: "Pas deux fois !",
    plateau: true,
    min: 2,
    reglages: { points: 200 },
    consigne: "Garde ton téléphone en main. Pioche des cartes, mais jamais deux fois le même numéro !",
    regles: ({ points }) => ({
      geste: "choisir",
      faire: ["À ton tour, touche : piocher une carte, ou t'arrêter et garder tes points."],
      savoir: [["Attention", "Un numéro déjà reçu te fait perdre la manche ! Il y a douze 12, onze 11… un seul 1."],
        ["Cartes", "Sortie arrête un joueur, Triplette lui donne 3 cartes, Joker évite un doublon."],
        ["Points", `7 numéros différents : +15 et fin de la manche. La partie se joue en ${points || 200} points.`]]
    }),
    PAQUET, valeur, partie,
    creer(api) {
      const s = SOCLE(api), dense = s.ids.length > 8;

      // ---- arbitrage, chez l'hôte ----
      let jeu, question = null, numero = 0, limite, reponses = 0, muettes = 0;
      const suite = reponse => {
        clearTimeout(limite);
        question = null;
        const e = jeu.next(reponse).value;
        if (e.type === "bilan") {
          muettes = reponses ? 0 : muettes + 1;
          reponses = 0;
          if (muettes === MUETTES || (s.ids.length > 1 && s.presents().length < 2)) return void s.dire({ type: "arret" });
          const h = s.dire(e, BILAN(s.ids.length));
          limite = s.arbitre(h, () => e.gagnee ? s.dire({ type: "fin", totaux: e.totaux }) : suite());
          return;
        }
        const pause = e.evt ? PAUSES[e.evt.t] : 0;
        if (!e.q) return void (limite = s.arbitre(s.dire({ ...e, pause }, pause), () => suite()));
        question = { ...e.q, k: ++numero };
        const h = s.dire({ ...e, q: question, pause, duree: DECIDER }, pause + DECIDER);
        const la = s.presents().includes(question.id);
        limite = s.arbitre(la ? h + 600 : h - DECIDER + ABSENT, () => suite(e.q.genre === "tour" ? "stop" : s.auHasard(e.q.cibles)));
      };

      // ---- affichage ----
      const toi = id => id === s.moi;
      const phrase = (id, tu, il) => toi(id) ? "Tu " + tu : `${s.nom(id)} ${il}`;
      const a = id => toi(id) ? "toi" : s.nom(id);
      const TEXTES = {
        pioche: e => phrase(e.id, "reçois ", "reçoit ") + nomCarte(e.c),
        bonus: e => phrase(e.id, "gagnes un bonus ", "gagne un bonus ") + nomCarte(e.c),
        arrete: e => phrase(e.id, "t'arrêtes", "s'arrête"),
        saute: e => phrase(e.id, "avais déjà un ", "avait déjà un ") + e.c + " : manche perdue !",
        sauve: e => `Encore un ${e.c} ! Le Joker ${toi(e.id) ? "te sauve" : "sauve " + s.nom(e.id)}`,
        sept: e => phrase(e.id, "as", "a") + " 7 numéros différents !",
        joker: e => phrase(e.id, "gardes un Joker", "garde un Joker"),
        special: e => phrase(e.id, "reçois la carte ", "reçoit la carte ") + nomCarte(e.c),
        offert: e => phrase(e.id, "donnes", "donne") + ` un Joker à ${a(e.a)}`,
        sort: e => phrase(e.a, "sors de la manche, points gardés", "sort de la manche, points gardés"),
        trois: e => phrase(e.a, "dois recevoir 3 cartes", "doit recevoir 3 cartes"),
        differe: e => `${nomCarte(e.c)} : après les 3 cartes`,
        perdu: e => `${nomCarte(e.c)} : personne à qui la donner`,
        vide: () => "Plus aucune carte !"
      };
      const SON = { pioche: [523], bonus: [660, 880], arrete: [392], saute: [220, 165, 110], sauve: [330, 523, 784], sept: [523, 659, 784, 1046],
        joker: [587, 784], special: [494, 622], offert: [587, 784], sort: [392, 294], trois: [440, 440, 440], differe: [494], perdu: [294], vide: [294] };

      const siege = (id, m, q) => {
        const main = m.mains[id], n = numeros(main).length, e = m.etats[id];
        const etat = e === "stop" ? "Arrêt" : e === "saute" ? "Perdu" : `${n} / 7`;
        return `<button data-id="${id}" disabled class="siege ${e}${toi(id) ? " toi" : ""}${(q ? q.id : m.evt?.id) === id ? " actif" : ""}" style="--c:${s.teinte(id)}">` +
          `${s.badge(id)}<span>${s.nom(id)}</span><b>${e === "saute" ? 0 : valeur(main)}</b><i>${etat}${main.includes("joker") ? " +J" : ""}</i></button>`;
      };
      function table(m) {
        const q = m.q, evt = m.evt, main = m.mains[s.moi], etat = m.etats[s.moi];
        const nums = numeros(main).sort((x, y) => x - y), autres = main.filter(c => typeof c !== "number");
        const double = etat === "saute" ? nums.findIndex((c, i) => nums.indexOf(c) !== i) : -1;
        s.afficher("doublon" + (dense ? " serre" : ""),
          `<div class="barre"><p>Manche ${m.n}</p><p>Total <b>${m.totaux[s.moi]}</b> / ${api.points}</p><b class="chiffre"></b></div>` +
          `<div class="sieges">${s.ids.map(id => siege(id, m, q)).join("")}</div>` +
          `<div class="tapis"><div class="tirage-carte">${evt && evt.c !== undefined ? carte(evt.c, "neuve" + (evt.t === "saute" ? " fatale" : "")) : `<div class="carte-jeu dos"><b>${m.reste}</b></div>`}</div><p class="annonce-carte"></p></div>` +
          `<div class="mamain ${etat}"><p>${etat === "saute" ? "Manche perdue" : `Ta main : <b>${valeur(main)}</b>`}</p><div>${nums.map((c, i) => carte(c, i === double ? "fatale" : "")).join("")}` +
          `${Array(Math.max(0, 7 - nums.length)).fill('<div class="carte-jeu trou"></div>').join("")}</div>${autres.length ? `<div>${autres.map(c => carte(c, "petite")).join("")}</div>` : ""}</div>` +
          '<div class="choix-carte"></div>');
        const texte = s.zone.querySelector(".annonce-carte"), bas = s.zone.querySelector(".choix-carte");
        if (evt) { texte.innerHTML = TEXTES[evt.t](evt); SONS.jouer(...SON[evt.t]); if (evt.t === "saute" && toi(evt.id)) navigator.vibrate?.(250); }
        else texte.textContent = "C'est parti !";
        const attendre = () => {
          if (!q || !toi(q.id)) return;
          navigator.vibrate?.(60);
          s.rebours(s.zone.querySelector(".chiffre"), m.a + m.pause + m.duree);
          let fait = false;
          const repondre = (x, zone, c) => {
            if (fait) return;
            fait = true;
            DESSINS.scintiller(zone, c);
            SONS.jouer(660);
            s.zone.querySelectorAll("button").forEach(b => { b.disabled = true; });
            zone.classList.add("choisi");
            s.repondre({ type: "carte", k: q.k, x });
          };
          if (q.genre === "tour") {
            bas.innerHTML = '<button class="btn sec">Je m\'arrête</button><button class="btn prim">Encore !</button>';
            const [stop, encore] = bas.children;
            stop.onclick = () => repondre("stop", stop, s.couleur(s.moi));
            encore.onclick = () => repondre("encore", encore, s.couleur(s.moi));
          } else {
            const faire = { stop: "Qui dois-tu faire sortir ?", trois: "À qui donner 3 cartes ?", joker: "À qui donner le Joker ?" };
            bas.innerHTML = `<p class="consigne-carte">${faire[q.c]}<br>Touche un joueur en haut.</p>`;
            s.zone.querySelectorAll(".siege").forEach(b => {
              if (!q.cibles.includes(b.dataset.id)) return;
              b.disabled = false;
              b.classList.add("ciblable");
              b.onclick = () => repondre(b.dataset.id, b, s.couleur(b.dataset.id));
            });
          }
        };
        if (q && !toi(q.id)) bas.innerHTML = `<p class="consigne-carte">${q.genre === "tour" ? `C'est à ${s.nom(q.id)} de jouer` : `${s.nom(q.id)} choisit un joueur`}</p>`;
        if (q) s.plan(m.a + m.pause, attendre);
      }

      const jeuSocle = s.jeu({
        lancer() {
          jeu = partie({ ids: s.ids, objectif: api.points, melanger: s.melanger, premier: Math.floor(Math.random() * s.ids.length) });
          suite();
        },
        etapes: {
          table,
          bilan(m) {
            const rangs = s.parPoints(m.totaux)[1];
            s.afficher("liste", `<h2>${m.gagnee ? "Dernière manche !" : `Fin de la manche ${m.n}`}</h2>` +
              (m.egalite ? '<p class="enjeu">Égalité en tête : encore une manche !</p>' : "") +
              s.tableau(rangs.map(({ id, pts }) => ({ id, total: pts, gain: m.etats[id] === "saute" ? "0" : "+" + m.gains[id], classe: m.etats[id] === "saute" ? "sorti" : "",
                info: m.etats[id] === "saute" ? "manche perdue" : numeros(m.mains[id]).length === 7 ? "7 numéros !" : (n => n + (n > 1 ? " numéros" : " numéro"))(numeros(m.mains[id]).length) }))));
            SONS.jouer(523, 659, 784);
          },
          fin(m) { s.fin(...s.parPoints(m.totaux, "pts")); }
        },
        autres(m) {
          if (m.type !== "carte" || !s.hote || !question || m.k !== question.k || m.id !== question.id) return;
          if (question.genre === "tour" ? !["stop", "encore"].includes(m.x) : !question.cibles.includes(m.x)) return;
          reponses++;
          suite(m.x);
        }
      });
      return jeuSocle;
    }
  };
})();
