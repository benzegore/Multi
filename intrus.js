// L'Intrus : toutes les zones de tous les téléphones montrent le même dessin, sauf une.
// Téléphones posés et partagés : on ne sait pas qui touche, donc le téléphone touché le demande.
(() => {
  const PAUSE = [1500, 3500];    // écran d'attente avant l'apparition
  const LIMITE = 25000;          // personne n'a trouvé
  const TRI = 300;               // attente d'une touche plus ancienne venant d'un autre téléphone
  const QUI = 15000;             // temps pour dire qui a touché
  const POINTS = 3500, VIDES = 3;

  // Différences de plus en plus petites. Jamais la taille ni l'inclinaison : les téléphones
  // n'ont pas tous la même taille d'écran et ne sont pas posés dans le même sens.
  const autre = (n, x) => (x + 1 + Math.floor(Math.random() * (n - 1))) % n;
  const NIVEAUX = [
    b => ({ s: autre(16, b.s) }),
    b => ({ c: autre(8, b.c) }),
    b => ({ points: b.points > 5 ? b.points - 3 : b.points + 3 }),
    () => ({ trou: 1 }),
    () => ({ jaune: 1 }),
    b => ({ points: b.points + 2 }),
    b => ({ points: b.points + 1 }),
    b => ({ manque: 1 })
  ];
  function tirer(manche, manches) {
    const rang = Math.min(NIVEAUX.length - 1, Math.floor((manche - 1) * NIVEAUX.length / manches));
    const base = { s: Math.floor(Math.random() * 16), c: Math.floor(Math.random() * 8), points: rang === 6 ? 7 + Math.floor(Math.random() * 3) : 4 + Math.floor(Math.random() * 4) };
    if (rang === 7) base.points = 12;
    return { base, intrus: { ...base, ...NIVEAUX[rang](base) } };
  }
  function carte({ s, c, points, trou, jaune, manque }) {
    const ronds = Array.from({ length: points }, (_, i) => {
      if (manque && !i) return "";
      const a = i * 2 * Math.PI / points - Math.PI / 2, or = jaune && !i;
      return `<circle cx="${(50 + 38 * Math.cos(a)).toFixed(1)}" cy="${(50 + 38 * Math.sin(a)).toFixed(1)}" r="4.6" fill="${or ? "#ffd60a" : "#111"}" stroke="#111" stroke-width="${or ? 1.5 : 0}"/>`;
    }).join("");
    return `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="47" fill="#fff" stroke="#111" stroke-width="4"/>${ronds}${symbole(s, 50, 50, 42, "#111", COULEURS[c])}` +
      (trou ? '<circle cx="50" cy="50" r="4.5" fill="#fff" stroke="#111" stroke-width="2"/>' : "") + "</svg>";
  }

  GAMES.intrus = {
    name: "L'Intrus",
    plateau: true,
    partage: true,
    min: 2,
    reglages: { manches: 8 },
    consigne: "Un seul dessin est différent des autres. Sois le premier à le toucher !",
    regles: [
      "Toutes les zones montrent le même dessin, sauf une : l'intrus.",
      "Cherche-le sur tous les téléphones et touche-le en premier : +1 point.",
      "Si tu touches un mauvais dessin : −1 point.",
      "Le téléphone touché demande qui l'a touché. La différence devient de plus en plus petite."
    ],
    tirer, carte,
    creer(api) {
      const s = SOCLE(api), manches = api.manches;
      let ouverte = null;                // manche en cours sur ce téléphone, tant qu'on peut toucher

      const deux = f => `<div class="tuile">${f(0)}</div><div class="tuile">${f(1)}</div>`;
      function toucher(m, i, e) {
        if (ouverte !== m) return;
        ouverte = null;
        const bon = m.tel === s.moi && m.i === i, tuile = s.zone.querySelectorAll(".tuile")[i];
        if (bon) DESSINS.scintiller(tuile, 0); else tuile.classList.add("rate");
        navigator.vibrate?.(40);
        SONS.jouer(660);
        s.repondre({ type: "touche", n: m.n, i, h: HORLOGE.heure() - (performance.now() - s.contact(e)) }, [80, 180, 1500]);
      }

      // ---- arbitrage, chez l'hôte ----
      const scores = Object.fromEntries(s.ids.map(id => [id, 0]));
      let manche = 0, vides = 0, tirage, touches = null, question = null, limite;
      function lancer() {
        if (manche === manches) return void s.dire({ type: "fin", scores });
        manche++;
        touches = [];
        const pause = PAUSE[0] + Math.random() * (PAUSE[1] - PAUSE[0]), debut = HORLOGE.heure() + 500 + pause;
        tirage = { n: manche, tel: s.auHasard(s.presents()), i: Math.random() < .5 ? 0 : 1, ...tirer(manche, manches) };
        s.dire({ type: "manche", ...tirage, debut }, pause + LIMITE + 1000);
        limite = s.arbitre(debut + LIMITE + 1000, () => { touches = null; vides++; compter(null, 0); });
      }
      function juger() {
        clearTimeout(limite);
        vides = 0;
        const t = touches.sort((a, b) => a.h - b.h)[0], bon = t.id === tirage.tel && t.i === tirage.i;
        touches = null;
        question = { bon, tel: t.id };
        limite = s.arbitre(s.dire({ type: "qui", ...tirage, bon, touche: t.id, j: t.i }, QUI), () => compter(null, 0));
      }
      function compter(id, pts) {
        clearTimeout(limite);
        question = null;
        if (vides === VIDES) return void s.dire({ type: "arret" });
        if (id) scores[id] += pts;
        s.arbitre(s.dire({ type: "points", ...tirage, qui: id, pts, scores: { ...scores } }, id ? POINTS : POINTS + 1500), lancer);
      }

      return s.jeu({
        lancer,
        etapes: {
          manche(m) {
            ouverte = null;
            s.afficher("info", `<p>Manche ${m.n} / ${manches}</p><h2>Cherche l'intrus…</h2>`);
            s.plan(m.debut, () => {
              s.afficher("grille", deux(i => carte(m.tel === s.moi && m.i === i ? m.intrus : m.base)));
              ouverte = m;
              s.zone.querySelectorAll(".tuile").forEach((el, i) => { el.onpointerdown = e => { e.preventDefault(); toucher(m, i, e); }; });
            });
          },
          qui(m) {
            ouverte = null;
            if (m.touche !== s.moi) {
              return s.afficher("info", `<h2>${m.bon ? "Trouvé !" : "Raté !"}</h2><p>Dis qui a touché, sur le téléphone de</p><div class="porteur">${s.badge(m.touche)}</div><h3>${s.nom(m.touche)}</h3>`);
            }
            s.afficher("choix", `<h2>${m.bon ? "Trouvé !" : "Raté !"}</h2><p>Qui a touché ici ? (${m.bon ? "+1" : "−1"})</p><div class="cases${s.ids.length > 8 ? " dense" : ""}">` +
              s.joueurs.map(j => `<button data-id="${j.id}">${DESSINS.badge(j.c)}<span>${DESSINS.nomHtml(j)}</span></button>`).join("") + `</div><button class="btn sec">Personne</button>`);
            // le doigt qui vient de toucher la zone ne doit pas répondre par accident
            s.apres(400, () => s.zone.querySelectorAll("button").forEach(b => {
              b.onclick = () => {
                s.zone.querySelectorAll("button").forEach(x => { x.disabled = true; });
                b.classList.add("choisi");
                s.repondre({ type: "auteur", n: m.n, qui: b.dataset.id || null });
              };
            }));
          },
          points(m) {
            ouverte = null;
            const lignes = s.parPoints(m.scores)[1].map(l => ({ id: l.id, total: l.pts, gain: l.id === m.qui ? m.pts > 0 ? "+1" : "−1" : "" }));
            s.afficher("liste", `<h2>${m.qui ? s.nom(m.qui) + (m.pts > 0 ? " marque !" : " perd un point") : "Pas de point"}</h2>` +
              `<div class="solution"><div>${carte(m.base)}Les autres</div><div>${carte(m.intrus)}L'intrus</div></div>` + s.tableau(lignes));
            SONS.jouer(...(m.pts > 0 ? [523, 659] : [220, 165]));
          },
          fin(m) { s.fin(...s.parPoints(m.scores)); }
        },
        autres(m) {
          if (!s.hote || m.n !== manche) return;
          if (m.type === "touche" && touches && !touches.some(t => t.id === m.id)) {
            touches.push(m);
            if (touches.length === 1) s.arbitre(HORLOGE.heure() + TRI, juger);
          } else if (m.type === "auteur" && question?.tel === m.id) {
            compter(m.qui in scores ? m.qui : null, m.qui ? question.bon ? 1 : -1 : 0);
          }
        }
      });
    }
  };
})();
