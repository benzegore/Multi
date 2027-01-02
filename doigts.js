// Doigts mêlés : téléphones posés et partagés. L'animal d'un joueur surgit, il pose un doigt dessus et ne le lâche plus ; puis il surgit ailleurs,
// encore et encore. Quand un joueur a son maximum de doigts posés, sa plus ancienne place s'efface et il peut la lâcher. Le premier qui lâche est éliminé.
// L'hôte annonce toute la manche d'un coup, aucun message ne circule ensuite : chaque téléphone surveille ses places et ne signale qu'une faute.
// Limite : un iPhone suit 5 doigts ; au sixième, il annule toutes les touches (« pointercancel »). D'où 4 places au plus par téléphone,
// et du temps pour reposer ses doigts après une annulation, qui n'est la faute de personne.
(() => {
  const PLACES = 4;                       // par téléphone, doigts qui viennent d'être libérés compris
  const MAIN = 4;                         // doigts au plus par joueur
  const PREMIER = 6000;                   // temps pour poser le premier doigt
  const RYTHME = [4800, 2600, 220];       // temps pour chaque doigt suivant : au début, au plus court, gagné à chaque fois
  const TOURS = 14;                       // animaux par joueur et par manche, au plus
  const REBOND = 350;                     // doigt relevé moins longtemps que ça : contact perdu, pas une faute
  const ANNULE = 3000;                    // touches annulées par le téléphone : temps pour tout reposer
  const ROUTE = 800;                      // attente des fautes en route avant de juger
  const SORTIE = 3000, FINALE = 3200, REPRISE = 2800;
  const VIDES = 3;
  const CASES = [[28, 19], [72, 19], [28, 50], [72, 50], [28, 81], [72, 81]];      // centres, en % de l'écran : loin des bords

  // places : [joueur, téléphone, case, tour où elle surgit, tour où elle s'efface (TOURS : jamais)], en indices ; null s'il manque de la place
  function programme(joueurs, telephones, melanger) {
    if (joueurs > telephones * PLACES) return null;
    const max = Math.max(1, Math.min(MAIN, Math.floor(telephones * (PLACES - 1) / joueurs))), ecart = telephones <= 4 ? 3 : 2;      // ecart : téléphones différents par joueur
    const tout = [], mains = Array.from({ length: joueurs }, () => []), tels = [...Array(telephones).keys()];
    for (let t = 0; t < TOURS; t++) for (const q of melanger([...mains.keys()])) {
      const main = mains[q], libere = main.length >= max ? main[0] : null, reste = libere ? main.slice(1) : main;
      const sur = k => tout.filter(p => p[1] === k && p[4] >= t), deja = new Set(reste.map(p => p[1])), dernier = main.at(-1)?.[1];
      const libres = tels.filter(k => sur(k).length < PLACES);
      let choix = libres.filter(k => k !== dernier && (deja.size < ecart || deja.has(k)));
      if (!choix.length) choix = libres;
      if (!choix.length) continue;                                // pas de place ce tour-ci : il garde ses doigts
      const charge = Math.min(...choix.map(k => sur(k).length)), k = melanger(choix.filter(k => sur(k).length <= charge + 1))[0];
      const prises = sur(k).map(p => p[2]), c = melanger(CASES.map((_, i) => i).filter(i => !prises.includes(i)))[0];
      if (libere) { libere[4] = t; main.shift(); }
      const place = [q, k, c, t, TOURS];
      tout.push(place);
      main.push(place);
    }
    return tout;
  }
  const debutDe = t => t ? PREMIER + Array.from({ length: t - 1 }, (_, i) => dureeDe(i + 1)).reduce((a, b) => a + b, 0) : 0;
  const dureeDe = t => t ? Math.max(RYTHME[1], RYTHME[0] - RYTHME[2] * (t - 1)) : PREMIER;
  // fautes : { id: heure } ; la première compte, ou toutes celles de la même heure (pas posés à temps)
  function premiers(fautes) { const t = Math.min(...Object.values(fautes)); return Object.keys(fautes).filter(id => fautes[id] - t < 1); }

  GAMES.doigts = {
    name: "Doigts mêlés",
    partage: true,
    plateau: true,
    min: 2,
    consigne: "Pose un doigt sur chacun de tes animaux, et ne lâche plus !",
    regles: {
      geste: "maintenir",
      faire: ["Ton animal apparaît ? Pose un doigt dessus et ne le lâche plus.", "Il revient ailleurs : pose un autre doigt !"],
      savoir: [["Lâcher", "Quand un de tes animaux s'efface."],
        ["Éliminé", "Le premier qui lâche, ou qui tarde trop."],
        ["Écrans", "Ne posez rien d'autre dessus."],
        ["Fin", "Le dernier en jeu gagne."]]
    },
    programme, debutDe, dureeDe, premiers, PLACES, TOURS,
    creer(api) {
      const s = SOCLE(api), ecrans = GAMES.dernier.ecrans(s);

      // ---- arbitrage, chez l'hôte ----
      let vivants = [...s.ids], tels = [], fautes = null, manche = 0, vides = 0, limite, bientot;
      const chute = {}, tenues = Object.fromEntries(s.ids.map(id => [id, 0]));
      function lancer() {
        if (vivants.length === 1) return terminer();
        manche++;
        fautes = {};
        bientot = 0;
        tels = s.presents();
        const places = programme(vivants.length, tels.length, s.melanger);
        if (!places) return void s.dire({ type: "arret", texte: "Il n'y a plus assez de téléphones allumés." });
        const fin = s.dire({ type: "manche", n: manche, vivants, tels, places }, debutDe(TOURS) + 1000);
        limite = s.arbitre(fin, () => { vides = 0; reprendre("Personne n'a lâché !"); });
      }
      function juger() {
        if (!fautes) return;
        const sortis = premiers(fautes);
        clearTimeout(limite);
        if (sortis.length === vivants.length) {
          if (++vides === VIDES) { fautes = null; return void s.dire({ type: "arret" }); }
          return reprendre("Personne n'a tenu !");
        }
        fautes = null;
        vides = 0;
        for (const id of sortis) chute[id] = manche;
        vivants = vivants.filter(id => !sortis.includes(id));
        for (const id of vivants) tenues[id]++;
        s.arbitre(s.dire({ type: "sortie", sortis }, SORTIE), vivants.length === 2 ? finale : lancer);
      }
      function reprendre(texte) {
        clearTimeout(limite);
        clearTimeout(bientot);
        fautes = null;
        s.arbitre(s.dire({ type: "reprise", texte: texte + " Levez les doigts." }, REPRISE), lancer);
      }
      function sorti(id) { if (fautes && !bientot && tels.includes(id)) reprendre("Un téléphone est sorti du jeu."); }
      function finale() { s.arbitre(s.dire({ type: "finale", vivants }, FINALE), lancer); }
      function terminer() {
        const v = id => chute[id] ?? Infinity;
        s.dire({ type: "fin", lignes: s.ids.map(id => ({ id, pts: tenues[id], rang: 1 + s.ids.filter(x => v(x) > v(id)).length })).sort((a, b) => a.rang - b.rang) });
      }

      // un doigt posé longtemps ne doit ouvrir ni loupe ni menu
      const calmer = e => { if (SOCLE.courant !== s) s.zone.removeEventListener("touchstart", calmer); else if (e.cancelable && !e.target.closest("button")) e.preventDefault(); };
      s.zone.addEventListener("touchstart", calmer, { passive: false });

      // ---- une place, surveillée par le téléphone qui la montre ----
      function poser(m, [q, , c, t, fin]) {
        const qui = m.vivants[q], el = document.createElement("div"), doigts = new Set();
        let libre = false, rendu = 0, pret = false;      // rendu : échéance de la tolérance en cours ; pret : un doigt a déjà été posé
        el.className = "prise-doigt";
        el.style.cssText = `left:${CASES[c][0]}%;top:${CASES[c][1]}%;--c:${s.teinte(qui)}`;
        el.innerHTML = `<div>${s.badge(qui)}</div>`;
        s.zone.append(el);
        const faute = h => {
          if (libre || el.classList.contains("faute")) return;
          el.classList.add("faute");
          s.repondre({ type: "lache", n: m.n, qui, h }, s.ids.length > 8 ? [350] : [200, 450]);
        };
        const etat = () => { el.classList.toggle("tenu", doigts.size > 0); el.classList.toggle("perdu", !doigts.size && rendu > 0); };
        el.onpointerdown = e => {
          e.preventDefault();
          if (libre || el.classList.contains("faute")) return;
          try { el.setPointerCapture(e.pointerId); } catch {}
          doigts.add(e.pointerId);
          rendu = 0;
          if (!pret) { pret = true; navigator.vibrate?.(30); SONS.jouer(660); DESSINS.scintiller(el, s.couleur(qui)); }
          etat();
        };
        const lever = (e, tolerance) => {
          if (!doigts.delete(e.pointerId) || doigts.size || libre) return;
          const h = HORLOGE.heure(), terme = rendu = performance.now() + tolerance;
          etat();
          s.apres(tolerance, () => { if (rendu === terme && !doigts.size) faute(h); });
        };
        el.onpointerup = e => lever(e, REBOND);
        el.onpointercancel = e => { lever(e, ANNULE); annule(); };
        s.plan(m.a + debutDe(t) + dureeDe(t), () => { if (!pret) faute(m.a + debutDe(t) + dureeDe(t)); });
        if (fin < TOURS) s.plan(m.a + debutDe(fin), () => {
          libre = true;
          el.classList.add("libre");
          s.apres(900, () => el.remove());
        });
      }
      function annule() {
        if (s.zone.querySelector(".reposez")) return;
        s.zone.insertAdjacentHTML("beforeend", '<h3 class="reposez">Reposez vos doigts !</h3>');
        const el = s.zone.lastElementChild;
        s.apres(ANNULE, () => el.remove());
      }

      return s.jeu({
        lancer: () => vivants.length === 2 ? finale() : lancer(),
        sorti,
        // page rechargée en pleine manche : ses doigts ne sont plus suivis
        etat(id, neuf) { if (neuf) sorti(id); return []; },
        etapes: {
          manche(m) {
            // revenu en pleine manche : l'hôte la fait rejouer
            if (HORLOGE.heure() > m.a + 1500) return s.afficher("info", "<h2>Ça reprend…</h2>");
            s.afficher("doigts", '<div class="sablier"><i></i></div>');
            const moi = m.tels.indexOf(s.moi), barre = s.zone.querySelector("i");
            for (let t = 0; t < TOURS; t++) s.plan(m.a + debutDe(t), () => {
              barre.getAnimations().forEach(x => x.cancel());
              barre.animate([{ transform: "none" }, { transform: "scaleX(0)" }], { duration: dureeDe(t), fill: "forwards" });
              const nouvelles = m.places.filter(p => p[1] === moi && p[3] === t);
              nouvelles.forEach(p => poser(m, p));
              if (nouvelles.length) SONS.surgir();
            });
          },
          sortie: ecrans.sortie, finale: ecrans.finale, reprise: ecrans.reprise,
          fin(m) { s.fin(s.gagnant(m.lignes[0].id), m.lignes.map(l => ({ ...l, unite: l.pts > 1 ? "manches" : "manche" }))); }
        },
        autres(m) {
          if (!s.hote || m.type !== "lache" || !fautes || m.n !== manche || !vivants.includes(m.qui)) return;
          fautes[m.qui] = Math.min(m.h, fautes[m.qui] ?? Infinity);
          // une faute plus ancienne peut encore être en route, ou attendre la fin de sa tolérance
          bientot ||= s.arbitre(HORLOGE.heure() + ROUTE, juger);
        }
      });
    }
  };
})();
