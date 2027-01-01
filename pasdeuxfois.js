// Pas deux fois ! : à son tour, chacun pioche une carte ou s'arrête. Un numéro déjà reçu fait tout perdre pour la manche.
// La partie se joue chez l'hôte (partie, une fonction génératrice sans affichage) ; chaque étape envoyée
// contient toute la table, donc un téléphone qui a perdu un message se remet à jour à l'étape suivante.
(() => {
  const DECIDER = 25000;                      // sans réponse : le joueur s'arrête, ou la cible est tirée au sort
  const ABSENT = 1200;                        // joueur déconnecté : même chose, presque tout de suite
  const BILAN = 8000;
  const MUETTES = 2;                          // manches de suite sans aucune réponse : plus personne ne joue
  // temps de lecture d'une carte avant la suite ; les plus fréquentes passent vite
  const PAUSES = { pioche: 700, arrete: 500, bonus: 1000, joker: 1300, special: 1300, offert: 1500, perdu: 1500,
                   sauve: 2000, saute: 1800, sort: 1500, trois: 1300, differe: 1100, sept: 2200, vide: 2000 };
  const COULEUR = ["#6b7280","#b5179e","#0077c8","#00915a","#f3722c","#d62828","#6a35d9","#00939c","#e0447c","#5f7a12","#8a4b1c","#2446b8","#a4133c"];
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
    const detail = [];                        // gains de chaque manche finie, dans l'ordre de ids ; null : manche perdue
    let mains, etats, posees, finie;

    const actifs = () => ids.filter(id => etats[id] === "joue");
    const table = () => ({ n: manche, mains: Object.fromEntries(ids.map(id => [id, [...mains[id]]])), etats: { ...etats },
      totaux: { ...totaux }, detail: [...detail], reste: pioche.length });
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
      detail.push(ids.map(id => etats[id] === "saute" ? null : gains[id]));
      const haut = Math.max(...Object.values(totaux)), tete = ids.filter(id => totaux[id] === haut);
      const gagnee = haut >= objectif && tete.length === 1;
      yield { type: "bilan", ...table(), gains, gagnee, egalite: haut >= objectif && !gagnee };
      if (gagnee) return totaux;
      defausse.push(...posees, ...ids.flatMap(id => mains[id]));
      donneur = (donneur + 1) % ids.length;
    }
  }

  // ---- dessins : cartes rétro, cadre orné et fond crème ; dessinées dans une case de 100 × 140 ----
  // Sous 56 px de large, style.css échange les parties .grande et .menue : gros chiffre, sans le mot.
  const ENCRE = "#231942", CREME = "#fff3d0";
  const LETTRES = ["zéro","un","deux","trois","quatre","cinq","six","sept","huit","neuf","dix","onze","douze"];
  const PICTOS = {   // dans une case de 24 × 24
    stop: '<path d="M4 2.500h10v5h-3v9h3v5H4z"/><path d="m14.500 6.500 7 5.500-7 5.500v-3.700H9v-3.600h5.500z"/>',
    trois: '<rect x="1.800" y="6" width="8" height="12" rx="1.500" transform="rotate(-14 5.800 12)"/><rect x="14.200" y="6" width="8" height="12" rx="1.500" transform="rotate(14 18.200 12)"/><rect x="7.500" y="4" width="9" height="14" rx="1.500"/>',
    joker: '<path d="M12 1.800c2.500 2 5.500 3 9 3 0 8-2.500 13.500-9 17.200-6.500-3.700-9-9.200-9-17.200 3.500 0 6.500-1 9-3z"/>'
  };
  const FOND = { stop: ["#e3202b", "#ffd60a"], trois: ["#6a35d9", "#7ff0e0"], joker: ["#008a5c", "#ffd98a"] };   // fond, accent
  // éventail de rayons autour de (x, y), entre les angles a et b (degrés)
  const eventail = (x, y, r, a, b, n, k) => {
    const pt = (d, g) => `${(x + d * Math.cos(g * Math.PI / 180)).toFixed(1)} ${(y + d * Math.sin(g * Math.PI / 180)).toFixed(1)}`, pas = (b - a) / n;
    return `<path d="M${pt(r, a)}A${r} ${r} 0 0 1 ${pt(r, b)}L${x} ${y}z" fill="${k}" stroke="${ENCRE}" stroke-width="2"/>` +
      `<path d="${Array.from({ length: n - 1 }, (_, i) => `M${pt(r * .45, a + pas * (i + 1))}L${pt(r, a + pas * (i + 1))}`).join("")}" stroke="${ENCRE}" stroke-width="1.600"/>` +
      `<path d="M${pt(r * .45, a)}A${r * .45} ${r * .45} 0 0 1 ${pt(r * .45, b)}L${x} ${y}z" fill="${CREME}" stroke="${ENCRE}" stroke-width="1.600"/>`;
  };
  const coins = (r, k) => eventail(6, 6, r, 0, 90, 5, k) + eventail(94, 6, r, 90, 180, 5, k) + eventail(94, 134, r, 180, 270, 5, k) + eventail(6, 134, r, 270, 360, 5, k);
  const losange = (x, y, t, k) => `<path d="M${x} ${y - t}l${t * .7} ${t}-${t * .7} ${t}-${t * .7}-${t}z" fill="${k}" stroke="${ENCRE}" stroke-width="1.600"/>`;
  const texte = (mot, x, y, taille, large, style) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Bangers,Impact,sans-serif" font-size="${taille}"${large ? ` textLength="${large}" lengthAdjust="spacingAndGlyphs"` : ""} stroke-linejoin="round" ${style}>${mot}</text>`;
  // gros chiffre : bord d'encre, liseré crème, puis la couleur
  const chiffre = (mot, y, taille, k) => { const l = [0, 0, taille > 90 ? 70 : 62, 70][String(mot).length] * (taille === 50 ? .8 : 1);
    return texte(mot, 47, y, taille, l, `fill="${ENCRE}" stroke="${ENCRE}" stroke-width="15"`) + texte(mot, 47, y, taille, l, `fill="${CREME}" stroke="${CREME}" stroke-width="8"`) +
      texte(mot, 47, y, taille, l, `fill="${k}" stroke="${ENCRE}" stroke-width="3" paint-order="stroke"`); };
  const cadre = (fond, trait) => `<rect x="2" y="2" width="96" height="136" rx="11" fill="${fond}" stroke="${ENCRE}" stroke-width="4"/>` +
    `<path d="M20 9H80C80 16 84 20 91 20V120C84 120 80 124 80 131H20C20 124 16 120 9 120V20C16 20 20 16 20 9z" fill="none" stroke="${trait}" stroke-width="2.500"/>`;
  const bandeau = (mot, k) => `<path d="M14 106H86L80 115.500 86 125H14L20 115.500z" fill="${k}" stroke="${ENCRE}" stroke-width="2.500" stroke-linejoin="round"/>` + texte(mot, 50, 121.500, 17, mot.length > 5 ? 48 : 0, `fill="#fff" stroke="${ENCRE}" stroke-width="3.500" paint-order="stroke"`);

  function numero(mot, nom, k, fond) {
    return cadre(fond, k) + `<g class="grande">${coins(21, k)}${eventail(6, 62, 13, -90, 90, 6, k)}${eventail(94, 62, 13, 90, 270, 6, k)}${losange(50, 12, 6, k)}${chiffre(mot, 95, String(mot).length > 2 ? 62 : 80, k)}${bandeau(nom, k)}</g>` +
      `<g class="menue">${coins(22, k)}${chiffre(mot, 107, String(mot).length > 2 ? 70 : 100, k)}</g>`;
  }
  function speciale(c) {
    const [k, accent] = FOND[c], nom = SPECIALES[c].toUpperCase(), large = c === "trois" ? 78 : c === "joker" ? 64 : 72;
    const picto = (x, y, t) => `<g transform="translate(${x} ${y}) scale(${t / 24})" fill="${accent}" stroke="${ENCRE}" stroke-width="${(48 / t).toFixed(1)}" stroke-linejoin="round" paint-order="stroke">${PICTOS[c]}</g>`;
    const rayons = Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8, b = a + Math.PI / 16; return `M50 70L${(50 + 62 * Math.cos(a)).toFixed(1)} ${(70 + 62 * Math.sin(a)).toFixed(1)} ${(50 + 62 * Math.cos(b)).toFixed(1)} ${(70 + 62 * Math.sin(b)).toFixed(1)}z`; }).join("");
    const ruban = (h, taille) => `<g transform="rotate(-9 50 70)"><path d="M5 ${70 - h}H95V${70 + h}H5z" fill="${CREME}" stroke="${ENCRE}" stroke-width="3"/><path d="M7 ${70 - h + 4.500}H93M7 ${70 + h - 4.500}H93" stroke="${k}" stroke-width="2"/>${texte(nom, 50, 70 + taille * .36, taille, large, `fill="${ENCRE}"`)}</g>`;
    return cadre(k, accent) + `<path d="${rayons}" fill="#fff" opacity=".13"/>` +
      `<g class="grande">${picto(16, 15, 31)}${picto(57, 21, 21)}${picto(53, 94, 31)}${picto(22, 98, 21)}${ruban(19, 33)}</g>` +
      `<g class="menue">${picto(29, 11, 42)}${picto(29, 90, 42)}${ruban(20, 38)}</g>`;
  }
  const nomCarte = c => typeof c === "number" ? "un " + c : c === "x2" ? "×2" : c in SPECIALES ? SPECIALES[c] : c;
  const carte = (c, classe = "") => `<div class="carte-jeu ${classe}"><svg viewBox="0 0 100 140" width="100" height="140">` +
    (c in SPECIALES ? speciale(c) : typeof c === "number" ? numero(c, LETTRES[c].toUpperCase(), COULEUR[c], CREME)
      : numero(c === "x2" ? "×2" : c, c === "x2" ? "DOUBLE" : "BONUS", "#e8590c", "#ffd23f")) +
    (classe.includes("fatale") ? '<rect x="6" y="6" width="88" height="128" rx="8" fill="#e3202b" fill-opacity=".16" stroke="#e3202b" stroke-width="8"/><circle cx="76" cy="25" r="20" fill="#e3202b" stroke="#fff" stroke-width="4"/><path d="M68 17 84 33M84 17 68 33" stroke="#fff" stroke-width="7" stroke-linecap="round"/>' : "") + "</svg></div>";
  // dos du paquet, avec le nombre de cartes restantes
  const dos = n => `<div class="carte-jeu"><svg viewBox="0 0 100 140" width="100" height="140">${cadre("#1b6fd1", "#ffd60a")}${coins(24, "#ffd60a")}${losange(50, 24, 10, "#ffd60a")}${losange(50, 116, 10, "#ffd60a")}${chiffre(n, 88, 50, "#ffd60a")}</svg></div>`;

  GAMES.pasdeuxfois = {
    name: "Pas deux fois !",
    plateau: true,
    min: 2,
    max: 8,                                   // au-delà, les cartes des autres seraient trop petites
    reglages: { points: 200 },
    consigne: "Garde ton téléphone en main. Pioche des cartes, mais jamais deux fois le même numéro !",
    regles: ({ points }) => ({
      geste: "choisir",
      faire: ["À ton tour, touche : piocher une carte, ou t'arrêter et garder tes points."],
      savoir: [["Attention", "Le même numéro deux fois : manche perdue ! Il y a douze 12, onze 11… un seul 1."],
        ["Cartes", "Sortie arrête un joueur, Triplette lui donne 3 cartes, Joker évite un doublon."],
        ["Points", `Un numéro vaut ses points. 7 différents : +15 et fin de la manche. Partie en ${points || 200} points.`]]
    }),
    PAQUET, valeur, partie,
    creer(api) {
      const s = SOCLE(api);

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
          const h = s.dire(e, BILAN);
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
        const etat = e === "stop" ? "Arrêt" : e === "saute" ? "Perdu" : `${n} / 7`, rangee = [...numeros(main).sort((x, y) => x - y), ...main.filter(c => c === "joker"), ...main.filter(c => typeof c !== "number" && c !== "joker")];
        return `<button data-id="${id}" class="siege ${e}${toi(id) ? " toi" : ""}${(q ? q.id : m.evt?.id) === id ? " actif" : ""}" style="--c:${s.teinte(id)}">` +
          `${s.badge(id)}<span>${s.nom(id)}</span><i>${etat}</i><u>${rangee.map(puce).join("")}</u></button>`;
      };
      // une carte en tout petit, sous le nom de chaque joueur
      const puce = c => c === "joker" ? `<em style="--k:${FOND.joker[0]}" class="plein">J</em>` : typeof c === "number" ? `<em style="--k:${COULEUR[c]}">${c}</em>` : `<em class="or">${c === "x2" ? "×2" : c}</em>`;
      // la main d'un joueur en grand ; regarde : celui dont ce téléphone montre la main (soi-même au départ)
      let regarde = s.moi;
      function montrerMain(m) {
        const id = regarde, main = m.mains[id], etat = m.etats[id], zone = s.zone.querySelector(".mamain");
        const nums = numeros(main).sort((x, y) => x - y), autres = main.filter(c => typeof c !== "number");
        const double = etat === "saute" ? nums.findIndex((c, i) => nums.indexOf(c) !== i) : -1;
        zone.className = `mamain ${etat}${toi(id) ? "" : " autre"}`;
        zone.innerHTML = `<p>${toi(id) ? (etat === "saute" ? "Manche perdue" : "Ta main") : `Main de ${s.nom(id)}${etat === "saute" ? " : perdue" : ""}`}${toi(id) ? "" : '<button class="retour-main">Voir ma main</button>'}</p>` +
          `<div>${nums.map((c, i) => carte(c, i === double ? "fatale" : "")).join("")}${Array(Math.max(0, 7 - nums.length)).fill('<div class="carte-jeu trou"></div>').join("")}</div>` +
          (autres.length ? `<div>${autres.map(c => carte(c, "petite")).join("")}</div>` : "");
        const bouton = zone.querySelector("button");
        if (bouton) bouton.onclick = () => regarder(s.moi, m);
        s.zone.querySelectorAll(".siege").forEach(b => b.classList.toggle("vu", !toi(id) && b.dataset.id === id));
      }
      function regarder(id, m) { regarde = id; montrerMain(m); }

      // Scores : cachés pendant la partie, montrés tant que le doigt reste sur le bouton (VU ms au moins), comme « Revoir le mot ».
      // Le bouton vit à côté de #plateau, et non dedans : chaque étape redessine #plateau, et un doigt posé serait perdu.
      const VU = 1200;
      const voirScores = document.createElement("button"), panneau = document.createElement("div");
      let etape = null, montre = 0, masque;
      voirScores.className = "mini voir-scores";
      voirScores.textContent = "Voir les scores";
      panneau.className = "scores";
      panneau.hidden = true;
      s.zone.after(voirScores, panneau);
      function dessinerScores() {
        const m = etape, ordre = s.ids.map((id, i) => ({ id, i })).sort((a, b) => m.totaux[b.id] - m.totaux[a.id]);
        const ligne = (titre, f, classe = "") => `<b class="${classe}">${titre}</b>` + ordre.map(j => `<span class="${classe}${toi(j.id) ? " moi" : ""}">${f(j)}</span>`).join("");
        const gain = x => x === null ? '<s>0</s>' : x;
        // trop de manches pour l'écran : les plus anciennes sont additionnées sur une ligne
        const place = Math.max(3, Math.floor((innerHeight - 220) / 18)), avant = m.detail.length > place ? m.detail.length - place + 1 : 0;
        panneau.style.setProperty("--n", ordre.length);
        panneau.innerHTML = `<h3>Scores</h3><p>Il faut ${api.points} points</p><div>` +
          ligne("", j => s.badge(j.id) + `<small>${s.nom(j.id)}</small>`, "tete") + ligne("Total", j => m.totaux[j.id], "total") +
          (m.type === "table" ? ligne("En cours", j => m.etats[j.id] === "saute" ? gain(null) : valeur(m.mains[j.id]), "encours") : "") +
          m.detail.map((g, n) => [g, n]).slice(avant).reverse().map(([g, n]) => ligne(`Manche ${n + 1}`, j => gain(g[j.i]))).join("") +
          (avant ? ligne(`1 à ${avant}`, j => m.detail.slice(0, avant).reduce((a, g) => a + g[j.i], 0)) : "") + "</div>";
      }
      function suivreScores(m) { etape = m; if (!panneau.hidden) dessinerScores(); }
      voirScores.onpointerdown = e => {
        if (!etape) return;
        clearTimeout(masque);
        montre = performance.now();
        dessinerScores();
        panneau.hidden = false;
        voirScores.classList.add("vu");
        try { voirScores.setPointerCapture(e.pointerId); } catch {}
      };
      voirScores.onpointerup = voirScores.onpointercancel = () => {
        clearTimeout(masque);
        masque = setTimeout(() => { panneau.hidden = true; voirScores.classList.remove("vu"); }, Math.max(0, montre + VU - performance.now()));
      };
      voirScores.oncontextmenu = e => e.preventDefault();
      voirScores.onclick = e => { if (!e.detail) { voirScores.onpointerdown(e); voirScores.onpointerup(); } };      // clavier

      function table(m) {
        suivreScores(m);
        const q = m.q, evt = m.evt;
        s.afficher("doublon",
          `<div class="barre"><p>Manche ${m.n}</p><b class="chiffre"></b></div>` +
          `<div class="sieges">${s.ids.map(id => siege(id, m, q)).join("")}</div>` +
          `<div class="tapis"><div class="tirage-carte">${evt && evt.c !== undefined ? carte(evt.c, "neuve" + (evt.t === "saute" ? " fatale" : "")) : dos(m.reste)}</div><p class="annonce-carte"></p></div>` +
          '<div class="mamain"></div>' +
          '<div class="choix-carte"></div>');
        montrerMain(m);
        const voir = b => { b.classList.remove("ciblable"); b.onclick = () => regarder(regarde === b.dataset.id ? s.moi : b.dataset.id, m); };
        s.zone.querySelectorAll(".siege").forEach(voir);
        const texte = s.zone.querySelector(".annonce-carte"), bas = s.zone.querySelector(".choix-carte");
        if (evt) { texte.innerHTML = TEXTES[evt.t](evt); SONS.jouer(...SON[evt.t]); if (evt.t === "saute" && toi(evt.id)) navigator.vibrate?.(250); }
        else texte.textContent = "Touche un joueur pour voir ses cartes.";
        const attendre = () => {
          if (!q || !toi(q.id)) return;
          navigator.vibrate?.(60);
          regarder(s.moi, m);                 // à son tour, sa propre main revient
          s.rebours(s.zone.querySelector(".chiffre"), m.a + m.pause + m.duree);
          let fait = false;
          const repondre = (x, zone, c) => {
            if (fait) return;
            fait = true;
            DESSINS.scintiller(zone, c);
            SONS.jouer(660);
            bas.querySelectorAll("button").forEach(b => { b.disabled = true; });
            s.zone.querySelectorAll(".siege").forEach(voir);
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
            suivreScores(m);
            const rangs = s.parPoints(m.gains)[1];
            s.afficher("liste manche-finie", `<h2>${m.gagnee ? "Dernière manche !" : `Fin de la manche ${m.n}`}</h2>` +
              (m.egalite ? '<p class="enjeu">Égalité en tête : encore une manche !</p>' : "") +
              s.tableau(rangs.map(({ id }) => ({ id, total: m.totaux[id], gain: m.etats[id] === "saute" ? "0" : "+" + m.gains[id], classe: m.etats[id] === "saute" ? "sorti" : "",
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
