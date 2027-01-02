// Réflexe : chacun son téléphone, appuyer le plus vite possible dès que son symbole apparaît.
// Chaque téléphone mesure lui-même son temps de réaction : le réseau ne change pas le classement.
(() => {
  const AVANCE = 500;               // une étape est annoncée un peu avant, pour absorber le retard réseau
  const ATTENTE = [1500, 6000];     // délai aléatoire avant l'apparition du symbole
  const CALME = 300;                // début de manche : ignore le doigt encore posé sur l'écran
  const LIMITE = 5000;              // sans appui au bout de LIMITE ms : pénalité
  const MARGE = 1500;               // temps laissé aux dernières réponses pour arriver chez l'hôte
  const BILAN = 5000;               // affichage des points entre deux manches
  const PENALITE = -2;
  const $ = id => document.getElementById(id);
  const signe = n => (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n);
  const total = n => (n < 0 ? "−" : "") + Math.abs(n);
  const secondes = ms => (ms / 1000).toFixed(3).replace(".", ",") + " s";

  // reponses : { id: { ms } | { faute } }. N joueurs : N-1 points au premier, N-2 au deuxième…
  function compter(joueurs, reponses) {
    const lignes = joueurs.map(j => ({ id: j.id, ...(reponses[j.id] || { faute: "tard" }) }));
    const valides = lignes.filter(l => !l.faute);
    for (const l of lignes)
      l.pts = l.faute ? PENALITE : joueurs.length - 1 - valides.filter(v => v.ms < l.ms).length;
    return lignes.sort((a, b) => b.pts - a.pts || (a.ms ?? Infinity) - (b.ms ?? Infinity) || 0);
  }

  GAMES.reflexe = {
    name: "Réflexe",
    reglages: { manches: 3 },
    regles: {
      geste: "taper",
      faire: ["Attends que ton animal apparaisse.", "Appuie aussitôt, le plus vite possible !"],
      savoir: [["Points", "Le premier en marque le plus, le dernier zéro."],
        ["Faute", "Appuyer trop tôt, ou pas en 5 secondes : −2 points."]]
    },
    consigne: "Garde ton téléphone en main. Appuie dès que ton symbole apparaît, pas avant !",
    compter,
    creer({ hote, moi, joueurs, styles, diffuser, ecran, manches }) {
      const zone = $("reflexe");
      const couleur = id => joueurs.find(j => j.id === id).c;
      const joueur = id => joueurs.find(j => j.id === id);
      const c = couleur(moi);
      let minuteurs = [], phase = "repos", apparu = 0, manche = 0, bilanVu = 0, renvois = [], garde;
      const plan = (h, f) => minuteurs.push(HORLOGE.a(h, f));
      // envoyé trois fois : un message perdu bloquerait un téléphone, un doublon est ignoré
      const annoncer = m => { for (const d of [0, 200, 500]) setTimeout(diffuser, d, m); };

      function vider() {
        minuteurs.forEach(clearTimeout);
        minuteurs = [];
        renvois.forEach(clearTimeout);
        clearTimeout(garde);
      }
      function afficher(etat, html) {
        zone.className = etat;
        zone.innerHTML = html;
      }
      // l'hôte a quitté ou perdu la connexion : ne pas laisser les autres bloqués
      function surveiller(h) {
        clearTimeout(garde);
        garde = HORLOGE.a(h, () => window.hoteMuet(() => {
          vider();
          phase = "repos";
          afficher("info", `<h2>Connexion perdue</h2><p>L'hôte ne répond plus.</p><button class="btn prim">Retour à la salle</button>`);
          zone.querySelector("button").onclick = () => { vider(); window.retourSalle(); };
        }, () => { if (!$("jeu").hidden) surveiller(HORLOGE.heure() + 8000); }));
      }

      function repondre(reponse) {
        phase = "repondu";
        if (reponse.faute) {
          afficher("faute", `<h2>${reponse.faute === "tot" ? "Trop tôt !" : "Trop tard !"}</h2><p class="gros">${signe(PENALITE)}</p><p>On attend les autres…</p>`);
          SONS.jouer(220, 165);
        } else {
          afficher("info", `<h2>${secondes(reponse.ms)}</h2><p>On attend les autres…</p>`);
          DESSINS.scintiller(zone, c);
          SONS.jouer(660);
        }
        navigator.vibrate?.(40);
        const message = { type: "reaction", n: manche, id: moi, ...reponse };
        diffuser(message);
        // jusqu'au bilan, au cas où un message se perde ; peu de renvois, car chacun est reçu par tous les téléphones
        renvois = [1200, 2600, 4500].map(d => setTimeout(diffuser, d, message));
      }

      zone.onpointerdown = e => {
        if (phase !== "attente" && phase !== "visible") return;
        e.preventDefault();
        if (phase === "attente") return repondre({ faute: "tot" });
        // heure du contact, pas celle du traitement par le navigateur
        const t = performance.now(), contact = e.timeStamp > 0 && e.timeStamp <= t ? e.timeStamp : t;
        const ms = Math.round(contact - apparu);
        repondre(ms < 0 ? { faute: "tot" } : ms >= LIMITE ? { faute: "tard" } : { ms });
      };

      function montrerManche(m) {
        if (m.n <= manche) return;
        manche = m.n;
        vider();
        phase = "repos";
        surveiller(m.s + LIMITE + MARGE + 5000);
        plan(m.a, () => afficher("attente", `<p>Manche ${m.n} / ${manches}</p><h2>Attends ton symbole…</h2>`));
        plan(m.a + CALME, () => { phase = "attente"; });
        plan(m.s, () => requestAnimationFrame(() => {
          if (phase !== "attente" || manche !== m.n) return;
          afficher("visible", DESSINS.cible(c));
          phase = "visible";
          apparu = HORLOGE.surgie(m.s);
          SONS.surgir();
          minuteurs.push(setTimeout(() => { if (phase === "visible") repondre({ faute: "tard" }); }, apparu + LIMITE - performance.now()));
        }));
      }

      function montrerBilan(m) {
        if (m.n <= bilanVu) return;
        bilanVu = manche = m.n;
        renvois.forEach(clearTimeout);
        const derniere = m.n >= manches;
        plan(m.a, () => {
          vider();
          phase = "repos";
          afficher(m.lignes.length > 8 ? "bilan dense" : "bilan", `<h2>Manche ${m.n} / ${manches}</h2><ol style="--l:${Math.ceil(m.lignes.length / 2)}">` + m.lignes.map(l => {
            const k = couleur(l.id);
            return `<li style="--c:${styles[k][0]}"${l.id === moi ? ' class="toi"' : ""}>${DESSINS.badge(k)}` +
              `<span><b>${DESSINS.nomHtml(joueur(l.id))}</b>${l.faute === "tot" ? "Trop tôt" : l.faute ? "Trop tard" : secondes(l.ms)}</span>` +
              `<b class="gain">${signe(l.pts)}</b><span class="total">Total<b>${total(l.total)}</b></span></li>`;
          }).join("") + `</ol><p>${derniere ? "Résultat final…" : "Prépare-toi pour la suite…"}</p>`);
          if (derniere) plan(m.a + BILAN, () => montrerFin(m.lignes));
          else surveiller(m.a + BILAN + 6000);
        });
      }

      function montrerFin(lignes) {
        vider();
        const classement = [...lignes].sort((a, b) => b.total - a.total);
        const [premier, second] = classement;
        $("verdict").textContent =
          second && second.total === premier.total ? "Égalité !" :
          premier.id === moi ? "Tu gagnes la partie !" : DESSINS.nom(joueur(premier.id)) + " gagne la partie !";
        $("classement").innerHTML = classement.map((l, r) => {
          const k = couleur(l.id), rang = 1 + classement.filter(x => x.total > l.total).length;
          return `<li class="r${r + 1}${l.id === moi ? " toi" : ""}" style="--c:${styles[k][0]};--r:${r}"><b class="rang">${rang}</b>` +
            `<span class="perso">${DESSINS.badge(k)}</span>` +
            `<span class="nom">${DESSINS.nomHtml(joueur(l.id))}</span><b class="pts">${total(l.total)}</b></li>`;
        }).join("");
        ecran("fin");
        SONS.jouer(523, 659, 784, 1046);
      }

      // ---- arbitrage, chez l'hôte seulement ----
      const scores = Object.fromEntries(joueurs.map(j => [j.id, 0]));
      let reponses = null, numero = 0, limite;

      function lancer() {
        numero++;
        reponses = {};
        const a = HORLOGE.heure() + AVANCE;
        const s = a + ATTENTE[0] + Math.random() * (ATTENTE[1] - ATTENTE[0]);
        limite = HORLOGE.a(s + LIMITE + MARGE, juger);
        annoncer({ type: "manche", n: numero, a, s });
      }
      function noter(m) {
        if (!reponses || m.n !== numero || reponses[m.id] || !(m.id in scores)) return;
        reponses[m.id] = m.faute ? { faute: m.faute } : { ms: m.ms };
        if (joueurs.every(j => reponses[j.id])) juger();
      }
      function juger() {
        clearTimeout(limite);
        const lignes = compter(joueurs, reponses);
        reponses = null;
        for (const l of lignes) l.total = scores[l.id] += l.pts;
        const a = HORLOGE.heure() + 1200;   // laisse au dernier le temps de voir son résultat
        annoncer({ type: "bilan", n: numero, lignes, a });
        if (numero < manches) HORLOGE.a(a + BILAN, lancer);
      }

      let derniere = null;                  // étape en cours, redonnée à un téléphone qui revient
      afficher("info", "<h2>Prêt ?</h2>");
      return {
        reprise: () => derniere ? [derniere] : [],
        demarrer(_, debut) {
          if (!manche) surveiller(debut + 8000);
          if (hote) lancer();
        },
        recevoir(m) {
          if (m.type === "manche" || m.type === "bilan") derniere = m;
          if (m.type === "manche") montrerManche(m);
          else if (m.type === "reaction") { if (hote) noter(m); }
          else if (m.type === "bilan") montrerBilan(m);
        }
      };
    }
  };
})();
