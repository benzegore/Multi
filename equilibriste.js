// L'Équilibriste : on penche son téléphone pour garder une bille sur un plateau rond qui rétrécit.
// Un vent identique pour tous pousse la bille : poser le téléphone à plat ne suffit pas.
// Le mouvement est calculé dans le repère du téléphone ; seul l'affichage suit la rotation de l'écran.
(() => {
  const PREPARER = 5000, RESULTAT = 6500;
  const AUTORISER = 30000;                    // temps laissé pour autoriser les mouvements
  const MAX = 90000;                          // ms par manche
  const RETRECIT = 42, MINI = .3;             // secondes pour passer du rayon 1 au rayon MINI
  const PENTE = 3.4, FROTTEMENT = .45;        // accélération pour un téléphone à la verticale ; frein
  const VENT = [.3, 1], MONTEE = 50;       // force du vent au début, puis au bout de MONTEE secondes
  const BILLE = .1;
  const TRI = 700;                            // attente d'une chute encore en route
  const DOIGT = 110, PENCHE = .5;             // sans capteur : glisser de DOIGT pixels = pente maximale

  const rayon = t => Math.max(MINI, 1 - (1 - MINI) * t / RETRECIT);
  // vent régulier, tiré d'une graine envoyée par l'hôte
  function souffle(graine) {
    const h = k => { const x = Math.sin(graine * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
    const ondes = [0, 1, 2].map(k => ({ w: 2 * Math.PI / (2.6 + 2 * k + 1.5 * h(k)), p: 6.283 * h(k + 10), q: 6.283 * h(k + 20) }));
    return t => {
      const force = (VENT[0] + (VENT[1] - VENT[0]) * Math.min(1, t / MONTEE)) * Math.min(1, t / 1.5);
      let x = 0, y = 0;
      for (const o of ondes) { x += Math.sin(o.w * t + o.p); y += Math.sin(o.w * t * 1.13 + o.q); }
      return [x * force / 1.7, y * force / 1.7];
    };
  }
  // avance la bille de dt secondes ; ax, ay : pente (de -1 à 1), v : vent
  function pas(b, ax, ay, v, dt) {
    b.vx += (PENTE * ax + v[0] - FROTTEMENT * b.vx) * dt;
    b.vy += (PENTE * ay + v[1] - FROTTEMENT * b.vy) * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  // direction de la pesanteur dans le plan de l'écran (x à droite, y vers le haut du téléphone)
  function pesanteur(beta, gamma) {
    const r = Math.PI / 180;
    return [Math.cos(beta * r) * Math.sin(gamma * r), -Math.sin(beta * r)];
  }
  const angle = () => (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180;
  const versEcran = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

  // ---- capteur, partagé entre les parties ----
  let mesure = null, ecoute = false, autorise = false;
  function lire(e) {
    if (document.getElementById("jeu").hidden) return ecouter(false);     // partie finie
    if (e.beta !== null && e.gamma !== null) mesure = { g: pesanteur(e.beta, e.gamma), t: performance.now() };
  }
  function ecouter(oui) {
    if (oui === ecoute) return;
    ecoute = oui;
    window[oui ? "addEventListener" : "removeEventListener"]("deviceorientation", lire);
  }
  const demande = () => typeof window.DeviceOrientationEvent?.requestPermission === "function";
  // true si des mesures arrivent vraiment : un ordinateur annonce parfois un capteur qui ne donne rien
  async function essayer() {
    mesure = null;
    ecouter(true);
    for (let i = 0; i < 15 && !mesure; i++) await new Promise(r => setTimeout(r, 100));
    return autorise = !!mesure;
  }

  GAMES.equilibriste = {
    name: "L'Équilibriste",
    plateau: true,
    min: 2,
    reglages: { manches: 3 },
    consigne: "Garde ton téléphone en main, à plat. Penche-le pour garder ta bille !",
    regles: {
      geste: "pencher",
      faire: ["Tiens ton téléphone à plat et penche-le pour garder ta bille sur le plateau."],
      savoir: [["Attention", "Le plateau rétrécit et le vent pousse la bille."],
        ["Points", "Plus tu tiens longtemps, plus tu en marques."],
        ["Accès", "Si ton téléphone demande l'accès aux mouvements, accepte. Sinon, tu joueras au doigt."]]
    },
    rayon, souffle, pas, pesanteur, versEcran, MAX, MINI,
    creer(api) {
      const s = SOCLE(api), manches = api.manches;
      let partie = null, tombes = {}, doigt = null, pret = false;
      const quitter = () => { partie = null; };

      // ---- autorisation ----
      function annoncerPret() {
        if (pret) return;
        pret = true;
        s.afficher("info", autorise ? "<h2>Capteur prêt !</h2><p>On attend les autres…</p>" :
          `<h2>Tu joueras au doigt</h2><p>${demande() ? "L'accès aux mouvements n'est pas autorisé. Pour changer d'avis, ferme complètement le jeu et rouvre-le." : "Ce téléphone ne donne pas ses mouvements."} Glisse le doigt sur l'écran pour pencher le plateau.</p><p>On attend les autres…</p>`);
        s.repondre({ type: "capteur" });
      }

      // ---- la bille ----
      function afficherPlateau(m) {
        s.afficher("bille", `<div class="barre"><p>Manche ${m.n} / ${manches}</p><b class="chrono-bille">0,0 s</b></div>` +
          `<div class="piste"><div class="rondelle"></div><div class="vent"><svg viewBox="0 0 100 40"><path d="M4 13h52V3l40 17-40 17V27H4z" fill="#fff" stroke="#111" stroke-width="5" stroke-linejoin="round"/></svg></div><div class="boule">${s.badge(s.moi)}</div></div><p class="aide"></p>`);
        s.zone.querySelector(".aide").textContent = autorise ? "Tiens ton téléphone à plat…" : "Glisse le doigt pour pencher le plateau…";
      }
      s.zone.onpointerdown = e => { if (partie && !autorise && SOCLE.courant === s) { e.preventDefault(); doigt = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; } };
      s.zone.onpointermove = e => { if (doigt?.id === e.pointerId) { doigt.dx = e.clientX - doigt.x; doigt.dy = e.clientY - doigt.y; } };
      s.zone.onpointerup = s.zone.onpointercancel = e => { if (doigt?.id === e.pointerId) doigt = null; };

      function pente(zero) {
        if (autorise) {
          const g = mesure?.g || zero;
          return [g[0] - zero[0], g[1] - zero[1]];
        }
        if (!doigt) return [0, 0];
        const l = Math.hypot(doigt.dx, doigt.dy) || 1, f = Math.min(1, l / DOIGT) * PENCHE;
        return versEcran(doigt.dx / l * f, -doigt.dy / l * f, -angle());      // de l'écran vers le téléphone
      }
      function placer(b, t, vent) {
        const boule = s.zone.querySelector(".boule"), a = angle(), [x, y] = versEcran(b.x, b.y, a);
        boule.style.transform = `translate(${(x * 50 / BILLE).toFixed(1)}%,${(-y * 50 / BILLE).toFixed(1)}%)`;
        s.zone.querySelector(".rondelle").style.transform = `scale(${rayon(t).toFixed(4)})`;
        const [vx, vy] = versEcran(vent[0], vent[1], a), force = Math.hypot(vx, vy);
        s.zone.querySelector(".vent").style.transform = `rotate(${Math.atan2(-vy, vx).toFixed(3)}rad) scale(${Math.min(1.25, .45 + force * .8).toFixed(2)})`;
      }
      function tomber(p, t) {
        if (partie !== p) return;
        quitter();
        const ms = Math.round(Math.min(MAX, t * 1000));
        tombes[s.moi] = ms;
        s.zone.querySelector(".boule")?.classList.add("tombee");
        navigator.vibrate?.([60, 40, 60]);
        SONS.scene([{ f: 600, vers: 90, d: .6, forme: "triangle", v: .6 }]);
        s.repondre({ type: "chute", n: p.n, ms }, [150, 1200]);
        s.apres(900, () => montrerRestants());
      }
      function montrerRestants() {
        const reste = s.ids.filter(id => !(id in tombes));
        s.afficher("info", `<h2>Ta bille est tombée !</h2><p>Tu as tenu ${s.virgule(tombes[s.moi], 1)} s.</p>` +
          (reste.length ? `<p>Encore en jeu :</p><div class="tetes">${reste.map(s.badge).join("")}</div>` : ""));
      }
      function jouerManche(m) {
        const p = partie = { n: m.n }, b = { x: 0, y: 0, vx: 0, vy: 0 }, vent = souffle(m.graine);
        // la position de départ sert de zéro, sans dépasser 35 degrés
        const g = mesure?.g || [0, 0], l = Math.max(1, Math.hypot(...g) / .57), zero = [g[0] / l, g[1] / l];
        const chrono = s.zone.querySelector(".chrono-bille"), piste = s.zone.querySelector(".piste"), aide = s.zone.querySelector(".aide");
        aide.textContent = autorise ? "Penche !" : "Glisse le doigt !";
        SONS.jouer(880);
        let t = 0;
        requestAnimationFrame(function image() {
          if (partie !== p || !piste.isConnected) return;
          const vrai = Math.min(MAX / 1000, (HORLOGE.heure() - m.debut) / 1000);
          if (vrai - t > 2) return tomber(p, t);            // jeu mis en arrière-plan : la bille est perdue
          const [ax, ay] = pente(zero);
          while (t + 1 / 120 <= vrai) {
            t += 1 / 120;
            pas(b, ax, ay, vent(t), 1 / 120);
            if (Math.hypot(b.x, b.y) > rayon(t)) { placer(b, t, vent(t)); return tomber(p, t); }
          }
          placer(b, t, vent(t));
          chrono.textContent = s.virgule(t * 1000, 1) + " s";
          piste.classList.toggle("danger", Math.hypot(b.x, b.y) > rayon(t) * .7);
          if (vrai < MAX / 1000) requestAnimationFrame(image);
          else { quitter(); aide.textContent = "Incroyable, tu as tenu jusqu'au bout !"; }
        });
      }

      // ---- arbitrage, chez l'hôte ----
      const scores = Object.fromEntries(s.ids.map(id => [id, 0]));
      let manche = 0, prets = new Set(), chutes = null, debut, limite, tri, attente;
      function lancerManche() {
        clearTimeout(attente);
        prets = null;
        if (manche === manches) return void s.dire({ type: "fin", scores });
        manche++;
        chutes = {};
        tri = null;
        debut = HORLOGE.heure() + 500 + PREPARER;
        s.dire({ type: "manche", n: manche, graine: 1 + Math.floor(Math.random() * 9999), debut }, PREPARER + MAX + 2500);
        limite = s.arbitre(debut + MAX + 1500, juger);
        s.arbitre(debut, surveiller);
      }
      // un joueur parti ne doit pas faire durer la manche
      function surveiller() {
        if (!chutes) return;
        const la = s.presents();
        for (const id of s.ids) if (!la.includes(id)) chutes[id] ??= Math.max(0, HORLOGE.heure() - debut);
        verifier();
        s.arbitre(HORLOGE.heure() + 2000, surveiller);
      }
      function verifier() {
        if (s.ids.filter(id => !(id in chutes)).length <= 1) tri ??= s.arbitre(HORLOGE.heure() + TRI, juger);
      }
      function juger() {
        clearTimeout(limite);
        clearTimeout(tri);
        const v = id => chutes[id] ?? Infinity;
        const lignes = s.ids.map(id => {
          const rang = 1 + s.ids.filter(x => v(x) > v(id)).length, gain = s.ids.length - rang;
          scores[id] += gain;
          return { id, ms: chutes[id], rang, gain };
        }).sort((a, b) => a.rang - b.rang);
        chutes = null;
        s.arbitre(s.dire({ type: "resultat", n: manche, lignes, scores: { ...scores } }, RESULTAT), lancerManche);
      }

      return s.jeu({
        lancer() {
          s.dire({ type: "autorisation" }, AUTORISER);
          attente = s.arbitre(HORLOGE.heure() + 500 + AUTORISER, lancerManche);
        },
        etapes: {
          async autorisation() {
            // iPhone : la demande n'est acceptée que pendant une touche du joueur
            if (demande() && !autorise) {
              s.afficher("info", '<h2>Active les mouvements</h2><p>Si ton téléphone demande l\'accès aux mouvements, touche « Autoriser ».</p><button class="btn prim">Activer</button><button class="btn sec">Jouer au doigt</button>');
              const [oui, non] = s.zone.querySelectorAll("button");
              oui.onclick = async () => {
                oui.disabled = non.disabled = true;
                let reponse = "denied";
                try { reponse = await DeviceOrientationEvent.requestPermission(); } catch {}
                if (reponse === "granted") await essayer();
                if (oui.isConnected) annoncerPret();
              };
              non.onclick = () => annoncerPret();
              return;
            }
            s.afficher("info", "<h2>Un instant…</h2>");
            const el = s.zone.firstChild;
            await essayer();
            if (el.isConnected) annoncerPret();
          },
          manche(m) {
            quitter();
            tombes = {};
            doigt = null;
            pret = true;
            const retard = HORLOGE.heure() - m.debut;
            if (retard > 1500) {               // revenu en cours de manche : la bille n'était plus tenue
              tombes[s.moi] = Math.round(Math.min(MAX, retard));
              montrerRestants();
              return void s.repondre({ type: "chute", n: m.n, ms: tombes[s.moi] });
            }
            if (autorise) ecouter(true);
            afficherPlateau(m);
            placer({ x: 0, y: 0 }, 0, [0, 0]);
            s.plan(m.debut, () => jouerManche(m));
          },
          resultat(m) {
            quitter();
            const premiers = m.lignes.filter(l => l.rang === 1);
            s.afficher("liste", `<h2>${premiers.length > 1 ? "Égalité !" : s.nom(premiers[0].id) + " gagne la manche !"}</h2>` +
              s.tableau(m.lignes.map(l => ({ id: l.id, gain: "+" + l.gain, total: m.scores[l.id], info: l.ms === undefined ? "Tient encore !" : "A tenu " + s.virgule(l.ms, 1) + " s" }))));
            SONS.jouer(523, 659, 784);
          },
          arret(m) { quitter(); ecouter(false); s.sortie("Partie arrêtée", m.texte || "Plus personne ne joue."); },
          fin(m) { quitter(); ecouter(false); s.fin(...s.parPoints(m.scores)); }
        },
        etat: id => Object.entries(tombes).filter(([x]) => x !== id).map(([x, ms]) => ({ type: "chute", id: x, ms })),
        autres(m) {
          if (m.type === "capteur") {
            if (!s.hote || !prets) return;
            prets.add(m.id);
            if (s.presents().every(id => prets.has(id))) { prets = null; clearTimeout(attente); s.arbitre(HORLOGE.heure() + 1200, lancerManche); }
            return;
          }
          if (m.type !== "chute") return;
          if (s.hote && chutes && m.n === manche && m.id in scores) { chutes[m.id] ??= m.ms; verifier(); }
          if (m.id !== s.moi && !(m.id in tombes)) {
            tombes[m.id] = m.ms;
            if (s.moi in tombes && s.zone.querySelector(".tetes")) montrerRestants();
          }
        }
      });
    }
  };
})();
