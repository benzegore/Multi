// L'Intrus : chacun son téléphone. Tous affichent la même grille de dessins identiques, sauf un.
// Le premier qui touche l'intrus sur son écran marque le point. Chaque téléphone mesure son temps
// depuis l'apparition de sa grille : le réseau ne change pas le vainqueur.
(() => {
  const PAUSE = [1500, 3500];    // écran d'attente avant l'apparition
  const LIMITE = 25000;          // personne n'a trouvé
  const TRI = 700;               // attente d'un joueur plus rapide dont la réponse est encore en route
  const BLOCAGE = 1500;          // après une erreur, l'écran ne répond plus pendant BLOCAGE ms
  const POINTS = 4500, VIDES = 3;

  // Différences de plus en plus petites, dans une grille de plus en plus grande [colonnes, lignes].
  const GRILLES = [[2, 3], [3, 3], [3, 4], [3, 4], [3, 5], [3, 5], [3, 5], [4, 5]];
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
    return { base, grille: GRILLES[rang], intrus: { ...base, ...NIVEAUX[rang](base) } };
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
    min: 2,
    reglages: { manches: 8 },
    consigne: "Garde ton téléphone en main. Sois le premier à toucher le dessin différent !",
    regles: {
      geste: "choisir",
      faire: ["Cherche le dessin différent des autres et touche-le le premier."],
      savoir: [["Points", "+1 au plus rapide. −1 si tu touches un mauvais dessin."],
        ["Attention", "L'intrus n'est pas à la même place chez les autres."],
        ["Manches", "La différence devient de plus en plus petite."]]
    },
    tirer, carte,
    creer(api) {
      const s = SOCLE(api), manches = api.manches;
      // manche en cours sur ce téléphone ; essai = { v, fautes, ms } : état complet, donc un message perdu est rattrapé
      let ouverte = null, essai, apparu = 0, bloque = 0;

      function toucher(m, el, bon, e) {
        const t = s.contact(e);
        if (ouverte !== m || t < bloque) return;
        navigator.vibrate?.(40);
        essai.v++;
        if (bon) {
          ouverte = null;
          essai.ms = Math.round(t - apparu);
          DESSINS.scintiller(el, s.couleur(s.moi));
          el.classList.add("trouve");
          SONS.jouer(660);
        } else {
          essai.fautes++;
          bloque = t + BLOCAGE;
          el.classList.add("rate");
          s.zone.classList.add("bloquee");
          s.apres(BLOCAGE, () => { s.zone.classList.remove("bloquee"); el.classList.remove("rate"); });
          SONS.jouer(220, 165);
        }
        s.repondre({ type: "essai", n: m.n, ...essai }, [120, 1200]);
      }

      // ---- arbitrage, chez l'hôte ----
      const scores = Object.fromEntries(s.ids.map(id => [id, 0]));
      let manche = 0, vides = 0, tirage, essais = null, limite, tri;
      function lancer() {
        if (manche === manches) return void s.dire({ type: "fin", scores });
        manche++;
        essais = {};
        tri = null;
        const pause = PAUSE[0] + Math.random() * (PAUSE[1] - PAUSE[0]), debut = HORLOGE.heure() + 500 + pause;
        tirage = { n: manche, ...tirer(manche, manches) };
        s.dire({ type: "manche", ...tirage, debut }, pause + LIMITE + 1000);
        limite = s.arbitre(debut + LIMITE + 1000, juger);
      }
      function juger() {
        clearTimeout(limite);
        clearTimeout(tri);
        vides = Object.keys(essais).length ? 0 : vides + 1;
        if (vides === VIDES) return void s.dire({ type: "arret" });
        const temps = Object.values(essais).map(e => e.ms).filter(ms => ms !== undefined), record = Math.min(...temps);
        const lignes = s.ids.map(id => {
          const { ms, fautes = 0 } = essais[id] || {}, gagne = ms !== undefined && ms === record;   // ex æquo : un point chacun
          const gain = (gagne ? 1 : 0) - fautes;
          scores[id] += gain;
          return { id, ms, fautes, gagne, gain };
        });
        essais = null;
        s.arbitre(s.dire({ type: "points", ...tirage, lignes, scores: { ...scores } }, POINTS), lancer);
      }

      return s.jeu({
        lancer,
        etapes: {
          manche(m) {
            ouverte = null;
            s.afficher("info", `<p>Manche ${m.n} / ${manches}</p><h2>Cherche l'intrus…</h2>`);
            const [colonnes, rangees] = m.grille, total = colonnes * rangees;
            const place = Math.floor(Math.random() * total);     // tirée sur chaque téléphone : copier sur le voisin ne sert à rien
            s.plan(m.debut, () => requestAnimationFrame(() => {
              s.afficher("cartes", Array.from({ length: total }, (_, i) => `<div class="carton-intrus">${carte(i === place ? m.intrus : m.base)}</div>`).join(""));
              s.zone.style.setProperty("--colonnes", colonnes);
              s.zone.style.setProperty("--rangees", rangees);
              essai = { v: Math.round(HORLOGE.heure()), fautes: 0 };      // v : plus grand à chaque retour dans la partie
              bloque = 0;
              apparu = HORLOGE.surgie(m.debut);
              ouverte = m;
              SONS.surgir();
              [...s.zone.children].forEach((el, i) => { el.onpointerdown = e => { e.preventDefault(); toucher(m, el, i === place, e); }; });
            }));
          },
          points(m) {
            ouverte = null;
            const gagnants = m.lignes.filter(l => l.gagne), de = Object.fromEntries(m.lignes.map(l => [l.id, l]));
            const titre = !gagnants.length ? "Personne n'a trouvé" : gagnants.length > 1 ? "Ex æquo !" : s.nom(gagnants[0].id) + " marque !";
            const info = l => [l.ms === undefined ? "" : s.virgule(l.ms) + " s", l.fautes ? l.fautes + (l.fautes > 1 ? " erreurs" : " erreur") : ""].filter(Boolean).join(", ");
            s.afficher("liste", `<h2>${titre}</h2><div class="solution"><div>${carte(m.base)}Les autres</div><div>${carte(m.intrus)}L'intrus</div></div>` +
              s.tableau(s.parPoints(m.scores)[1].map(({ id, pts }) => ({ id, total: String(pts).replace("-", "−"), info: info(de[id]),
                gain: de[id].gain ? (de[id].gain > 0 ? "+" : "−") + Math.abs(de[id].gain) : "" }))));
            SONS.jouer(...(gagnants.length ? [523, 659] : [220, 165]));
          },
          fin(m) { const [titre, lignes] = s.parPoints(m.scores); s.fin(titre, lignes.map(l => ({ ...l, pts: String(l.pts).replace("-", "−") }))); }
        },
        autres(m) {
          if (m.type !== "essai" || !s.hote || !essais || m.n !== manche || !(m.id in scores)) return;
          if ((essais[m.id]?.v || 0) >= m.v) return;            // doublon ou message en retard
          essais[m.id] = { v: m.v, fautes: m.fautes, ms: m.ms };
          if (m.ms !== undefined && !tri) tri = s.arbitre(HORLOGE.heure() + TRI, juger);
        }
      });
    }
  };
})();
