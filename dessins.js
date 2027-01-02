// Dessins et sons du style bande dessinée.
// Symbole d'un joueur : un animal et un fond, toujours ensemble. L'ordre est celui de l'arrivée dans la salle : les premiers
// fonds sont les plus faciles à distinguer. teinte : couleur des zones et des lignes de résultats du joueur.
// Dans un dessin, S est la couleur de l'animal et D celle du fond.
const ANIMAUX = [
  { nom: "Chat", fond: "#ffd60a", trait: "#111",
    dessin: '<path d="M16 12 36 28h28l20-16v42c0 20-14 32-34 32S16 74 16 54z"/><circle cx="36" cy="51" r="5" fill="D" stroke="none"/><circle cx="64" cy="51" r="5" fill="D" stroke="none"/><path d="M45 63h10l-5 6z" fill="D" stroke="none"/>' },
  { nom: "Hibou", fond: "#111111", trait: "#fff", teinte: "#333333",
    dessin: '<path d="M20 10l14 10h32l14-10v46c0 20-12 34-30 34S20 76 20 56z"/><circle cx="37" cy="40" r="12" fill="D" stroke="none"/><circle cx="63" cy="40" r="12" fill="D" stroke="none"/><circle cx="37" cy="40" r="5"/><circle cx="63" cy="40" r="5"/><path d="M44 54h12l-6 10z" fill="D" stroke="none"/>' },
  { nom: "Baleine", fond: "#1b6fe0", trait: "#fff",
    dessin: '<path d="M8 54c0-22 50-28 64 4 6-2 8-8 6-14-8 0-12-6-12-14 8-2 12 2 15 6 3-4 7-8 13-6 0 10-4 14-8 15 4 22-8 41-38 41-28 0-40-14-40-32z"/><path d="M34 32V20M34 20q-2-9-12-7M34 20q2-9 12-7" fill="none" stroke-width="7"/><circle cx="24" cy="56" r="4.5" fill="D" stroke="none"/><path d="M10 68q16 8 30 0" fill="none" stroke="D" stroke-width="5"/>' },
  { nom: "Tortue", fond: "#0d6b35", trait: "#fff",
    dessin: '<ellipse cx="50" cy="54" rx="29" ry="31"/><ellipse cx="50" cy="12" rx="10" ry="11"/><g transform="rotate(-45 50 50)"><ellipse cx="50" cy="8" rx="8" ry="13"/></g><g transform="rotate(45 50 50)"><ellipse cx="50" cy="8" rx="8" ry="13"/></g><g transform="rotate(135 50 50)"><ellipse cx="50" cy="8" rx="7" ry="10"/></g><g transform="rotate(-135 50 50)"><ellipse cx="50" cy="8" rx="7" ry="10"/></g><path d="M50 38l14 8v16l-14 8-14-8V46z" fill="D" stroke="none"/>' },
  { nom: "Araignée", fond: "#d9b8ff", trait: "#111",
    dessin: '<circle cx="50" cy="60" r="17"/><circle cx="50" cy="36" r="11"/><path d="M38 52 20 38 12 50M36 62H16l-6 14M40 72 26 80l-2 12M62 52l18-14 8 12M64 62h20l6 14M60 72l14 8 2 12M50 26V6" fill="none" stroke-width="7"/>' },
  { nom: "Papillon", fond: "#ffffff", trait: "#111", teinte: "#ccd4e0",
    dessin: '<path d="M48 46C40 20 8 8 8 30c0 16 10 22 22 22-14 2-16 14-12 24 6 14 26 4 30-16zM52 46c8-26 40-38 40-16 0 16-10 22-22 22 14 2 16 14 12 24-6 14-26 4-30-16z"/><rect x="46" y="30" width="8" height="46" rx="4"/><circle cx="24" cy="32" r="6" fill="D" stroke="none"/><circle cx="76" cy="32" r="6" fill="D" stroke="none"/>' },
  { nom: "Lapin", fond: "#5b1a8b", trait: "#fff",
    dessin: '<ellipse cx="36" cy="28" rx="10" ry="23"/><ellipse cx="64" cy="28" rx="10" ry="23"/><circle cx="50" cy="66" r="25"/><circle cx="41" cy="61" r="4.5" fill="D" stroke="none"/><circle cx="59" cy="61" r="4.5" fill="D" stroke="none"/><path d="M45 71h10l-5 5z" fill="D" stroke="none"/>' },
  { nom: "Canard", fond: "#ffa033", trait: "#111",
    dessin: '<circle cx="36" cy="28" r="17"/><path d="M22 24 4 34l20 6z"/><path d="M28 42h20c2 10 10 10 20 8 10-2 16-6 24-14 2 32-12 50-40 50-34 0-40-24-24-44z"/><circle cx="33" cy="25" r="4.5" fill="D" stroke="none"/><path d="M46 62q12 12 26 0" fill="none" stroke="D" stroke-width="5"/>' },
  { nom: "Éléphant", fond: "#4a5160", trait: "#fff",
    dessin: '<circle cx="22" cy="38" r="18"/><circle cx="78" cy="38" r="18"/><path d="M28 34c0-16 44-16 44 0 0 14-8 18-10 26v18c0 16-24 16-24 2h10c0 4 3 4 3 0V72c-4 0-8-2-11-12-2-8-12-12-12-26z"/><circle cx="40" cy="40" r="4.5" fill="D" stroke="none"/><circle cx="60" cy="40" r="4.5" fill="D" stroke="none"/>' },
  { nom: "Escargot", fond: "#ff9ec4", trait: "#111",
    dessin: '<circle cx="60" cy="44" r="29"/><path d="M8 88c0-8 6-8 6-18V44h13v18c0 8 4 12 12 12h44c8 0 11 6 11 14z"/><path d="M15 44 9 24M26 44l6-20" fill="none" stroke-width="7"/><path d="M60 44c0-7 10-6 10 2 0 10-19 11-20-2-1-15 24-19 29-2" fill="none" stroke="D" stroke-width="5"/>' },
  { nom: "Pieuvre", fond: "#b3121d", trait: "#fff",
    dessin: '<path d="M50 10c18 0 28 13 28 28 0 10-4 14-4 20H26c0-6-4-10-4-20 0-15 10-28 28-28z"/><path d="M30 56c0 16-6 20-18 18M42 58c0 16-2 22-10 30M58 58c0 16 2 22 10 30M70 56c0 16 6 20 18 18" fill="none" stroke-width="10"/><circle cx="40" cy="40" r="5" fill="D" stroke="none"/><circle cx="60" cy="40" r="5" fill="D" stroke="none"/>' },
  { nom: "Serpent", fond: "#7fd858", trait: "#111",
    dessin: '<path d="M20 84h44c22 0 22-24 0-24H38c-22 0-22-26 0-26h22" fill="none" stroke-width="14"/><ellipse cx="70" cy="30" rx="18" ry="14"/><circle cx="74" cy="26" r="4" fill="D" stroke="none"/>' },
  { nom: "Dinosaure", fond: "#c9d400", trait: "#111",
    dessin: '<path d="M50 12h30c8 0 10 4 10 10v12H66v6h14v7H66v8c0 12-4 16-8 20v15H46V78H36v12H25V72C12 66 8 52 8 40c8 12 18 14 24 10 8-5 8-14 8-26 0-8 4-12 10-12z"/><circle cx="60" cy="22" r="4" fill="D" stroke="none"/>' },
  { nom: "Crabe", fond: "#6fd3ff", trait: "#111",
    dessin: '<ellipse cx="50" cy="58" rx="27" ry="19"/><path d="M26 48 16 34M74 48l10-14M28 70 14 82M40 74l-6 14M72 70l14 12M60 74l6 14" fill="none" stroke-width="7"/><path d="M16 38C2 30 6 10 20 10l-3 13 12-7c4 12-3 22-13 22zM84 38c14-8 10-28-4-28l3 13-12-7c-4 12 3 22 13 22z"/><circle cx="42" cy="54" r="4.5" fill="D" stroke="none"/><circle cx="58" cy="54" r="4.5" fill="D" stroke="none"/>' },
  { nom: "Girafe", fond: "#7a3b10", trait: "#fff",
    dessin: '<path d="M32 90V42L14 36c-6-4-2-12 4-12l16-4 2-10h6l2 10c8 2 10 8 12 18l12 52z"/><circle cx="33" cy="29" r="3.5" fill="D" stroke="none"/><circle cx="44" cy="48" r="5" fill="D" stroke="none"/><circle cx="43" cy="66" r="5" fill="D" stroke="none"/><circle cx="56" cy="74" r="5" fill="D" stroke="none"/>' },
  { nom: "Poisson", fond: "#0b3d91", trait: "#fff",
    dessin: '<path d="M8 50c14-26 44-32 62-8l22-18v52L70 58C52 82 22 76 8 50z"/><circle cx="28" cy="45" r="5" fill="D" stroke="none"/><path d="M46 34q10 16 0 32" fill="none" stroke="D" stroke-width="5"/>' }
];
const NOMS = ANIMAUX.map(a => a.nom);
const tuile = i => {
  const a = ANIMAUX[i], dessin = a.dessin.replace(/"S"/g, `"${a.trait}"`).replace(/"D"/g, `"${a.fond}"`);
  return `<svg viewBox="0 0 100 100"><rect x="1" y="1" width="98" height="98" rx="14" fill="#fff"/><rect x="5" y="5" width="90" height="90" rx="11" fill="${a.fond}" stroke="#111" stroke-width="5"/>` +
    `<g transform="translate(14 14) scale(.72)" fill="${a.trait}" stroke="${a.trait}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${dessin}</g></svg>`;
};

// Formes simples : dessins de L'Intrus et des deux équipes de Territoire (0 rouge, 1 bleu), jamais un joueur
const COULEURS = ["#e8192c","#1e88ff","#ff1493","#ff8c00","#7b2ff7","#00a86b","#e0b000","#00b8c4",
                  "#a6e800","#8e0f4f","#b8d8ff","#8a4b1c","#5c6470","#ffb3a0","#6b7a1a","#a03ac0"];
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
// forme blanche cernée d'encre ; x, y = centre
const symbole = (i, x, y, t, encre = "#1a1020", fond = "#fff") => `<g transform="translate(${x - t / 2} ${y - t / 2}) scale(${t / 24})"><g fill="${encre}" stroke="${encre}" stroke-width="3" stroke-linejoin="round">${FORMES[i]}</g><g fill="${fond}">${FORMES[i]}</g></g>`;
const eclat = (n, R, r, cx, cy, k = 1) => Array.from({ length: n * 2 }, (_, i) => { const a = i * Math.PI / n, d = (i % 2 ? r : R * (.86 + .14 * Math.sin(i * 2.7))); return `${(cx + d * Math.cos(a) * k).toFixed(1)},${(cy + d * Math.sin(a)).toFixed(1)}`; }).join(" ");

window.DESSINS = {
  noms: NOMS,
  teintes: ANIMAUX.map(a => a.teinte || a.fond),
  // fond des pages du joueur : la vraie couleur de son animal (le noir est éclairci, sinon les cadres noirs se perdent) ; encre : le texte posé dessus
  page: i => ({ fond: ANIMAUX[i].fond === "#111111" ? ANIMAUX[i].teinte : ANIMAUX[i].fond, encre: ANIMAUX[i].trait }),
  // le bord de la zone s'illumine deux fois, à la couleur du joueur i (ou à une couleur "#…") : valide une touche sur un symbole (tous les jeux)
  scintiller(zone, i) {
    zone.querySelector(".contour")?.remove();
    zone.insertAdjacentHTML("beforeend", '<div class="contour"></div>');
    const bord = zone.lastElementChild;
    if (i !== undefined) bord.style.setProperty("--c", DESSINS.teintes[i] || i);
    bord.animate([{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: .15, offset: .45 }, { opacity: .8, offset: .65 }, { opacity: 0 }],
      { duration: 560, easing: "ease-out", fill: "both" }).onfinish = () => bord.remove();
  },
  // pseudo du joueur ; vient d'un autre téléphone, donc à utiliser avec textContent, ou nomHtml dans du HTML
  nom: j => String(j.nom || NOMS[j.c]).slice(0, 12),
  nomHtml: j => DESSINS.nom(j).replace(/[&<>"']/g, x => `&#${x.charCodeAt(0)};`),
  badge: tuile,
  cible: tuile,
  // animaux d'une équipe : liste de joueurs ; moi : identifiant du joueur de ce téléphone, dont l'animal scintille
  membres: (liste, moi, classe = "") => `<span class="membres ${classe}" style="--m:${Math.max(1, Math.min(8, liste.length))}">${liste.map(j => `<i${j.id === moi ? ' class="moi"' : ""}>${tuile(j.c)}</i>`).join("")}</span>`,
  badgeEquipe: i => `<svg viewBox="0 0 100 100"><polygon points="${eclat(11, 48, 35, 50, 50)}" fill="${COULEURS[i]}" stroke="#111" stroke-width="4" stroke-linejoin="round"/>${symbole(i, 50, 50, 46, "#111")}</svg>`,
  cibleEquipe: i => `<svg viewBox="0 0 100 100"><polygon points="${eclat(12, 50, 36, 52, 53)}" fill="#111"/><polygon points="${eclat(12, 48, 35, 50, 50)}" fill="#fff" stroke="#111" stroke-width="2.5" stroke-linejoin="round"/>${symbole(i, 50, 50, 46, "#111", COULEURS[i])}</svg>`,
  // geste à faire, sur l'écran des règles : taper, marteler, maintenir, choisir, dessiner, pencher
  geste(nom = "taper") {
    const tel = x => `<rect x="12" y="6" width="50" height="86" rx="8" fill="#111"/><rect x="17" y="13" width="40" height="72" fill="#6cc8ff"/>${x}`;
    const main = `<g class="main"><g transform="translate(-20 -31) scale(.3)" stroke="#111" stroke-width="13" stroke-linejoin="round" stroke-linecap="round"><path fill="#ffc9a3" d="M186 262c-10-14 8-28 21-15l44 46c4-12 18-14 25-5 7-9 21-8 26 3 10-6 23 1 24 13l6 60-46 46-62-38c-14-9-36-30-48-40-12-12 4-28 20-17l24 15z"/><path fill="#fff" d="m274 398 62-54 60 60-60 60z"/></g></g>`;
    const choc = `<g class="choc" stroke="#e3202b" stroke-width="4.5" stroke-linecap="round"><path d="M37 28v-9M25 33l-6-6M22 46h-8M49 33l5-6"/></g>`;
    const dessin = {
      taper: tel(choc) + main, marteler: tel(choc) + main,
      maintenir: tel('<circle class="onde" cx="37" cy="46" r="15" fill="#ffd60a" stroke="#111" stroke-width="3"/>') + main,
      choisir: tel([0, 1, 2, 3, 4, 5].map(i => `<rect x="${20 + 18 * (i % 2)}" y="${17 + 22 * (i >> 1)}" width="16" height="19" fill="${i === 3 ? "#ffd60a" : "#fff"}" stroke="#111" stroke-width="2.5"/>`).join("")) + main,
      dessiner: tel('<rect x="17" y="13" width="40" height="72" fill="#fff"/><path d="M22 66c2-22 12-26 14-12s12 6 9-12" fill="none" stroke="#e3202b" stroke-width="5" stroke-linecap="round"/>') + main,
      pencher: `<g class="penche"><rect x="25" y="8" width="50" height="84" rx="8" fill="#111"/><circle cx="50" cy="50" r="19" fill="#ffd60a" stroke="#fff" stroke-width="4"/><circle class="roule" cx="50" cy="50" r="7" fill="#e3202b" stroke="#111" stroke-width="3"/></g><path d="M13 34q-9 16 0 32M87 34q9 16 0 32" fill="none" stroke="#111" stroke-width="5" stroke-linecap="round"/>`
    };
    return `<svg class="geste ${nom}" viewBox="0 0 100 100" width="100" height="100">${dessin[nom] || dessin.taper}</svg>`;
  },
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
  // son calculé d'avance (Float32Array) ; renvoie de quoi le faire taire en douceur
  function echantillons(x, hz, v = 1, t = 0) {
    if (!ouvrir() || audio.state !== "running") return;
    const source = audio.createBufferSource(), g = audio.createGain();
    source.buffer = audio.createBuffer(1, x.length, hz);
    source.buffer.getChannelData(0).set(x);
    g.gain.value = v * VOLUME;
    source.connect(g).connect(audio.destination);
    source.start(audio.currentTime + t);
    return () => {
      g.gain.setValueAtTime(v * VOLUME, audio.currentTime);
      g.gain.linearRampToValueAtTime(0, audio.currentTime + .25);
      source.stop(audio.currentTime + .3);
    };
  }
  function scene(sons) { if (ouvrir() && audio.state === "running") emettreScene(sons); }
  // petit « pop » quand une cible surgit : à appeler juste après l'avoir affichée. Le même pour toutes les cibles d'un jeu, pour ne
  // rien révéler (taupe ou hérisson, animal de qui). Deux cibles presque ensemble sur un téléphone : un seul son.
  let dernierPop = -Infinity;
  function surgir() {
    const t = performance.now();
    if (t - dernierPop < 90) return;
    dernierPop = t;
    scene([{ f: 430, vers: 1150, d: .075, forme: "triangle", v: .32 }]);
  }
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
  return { jouer, note, scene, echantillons, surgir, besoin };
})();
