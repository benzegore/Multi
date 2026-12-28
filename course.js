// Jeu de test : le premier à 20 clics gagne.
GAMES.course = {
  name: "Course aux clics (test)",
  start(zone, api) {
    const scores = {};
    const bouton = document.createElement("button");
    const liste = document.createElement("ul");
    const rejouer = document.createElement("button");
    bouton.textContent = "Cliquer";
    rejouer.textContent = "Rejouer";
    zone.replaceChildren(bouton, liste, rejouer);

    function afficher() {
      const gagnant = api.joueurs().find(j => scores[j.id] >= 20);
      bouton.disabled = !!gagnant;
      bouton.textContent = gagnant ? `${gagnant.pseudo} a gagné` : "Cliquer";
      liste.replaceChildren(...api.joueurs().map(j => {
        const li = document.createElement("li");
        const nom = document.createElement("span");
        const pts = document.createElement("b");
        nom.textContent = j.pseudo;
        pts.textContent = scores[j.id] || 0;
        li.append(nom, pts);
        return li;
      }));
    }
    function raz() { for (const k in scores) delete scores[k]; afficher(); }

    bouton.onclick = () => {
      scores[api.moi.id] = (scores[api.moi.id] || 0) + 1;
      api.envoyer({ score: scores[api.moi.id] });
      afficher();
    };
    rejouer.onclick = () => { api.envoyer({ raz: true }); raz(); };

    api.surMessage((m, de) => {
      if (m.raz) return raz();
      scores[de] = m.score;
      afficher();
    });
    api.surJoueurs(() => {
      // renvoie mon score pour les nouveaux arrivants
      if (scores[api.moi.id]) api.envoyer({ score: scores[api.moi.id] });
      afficher();
    });
  }
};
