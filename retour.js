// Sorties accidentelles : un doigt qui glisse depuis un bord de l'écran peut faire « page précédente » et sortir du jeu.
// 1. les glissements partis des bords gauche et droit sont bloqués pendant le jeu ;
// 2. si le téléphone revient quand même en arrière, il retombe sur la même page, sans rien perdre ;
// 3. si la page est vraiment fermée ou mise de côté, app.js s'en sert pour reprendre la partie (« revenir », « retablir »).
// Une page web ne peut bloquer ni le glissement du bas (accueil) ni celui du haut (notifications).
window.RETOUR = (() => {
  const BORD = 30;                  // largeur surveillée, en pixels
  const VALIDE = 10 * 60000;        // au-delà, on ne ramène plus le joueur dans sa partie
  const CLE = "rush-partie";
  const ua = navigator.userAgent, android = /Android/.test(ua);
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const $ = id => document.getElementById(id);
  let partie = null;                // { code, moi, pseudo, hote, … } tant que le joueur n'a pas quitté la salle de lui-même
  let cache = 0, auRetour, aLaSortie, verrou = null;

  // ---- mémoire de la partie ----
  function ecrire() {
    if (!partie) return;
    try { localStorage.setItem(CLE, JSON.stringify({ ...partie, t: Date.now() })); } catch {}
  }
  // Un verrou par joueur : si la partie est encore ouverte dans un autre onglet, on ne prend pas sa place.
  function verrouiller() {
    if (!partie || verrou || !navigator.locks) return;
    const v = verrou = {};
    navigator.locks.request("rush-" + partie.moi, () => new Promise(r => { if (v.rendu) r(); else v.rendre = r; })).catch(() => {});
  }
  function deverrouiller() { if (verrou) { verrou.rendu = true; verrou.rendre?.(); } verrou = null; }
  async function libre(id) {
    if (!navigator.locks) return true;
    // l'ancienne page peut mettre un instant à se fermer
    for (let i = 0; i < 8; i++) {
      if (await navigator.locks.request("rush-" + id, { ifAvailable: true }, v => !!v).catch(() => true)) return true;
      await new Promise(r => setTimeout(r, 150));
    }
    return false;
  }
  function ancienne() {
    try {
      const p = JSON.parse(localStorage.getItem(CLE));
      return p && p.code && p.moi && Date.now() - p.t < VALIDE ? p : null;
    } catch { return null; }
  }
  setInterval(ecrire, 5000);

  // ---- bords gauche et droit ----
  const auBord = t => t.clientX < BORD || t.clientX > innerWidth - BORD;
  const touches = new Map();        // doigts posés au bord sur un bouton : le blocage supprime leur clic, on le refait
  document.addEventListener("touchstart", e => {
    if ($("jeu").hidden) return;
    const bords = [...e.changedTouches].filter(auBord);
    if (!bords.length || !e.cancelable) return;
    e.preventDefault();             // les « pointerdown » des jeux ont quand même lieu
    for (const t of e.changedTouches) {
      const bouton = t.target.closest?.("button");
      if (bouton) touches.set(t.identifier, { bouton, x: t.clientX, y: t.clientY });
    }
  }, { passive: false, capture: true });
  for (const type of ["touchend", "touchcancel"]) document.addEventListener(type, e => {
    for (const t of e.changedTouches) {
      const { bouton, x, y } = touches.get(t.identifier) || {};
      touches.delete(t.identifier);
      if (type === "touchend" && bouton?.isConnected && !bouton.disabled && Math.hypot(t.clientX - x, t.clientY - y) < 20)
        bouton.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, clientX: t.clientX, clientY: t.clientY }));
    }
  }, true);

  // ---- bouton ou geste « retour » ----
  // Une étape de plus dans l'historique : revenir en arrière reste sur cette page, et on se remet aussitôt en avant.
  // Elle doit être ajoutée pendant une touche, sinon le navigateur l'ignore.
  // Jeu installé sur iPhone : sans étape en plus, il n'y a rien où revenir, donc rien à ajouter.
  const inutile = ios && navigator.standalone && history.length === 1;
  const garde = () => !!history.state?.garde;
  function garder() { if (partie && !inutile && !garde()) history.pushState({ garde: true }, ""); }
  addEventListener("popstate", () => {
    if (!partie || garde()) return;
    setTimeout(() => history.go(1), 0);
    setTimeout(garder, 400);
  });

  // Android, jeu ouvert dans le navigateur : en plein écran, un premier glissement du bord montre les barres au lieu de sortir
  function pleinEcran() {
    if (!android || document.fullscreenElement || ($("jeu").hidden && $("regles").hidden)) return;
    if (matchMedia("(display-mode: fullscreen)").matches) return;
    document.documentElement.requestFullscreen?.({ navigationUI: "hide" })?.catch(() => {});
  }
  document.addEventListener("click", () => { garder(); pleinEcran(); }, true);
  document.addEventListener("pointerup", garder, true);

  // ---- page mise de côté, puis retrouvée ----
  function cacher() {
    ecrire();
    if (cache) return;
    cache = Date.now();
    if (partie) aLaSortie?.();
  }
  function montrer() {
    if (!cache || document.hidden) return;
    const duree = Date.now() - cache;
    cache = 0;
    verrouiller();
    if (partie) auRetour?.(duree);
  }
  document.addEventListener("visibilitychange", () => document.hidden ? cacher() : montrer());
  addEventListener("pagehide", () => { cacher(); deverrouiller(); });
  addEventListener("pageshow", montrer);

  return {
    ancienne, libre,
    suivre(sortie, retour) { aLaSortie = sortie; auRetour = retour; },
    noter(infos) { partie = { ...partie, ...infos }; ecrire(); verrouiller(); if (navigator.userActivation?.isActive) garder(); },
    // le joueur quitte de lui-même
    oublier() { partie = null; deverrouiller(); try { localStorage.removeItem(CLE); } catch {} }
  };
})();
