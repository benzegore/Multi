// Les Chaises musicales : téléphones posés et partagés. La musique joue, puis s'arrête à la même heure partout : des chaises surgissent,
// moins nombreuses que les joueurs. La première touche prend la chaise, et c'est le téléphone qui la montre qui le décide.
// Un téléphone ne sait pas qui touche : quand tout est pris, celui qui n'a pas de chaise touche son animal, et confirme.
// La musique est composée au hasard par le code à chaque manche ; seul le téléphone de l'hôte la joue, sinon les décalages s'entendraient.
(() => {
  const MUSIQUE = [5000, 13000];   // durée, tirée au sort : l'arrêt ne se devine pas
  const CROCHE = 190;              // durée d'une croche (ms)
  const CALME = 120;               // trop tôt pour être un réflexe : le doigt tapait au hasard
  const LIMITE = 10000;            // temps pour s'asseoir
  const MARGE = 1000;              // attente des réponses en route
  const ASSIS = 2200;              // tout est pris : le temps de regarder qui est assis
  const DESIGNER = 120000;         // personne ne se désigne : la partie s'arrête
  const SORTIE = 2800, FINALE = 3200, REPRISE = 2600;
  const VIDES = 3;                 // manches de suite sans aucune touche avant d'arrêter
  const chaises = n => n > 8 ? n - 2 : n - 1;      // à plus de 8, deux éliminés à la fois : la partie resterait trop longue

  const CHAISE = '<svg viewBox="0 0 100 120"><g stroke="#111" stroke-width="5" stroke-linejoin="round"><path d="M22 70v46h10V76M78 70v46H68V76" fill="#8a4b1c"/>' +
    '<rect x="20" y="6" width="60" height="58" rx="10" fill="#8a4b1c"/><rect x="29" y="15" width="42" height="40" rx="6" fill="#e3202b"/>' +
    '<path d="M16 62h68l6 20H10z" fill="#e3202b"/></g><path class="coche" d="M30 38l14 15 28-34" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  // un air de 16 temps : degrés d'une gamme majeure, notes de l'accord sur les temps forts ; aucune chanson existante
  function composer(hasard = Math.random) {
    const accords = [0, 5, 3, 4], air = [];
    for (let i = 0; i < 32; i++) {
      const base = accords[i >> 3], avant = air[i - 1] ?? base;
      air.push(i % 4 === 0 ? base + [0, 2, 4, 7][Math.floor(hasard() * 4)] : i % 2 && hasard() < .3 ? null : Math.max(0, Math.min(11, (avant ?? base + 2) + [-2, -1, 1, 2][Math.floor(hasard() * 4)])));
    }
    return { ton: Math.floor(hasard() * 6), air };
  }
  const freq = (ton, degre, octave = 0) => 262 * 2 ** ((ton + [0, 2, 4, 5, 7, 9, 11][((degre % 7) + 7) % 7]) / 12 + Math.floor(degre / 7) + octave);
  function croche(i, { ton, air }) {
    const k = i % 32, base = [0, 5, 3, 4][k >> 3], sons = [];
    if (air[k] != null) sons.push({ f: freq(ton, air[k], 1), d: .17, forme: "square", v: .2 });
    if (k % 2 === 0) sons.push({ f: freq(ton, base + (k % 4 ? 4 : 0), -1), d: .2, forme: "triangle", v: .5 });
    else sons.push({ f: freq(ton, base + 2), d: .07, forme: "triangle", v: .25 }, { f: freq(ton, base + 4), d: .07, forme: "triangle", v: .25 });
    if (k % 4 === 2) sons.push({ vers: 2400, d: .06, v: .3 });
    SONS.scene(sons);
  }

  GAMES.chaises = {
    name: "Les Chaises musicales",
    partage: true,
    plateau: true,
    min: 3,
    consigne: "La musique s'arrête : vite, pose un doigt sur une chaise !",
    regles: {
      geste: "maintenir",
      faire: ["Quand la musique s'arrête, pose un doigt sur une chaise et laisse-le."],
      savoir: [["Chaises", "Une par joueur, mais il en manque une (deux à plus de 8)."],
        ["Éliminé", "Sans chaise ? Touche ton animal et confirme."],
        ["Fin", "« Finale » à deux. Le dernier en jeu gagne."]]
    },
    chaises, composer,
    creer(api) {
      const s = SOCLE(api), ecrans = GAMES.dernier.ecrans(s);

      // ---- arbitrage, chez l'hôte ----
      let vivants = [...s.ids], places = [], phase = "", manche = 0, vides = 0, limite, air;
      const prises = new Set(), chute = {}, gagnees = Object.fromEntries(s.ids.map(id => [id, 0]));
      function lancer() {
        if (vivants.length === 1) return terminer();
        manche++;
        prises.clear();
        places = s.melanger(s.presents().flatMap(tel => [{ tel, zone: 0 }, { tel, zone: 1 }])).slice(0, chaises(vivants.length));
        if (places.length < chaises(vivants.length)) return void s.dire({ type: "arret", texte: "Il n'y a plus assez de téléphones allumés." });
        air = composer();
        phase = "musique";
        const duree = Math.round(MUSIQUE[0] + Math.random() * (MUSIQUE[1] - MUSIQUE[0]));
        limite = s.arbitre(s.dire({ type: "musique", n: manche, duree, places, vivants }, duree + LIMITE + MARGE), () => {
          vides = prises.size ? 0 : vides + 1;
          if (vides === VIDES) return void s.dire({ type: "arret" });
          reprendre("Une chaise est restée vide.");
        });
      }
      function complet() {
        clearTimeout(limite);
        vides = 0;
        phase = "assis";
        limite = s.arbitre(HORLOGE.heure() + ASSIS, () => {
          phase = "designer";
          const fin = s.dire({ type: "designer", n: manche, vivants, combien: vivants.length - places.length }, DESIGNER);
          limite = s.arbitre(fin, () => s.dire({ type: "arret", texte: "Personne ne s'est désigné." }));
        });
      }
      function reprendre(texte) {
        clearTimeout(limite);
        phase = "";
        s.arbitre(s.dire({ type: "reprise", texte }, REPRISE), lancer);
      }
      function sortir(qui) {
        clearTimeout(limite);
        phase = "";
        for (const id of qui) chute[id] = manche;
        vivants = vivants.filter(id => !qui.includes(id));
        for (const id of vivants) gagnees[id]++;
        s.arbitre(s.dire({ type: "sortie", sortis: qui }, SORTIE), vivants.length === 2 ? finale : lancer);
      }
      function finale() { s.arbitre(s.dire({ type: "finale", vivants }, FINALE), lancer); }
      function terminer() {
        const v = id => chute[id] ?? Infinity;
        s.dire({ type: "fin", lignes: s.ids.map(id => ({ id, pts: gagnees[id], rang: 1 + s.ids.filter(x => v(x) > v(id)).length })).sort((a, b) => a.rang - b.rang) });
      }

      return s.jeu({
        lancer,
        // une chaise encore libre est sur ce téléphone : plus personne ne peut la prendre
        sorti(id) { if (phase === "musique" && places.some((p, i) => p.tel === id && !prises.has(i))) reprendre("Un téléphone est sorti du jeu."); },
        etapes: {
          musique(m) {
            s.afficher("chaises", `<div class="zone"></div><div class="zone"></div><div class="ronde" style="--n:${m.vivants.length}">${m.vivants.map((id, i) => `<i style="--i:${i}"><b>${s.badge(id)}</b></i>`).join("")}<em>♪</em></div>`);
            const stop = m.a + m.duree;
            if (s.hote && air) for (let i = 0; i * CROCHE < m.duree - 60; i++) s.plan(m.a + i * CROCHE, () => { if (HORLOGE.heure() < m.a + i * CROCHE + 150) croche(i, air); });
            s.plan(stop, () => {
              s.zone.querySelector(".ronde").remove();
              const depart = performance.now(), zones = s.zone.querySelectorAll(".zone");
              let miennes = 0;
              m.places.forEach((p, i) => {
                if (p.tel !== s.moi) return;
                miennes++;
                const zone = zones[p.zone];
                zone.classList.add("on");
                zone.innerHTML = `<div class="chaise">${CHAISE}</div>`;
                zone.onpointerdown = e => {
                  e.preventDefault();
                  if (zone.classList.contains("prise") || s.contact(e) - depart < CALME) return;
                  zone.classList.add("prise");
                  DESSINS.scintiller(zone, "#00c46a");
                  navigator.vibrate?.(40);
                  SONS.jouer(660);
                  s.repondre({ type: "assis", n: m.n, i }, s.ids.length > 8 ? [450, 1500] : [250, 650, 1500]);
                };
              });
              if (miennes) SONS.surgir();
            });
          },
          designer(m) {
            const choisis = new Set();
            s.afficher("choix", `<h2>${m.combien > 1 ? `Qui sont les ${m.combien} sans chaise ?` : "Qui n'a pas de chaise ?"}</h2><p>${m.combien > 1 ? "Touchez vos animaux" : "Touche ton animal"}, puis confirme.</p>` +
              `<div class="cases${m.vivants.length > 6 ? " dense" : ""}">${m.vivants.map(id => `<button data-id="${id}">${s.badge(id)}<span>${s.nom(id)}</span></button>`).join("")}</div><button class="btn prim" disabled>Confirmer</button>`);
            const ok = s.zone.querySelector(".btn"), cases = [...s.zone.querySelectorAll(".cases button")];
            cases.forEach(b => b.onclick = () => {
              const { id } = b.dataset;
              if (!choisis.delete(id)) {
                if (choisis.size === m.combien) choisis.delete([...choisis][0]);      // le dernier choix remplace le plus ancien
                choisis.add(id);
              }
              cases.forEach(x => x.classList.toggle("choisi", choisis.has(x.dataset.id)));
              ok.disabled = choisis.size !== m.combien;
            });
            ok.onclick = () => { ok.disabled = true; s.repondre({ type: "debout", n: m.n, qui: [...choisis] }); };
          },
          sortie: ecrans.sortie, finale: ecrans.finale, reprise: ecrans.reprise,
          fin(m) { s.fin(s.gagnant(m.lignes[0].id), m.lignes.map(l => ({ ...l, unite: l.pts > 1 ? "chaises" : "chaise" }))); }
        },
        autres(m) {
          if (!s.hote || m.n !== manche) return;
          if (m.type === "assis" && phase === "musique") { prises.add(m.i); if (prises.size === places.length) complet(); }
          else if (m.type === "debout" && phase === "designer" && m.qui.length === vivants.length - places.length && m.qui.every(id => vivants.includes(id))) sortir(m.qui);
        }
      });
    }
  };
})();
