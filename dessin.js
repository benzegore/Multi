// Dessin mystère : un joueur dessine un mot secret, le dessin apparaît en direct chez les autres,
// qui choisissent parmi 12 mots. Le premier qui trouve marque un point, le dessinateur aussi.
// Le dessin est une suite d'entiers (de 0 à 999) envoyée par paquets : une couleur (-2, -3…), des points x, y,
// puis -1 quand le doigt se lève.
(() => {
  const ANNONCE = 4000;
  const DUREE = n => n > 8 ? 45000 : 60000;
  const RIEN = 20000;                         // toujours aucun trait : on passe au dessinateur suivant
  const TRI = 700;                            // attente d'un joueur plus rapide dont la réponse est encore en route
  const BLOCAGE = 3000;                       // après un mauvais mot
  const RESULTAT = 6500, VIDES = 3;
  const PAQUET = n => n > 8 ? 450 : 250;      // ms entre deux envois (limite de messages de Supabase)
  const PAS = 7;                              // distance minimale entre deux points
  const REPRISE = 160;                        // entiers déjà envoyés, renvoyés avec chaque paquet au cas où un se perde
  const ENCRES = ["#111111", "#e8192c", "#1e88ff", "#00a86b", "#ffc400", "#8a4b1c", "#ff7ab8", "#ffffff"];
  const VU = 1200;                            // durée minimale d'affichage du mot revu
  const GOMME = ENCRES.length - 1;
  const PROPOSITIONS = 12;

  const MOTS = `chat,chien,lapin,souris,éléphant,girafe,lion,cochon,vache,cheval,mouton,canard,poule,hibou,serpent,tortue,escargot,papillon,araignée,abeille,crabe,pieuvre,baleine,requin,dauphin,crocodile,pingouin,hérisson,singe,ours,renard,grenouille,chauve-souris,dinosaure,coccinelle,flamant rose,zèbre,kangourou,chameau,écureuil
pomme,banane,cerise,fraise,raisin,ananas,poire,citron,pastèque,carotte,champignon,maïs,tomate,brocoli,pizza,hamburger,frites,glace,gâteau,croissant,baguette,fromage,œuf au plat,hot-dog,sucette,bonbon,crêpe,spaghettis,sushi,donut,pop-corn,avocat,aubergine,chocolat,tarte
voiture,camion,bus,vélo,moto,trottinette,train,avion,hélicoptère,fusée,bateau à voile,sous-marin,montgolfière,tracteur,ambulance,camion de pompiers,skateboard,parachute,téléphérique,tank,canoë,soucoupe volante,poussette,caravane,bulldozer
soleil,lune,étoile,nuage,arc-en-ciel,éclair,pluie,flocon de neige,montagne,volcan,île,vague,arbre,sapin,fleur,cactus,palmier,feuille,feu,tornade,planète,rivière,cascade,désert,grotte
chapeau,casquette,lunettes,chaussure,botte,chaussette,pantalon,jupe,robe,tee-shirt,pull,écharpe,gant,cravate,ceinture,maillot de bain,manteau,couronne,bague,collier,montre,sac à dos,parapluie,nœud papillon
chaise,table,lit,canapé,lampe,télévision,ordinateur,téléphone,horloge,réveil,clé,porte,fenêtre,escalier,échelle,miroir,baignoire,douche,toilettes,brosse à dents,savon,frigo,casserole,fourchette,couteau,cuillère,tasse,bouteille,assiette,balai,aspirateur,machine à laver,bougie,cadeau,ballon,poubelle,oreiller
marteau,scie,tournevis,ciseaux,crayon,pinceau,livre,règle,gomme,trombone,loupe,microscope,télescope,aimant,ampoule,pile,ancre,boussole,corde,cadenas,valise,appareil photo,microphone,arrosoir,pelle,râteau,hache,filet,tente,lampe de poche
guitare,piano,violon,batterie,trompette,flûte,note de musique,casque audio,ballon de foot,raquette,panier de basket,skis,patins à glace,boxe,trophée,médaille,dé,puzzle,carte à jouer,cerf-volant,toboggan,balançoire,trampoline,quille,flèche,manège,poupée,ours en peluche,yo-yo,toupie
maison,château,immeuble,église,phare,tour Eiffel,pyramide,pont,moulin,ferme,igloo,cabane,école,hôpital,prison,cirque,stade,piscine,plage,cinéma,gare,garage,statue de la Liberté,grande roue,fontaine
fantôme,sorcière,vampire,zombie,robot,extraterrestre,pirate,chevalier,princesse,roi,magicien,clown,père Noël,bonhomme de neige,sirène,licorne,dragon,fée,ninja,super-héros,cow-boy,astronaute,pompier,policier,cuisinier,docteur,bébé,momie,épouvantail,génie
œil,oreille,nez,bouche,main,pied,dent,cœur,squelette,moustache,barbe,cerveau,langue,empreinte,muscle
dormir,manger,courir,nager,danser,chanter,pleurer,rire,pêcher,lire,sauter,tomber,téléphoner,se doucher,ronfler,jongler,plonger,grimper,conduire,embrasser`
    .split("\n").map(l => l.trim().split(","));
  const vus = new Set();                      // pas deux fois le même mot tant que la page reste ouverte

  const hasard = l => l[Math.floor(Math.random() * l.length)];
  // un mot, et 11 leurres dont la moitié de la même famille
  function tirer() {
    let libres = MOTS.flat().filter(m => !vus.has(m));
    if (!libres.length) { vus.clear(); libres = MOTS.flat(); }
    const mot = hasard(libres), famille = MOTS.find(f => f.includes(mot)), choix = new Set([mot]);
    vus.add(mot);
    while (choix.size < PROPOSITIONS / 2 + 1) choix.add(hasard(famille));
    while (choix.size < PROPOSITIONS) choix.add(hasard(MOTS.flat()));
    return { mot, choix: [...choix].sort((a, b) => a.localeCompare(b, "fr")) };
  }

  // dessine peu à peu les entiers de `liste` ; avancer(n) traite n points au plus
  function Pinceau(toile, liste) {
    const c = toile.getContext("2d"), k = toile.width / 1000;
    let i = 0, x = null, y = null, encre = 0;
    c.lineCap = c.lineJoin = "round";
    c.fillStyle = "#fff";
    c.fillRect(0, 0, toile.width, toile.height);
    return {
      reste: () => liste.length - i,
      avancer(n = Infinity) {
        while (n > 0 && i < liste.length) {
          const v = liste[i];
          if (v < 0) { if (v === -1) x = null; else encre = Math.min(GOMME, -2 - v); i++; continue; }
          if (i + 1 >= liste.length) return;             // il manque encore le y
          const nx = v * k, ny = liste[i + 1] * k;
          c.strokeStyle = ENCRES[encre];
          c.lineWidth = (encre === GOMME ? 70 : 14) * k;
          c.beginPath();
          c.moveTo(x ?? nx, y ?? ny);
          if (x === null) c.moveTo(nx, ny);
          c.lineTo(nx, ny);
          c.stroke();
          x = nx; y = ny; i += 2; n--;
        }
      }
    };
  }

  GAMES.dessin = {
    name: "Dessin mystère",
    plateau: true,
    min: 3,
    consigne: "Garde ton téléphone en main. Un joueur dessine, les autres devinent !",
    regles: {
      geste: "dessiner",
      faire: ["À ton tour, dessine le mot secret, sans lettre ni chiffre.", "Sinon, regarde le dessin et touche le bon mot parmi 12."],
      savoir: [["Points", "+1 au premier qui trouve, et +1 au dessinateur."],
        ["Erreur", "Un mauvais mot te bloque 3 secondes."]]
    },
    tirer, MOTS, Pinceau,
    creer(api) {
      const s = SOCLE(api);
      const tours = s.ids.length <= 5 ? 2 : 1;           // tout le monde dessine autant de fois
      const total = s.ids.length * tours;
      let courant = null, trace = [], version = 0, pinceau = null, bloque = 0;

      const ouvrir = (cote = 900) => {
        const toile = s.zone.querySelector("canvas");
        toile.width = toile.height = cote;
        return toile;
      };
      // rejoue le dessin reçu, en douceur entre deux paquets
      function animer(toile) {
        requestAnimationFrame(function image() {
          if (!toile.isConnected || !pinceau) return;
          pinceau.avancer(Math.max(1, Math.ceil(pinceau.reste() / 24)));
          requestAnimationFrame(image);
        });
      }

      // ---- le dessinateur ----
      function dessiner(m) {
        s.afficher("dessin auteur", `<div class="barre"><button class="mini revoir">Revoir le mot</button><b class="chiffre"></b></div><div class="feuille"><canvas></canvas></div>` +
          `<div class="outils"><div class="encres">${ENCRES.map((e, i) => `<button style="--e:${e}" aria-label="${i === GOMME ? "Gomme" : "Couleur " + (i + 1)}"${i ? "" : ' class="choisi"'}>${i === GOMME ? "Gomme" : ""}</button>`).join("")}</div>` +
          `<div class="actions"><button class="mini">Annuler le trait</button><button class="mini">Tout effacer</button></div></div>`);
        s.rebours(s.zone.querySelector(".chiffre"), m.terme);
        // le mot n'est visible que doigt posé (VU ms au moins) : les voisins ne doivent pas le lire
        const revoir = s.zone.querySelector(".revoir"), cacher = () => { revoir.textContent = "Revoir le mot"; revoir.classList.remove("vu"); };
        let montre = 0, masque;
        revoir.onpointerdown = e => {
          e.preventDefault();
          clearTimeout(masque);
          montre = performance.now();
          revoir.textContent = m.mot;
          revoir.classList.add("vu");
          try { revoir.setPointerCapture(e.pointerId); } catch {}
        };
        revoir.onpointerup = revoir.onpointercancel = () => { clearTimeout(masque); masque = setTimeout(cacher, Math.max(0, montre + VU - performance.now())); };
        revoir.oncontextmenu = e => e.preventDefault();
        revoir.onclick = e => { if (!e.detail) { revoir.onpointerdown(e); revoir.onpointerup(); } };      // clavier
        const toile = ouvrir();
        let encre = 0, doigt = null, dernier, envoye = 0, versionEnvoyee = 0, calme = 0;
        pinceau = Pinceau(toile, trace);
        const refaire = () => { version++; envoye = 0; pinceau = Pinceau(toile, trace); pinceau.avancer(); };
        if (trace.length) { if (trace.at(-1) !== -1) trace.push(-1); refaire(); }      // revenu dans la partie : son dessin est rendu
        const point = e => {
          const r = toile.getBoundingClientRect(), b = v => Math.max(0, Math.min(999, Math.round(v * 1000)));
          return [b((e.clientX - r.left) / r.width), b((e.clientY - r.top) / r.height)];
        };
        const lever = () => { if (doigt === null) return; doigt = null; trace.push(-1); };
        toile.onpointerdown = e => {
          e.preventDefault();
          if (doigt !== null) return;                    // un seul doigt dessine
          doigt = e.pointerId;
          try { toile.setPointerCapture(doigt); } catch {}
          dernier = point(e);
          trace.push(-2 - encre, ...dernier);
          pinceau.avancer();
        };
        toile.onpointermove = e => {
          if (e.pointerId !== doigt) return;
          const suite = e.getCoalescedEvents?.() || [];
          for (const x of suite.length ? suite : [e]) {
            const p = point(x);
            if (Math.hypot(p[0] - dernier[0], p[1] - dernier[1]) < PAS) continue;
            trace.push(...dernier = p);
          }
          pinceau.avancer();
        };
        toile.onpointerup = toile.onpointercancel = e => { if (e.pointerId === doigt) lever(); };
        const encres = [...s.zone.querySelectorAll(".encres button")];
        encres.forEach((b, i) => {
          b.onclick = () => { lever(); encre = i; encres.forEach(x => x.classList.toggle("choisi", x === b)); };
        });
        const [annuler, effacer] = s.zone.querySelectorAll(".actions button");
        annuler.onclick = () => { lever(); if (!trace.length) return; trace.length = trace.lastIndexOf(-1, trace.length - 2) + 1; refaire(); };
        effacer.onclick = () => { lever(); if (!trace.length) return; trace.length = 0; refaire(); };

        (function paquet() {
          s.apres(PAQUET(s.ids.length), paquet);
          if (envoye !== trace.length || versionEnvoyee !== version) {
            const de = versionEnvoyee === version ? Math.max(0, envoye - REPRISE) : 0;
            api.diffuser({ type: "trait", n: m.n, v: version, de, p: trace.slice(de) });
            envoye = trace.length;
            versionEnvoyee = version;
            calme = 0;
          } else if (++calme === 5 && trace.length) {    // pause : dessin complet, pour qui aurait perdu un morceau
            api.diffuser({ type: "trait", n: m.n, v: version, de: 0, p: trace });
          }
        })();
      }
      // chez les autres : recolle les paquets, même perdus, doublés ou dans le désordre
      function recoller(m) {
        if (!courant || m.n !== courant.n || (courant.auteur === s.moi && pinceau) || m.v < version) return;
        if (m.v > version) {
          version = m.v;
          trace.length = 0;
          const toile = s.zone.querySelector("canvas");
          if (toile && pinceau) pinceau = Pinceau(toile, trace);
        }
        if (m.de <= trace.length && m.de + m.p.length > trace.length) trace.push(...m.p.slice(trace.length - m.de));
      }

      // ---- ceux qui devinent ----
      function deviner(m) {
        s.afficher("dessin", `<div class="barre"><p>${s.nom(m.auteur)} dessine…</p><b class="chiffre"></b></div><div class="feuille"><canvas></canvas></div>` +
          `<div class="mots">${m.choix.map(x => `<button data-mot="${x}">${x}</button>`).join("")}</div>`);
        s.rebours(s.zone.querySelector(".chiffre"), m.terme);
        const toile = ouvrir();
        pinceau = Pinceau(toile, trace);
        animer(toile);
        bloque = 0;
        const mots = s.zone.querySelector(".mots");
        mots.querySelectorAll("button").forEach(b => {
          b.onclick = e => {
            const t = s.contact(e);
            if (t < bloque || mots.classList.contains("trouve")) return;
            navigator.vibrate?.(40);
            if (b.dataset.mot === m.mot) {
              mots.classList.add("trouve");
              b.classList.add("bon");
              DESSINS.scintiller(s.zone.querySelector(".feuille"), s.couleur(s.moi));
              SONS.jouer(660);
              s.repondre({ type: "trouve", n: m.n, h: HORLOGE.heure() - (performance.now() - t) }, [150, 1200]);
            } else {
              bloque = t + BLOCAGE;
              b.disabled = true;
              mots.classList.add("bloque");
              s.apres(BLOCAGE, () => mots.classList.remove("bloque"));
              SONS.jouer(220, 165);
            }
          };
        });
      }

      // ---- arbitrage, chez l'hôte ----
      const scores = Object.fromEntries(s.ids.map(id => [id, 0]));
      const ordre = Array.from({ length: tours }, () => s.melanger(s.ids)).flat();
      let numero = 0, ouvert = null, limite, rien, tri, vides = 0;
      function lancer() {
        const la = s.presents();
        if (la.length < 2) return void s.dire({ type: "arret", texte: "Il ne reste plus assez de joueurs." });
        while (numero < total && !la.includes(ordre[numero])) numero++;       // parti : on passe son tour
        if (numero >= total) return void s.dire({ type: "fin", scores });
        const auteur = ordre[numero++], debut = HORLOGE.heure() + 500 + ANNONCE, duree = DUREE(s.ids.length);
        ouvert = { n: numero, auteur, ...tirer(), trouves: {}, trait: false };
        const { mot, choix } = ouvert;
        s.dire({ type: "dessin", n: numero, auteur, mot, choix, debut, terme: debut + duree }, ANNONCE + duree + 1000);
        limite = s.arbitre(debut + duree + 800, juger);
        rien = s.arbitre(debut + RIEN, () => { if (ouvert && !ouvert.trait) juger(); });
      }
      function juger() {
        for (const x of [limite, rien, tri]) clearTimeout(x);
        tri = null;
        const { n, auteur, mot, trouves, trait } = ouvert;
        ouvert = null;
        vides = trait ? 0 : vides + 1;
        if (vides === VIDES) return void s.dire({ type: "arret" });
        const gagnant = Object.keys(trouves).sort((a, b) => trouves[a] - trouves[b])[0] || null;
        if (gagnant) { scores[gagnant]++; scores[auteur]++; }
        s.arbitre(s.dire({ type: "resultat", n, auteur, mot, gagnant, trait, scores: { ...scores } }, RESULTAT), lancer);
      }

      return s.jeu({
        lancer,
        etapes: {
          dessin(m) {
            courant = m;
            trace = []; version = 0; pinceau = null;
            const mien = m.auteur === s.moi;
            s.afficher("info", `<p>Dessin ${m.n} / ${total}</p>` + (mien ? `<h2>À toi de dessiner !</h2><p>Retiens ton mot secret :</p><h2 class="mot">${m.mot}</h2><p>Cache ton écran.</p>` :
              `<div class="porteur">${s.badge(m.auteur)}</div><h2>${s.nom(m.auteur)} dessine</h2><p>Prépare-toi à deviner.</p>`));
            SONS.jouer(440, 554);
            s.plan(m.debut, () => { if (mien) dessiner(m); else deviner(m); });
          },
          resultat(m) {
            const titre = !m.trait ? "Pas de dessin !" : m.gagnant ? s.nom(m.gagnant) + " a trouvé !" : "Personne n'a trouvé";
            const gain = id => m.gagnant && (id === m.gagnant || id === m.auteur) ? "+1" : "";
            s.afficher("liste", `<h2>${titre}</h2><div class="solution"><div><canvas class="vignette"></canvas></div><div class="reponse"><p>C'était</p><h3>${m.mot}</h3></div></div>` +
              s.tableau(s.parPoints(m.scores)[1].map(({ id, pts }) => ({ id, total: pts, gain: gain(id), info: id === m.auteur ? "Dessinateur" : "" }))));
            pinceau = null;
            Pinceau(ouvrir(400), trace).avancer();
            courant = null;
            SONS.jouer(...(m.gagnant ? [523, 659, 784] : [220, 165]));
          },
          fin(m) { s.fin(...s.parPoints(m.scores)); }
        },
        etat: () => courant && trace.length ? [{ type: "trait", n: courant.n, v: version, de: 0, p: trace }] : [],
        autres(m) {
          if (m.type === "trait") {
            if (s.hote && ouvert?.n === m.n && m.p.length) ouvert.trait = true;
            return recoller(m);
          }
          if (m.type !== "trouve" || !s.hote || ouvert?.n !== m.n || m.id === ouvert.auteur || !(m.id in scores)) return;
          ouvert.trouves[m.id] ??= m.h;
          tri ??= s.arbitre(HORLOGE.heure() + TRI, juger);
        }
      });
    }
  };
})();
