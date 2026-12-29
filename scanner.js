// Lecture du QR code d'une salle avec l'appareil photo.
// La vidéo reste sur l'appareil : aucune image n'est envoyée ni enregistrée.
window.SCANNER = (() => {
  const video = document.getElementById("camera");
  const toile = document.createElement("canvas");
  const image = toile.getContext("2d", { willReadFrequently: true });
  let flux, minuteur, essai = 0, lecteur;

  // jsQR n'est chargé qu'au premier scan
  const charger = () => lecteur ||= new Promise((ok, non) => {
    const s = document.createElement("script");
    s.src = "jsqr.js";
    s.onload = ok;
    s.onerror = () => { lecteur = null; s.remove(); non(new Error("jsqr.js")); };
    document.head.append(s);
  });

  // seul le code est repris du QR code : le lien lui-même n'est jamais ouvert
  function codeSalle(texte) {
    try {
      const code = (new URL(texte).searchParams.get("salon") || "").toUpperCase();
      return /^[A-Z0-9]{1,6}$/.test(code) ? code : null;
    } catch { return null; }
  }

  function arreter() {
    essai++;
    clearTimeout(minuteur);
    flux?.getTracks().forEach(p => p.stop());
    flux = video.srcObject = null;
  }

  async function demarrer({ trouve, message, echec }) {
    arreter();
    const moi = essai;
    message("Ouverture de l'appareil photo…");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("absent");
      const [f] = await Promise.all([
        navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } } })
          .then(f => { if (moi !== essai) f.getTracks().forEach(p => p.stop()); else flux = f; return f; }),
        charger()
      ]);
      if (moi !== essai) return;
      video.srcObject = f;
      await video.play();
    } catch (e) {
      if (moi !== essai) return;
      arreter();
      return echec(
        e.name === "NotAllowedError" ? "L'appareil photo est bloqué. Autorise-le dans les réglages du navigateur, puis réessaie." :
        e.name === "NotReadableError" ? "L'appareil photo est déjà utilisé par une autre application." :
        e.message === "jsqr.js" ? "Le scanner n'a pas pu se charger. Vérifie ta connexion." :
        "Aucun appareil photo trouvé sur cet appareil.");
    }
    if (moi !== essai) return;
    message("Vise le QR code affiché chez l'hôte.");
    (function lire() {
      if (moi !== essai) return;
      if (video.readyState >= 2 && video.videoWidth) {
        const r = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
        toile.width = video.videoWidth * r;
        toile.height = video.videoHeight * r;
        image.drawImage(video, 0, 0, toile.width, toile.height);
        const d = image.getImageData(0, 0, toile.width, toile.height);
        const qr = jsQR(d.data, d.width, d.height, { inversionAttempts: "dontInvert" });
        if (qr?.data) {
          const code = codeSalle(qr.data);
          if (code) { arreter(); return trouve(code); }
          message(/[?&]installer\b/.test(qr.data) ? "Ce QR code sert à installer le jeu. Vise celui de la salle, chez l'hôte."
            : "Ce QR code n'est pas celui d'une salle Rush.");
        }
      }
      minuteur = setTimeout(lire, 120);
    })();
  }
  return { demarrer, arreter };
})();
