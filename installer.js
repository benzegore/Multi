// Installation du jeu sur téléphone et ordinateur.
(() => {
  navigator.serviceWorker?.register("sw.js").catch(console.warn);

  const bouton = document.getElementById("installer");
  const aide = document.getElementById("aide-installer");
  const installe = navigator.standalone ||
    ["fullscreen", "standalone"].some(m => matchMedia(`(display-mode: ${m})`).matches);
  if (installe) return;

  // Android, Chrome et Edge : le navigateur fournit la fenêtre d'installation
  let invitation;
  addEventListener("beforeinstallprompt", e => {
    e.preventDefault();
    invitation = e;
    bouton.hidden = false;
  });
  bouton.onclick = () => {
    bouton.hidden = true;
    invitation?.prompt();
    invitation = null;
  };
  addEventListener("appinstalled", () => { bouton.hidden = true; });

  // iPhone et iPad : installation manuelle uniquement (un iPad se présente comme un Mac tactile)
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (ios) aide.hidden = false;
})();
