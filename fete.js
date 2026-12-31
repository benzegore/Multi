// Fête du gagnant, seulement sur SON téléphone (demande de BEN) : un canon à confettis surgit et tire, puis une foule applaudit. Lancée par app.js à l'affichage de la page
// de fin, et par les tournois dès la page « … gagne la finale ! ». Une seule explosion par partie.
// Plusieurs vainqueurs (ex æquo, équipe) : chacun de leurs téléphones fait la fête. Victoire de tous, ou d'une équipe sans
// téléphone à elle (La Taupe) : tous les téléphones.
// Tous les sons sont calculés ici, sans enregistrement : rien à créditer. Chaque téléphone tire au sort ses applaudisseurs.
window.FETE = (() => {
  const ATTENTE = 420;                 // le canon arrive, puis tire (ms)
  const FOULE = 6.5;                   // durée des applaudissements (s)
  const TEINTES = ["#ff2d3d", "#ffd60a", "#1597e5", "#00c46a", "#ff7bc1", "#ffffff", "#ff8c00"];
  const CANON = `<svg viewBox="0 0 200 200" width="200" height="200"><g stroke="#111" stroke-width="7" stroke-linejoin="round"><g class="tube"><path d="M36 128 118 38l46 42-82 90q-24 14-42-4t-4-38z" fill="#e3202b"/><path d="m62 100 46 42M88 71l46 42" stroke="#ffd60a" stroke-width="12"/><path d="m108 32 62 56 12-13-62-56z" fill="#ffd60a"/></g><circle cx="66" cy="154" r="34" fill="#1597e5"/><path d="M66 120v68M32 154h68" fill="none"/><circle cx="66" cy="154" r="8" fill="#fff"/></g></svg>`;
  let faite = false, toile, canon, image, minuteurs = [], sons = [], bruits;

  // ---- sons : tableaux d'échantillons entre -1 et 1 ----
  const hasard = () => Math.random() * 2 - 1;
  function normaliser(x, crete) {
    let m = 0;
    for (const v of x) m = Math.max(m, Math.abs(v));
    for (let i = 0; i < x.length; i++) x[i] *= crete / m;
    return x;
  }
  // coup sourd qui descend, souffle qui s'éteint, puis papiers qui crépitent
  function explosion(hz) {
    const x = new Float32Array(hz * 1.3);
    let phase = 0, grave = 0, moyen = 0, avant = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / hz, b = hasard();
      phase += 2 * Math.PI * (55 + 190 * Math.exp(-t * 22)) / hz;
      grave += (b - grave) * .12;
      moyen += (b - moyen) * .5;
      const aigu = b - avant;
      avant = b;
      x[i] = Math.min(1, t * 900) * (1.1 * Math.sin(phase) * Math.exp(-t * 11) + 2.4 * grave * Math.exp(-t * 9) + 1.5 * moyen * Math.exp(-t * 11)) + .05 * aigu * Math.exp(-t * 3.2) * Math.min(1, t * 8);
    }
    for (let k = 0; k < 55; k++) {     // crépitement
      const d = Math.floor((.08 + 1.05 * Math.random() ** 1.6) * hz), v = .22 * Math.random() * (1 - d / x.length);
      for (let i = 0, n = hz * .004; i < n && d + i < x.length; i++) x[d + i] += v * hasard() * (1 - i / n);
    }
    // saturation douce : les petits haut-parleurs ne rendent pas les graves, ses harmoniques si
    for (let i = 0; i < x.length; i++) x[i] = Math.tanh(1.8 * x[i]);
    return normaliser(x, 1);
  }
  // une vingtaine de personnes, chacune avec son rythme et le timbre de ses mains, sur une rumeur de salle
  function foule(hz) {
    const x = new Float32Array(hz * FOULE), force = t => Math.min(1, t / .5) * Math.min(1, (FOULE - t) / 3) ** 1.3;
    for (let p = 0; p < 22; p++) {
      const pas = .17 + Math.random() * .1, loin = .25 + .75 * Math.random(), f = 1000 + 2300 * Math.random(), arret = FOULE - 2.2 * Math.random();
      const r = Math.exp(-Math.PI * 420 / hz), a = 2 * r * Math.cos(2 * Math.PI * f / hz);
      for (let t = Math.random() * .7; t < arret; t += pas * (.88 + .24 * Math.random())) {
        const d = Math.floor(t * hz), n = Math.min(Math.floor(hz * .045), x.length - d), v = loin * force(t) * (.7 + .3 * Math.random());
        for (let i = 0, y1 = 0, y2 = 0; i < n; i++) {
          const y = hasard() * Math.exp(-i / hz * 190) + a * y1 - r * r * y2;
          y2 = y1;
          y1 = y;
          x[d + i] += v * y * .12;
        }
      }
    }
    let bas = 0, haut = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / hz;
      bas += (hasard() - bas) * .13;
      haut += (bas - haut) * .04;
      x[i] += .1 * (bas - haut) * force(t) * (1 + .3 * Math.sin(t * 5.1) * Math.sin(t * 1.7));
    }
    // resserre les écarts : plus fort sur un petit haut-parleur, sans craquement
    normaliser(x, 1);
    for (let i = 0; i < x.length; i++) x[i] = Math.tanh(4.5 * x[i]);
    return normaliser(x, 1);
  }
  // calculés pendant la lecture des règles, pour ne pas ralentir la page de fin
  function preparer() {
    if (!bruits) { const hz = 32000; bruits = { hz, explosion: explosion(hz), foule: foule(hz) }; }
    return bruits;
  }

  // ---- confettis ----
  function tirer(teinte, doux, epargner) {
    cancelAnimationFrame(image);
    toile?.remove();
    toile = document.createElement("canvas");
    toile.className = "confettis";
    document.body.append(toile);
    const L = innerWidth, H = innerHeight, d = Math.min(2, devicePixelRatio || 1), c = toile.getContext("2d");
    toile.width = L * d;
    toile.height = H * d;
    const calme = matchMedia("(prefers-reduced-motion:reduce)").matches, teintes = [...TEINTES, teinte, teinte].filter(Boolean);
    const grains = Array.from({ length: calme ? 30 : doux ? 70 : 170 }, (_, i) => {
      const g = { l: 7 + 8 * Math.random(), h: 5 + 7 * Math.random(), a: 6.3 * Math.random(), va: 9 * hasard(), p: 6.3 * Math.random(), vp: 5 + 7 * Math.random(), c: teintes[i % teintes.length], rond: i % 5 === 0 };
      // tir depuis la gueule du canon, vers le haut et la droite ; sinon, simple pluie
      if (calme || doux) return { ...g, x: L * Math.random(), y: -H * .6 * Math.random() - 10, vx: 20 * hasard(), vy: calme ? 90 : 160 };
      // l'air les arrête après un chemin d'environ vitesse / 2,6 : la vitesse est choisie pour couvrir tout l'écran
      const x = Math.min(42 * Math.min(L, H) / 100, 190) * .75;
      return { ...g, x, y: H - x, vx: 2.6 * ((L * 1.05) * Math.random() - x * .8), vy: -2.6 * H * (.3 + .85 * Math.random()) };
    });
    let avant = performance.now();
    const page = document.querySelector("#fin:not([hidden])") ? "fin" : "jeu";
    (function trame(t) {
      const dt = Math.min(.04, Math.max(0, (t - avant) / 1000));
      avant = t;
      c.setTransform(d, 0, 0, d, 0, 0);
      c.clearRect(0, 0, L, H);
      let reste = 0;
      for (const g of grains) {
        const frein = Math.exp(-2.6 * dt);
        g.vx *= frein;
        g.vy = g.vy * frein + 430 * dt * (calme ? .5 : 1);
        g.p += g.vp * dt;
        g.a += g.va * dt * .5;
        g.x += (g.vx + 34 * Math.sin(g.p * .6)) * dt;
        g.y += g.vy * dt;
        if (g.y > H + 20) continue;
        reste++;
        c.save();
        c.translate(g.x, g.y);
        c.rotate(g.a);
        c.scale(1, Math.cos(g.p));
        c.fillStyle = g.c;
        c.strokeStyle = "#111";
        c.lineWidth = 1.5;
        c.beginPath();
        if (g.rond) c.arc(0, 0, g.h * .7, 0, 7); else c.rect(-g.l / 2, -g.h / 2, g.l, g.h);
        c.fill();
        c.stroke();
        c.restore();
      }
      // les confettis passent derrière le nom et le symbole du gagnant
      for (const el of document.querySelectorAll(epargner)) {
        const r = el.getBoundingClientRect();
        c.clearRect(r.left - 3, r.top - 3, r.width + 6, r.height + 6);
      }
      if (reste && !document.getElementById(page).hidden) image = requestAnimationFrame(trame);
      else { toile?.remove(); toile = null; }
    })(avant);
  }

  // à n'appeler que sur le téléphone d'un gagnant. n : nombre de téléphones qui font la fête ; teinte : couleur du gagnant ; epargner : éléments à ne pas couvrir
  function lancer({ n = 1, teinte, epargner }) {
    // déjà fêté sur la page de la finale : quelques confettis de plus, sans second coup de canon
    if (faite) return tirer(teinte, true, epargner);
    faite = true;
    canon = document.createElement("div");
    canon.className = "canon";
    canon.setAttribute("aria-hidden", "true");
    canon.innerHTML = CANON;
    document.body.append(canon);
    preparer();
    minuteurs = [setTimeout(() => {
      canon.classList.add("feu");
      tirer(teinte, false, epargner);
      // plus il y a de téléphones en fête, moins chacun joue fort
      const part = n ** -.25;
      sons = [SONS.echantillons(bruits.explosion, bruits.hz, part), SONS.echantillons(bruits.foule, bruits.hz, part, .35)];
    }, ATTENTE), setTimeout(() => { canon?.remove(); canon = null; }, 2600)];
  }
  // confettis et son s'arrêtent quand on quitte la page ; prêt pour la partie suivante
  function arreter() {
    faite = false;
    minuteurs.forEach(clearTimeout);
    cancelAnimationFrame(image);
    toile?.remove();
    canon?.remove();
    toile = canon = null;
    sons.forEach(taire => taire?.());
    sons = [];
  }
  // page de fin. victoire : précisée par les jeux sans rang ; sinon il faut un premier, et quelqu'un derrière lui
  function fin(victoire, n) {
    const lignes = [...document.querySelectorAll("#classement li")], rang = l => l.querySelector(".rang")?.textContent;
    const premiers = lignes.filter(l => rang(l) === "1");
    if (!(victoire ?? (premiers.length && premiers.length < lignes.length))) return;
    if (premiers.length && !premiers.some(x => x.classList.contains("toi"))) return;   // téléphone d'un perdant
    const l = premiers[0] || lignes[0];
    lancer({ n: premiers.length || n, teinte: l?.style.getPropertyValue("--c"), epargner: "#verdict,#classement .r1" });
  }
  return { lancer, fin, arreter, preparer, explosion, foule };
})();
