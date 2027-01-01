// Signale la salle à la page admin.html : jeu choisi, nombre de joueurs, partie lancée ou non.
// Seul l'hôte signale, sur la connexion qu'il a déjà : une salle = une ligne, sans connexion de plus.
// Le canal est public : ne jamais y mettre le code de la salle ni les pseudos.
// Une panne d'ici ne doit jamais gêner la partie, d'où les try.
window.SUIVI = (() => {
  const CANAL = "suivi-salles";
  const etat = { jeu: "", joueurs: 0, phase: "salle", depuis: 0, ouverte: 0 };
  let client, canal, relie = false, envoye = "", attente;

  function envoyer() {
    attente = 0;
    const texte = JSON.stringify(etat);
    if (!relie || texte === envoye) return;
    envoye = texte;
    try { canal.track({ ...etat }).catch(() => {}); } catch {}
  }
  // plusieurs changements dans la même seconde font un seul message
  function bientot() { attente ||= setTimeout(envoyer, 1000); }

  function phase(p) {
    if (etat.phase === p) return;
    etat.phase = p;
    etat.depuis = Date.now();
    bientot();
  }
  // ---- statistiques : une ligne par partie lancée, dans la table créée par statistiques.sql ----
  const hasard = () => Math.random().toString(36).slice(2, 12).padEnd(10, "0") + Date.now().toString(36);
  const SALLE = hasard();      // change à chaque ouverture du jeu : ne permet de reconnaître personne
  async function noter(ligne, essais, pseudos) {
    try {
      const { error, status } = pseudos ? await client.rpc("compter_partie_pseudos", { ...ligne, p_pseudos: pseudos })
        : await client.rpc("compter_partie", ligne);
      if (status === 404 && pseudos) return noter(ligne, essais);      // joueurs.sql pas encore exécuté : compter sans les pseudos
      // réseau coupé (0) ou serveur en panne : nouvel essai, sans risque de doublon. Table absente (404) : tant pis.
      if (error && essais > 1 && (!status || status >= 500)) setTimeout(noter, 15000, ligne, essais - 1, pseudos);
    } catch {}
  }
  // ---- pseudos présents, pour la pastille verte : base de données (actifs.sql), jamais le canal public ----
  const MINUTE = 60000;
  let presents = [], prevu, sansActifs = false;
  async function signaler() {
    clearTimeout(prevu);
    prevu = setTimeout(signaler, MINUTE);      // sans nouvelles, la base oublie la salle en 2 min 30
    if (!client || sansActifs || !presents.length) return;
    try { sansActifs = (await client.rpc("signaler_joueurs", { p_salle: SALLE, p_pseudos: presents })).status === 404; } catch {}
  }
  // l'hôte ferme la page : le dire tout de suite, avec un envoi qui survit à la fermeture
  addEventListener("pagehide", () => {
    if (!client || sansActifs || !presents.length) return;
    try {
      fetch(CONFIG.url + "/rest/v1/rpc/signaler_joueurs", { method: "POST", keepalive: true, body: JSON.stringify({ p_salle: SALLE, p_pseudos: [] }),
        headers: { apikey: CONFIG.key, authorization: "Bearer " + CONFIG.key, "content-type": "application/json" } }).catch(() => {});
    } catch {}
  });
  return {
    CANAL,
    presents(noms) {
      if (noms.join("\n") === presents.join("\n")) return;
      presents = noms;
      clearTimeout(prevu);
      prevu = setTimeout(signaler, 1000);
    },
    compter(jeu, nom, joueurs, pseudos) {
      noter({ p_partie: hasard(), p_salle: SALLE, p_jeu: jeu, p_nom: nom.slice(0, 40), p_joueurs: joueurs }, 4, pseudos);
    },
    demarrer(c) {
      if (canal) return;
      client = c;
      etat.ouverte = etat.depuis = Date.now();
      try {
        canal = client.channel(CANAL, { config: { presence: { key: Math.random().toString(36).slice(2, 12) } } });
        canal.on("presence", { event: "sync" }, () => {}).subscribe(statut => {
          relie = statut === "SUBSCRIBED";
          if (relie) { envoye = ""; bientot(); }      // aussi après une coupure : la présence est à redonner
        });
      } catch {}
    },
    salle(jeu, joueurs) {
      etat.jeu = jeu;
      etat.joueurs = joueurs;
      bientot();
    },
    ecran(nom) {
      if (nom === "jeu") phase("partie");
      else if (nom === "fin" || nom === "salle" || nom === "regles") phase("salle");
    },
    arretee() { phase("salle"); }      // partie interrompue, avant le retour à la salle
  };
})();
