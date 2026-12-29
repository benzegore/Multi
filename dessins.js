// Dessins et sons du style bande dessinée. Même ordre que STYLES dans app.js.
const COULEURS = ["#e8192c","#1e88ff","#ff1493","#ff8c00","#7b2ff7","#00a86b","#e0b000","#00b8c4",
                  "#a6e800","#8e0f4f","#b8d8ff","#8a4b1c","#5c6470","#ffb3a0","#6b7a1a","#a03ac0"];
const NOMS = ["Étoile","Flocon","Fleur","Soleil","Losange","Trèfle","Cœur","Rond",
              "Éclair","Lune","Croix","Couronne","Poisson","Champignon","Sablier","Chat"];
const rayon = (n, y, h, w = 3.2) => Array.from({ length: n }, (_, i) => `<rect x="${12 - w / 2}" y="${y}" width="${w}" height="${h}" rx="${w / 2}" transform="rotate(${i * 360 / n} 12 12)"/>`).join("");
const autour = (n, d, r) => Array.from({ length: n }, (_, i) => { const a = i * 2 * Math.PI / n - Math.PI / 2; return `<circle cx="${(12 + d * Math.cos(a)).toFixed(2)}" cy="${(12 + d * Math.sin(a)).toFixed(2)}" r="${r}"/>`; }).join("");
const FORMES = [
  '<path d="M12 1.5 15 8.4l7.5.7-5.7 5 1.7 7.4L12 17.6l-6.5 3.9 1.7-7.4-5.7-5 7.5-.7z"/>',
  rayon(6, 1, 11) + autour(6, 6.6, 2.1),
  autour(5, 5.6, 4.4) + '<circle cx="12" cy="12" r="4"/>',
  '<circle cx="12" cy="12" r="5.4"/>' + rayon(8, .8, 4.6, 2.8),
  '<path d="M12 1 20.5 12 12 23 3.5 12z"/>',
  '<circle cx="12" cy="6.6" r="4.7"/><circle cx="6.6" cy="14" r="4.7"/><circle cx="17.4" cy="14" r="4.7"/><path d="M10.6 11h2.8l1.8 11.5H8.8z"/>',
  '<path d="M12 21.8C4 15.6 1.6 11.8 1.6 8A5.4 5.4 0 0 1 12 5.9 5.4 5.4 0 0 1 22.4 8c0 3.8-2.4 7.6-10.4 13.8z"/>',
  '<circle cx="12" cy="12" r="9"/>',
  '<path d="M14.5 1 4 13.6h6.4L8.6 23 20 9.6h-6.8z"/>',
  '<path d="M15.5 1.8A10.5 10.5 0 1 0 22 16.6 8.6 8.6 0 0 1 15.5 1.8z"/>',
  '<path d="M8.3 1.8h7.4v6.5h6.5v7.4h-6.5v6.5H8.3v-6.5H1.8V8.3h6.5z"/>',
  '<path d="M1.5 5.5 7 10.8 12 3l5 7.8 5.5-5.3L20.3 20.5H3.7z"/>',
  '<path d="M1.2 12C4.5 6.6 11 4.6 16.2 10L22.8 5.3v13.4L16.2 14C11 19.4 4.5 17.4 1.2 12z"/>',
  '<path d="M1.5 13C1.5 6 6 1.8 12 1.8S22.5 6 22.5 13z"/><path d="M8.8 13h6.4l1.2 9.5H7.6z"/>',
  '<path d="M3.5 1.5h17v3L13.8 12l6.7 7.5v3h-17v-3L10.2 12 3.5 4.5z"/>',
  '<path fill-rule="evenodd" d="M2 .8 8.8 6.5h6.400L22 .8v13c0 5.500-4.5 9-10 9s-10-3.500-10-9zM6 12.5a2.2 2.6 0 1 0 4.4 0 2.2 2.6 0 1 0-4.4 0zM13.6 12.5a2.2 2.6 0 1 0 4.4 0 2.2 2.6 0 1 0-4.4 0zM10.3 17.6h3.400L12 19.8z"/>'
];
// symbole du joueur, blanc cerné d'encre ; x, y = centre
const symbole = (i, x, y, t, encre = "#1a1020", fond = "#fff") => `<g transform="translate(${x - t / 2} ${y - t / 2}) scale(${t / 24})"><g fill="${encre}" stroke="${encre}" stroke-width="3" stroke-linejoin="round">${FORMES[i]}</g><g fill="${fond}">${FORMES[i]}</g></g>`;
const eclat = (n, R, r, cx, cy, k = 1) => Array.from({ length: n * 2 }, (_, i) => { const a = i * Math.PI / n, d = (i % 2 ? r : R * (.86 + .14 * Math.sin(i * 2.7))); return `${(cx + d * Math.cos(a) * k).toFixed(1)},${(cy + d * Math.sin(a)).toFixed(1)}`; }).join(" ");

window.DESSINS = {
  noms: NOMS,
  // le bord de la zone s'illumine deux fois, à la couleur i : valide une touche sur un symbole (tous les jeux)
  scintiller(zone, i) {
    zone.querySelector(".contour")?.remove();
    zone.insertAdjacentHTML("beforeend", '<div class="contour"></div>');
    const bord = zone.lastElementChild;
    if (i !== undefined) bord.style.setProperty("--c", COULEURS[i]);
    bord.animate([{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: .15, offset: .45 }, { opacity: .8, offset: .65 }, { opacity: 0 }],
      { duration: 560, easing: "ease-out", fill: "both" }).onfinish = () => bord.remove();
  },
  // pseudo du joueur ; vient d'un autre téléphone, donc à utiliser avec textContent, ou nomHtml dans du HTML
  nom: j => String(j.nom || NOMS[j.c]).slice(0, 12),
  nomHtml: j => DESSINS.nom(j).replace(/[&<>"']/g, x => `&#${x.charCodeAt(0)};`),
  badge: i => `<svg viewBox="0 0 100 100"><polygon points="${eclat(11, 48, 35, 50, 50)}" fill="${COULEURS[i]}" stroke="#111" stroke-width="4" stroke-linejoin="round"/>${symbole(i, 50, 50, 46, "#111")}</svg>`,
  cible: i => `<svg viewBox="0 0 100 100"><polygon points="${eclat(12, 50, 36, 52, 53)}" fill="#111"/><polygon points="${eclat(12, 48, 35, 50, 50)}" fill="#fff" stroke="#111" stroke-width="2.5" stroke-linejoin="round"/>${symbole(i, 50, 50, 46, "#111", COULEURS[i])}</svg>`,
  affiche: () => `<svg viewBox="0 0 360 400" preserveAspectRatio="xMidYMid slice"><g fill="#6cc8ff">${Array.from({ length: 18 }, (_, i) => { const a = i * 20 * Math.PI / 180, b = a + .17; return `<path d="M180 190L${180 + 420 * Math.cos(a)} ${190 + 420 * Math.sin(a)} ${180 + 420 * Math.cos(b)} ${190 + 420 * Math.sin(b)}z"/>`; }).join("")}</g>
  <g transform="rotate(-9 150 290)"><rect x="82" y="190" width="150" height="260" rx="20" fill="#111"/><rect x="92" y="204" width="130" height="118" fill="#e3202b"/><rect x="92" y="328" width="130" height="110" fill="#ffd60a"/>${symbole(0, 157, 268, 70, "#111")}</g>
  <g class="boum"><polygon points="${eclat(15, 178, 118, 188, 124, 1)}" fill="#111"/><polygon points="${eclat(15, 172, 114, 180, 116, 1)}" fill="#fff" stroke="#111" stroke-width="5"/><polygon points="${eclat(15, 146, 98, 180, 116, 1)}" fill="#ffd60a"/><text x="180" y="150" text-anchor="middle" transform="rotate(-8 180 116)" font-family="Bangers,Impact,sans-serif" font-size="104" fill="#e3202b" stroke="#111" stroke-width="14" stroke-linejoin="round" paint-order="stroke">RUSH !</text></g>
  <g class="main" stroke="#111" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"><path fill="#ffc9a3" d="M186 262c-10-14 8-28 21-15l44 46c4-12 18-14 25-5 7-9 21-8 26 3 10-6 23 1 24 13l6 60-46 46-62-38c-14-9-36-30-48-40-12-12 4-28 20-17l24 15z"/><path fill="none" d="m276 288 14 22M302 291l10 20"/><path fill="#fff" d="m274 398 62-54 60 60-60 60z"/></g></svg>`
};

window.SONS = (() => {
  const VOLUME = .7;   // 70 % du maximum du jeu ; une page web ne peut pas régler le volume du téléphone
  let choix = null, voulu = false, audio;   // choix : réglage de la personne ; voulu : le jeu a besoin du son
  try { choix = localStorage.getItem("rush-son"); } catch {}
  const actif = () => choix ? choix === "oui" : voulu;
  const boutons = document.querySelectorAll(".son"), debloquer = document.getElementById("debloquer");
  function afficher() {
    boutons.forEach(b => { b.textContent = actif() ? "Son activé" : "Son coupé"; });
    debloquer.hidden = !(voulu && actif() && audio && audio.state !== "running");
  }
  function ouvrir() {
    if (!actif() || !window.AudioContext) return false;
    if (!audio) {
      // iPhone : jouer même si le bouton silencieux est enclenché
      try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch {}
      audio = new AudioContext();
      audio.onstatechange = afficher;
    }
    return true;
  }
  // Un téléphone reste muet tant qu'on ne l'a pas touché : la première touche, où qu'elle soit, ouvre le son.
  // Le son peut se refermer après une veille ou un appel, donc on réessaie à chaque touche.
  for (const e of ["touchend", "pointerup", "click"])
    document.addEventListener(e, () => { if (ouvrir() && audio.state !== "running") audio.resume().catch(() => {}); }, true);

  function emettre(frequences, forme, volume, duree) {
    frequences.forEach((frequence, i) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .07;
      o.type = forme;
      o.frequency.value = frequence;
      g.gain.setValueAtTime(volume * VOLUME, t);
      g.gain.exponentialRampToValueAtTime(.001, t + duree);
      o.connect(g).connect(audio.destination);
      o.start(t);
      o.stop(t + duree + .01);
    });
  }
  function lancer(...son) {
    if (!ouvrir()) return;
    if (audio.state === "running") return emettre(...son);
    // son encore bloqué : ne pas rejouer plus tard, d'un coup, les notes manquées
    const demande = performance.now();
    audio.resume().then(() => { if (performance.now() - demande < 300) emettre(...son); }).catch(() => {});
  }
  const jouer = (...frequences) => lancer(frequences, "sawtooth", .4, .14);
  const note = frequence => lancer([frequence], "triangle", 1, .6);
  // petite scène sonore : liste de { f, vers, t, d, forme, v } ; f : fréquence, vers : fréquence d'arrivée,
  // t : début, d : durée (s), v : volume de 0 à 1 ; sans f, c'est un bruit filtré autour de `vers`
  let souffle;
  function emettreScene(sons) {
    for (const { f, vers, t = 0, d = .15, forme = "square", v = .4 } of sons) {
      const debut = audio.currentTime + .02 + t, g = audio.createGain();
      let source;
      if (f) {
        source = audio.createOscillator();
        source.type = forme;
        source.frequency.setValueAtTime(f, debut);
        if (vers) source.frequency.exponentialRampToValueAtTime(vers, debut + d);
        source.connect(g);
      } else {
        if (!souffle) {
          souffle = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
          const x = souffle.getChannelData(0);
          for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
        }
        const filtre = audio.createBiquadFilter();
        filtre.type = "bandpass";
        filtre.frequency.value = vers || 1500;
        source = audio.createBufferSource();
        source.buffer = souffle;
        source.loop = true;
        source.connect(filtre).connect(g);
      }
      g.gain.setValueAtTime(.001, debut);
      g.gain.exponentialRampToValueAtTime(v * VOLUME, debut + Math.min(.01, d / 4));
      g.gain.setValueAtTime(v * VOLUME, debut + d * .6);
      g.gain.exponentialRampToValueAtTime(.001, debut + d);
      g.connect(audio.destination);
      source.start(debut);
      source.stop(debut + d + .01);
    }
  }
  function scene(sons) { if (ouvrir() && audio.state === "running") emettreScene(sons); }
  // sans réglage de la personne, le son suit le besoin du jeu choisi
  function besoin(oui) {
    voulu = oui;
    if (oui) ouvrir();
    afficher();
  }
  boutons.forEach(b => b.onclick = () => {
    choix = actif() ? "non" : "oui";
    try { localStorage.setItem("rush-son", choix); } catch {}
    jouer(660);
    afficher();
  });
  afficher();
  return { jouer, note, scene, besoin };
})();
