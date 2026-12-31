// Signale la salle à la page admin.html : jeu choisi, nombre de joueurs, partie lancée ou non.
// Seul l'hôte signale, sur la connexion qu'il a déjà : une salle = une ligne, sans connexion de plus.
// Le canal est public : ne jamais y mettre le code de la salle ni les pseudos.
// Une panne d'ici ne doit jamais gêner la partie, d'où les try.
window.SUIVI = (() => {
  const CANAL = "suivi-salles";
  const etat = { jeu: "", joueurs: 0, phase: "salle", depuis: 0, ouverte: 0 };
  let canal, relie = false, envoye = "", attente;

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
  return {
    CANAL,
    demarrer(client) {
      if (canal) return;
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
