// Horloge commune : chaque téléphone estime son décalage avec celui de l'hôte.
// Un message est reçu par tous les téléphones : à 16, les mesures doivent rester rares (limite de Supabase).
// Aller-retour : l'hôte renvoie son heure ; la mesure la plus rapide est la plus précise.
window.HORLOGE = (() => {
  let mesures = [], decalage = 0, envoyer, moi, hote = true, minuteurs = [];
  const locale = () => performance.now();
  const heure = () => locale() + decalage;             // heure de l'hôte, en ms

  const demander = () => envoyer({ type: "ping", de: moi, t: locale() });
  function salve() {                                   // quelques mesures rapprochées
    for (let i = 0; i < 4; i++) minuteurs.push(setTimeout(demander, i * 250));
  }
  function demarrer(options) {
    ({ envoyer, moi, hote } = options);
    minuteurs.forEach(clearTimeout);
    clearInterval(demarrer.boucle);
    minuteurs = [];
    mesures = [];
    if (hote) return;
    salve();
    demarrer.boucle = setInterval(demander, 30000);
  }
  // renvoie true si le message concernait l'horloge
  function recevoir(m) {
    if (m.type === "ping") {
      if (hote) envoyer({ type: "pong", a: m.de, t: m.t, h: heure() });
      return true;
    }
    if (m.type !== "pong") return false;
    if (m.a === moi && !hote) {
      const trajet = locale() - m.t;
      mesures.push({ trajet, decalage: m.h + trajet / 2 - locale() });
      mesures = mesures.slice(-8);
      decalage = mesures.reduce((a, b) => b.trajet < a.trajet ? b : a).decalage;
    }
    return true;
  }
  // départ reçu avant toute mesure : approximation avec l'heure d'envoi
  function secours(h) { if (!hote && !mesures.length) decalage = h - locale(); }
  // l'hôte a rechargé sa page : son heure continue, au lieu de repartir de zéro
  const origine = () => performance.timeOrigin - decalage;
  function reprendre(o) { decalage = performance.timeOrigin - o; }
  // instant (performance.now) où une cible prévue à l'heure h devait surgir. Un téléphone revenu en cours de manche
  // l'affiche en retard : compter depuis l'affichage lui donnerait un temps trop beau.
  function surgie(h) { const t = locale(), retard = heure() - h; return retard > 1000 ? t - retard : t; }
  // exécute f à une heure commune
  const a = (h, f) => setTimeout(f, Math.max(0, h - heure()));

  // après une mise en veille, l'ancienne mesure peut être fausse
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && envoyer && !hote) { mesures = []; salve(); }
  });
  return { heure, demarrer, recevoir, secours, a, origine, reprendre, surgie };
})();
