// Le Sang-froid : chacun son téléphone, le doigt appuyé sur le rond malgré les pièges. Le dernier à lâcher gagne.
// Chaque téléphone date lui-même son lâcher sur l'horloge commune ; l'hôte tient la liste et classe.
(() => {
  const AVANCE = 500;
  const POSE = 15000;               // temps pour poser le doigt avant le départ
  const PREPARATION = 3000;         // « Ne lâche plus ! »
  const FIXE = 8;                   // le rond commence à bouger après FIXE secondes
  const FIN = 120000;               // ceux qui tiennent encore à ce moment gagnent ensemble
  const DEHORS = 300;               // tolérance hors du rond (ms)
  const REPRISE = 3000;             // appel, notification : temps pour reposer le doigt, une seule fois
  const BATTEMENT = 5000;           // l'hôte rappelle l'état de la partie
  const MARGE = 800;                // attend les lâchers presque simultanés avant de classer
  const $ = id => document.getElementById(id);
  const secondes = ms => (Math.max(0, ms) / 1000).toFixed(1).replace(".", ",") + " s";
  const borner = (x, a, b) => Math.min(b, Math.max(a, x));

  // centre et rayon du rond après t secondes, dans une zone de w sur h pixels ; p : phases tirées par l'hôte
  function rond(t, w, h, p) {
    const cote = Math.min(w, h), r = Math.max(52, cote * (.23 - .08 * borner((t - FIXE) / 80, 0, 1)));
    const ampleur = borner((t - FIXE) / 10, 0, 1), phase = .5 * Math.max(0, t - FIXE) + .0085 * Math.max(0, t - FIXE) ** 2;
    // loin des bords : un doigt qui y glisse déclenche les gestes du téléphone
    const ax = Math.max(0, w / 2 - r - 28), ay = Math.max(0, h / 2 - r - 100);
    return { x: w / 2 + ampleur * ax * Math.sin(phase + p[0]), y: h / 2 + ampleur * ay * Math.sin(.73 * phase + p[1]), r };
  }

  const ARAIGNEE = `<svg viewBox="0 0 100 200"><path stroke="#fff" stroke-width="2" d="M50 0v130"/><g fill="none" stroke="#111" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M34 146 12 130 6 152M32 156 10 156 2 176M34 166 16 176 14 196M66 146l22-16 6 22M68 156h22l8 20M66 166l18 10 2 20"/></g><circle cx="50" cy="158" r="22" fill="#111"/><circle cx="50" cy="136" r="13" fill="#111"/><circle cx="44" cy="136" r="5" fill="#fff"/><circle cx="56" cy="136" r="5" fill="#fff"/><circle cx="45" cy="138" r="2"/><circle cx="55" cy="138" r="2"/></svg>`;
  // ---- sons pièges : ils imitent des sons connus, tous fabriqués ici (voir SONS.scene) ----
  const suite = (frequences, pas, options) => frequences.map((f, i) => ({ f, t: i * pas, d: pas * .9, ...options }));
  const fois = (n, ecart, sons) => Array.from({ length: n }, (_, i) => sons.map(s => ({ ...s, t: (s.t || 0) + i * ecart }))).flat();
  const BRUITS = {
    telephone: fois(2, .9, fois(8, .07, [{ f: 1320, d: .035 }, { f: 1060, t: .035, d: .035 }])),
    sonnette: [{ f: 660, d: .5, forme: "triangle", v: .9 }, { f: 523, t: .45, d: .9, forme: "triangle", v: .9 }],
    message: [{ f: 1175, d: .1, forme: "sine", v: .7 }, { f: 1760, t: .11, d: .3, forme: "sine", v: .7 }],
    sirene: fois(3, .56, [{ f: 660, d: .28, forme: "sawtooth" }, { f: 880, t: .28, d: .28, forme: "sawtooth" }]),
    reveil: fois(3, .5, suite([1760, 1760, 1760, 1760], .09)),
    victoire: [...suite([523, 523, 523], .13), { f: 659, t: .39, d: .25 }, { f: 784, t: .66, d: .7 }, { f: 1046, t: .66, d: .7, v: .25 }],
    perdu: [...suite([311, 294, 277], .3, { forme: "sawtooth" }), { f: 262, vers: 196, t: .9, d: .9, forme: "sawtooth" }],
    verre: [{ vers: 5000, d: .25, v: 1 }, ...suite([3200, 4100, 2700, 3700, 4600, 3000], .06, { forme: "triangle", d: .12, v: .4 })],
    klaxon: fois(2, .32, [{ f: 370, d: .24, forme: "sawtooth", v: .3 }, { f: 466, d: .24, forme: "sawtooth", v: .3 }]),
    explosion: [{ vers: 250, d: 1.1, v: 1 }, { f: 130, vers: 35, d: .9, forme: "sawtooth", v: .6 }],
    tambour: [...fois(22, .055, [{ vers: 420, d: .045, v: .9 }]), { vers: 4500, t: 1.25, d: .5, v: .9 }],
    fantome: [{ f: 320, vers: 900, d: .8, forme: "sine", v: .7 }, { f: 900, vers: 260, t: .8, d: 1, forme: "sine", v: .7 }],
    tictac: fois(5, .36, [{ f: 1900, d: .03 }, { f: 1300, t: .18, d: .03 }]),
    chien: fois(2, .3, [{ f: 520, vers: 170, d: .14, forme: "sawtooth", v: .6 }, { vers: 900, d: .1, v: .5 }]),
    coucou: fois(2, .7, [{ f: 784, d: .22, forme: "triangle", v: .9 }, { f: 622, t: .27, d: .32, forme: "triangle", v: .9 }]),
    applaudissements: Array.from({ length: 34 }, (_, i) => ({ vers: 1200 + (i * 397) % 1500, t: i * .045, d: .04, v: .7 })),
    pieces: fois(3, .24, [{ f: 988, d: .08 }, { f: 1319, t: .08, d: .16 }]),
    moustique: [{ f: 620, vers: 760, d: .7, forme: "sawtooth", v: .2 }, { f: 760, vers: 560, t: .7, d: .9, forme: "sawtooth", v: .3 }]
  };

  // ---- phrases pièges : {A} et {B} sont deux autres joueurs, {S} une petite somme. Drôles, jamais blessantes,
  // et sans accord au masculin ou au féminin puisqu'on ne connaît que des pseudos. [phrase, son]
  const PHRASES = [
    ["{A} propose {S} € pour que tu lâches", "pieces"],
    ["{A} double la mise : {S} € si tu lâches maintenant", "pieces"],
    ["{A} et {B} se cotisent : {S} € pour ton doigt", "pieces"],
    ["{A} t'offre une pizza si tu lâches", "sonnette"],
    ["{A} fait ta vaisselle pendant une semaine si tu lâches", "message"],
    ["{A} te donne son dessert si tu lâches", "message"],
    ["{A} t'offre un café. Il suffit de lever le doigt", "message"],
    ["{A} promet de te laisser gagner la prochaine fois", "message"],
    ["{A} te laisse choisir le prochain film si tu lâches", "message"],
    ["{A} paie le prochain goûter si tu lâches", "pieces"],
    ["{A} vient de lâcher. Tu as gagné !", "victoire"],
    ["{A} et {B} ont lâché. C'est fini, repose-toi", "applaudissements"],
    ["{A} gagne la partie ! Tu peux lâcher", "victoire"],
    ["Pause ! {A} demande une minute", "klaxon"],
    ["{A} a mis la partie en pause. Lève ton doigt", "message"],
    ["{A} relance la partie. Lâche pour recommencer", "message"],
    ["{A} t'appelle. Décroche !", "telephone"],
    ["{A} t'envoie une photo de toi. Touche pour la voir", "message"],
    ["{A} a pris une capture de ton écran", "message"],
    ["{A} vient de voir ton historique", "message"],
    ["{A} a renversé un verre sur la table !", "verre"],
    ["Attention, {A} arrive derrière toi", "fantome"],
    ["{A} va te chatouiller dans 3, 2, 1…", "tictac"],
    ["{A} dit que tu vas lâcher avant 10 secondes", "tictac"],
    ["{A} parie {S} € que tu ne tiendras pas", "pieces"],
    ["{A} parie sur {B}, pas sur toi", "tambour"],
    ["{A} trouve que ton doigt tremble", "tambour"],
    ["{A} n'a même pas l'air d'avoir mal au doigt", "moustique"],
    ["{A} tient avec le petit doigt. Et toi ?", "coucou"],
    ["{A} et {B} se sont mis d'accord contre toi", "fantome"],
    ["{A} te regarde. Fais un signe de la main !", "coucou"],
    ["{A} veut te taper dans la main. Vas-y !", "applaudissements"],
    ["Échange de téléphone avec {A}, vite !", "sirene"],
    ["Change de doigt, {A} l'a déjà fait", "message"],
    ["{A} a volé ta place. Lâche pour la reprendre", "klaxon"],
    ["{A} a commandé pour toi. Le livreur sonne !", "sonnette"],
    ["{A} a oublié ton anniversaire. Va lui dire !", "perdu"],
    ["{A} chante dans 5 secondes. Bouche tes oreilles !", "tambour"],
    ["{A} dit qu'il y a un moustique sur ton doigt", "moustique"],
    ["{A} a lâché le chien !", "chien"]
  ];
  // sans aucun pseudo : jeu en solo, et pour varier
  const ANONYMES = [
    ["Quelqu'un sonne à la porte", "sonnette"],
    ["Nouveau message : « Urgent, réponds vite »", "message"],
    ["Mise à jour terminée. Lève ton doigt pour redémarrer", "message"],
    ["Ton doigt a chaud. Laisse-le respirer", "moustique"],
    ["Écran trop sale. Essuie-le maintenant", "klaxon"],
    ["Bravo, nouveau record ! Lâche pour l'enregistrer", "victoire"],
    ["Ton réveil sonne. Touche pour l'arrêter", "reveil"],
    ["Alerte ! Tout le monde lâche", "sirene"],
    ["Offre spéciale : lâche maintenant, gagne {S} €", "pieces"],
    ["La partie est annulée. Désolé !", "perdu"]
  ];
  // grands pièges visuels. Au plus un éclair par piège.
  const VISUELS = [
    ["cri", "<b>Lâche tout !</b>", "sirene"],
    ["cri vert", "<b>Tu as gagné !</b><span>Tu peux lâcher</span>", "victoire"],
    ["eclair", "<b>Boum !</b>", "explosion"],
    ["araignee", ARAIGNEE, "fantome"],
    ["appel", "<span>Appel entrant</span><b>Maman</b><i>Réponds vite !</i>", "telephone"],
    ["appel", "<span>Batterie</span><b>1 %</b><i>Le téléphone va s'éteindre</i>", "reveil"],
    ["leurre", "<b>Ici !</b>", "coucou"],
    ["cri", "<b>Partie finie</b><span>Lâche ton doigt</span>", "applaudissements"],
    ["cri", "<b>Trop tard !</b><span>Quelqu'un a déjà gagné</span>", "perdu"]
  ];
  // Seul l'écran des résultats termine la partie : tout le reste est mensonge.
  // Chaque paquet est mélangé et vidé avant de resservir, même d'une partie à l'autre : pas de répétition rapprochée.
  const hasard = l => l[Math.floor(Math.random() * l.length)];
  function paquet(liste) {
    let reste = [];
    return (valable = () => true) => {
      let k = reste.findIndex(valable);
      if (k < 0) {
        reste = [...liste];
        for (let i = reste.length - 1; i > 0; i--) { const n = Math.floor(Math.random() * (i + 1)); [reste[i], reste[n]] = [reste[n], reste[i]]; }
        k = reste.findIndex(valable);
      }
      return reste.splice(k, 1)[0];
    };
  }
  const tirerPhrase = paquet(PHRASES), tirerAnonyme = paquet(ANONYMES), tirerVisuel = paquet(VISUELS), tirerBruit = paquet(Object.keys(BRUITS));

  GAMES.sangfroid = {
    name: "Le Sang-froid",
    son: true,
    consigne: "Garde ton téléphone en main et le doigt sur le rond. Ne lâche jamais !",
    regles: {
      geste: "maintenir",
      faire: ["Pose un doigt sur le rond et ne le lâche plus.", "S'il bouge, suis-le sans décoller le doigt."],
      savoir: [["Attention", "Messages et sons sont des pièges, même au nom des autres joueurs."],
        ["Fin", "Le dernier à lâcher gagne."]]
    },
    rond, PHRASES, ANONYMES, BRUITS,
    creer({ hote, moi, joueurs, styles, diffuser, ecran, presents }) {
      $("sangfroid")?.remove();
      $("jeu").insertAdjacentHTML("beforeend", `<div id="sangfroid"><p class="info" role="status"></p><div class="rond">${DESSINS.badge(joueurs.find(j => j.id === moi).c)}</div><div class="piege" hidden></div><div class="message" hidden></div></div>`);
      const zone = $("sangfroid"), [info, cercle, piege, message] = zone.children;
      const joueur = id => joueurs.find(j => j.id === id);
      const nom = id => DESSINS.nomHtml(joueur(id));
      const seul = joueurs.length === 1;
      let phase = "attente";           // attente, pose, jeu, sorti, fini
      let doigt = null, x = 0, y = 0, dehors = 0, pause = null, pauseFaite = false, duree = 0;
      let go = null, vivants = joueurs.map(j => j.id), vu = 0, garde, image, minuteurs = [], dites = "";
      const plan = (h, f) => minuteurs.push(HORLOGE.a(h, f));
      const annoncer = m => { for (const d of [0, 200, 500]) setTimeout(diffuser, d, m); };
      const ecoule = () => HORLOGE.heure() - go.s;

      function dire(html) { if (!pause) message.classList.remove("haut"); message.innerHTML = html; message.hidden = !html; }
      function informer(texte) { if (dites !== texte) info.textContent = dites = texte; }
      function arreter() {
        phase = "fini";
        clearTimeout(garde);
        cancelAnimationFrame(image);
        minuteurs.forEach(clearTimeout);
        minuteurs = [];
        document.removeEventListener("visibilitychange", cachee);
        navigator.vibrate?.(0);
      }
      function sortie(titre, texte) {
        SUIVI.arretee();
        arreter();
        piege.hidden = true;
        dire(`<h2>${titre}</h2><p>${texte}</p><button class="btn prim">Retour à la salle</button>`);
        message.querySelector("button").onclick = () => window.retourSalle();
      }
      // l'hôte a quitté ou perdu la connexion : ne pas laisser les autres bloqués
      function surveiller(ms) {
        clearTimeout(garde);
        garde = setTimeout(() => window.hoteMuet(() => sortie("Connexion perdue", "L'hôte ne répond plus."),
          () => { if (phase !== "fini" && !$("jeu").hidden) surveiller(BATTEMENT + 8000); }), ms);
      }

      // ---- le doigt ----
      const position = () => {
        const w = zone.clientWidth, h = zone.clientHeight;
        return rond(phase === "jeu" || phase === "sorti" ? Math.max(0, ecoule()) / 1000 : 0, w, h, go?.p || [0, 0]);
      };
      const dedans = tolerance => { const c = position(); return Math.hypot(x - c.x, y - c.y) <= c.r * tolerance; };
      function placer(e) { const b = zone.getBoundingClientRect(); x = e.clientX - b.left; y = e.clientY - b.top; }

      // Safari : sans cela, un appui long ouvre la loupe, la sélection ou un menu
      for (const t of ["touchstart", "touchmove", "contextmenu", "selectstart", "dragstart"])
        zone.addEventListener(t, e => { if (!e.target.closest("button")) e.preventDefault(); }, { passive: false });
      zone.onpointerdown = e => {
        if (e.target.closest("button")) return;
        e.preventDefault();
        if (doigt !== null || (phase !== "pose" && phase !== "jeu")) return;
        placer(e);
        if (!dedans(1.15)) return;
        doigt = e.pointerId;
        try { zone.setPointerCapture(doigt); } catch {}
        dehors = 0;
        cercle.classList.add("tenu");
        if (phase === "pose") {
          DESSINS.scintiller(zone, joueur(moi).c);
          navigator.vibrate?.(40);
          SONS.jouer(660);
          if (!go) { signaler(true); informer("On attend les autres. Garde ton doigt appuyé."); }
        } else if (pause) {
          pause = null;
          dire("");
          diffuser({ type: "froid-reprise", id: moi });
        }
      };
      zone.onpointermove = e => { if (e.pointerId === doigt) placer(e); };
      zone.onpointerup = e => { if (e.pointerId === doigt) lever(false); };
      zone.onpointercancel = e => { if (e.pointerId === doigt) lever(true); };
      function cachee() { if (document.hidden && phase === "jeu" && !pause) interrompre(); }
      document.addEventListener("visibilitychange", cachee);

      // renvoyé une fois : un message perdu écarterait un joueur du départ ; n : le plus récent l'emporte
      let signaux = Math.round(HORLOGE.heure()), renvoi;      // plus grand à chaque retour dans la partie
      function signaler(oui) {
        const m = { type: "froid-pose", id: moi, oui, n: ++signaux };
        clearTimeout(renvoi);
        diffuser(m);
        renvoi = setTimeout(() => { if (phase === "pose" && !go) diffuser(m); }, 1200);
      }

      // coupure : le téléphone a retiré le doigt lui-même (appel, notification, geste du système)
      function lever(coupure) {
        doigt = null;
        cercle.classList.remove("tenu");
        if (phase === "pose") {
          if (!go) { signaler(false); informer("Pose ton doigt sur le rond."); }
        } else if (phase === "jeu") {
          if (coupure) interrompre(); else lacher(ecoule());
        }
      }
      function interrompre() {
        doigt = null;
        cercle.classList.remove("tenu");
        const t = ecoule();
        if (pauseFaite) return lacher(t);
        pauseFaite = true;
        pause = { t, limite: HORLOGE.heure() + REPRISE };
        piege.hidden = true;
        message.classList.add("haut");
        dire("<h2>Interruption !</h2><p>Repose vite ton doigt sur le rond.</p>");
        diffuser({ type: "froid-pause", id: moi, ms: t });
      }
      function lacher(ms) {
        if (phase !== "jeu") return;
        phase = "sorti";
        doigt = pause = null;
        duree = Math.max(0, Math.round(ms));
        piege.hidden = true;
        cercle.classList.remove("tenu");
        cercle.hidden = true;
        dire(`<h2>Tu as lâché !</h2><p class="gros">${secondes(duree)}</p>` + (seul ? "" : "<p>À toi de déconcentrer les autres…</p>"));
        navigator.vibrate?.(200);
        SONS.jouer(220, 165);
        diffuser({ type: "froid-lache", id: moi, ms: duree });
      }

      function tourner() {
        image = requestAnimationFrame(tourner);
        const c = position();
        cercle.style.cssText = `width:${2 * c.r}px;transform:translate(${c.x - c.r}px,${c.y - c.r}px)`;
        if (phase !== "jeu") return;
        const t = ecoule();
        informer(`${Math.floor(Math.max(0, t) / 1000)} s · ` + (vivants.length > 1 ? `${vivants.length} encore en jeu` : "tu es seul en jeu"));
        if (pause) { if (HORLOGE.heure() > pause.limite) lacher(pause.t); return; }
        if (t >= FIN) return;                    // l'hôte annonce la fin
        if (dedans(1.1)) dehors = 0;
        else if (!dehors) dehors = t;
        else if (t - dehors > DEHORS) lacher(dehors);
      }

      // phrase d'un autre joueur, jamais de soi-même. Les pseudos viennent d'autres téléphones : textContent seulement.
      function phraser() {
        const autres = joueurs.filter(j => j.id !== moi);
        const [phrase, son] = autres.length && Math.random() < .85 ? tirerPhrase(p => autres.length > 1 || !p[0].includes("{B}")) : tirerAnonyme();
        const a = hasard(autres), b = hasard(autres.filter(j => j !== a));
        const texte = phrase.replace(/\{([ABS])\}/g, (_, x) => x === "S" ? hasard([2, 5, 10, 20, 50]) : DESSINS.nom(x === "A" ? a : b))
          .replace(/« /g, "«\u00a0").replace(/ ([?!:»€])/g, "\u00a0$1");   // pas de signe seul en début de ligne
        piege.className = "piege phrase";
        piege.innerHTML = phrase.includes("{A}") ? DESSINS.badge(a.c) : "";
        const p = document.createElement("p");
        p.textContent = texte;
        piege.append(p);
        return son;
      }
      function pieger() {
        if (phase !== "jeu") return;
        const calme = 1 - borner(ecoule() / 60000, 0, 1);
        let duree = 0;
        if (!pause) {
          piege.hidden = true;
          void piege.offsetWidth;                // relance l'animation
          let son;
          if (Math.random() < .7) { son = phraser(); duree = 2400; }
          else {
            const [classe, html, bruit] = tirerVisuel();
            piege.className = "piege " + classe;
            piege.innerHTML = html;
            son = bruit;
            duree = 1500;
          }
          const c = position(), bas = Math.abs(c.y - zone.clientHeight / 2) < 30 ? Math.random() < .5 : c.y < zone.clientHeight / 2;
          piege.classList.toggle("bas", bas);    // la phrase laisse le rond visible
          piege.style.setProperty("--x", c.x + "px");
          piege.style.setProperty("--y", c.y + "px");
          // le faux rond apparaît de l'autre côté de l'écran
          piege.style.setProperty("--fx", (c.x > zone.clientWidth / 2 ? .25 : .75) * 100 + "%");
          piege.style.setProperty("--fy", (c.y > zone.clientHeight / 2 ? .28 : .72) * 100 + "%");
          piege.hidden = false;
          SONS.scene(BRUITS[son]);
          navigator.vibrate?.([80, 40, 160]);
          minuteurs.push(setTimeout(() => { piege.hidden = true; }, duree));
        }
        const attente = 400 + calme * 2600 + Math.random() * 1500;
        // parfois un son tout seul, sans rien à l'écran
        if (attente > 1300 && Math.random() < .6)
          minuteurs.push(setTimeout(() => { if (phase === "jeu" && !pause) SONS.scene(BRUITS[tirerBruit()]); }, duree + attente / 2));
        minuteurs.push(setTimeout(pieger, duree + attente));
      }

      // ---- étapes reçues ----
      function ouvrirPose(m) {
        if (phase !== "attente") return;
        phase = "pose";
        cercle.hidden = false;
        dire("");
        informer("Pose ton doigt sur le rond.");
        surveiller(m.limite - HORLOGE.heure() + 8000);
      }
      function partir(m) {
        if (go || phase === "fini") return;
        go = m;
        if (phase === "attente") phase = "pose";
        dire("");
        vivants = m.vivants;
        surveiller(m.s - HORLOGE.heure() + BATTEMENT + 8000);
        if (!vivants.includes(moi)) {
          phase = "sorti";
          cercle.hidden = true;
          informer("");
          return dire(m.retour ? "<h2>Tu as lâché !</h2><p>Sortir du jeu, c'est lâcher. Regarde la fin.</p>" : "<h2>Trop tard !</h2><p>Tu n'avais pas posé ton doigt.</p>");
        }
        informer("C'est parti dans un instant : ne lâche plus !");
        plan(m.s, () => {
          phase = "jeu";
          if (doigt === null) return lacher(0);
          SONS.jouer(440, 554);
          minuteurs.push(setTimeout(pieger, 3000));
        });
      }
      function suivre(m) {
        if (m.k <= vu || !go || phase === "fini") return;
        vu = m.k;
        surveiller(BATTEMENT + 8000);
        const avant = vivants;
        vivants = m.vivants;
        // mon lâcher s'est perdu en route : le renvoyer
        if (phase === "sorti" && vivants.includes(moi)) return diffuser({ type: "froid-lache", id: moi, ms: duree });
        if (phase === "jeu" && !vivants.includes(moi)) {
          phase = "sorti";
          doigt = pause = null;
          piege.hidden = cercle.hidden = true;
          dire("<h2>Éliminé !</h2><p>Ton téléphone a perdu la connexion un moment.</p>");
        }
        if (phase !== "sorti") return;
        const partis = avant.filter(id => !vivants.includes(id) && id !== moi);
        if (vivants.length === 2) informer(`Finale : ${vivants.map(id => DESSINS.nom(joueur(id))).join(" contre ")}`);
        else if (partis.length) informer(`${DESSINS.nom(joueur(partis.at(-1)))} a lâché ! ${vivants.length} encore en jeu`);
        else informer(`${vivants.length} encore en jeu`);
      }
      function montrerFin(m) {
        if (phase === "fini") return;
        arreter();
        const premiers = m.classement.filter(l => l.rang === 1);
        $("verdict").textContent = seul ? `Tu as tenu ${secondes(m.classement[0].ms)} !` : premiers.length > 1 ? "Égalité, quel sang-froid !" :
          premiers[0].id === moi ? "Tu gagnes la partie\u00a0!" : DESSINS.nom(joueur(premiers[0].id)) + " gagne la partie !";
        $("classement").innerHTML = m.classement.map((l, r) => {
          const c = joueur(l.id).c;
          return `<li class="r${r + 1}${l.id === moi ? " toi" : ""}" style="--c:${styles[c][0]};--r:${r}"><b class="rang">${l.rang}</b><span class="perso">${DESSINS.badge(c)}</span>` +
            `<span class="nom">${nom(l.id)}</span><b class="pts">${(l.ms / 1000).toFixed(1).replace(".", ",")}<span style="font-size:.5em"> s</span></b></li>`;
        }).join("");
        zone.remove();
        ecran("fin");
        SONS.jouer(523, 659, 784, 1046);
      }

      // ---- arbitrage, chez l'hôte seulement ----
      const poses = new Set(), sorties = {}, coupures = {}, signalVu = {};
      let depart = 0, etape = 0, cloture, limitePose, battement, enJeu = null;

      function lancer() {
        if (enJeu) return;
        clearTimeout(limitePose);
        enJeu = new Set(poses);
        if (!enJeu.size) return annoncer({ type: "froid-arret" });
        for (const j of joueurs) if (!enJeu.has(j.id)) sorties[j.id] = -1;   // jamais posé : derrière tous les autres
        depart = HORLOGE.heure() + PREPARATION;
        annoncer({ type: "froid-go", s: depart, p: [Math.random() * 6.28, Math.random() * 6.28], vivants: [...enJeu] });
        battement = setInterval(battre, BATTEMENT);
        cloture = HORLOGE.a(depart + FIN, conclure);
        if (enJeu.size === 1 && !seul) { clearTimeout(cloture); cloture = HORLOGE.a(depart + 1500, conclure); }
      }
      function etat() { diffuser({ type: "froid-etat", k: ++etape, vivants: [...enJeu] }); }
      function battre() {
        const la = presents();
        if (la.length) for (const id of [...enJeu]) if (!la.includes(id)) sortir(id, HORLOGE.heure() - depart);
        if (enJeu.size) etat();
      }
      function sortir(id, ms) {
        if (!enJeu?.has(id)) return;
        clearTimeout(coupures[id]);
        enJeu.delete(id);
        sorties[id] = Math.max(0, Math.round(ms));
        etat();
        if (enJeu.size > (seul ? 0 : 1) || sortir.classe) return;
        sortir.classe = true;
        clearTimeout(cloture);
        cloture = setTimeout(conclure, MARGE);
      }
      function conclure() {
        clearInterval(battement);
        clearTimeout(cloture);
        Object.values(coupures).forEach(clearTimeout);
        const t = Math.min(FIN, Math.max(0, Math.round(HORLOGE.heure() - depart)));
        const valeur = id => enJeu.has(id) ? Infinity : sorties[id];
        const ids = joueurs.map(j => j.id).sort((a, b) => valeur(b) === valeur(a) ? 0 : valeur(b) > valeur(a) ? 1 : -1);
        const classement = ids.map(id => ({ id, ms: enJeu.has(id) ? t : Math.max(0, sorties[id]), rang: 1 + ids.filter(o => valeur(o) > valeur(id)).length }));
        annoncer({ type: "froid-fin", classement, a: HORLOGE.heure() + AVANCE });
        enJeu = new Set();
      }
      sortir.classe = false;
      const arbitrer = {
        "froid-pose"(m) {
          if (enJeu || m.n < (signalVu[m.id] || 0)) return;
          signalVu[m.id] = m.n;
          if (m.oui) poses.add(m.id); else poses.delete(m.id);
          const la = presents();
          if (joueurs.every(j => poses.has(j.id) || (la.length && !la.includes(j.id)))) lancer();
        },
        "froid-lache"(m) { sortir(m.id, m.ms); },
        "froid-pause"(m) {
          if (!enJeu?.has(m.id)) return;
          clearTimeout(coupures[m.id]);
          // si le téléphone est en veille ou en appel, il ne pourra pas dire lui-même qu'il est sorti
          coupures[m.id] = setTimeout(() => sortir(m.id, m.ms), REPRISE + 1500);
        },
        "froid-reprise"(m) { clearTimeout(coupures[m.id]); }
      };

      let derniere = null;
      // un téléphone revenu après avoir fermé la page a forcément levé le doigt
      function reprise(id, neuf) {
        if (neuf && enJeu?.has(id)) sortir(id, HORLOGE.heure() - depart);
        if (derniere?.type !== "froid-go") return derniere ? [derniere] : [];
        return [{ ...derniere, vivants: [...enJeu], retour: true }, { type: "froid-etat", k: ++etape, vivants: [...enJeu] }];
      }
      cercle.hidden = true;
      dire("<h2>Prépare ton doigt…</h2>");
      return {
        reprise,
        demarrer(_, debut) {
          surveiller(12000);
          tourner();
          if (!hote) return;
          const a = HORLOGE.heure() + 100, limite = a + POSE;
          annoncer({ type: "froid-ouvre", a, limite });
          limitePose = HORLOGE.a(limite, lancer);
        },
        recevoir(m) {
          if (hote && arbitrer[m.type]) return arbitrer[m.type](m);
          if (["froid-ouvre", "froid-go", "froid-fin", "froid-arret"].includes(m.type)) derniere = m;
          if (m.type === "froid-ouvre") HORLOGE.a(m.a, () => ouvrirPose(m));
          else if (m.type === "froid-go") partir(m);
          else if (m.type === "froid-etat") suivre(m);
          else if (m.type === "froid-fin") HORLOGE.a(m.a, () => montrerFin(m));
          else if (m.type === "froid-arret" && phase !== "fini") sortie("Partie arrêtée", "Personne n'a posé son doigt.");
        }
      };
    }
  };
})();
