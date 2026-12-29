// Installation du jeu sur téléphone et ordinateur, et QR code pour le donner à d'autres joueurs.
(() => {
  navigator.serviceWorker?.register("sw.js").catch(console.warn);

  // adresse mise dans le QR code « Partager le jeu » ; à ne pas confondre avec celui d'une salle (?salon=CODE)
  const LIEN = location.origin + location.pathname.replace(/index\.html$/, "") + "?installer";
  const ua = navigator.userAgent;
  // un iPad se présente comme un Mac tactile
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua);
  // navigateur intégré à une autre application (Instagram, Messenger…) : l'installation y est impossible
  const integre = /FBAN|FBAV|Instagram|Snapchat|TikTok|musical_ly|Line\/|MicroMessenger/.test(ua) ||
    (android && /; wv\)/.test(ua)) || (ios && !/Safari\//.test(ua));
  const installe = navigator.standalone ||
    ["fullscreen", "standalone"].some(m => matchMedia(`(display-mode: ${m})`).matches);
  const demande = new URLSearchParams(location.search).has("installer");

  /* Partager le jeu */
  $("partager").onclick = () => {
    ecran("partage");
    if (window.QRCode && !$("qrjeu").firstChild) new QRCode($("qrjeu"), { text: LIEN, width: 600, height: 600 });
    $("qrjeu").hidden = !window.QRCode;
    $("lienjeu").textContent = LIEN.replace(/^https?:\/\/|\?installer$/g, "");
  };
  $("finpartage").onclick = () => ecran("accueil");
  $("envoyer").onclick = async () => {
    if (!navigator.share) return copier($("envoyer"));
    try { await navigator.share({ title: "Rush", text: "Installe Rush et viens jouer :", url: LIEN }); }
    catch (e) { if (e.name !== "AbortError") copier($("envoyer")); }
  };
  if (!navigator.share) $("envoyer").textContent = "Copier le lien";
  $("copier").onclick = () => copier($("copier"));

  async function copier(bouton) {
    try { await navigator.clipboard.writeText(LIEN); }
    catch { return void prompt("Copie ce lien :", LIEN); }
    const avant = bouton.dataset.texte ||= bouton.textContent;
    bouton.textContent = "Lien copié !";
    setTimeout(() => { bouton.textContent = avant; }, 2000);
  }

  /* Installer le jeu */
  const ETAPES = integre ? ["Touche « Copier le lien ».", `Ouvre ${ios ? "Safari" : "Chrome"}.`, "Colle le lien dans la barre d'adresse."]
    : ios ? ["Touche <svg viewBox='0 0 24 24' aria-hidden='true'><path d='M12 15V3M7.5 7.5 12 3l4.5 4.5M8 10.5H5V21h14V10.5h-3'/></svg> Partager. S'il n'est pas visible, il est dans le menu « … ».",
             "Choisis « Sur l'écran d'accueil ».", "Touche « Ajouter »."]
    : android ? ["Ouvre le menu du navigateur (⋮ ou ☰).", "Choisis « Installer l'application » ou « Ajouter à l'écran d'accueil ».", "Confirme."]
    : ["Ouvre cette page dans Chrome ou Edge.", "Clique sur l'icône d'installation, à droite de la barre d'adresse."];
  $("etapes").innerHTML = ETAPES.map(t => `<li><span>${t.replace(/« /g, "«&nbsp;").replace(/ »/g, "&nbsp;»")}</span></li>`).join("");
  if (integre) {
    $("pourquoi").textContent = "Cette page est ouverte dans une autre application, qui ne permet pas d'installer le jeu.";
    $("etapes").after($("copier"));
    $("copier").className = "btn prim";
  }

  // Android, Chrome et Edge : le navigateur fournit la fenêtre d'installation, parfois après quelques secondes
  let invitation;
  function direct(oui) {
    $("maintenant").hidden = !oui;
    $("etapes").hidden = oui;
  }
  function installer() {
    invitation.prompt();
    invitation = null;    // une invitation ne sert qu'une fois
    direct(false);
  }
  addEventListener("beforeinstallprompt", e => {
    e.preventDefault();
    invitation = e;
    direct(true);
  });
  addEventListener("appinstalled", () => {
    $("installer").hidden = true;
    direct(false);
    $("etapes").hidden = $("copier").hidden = true;
    $("pourquoi").textContent = "C'est installé ! Ouvre Rush depuis l'icône sur ton écran d'accueil.";
  });
  $("maintenant").onclick = installer;
  $("installer").onclick = () => invitation ? installer() : ecran("installation");
  $("jouer").onclick = () => {
    history.replaceState(null, "", location.pathname);
    ecran("accueil");
  };

  $("installer").hidden = !!installe;
  if (demande && !installe) ecran("installation");
})();
