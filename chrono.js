// Le Chrono : appuyer pile au bout de 7 secondes, sans compteur. Le plus loin du compte est éliminé.
// Chaque téléphone mesure son temps depuis son propre signal de départ : le réseau ne change rien.
(() => {
  const CIBLE = 7000;
  const PRET = 2500;             // « Prépare-toi » avant le signal
  const LIMITE = 14000;          // sans appui au bout de LIMITE ms : éliminé
  const CALME = 500;             // ignore le doigt encore posé au signal
  const MARGE = 1500, BILAN = 6000;
  const BEAUCOUP = 8;            // au-delà, deux éliminés par manche, pour que la partie ne traîne pas
  const VIDES = 3;               // manches de suite sans aucun appui avant d'arrêter

  // qui sort, d'après { id: ms } ; liste vide = manche à rejouer
  function eliminer(vivants, temps) {
    const muets = vivants.filter(id => !(id in temps));
    if (muets.length) return muets.length === vivants.length ? [] : muets;
    const ecart = id => Math.abs(temps[id] - CIBLE);
    const tri = [...vivants].sort((a, b) => ecart(b) - ecart(a));
    const seuil = ecart(tri[(vivants.length > BEAUCOUP ? 2 : 1) - 1]);
    const sortis = tri.filter(id => ecart(id) >= seuil);
    return sortis.length === vivants.length ? [] : sortis;
  }

  GAMES.chrono = {
    name: "Le Chrono",
    plateau: true,
    min: 2,
    consigne: "Garde ton téléphone en main. Appuie pile au bout de 7 secondes !",
    regles: {
      geste: "taper",
      faire: ["Au signal, compte 7 secondes dans ta tête.", "Appuie quand tu penses y être."],
      savoir: [["Attention", "Aucun compteur ne s'affiche."],
        ["Éliminé", "Le plus loin du compte. Les deux plus loin à plus de 8 joueurs."],
        ["Fin", "Le dernier en jeu gagne."]]
    },
    eliminer,
    creer(api) {
      const s = SOCLE(api);
      let ouvert = null;                 // { n, depart } tant qu'on peut appuyer

      s.zone.onpointerdown = e => {
        if (!ouvert) return;
        e.preventDefault();
        const ms = Math.round(s.contact(e) - ouvert.depart);
        if (ms < CALME) return;
        const { n } = ouvert;
        ouvert = null;
        s.afficher("chrono note", "<h2>C'est noté !</h2><p>On attend les autres…</p>");
        DESSINS.scintiller(s.zone, s.couleur(s.moi));
        navigator.vibrate?.(40);
        SONS.jouer(660);
        s.repondre({ type: "appui", n, ms });
      };

      // ---- arbitrage, chez l'hôte ----
      let vivants = [...s.ids], temps = null, manche = 0, vides = 0, limite;
      const chute = {}, meilleur = {};
      function lancer() {
        if (vivants.length === 1) return terminer();
        manche++;
        temps = {};
        const signal = HORLOGE.heure() + 500 + PRET;
        s.dire({ type: "manche", n: manche, vivants, signal }, PRET + LIMITE + MARGE);
        limite = s.arbitre(signal + LIMITE + MARGE, juger);
      }
      function juger() {
        clearTimeout(limite);
        const sortis = eliminer(vivants, temps);
        vides = Object.keys(temps).length ? 0 : vides + 1;
        if (vides === VIDES) return void s.dire({ type: "arret" });
        const ecart = id => id in temps ? Math.abs(temps[id] - CIBLE) : Infinity;
        for (const id in temps) meilleur[id] = Math.min(meilleur[id] ?? Infinity, ecart(id));
        for (const id of sortis) chute[id] = manche;
        const lignes = [...vivants].sort((a, b) => ecart(a) - ecart(b) || 0).map(id => ({ id, ms: temps[id], sorti: sortis.includes(id) }));
        temps = null;
        vivants = vivants.filter(id => !sortis.includes(id));
        s.arbitre(s.dire({ type: "bilan", lignes, n: manche }, BILAN), lancer);
      }
      function terminer() {
        const v = id => chute[id] ?? Infinity;
        s.dire({ type: "fin", lignes: s.ids.map(id => ({ id, ecart: meilleur[id], rang: 1 + s.ids.filter(x => v(x) > v(id)).length })).sort((a, b) => a.rang - b.rang) });
      }

      return s.jeu({
        lancer,
        etapes: {
          manche(m) {
            ouvert = null;
            const joue = m.vivants.includes(s.moi), titre = m.vivants.length === 2 ? "Finale" : "Manche " + m.n;
            const duel = m.vivants.length === 2 ? `<p>${m.vivants.map(s.nom).join(" contre ")}</p>` : "";
            s.afficher("chrono", joue ? `<p>${titre}</p>${duel}<h2>Prépare-toi…</h2>` : `<p>${titre}</p>${duel}<h2>Tu es éliminé</h2><p>Regarde les autres compter.</p>`);
            if (!joue) return;
            s.plan(m.signal, () => requestAnimationFrame(() => {
              s.afficher("chrono top", "<h2>Compte !</h2><p>Appuie à 7 secondes.</p>");
              ouvert = { n: m.n, depart: performance.now() };
              SONS.jouer(880);
              s.apres(900, () => { if (ouvert) s.zone.className = "chrono"; });
              s.apres(LIMITE, () => { if (ouvert) { ouvert = null; s.afficher("chrono", "<h2>Trop tard !</h2>"); } });
            }));
          },
          bilan(m) {
            ouvert = null;
            const sortis = m.lignes.filter(l => l.sorti);
            s.afficher("liste", `<h2>${sortis.length ? sortis.length > 1 ? "Éliminés !" : s.nom(sortis[0].id) + " est éliminé !" : "Personne n'est éliminé !"}</h2>` +
              s.tableau(m.lignes.map(l => ({ id: l.id, classe: l.sorti ? "sorti" : "", gain: l.ms === undefined ? "–" : s.virgule(l.ms) + " s",
                info: l.ms === undefined ? "N'a pas appuyé" : l.ms === CIBLE ? "Pile !" : s.virgule(Math.abs(l.ms - CIBLE)) + (l.ms < CIBLE ? " s trop tôt" : " s trop tard") }))) +
              (sortis.length ? "" : "<p>On rejoue la manche.</p>"));
            SONS.jouer(...(sortis.some(l => l.id === s.moi) ? [220, 165] : [523, 659]));
          },
          fin(m) {
            s.fin(s.gagnant(m.lignes[0].id), m.lignes.map(l => l.ecart == null ? { ...l, pts: "–" } : { ...l, pts: s.virgule(l.ecart), unite: "s d'écart" }));
          }
        },
        autres(m) {
          if (m.type !== "appui" || !s.hote || !temps || m.n !== manche || m.id in temps || !vivants.includes(m.id)) return;
          temps[m.id] = m.ms;
          if (s.presents(vivants).every(id => id in temps)) juger();
        }
      });
    }
  };
})();
