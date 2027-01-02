# Mon serveur de jeux

GitHub Pages héberge les fichiers, Supabase Realtime relie les joueurs. Aucune table n'est nécessaire.

## Installation
1. Créer un projet sur supabase.com.
2. Copier l'adresse du projet et la clé publique (anon / publishable) dans `config.js`.
   Ne jamais y mettre la clé secrète (service_role / secret).
3. Créer un dépôt GitHub et y déposer le contenu de ce dossier (index.html à la racine).
4. Dépôt > Settings > Pages > Deploy from a branch > main > / (root).
5. Ouvrir l'adresse affichée sur deux appareils, avec le même code de salon.

Les réglages Realtime du projet doivent autoriser les canaux publics.

## Nombre de joueurs
16 joueurs au plus par salle, un par téléphone connecté. Un message envoyé compte une fois par téléphone
qui le reçoit, et l'offre gratuite de Supabase accepte 100 messages par seconde en moyenne sur une minute :
grouper les messages d'un nouveau jeu, et éviter de lancer deux salles de 16 en même temps.

## Rejoindre une salle
« Rejoindre une salle » ouvre l'appareil photo et lit le QR code affiché chez l'hôte.
Les images restent sur l'appareil. L'appareil photo ne fonctionne qu'en https (cas de GitHub Pages).

## Voir les parties en cours
Ouvrir `admin.html` à la suite de l'adresse du jeu. La page montre en direct les parties en cours, les salles
ouvertes, le jeu et le nombre de joueurs de chacune, sans pseudo ni code de salle. Aucun lien du jeu n'y mène, mais elle n'est
pas protégée : toute personne qui a l'adresse peut l'ouvrir. L'hôte signale sa salle avec `suivi.js`.

Statistiques (parties lancées, joueurs, jeux) : coller une fois `statistiques.sql` dans Supabase > SQL Editor, puis Run.
Sans cela, le jeu et le reste de la page fonctionnent normalement. Ces totaux ne contiennent aucun pseudo.
« Joueurs » additionne le plus grand nombre de joueurs de chaque salle : un groupe qui enchaîne dix parties compte une fois.
La clé du jeu est publique : quelqu'un de malveillant pourrait fausser les comptes, pas lire ni effacer la table.

Liste des joueurs (nombre de parties de chaque pseudo) : créer son compte dans Supabase > Authentication > Users,
puis coller une fois `joueurs.sql` dans SQL Editor. La liste ne s'ouvre qu'avec ce compte, contrôlé par la base de données.
Les comptes par pseudo sont effacés après 90 jours. L'écran du pseudo prévient les joueurs : garder ce texte à jour si les données changent.

## Installer le jeu sur un appareil
- Android, Chrome ou Edge sur ordinateur : bouton « Installer le jeu » sur la page d'accueil.
- iPhone, iPad : bouton Partager, puis « Sur l'écran d'accueil ».
- Pour un joueur qui n'a pas le jeu : bouton « Partager le jeu », puis il scanne le QR code avec
  l'appareil photo de son téléphone. Le lien (`?installer`) ouvre la page d'installation.
  Ce QR code est différent de celui d'une salle (`?salon=CODE`), qui fait entrer dans une partie.

Une connexion internet reste nécessaire pour jouer. Les mises à jour du dépôt arrivent
à l'ouverture suivante, sans réinstaller.

## Sécurité
Toute personne ayant l'adresse de la page peut rejoindre un salon si elle connaît son code.
Ne pas y échanger d'informations personnelles.

## Écran et son
`veille.js` garde l'écran allumé depuis l'entrée dans une salle (tous les jeux).
Le son des jeux sort à 70 % de son maximum (`VOLUME` dans `dessins.js`). Une page web ne peut régler
ni le volume ni la luminosité du téléphone.

## Sorties accidentelles
`retour.js` bloque les glissements partis des bords gauche et droit (`BORD`) pendant le jeu, et retient le bouton ou le geste « retour ».
Un téléphone sorti quand même (page fermée, autre application) revient seul dans la partie s'il rouvre le jeu dans les 10 minutes (`VALIDE`) :
il demande « revenir », l'hôte répond « retablir » avec le départ et l'étape en cours (`reprise` dans chaque jeu, `etat` avec `socle.js`).
Ne pas donner ces noms, ni `sorti`, `revenu`, `quitte`, `arretee`, à un message d'un jeu : `app.js` les garde pour lui.
La partie vit dans la page de l'hôte : si cette page est fermée, la partie s'arrête, mais la salle reste.
Une page web ne peut bloquer ni le glissement du bas (accueil) ni celui du haut (notifications) : pour cela, Accès guidé (iPhone) ou épinglage (Android).

## Ajouter un jeu
Créer `nom.js` qui définit `GAMES.nom = { name, consigne, regles, creer(api) }`. Pour un jeu arbitré par l'hôte,
le plus simple est de partir de `socle.js` (mode d'emploi en haut du fichier) et de `chrono.js`,
puis l'ajouter dans `index.html` avant `app.js` et dans la liste `FICHIERS` de `sw.js`.
- `consigne` : une phrase, affichée dans la salle.
- `regles` : affichées à tous avant chaque partie, `{ geste, faire, savoir }`, ou fonction
  `({ duree, zones, manches, points }) => ({ … })` si elles dépendent des réglages.
  - `faire` : 1 ou 2 phrases courtes, en grand : uniquement ce que le joueur fait à l'écran.
  - `savoir` : le reste, en plus petit : `[["Points", "…"], ["Manches", "…"], ["Éliminé", "…"], ["Fin", "…"]]`, 4 lignes au plus.
  - `geste` : dessin animé à côté de `faire` : `taper`, `marteler`, `maintenir`, `choisir`, `dessiner` ou `pencher`.
- `partage: true` : téléphones posés et partagés ; sinon chacun garde le sien.
- `plateau: true` : le jeu s'affiche dans `#plateau` (plein écran) au lieu des deux moitiés.
- `min` et `max` : nombre minimal et maximal de joueurs (16 si `max` est absent).
- `reglages: { manches: 5 }` : réglages montrés à l'hôte (`duree`, `zones`, `manches`, `points`) et leur valeur de départ.
  Ils arrivent dans `api.duree`, `api.zones`, `api.manches`, `api.points`.
- Tout ce qui est propre au jeu dans `style.css` se préfixe par `[data-mode=nom]`.

## Fête du gagnant
`fete.js` : canon à confettis, explosion et applaudissements sur la page de fin du téléphone du vainqueur seulement, sans rien écrire dans le jeu s'il finit par
`s.fin(titre, lignes)`. Pas de fête si tout le monde est à égalité. Un jeu sans rangs dit s'il y a victoire : `ecran("fin", true)`.
Les sons sont calculés par le code, aucun enregistrement n'est utilisé.

## Jeux en équipes
Sur une page de résultat, `DESSINS.membres(joueurs, moi)` affiche les animaux d'une équipe. Avec `s.fin`, donner `membres: [identifiants]` à chaque ligne d'équipe.
Les équipes sont tirées au sort par le jeu (Territoire, La Taupe, Le Mot en morceaux).

## Son d'apparition
Quand une cible surgit et qu'il faut la toucher, appeler `SONS.surgir()` juste après l'avoir affichée (Rush, Duel, Réflexe, L'Intrus, La Taupe, Le dernier en jeu, La Bombe sur table, Doigts mêlés, Le Mot en morceaux).

## Images de La Taupe
`taupe-*.webp` sont calculées à l'avance avec Blender à partir de modèles 3D créés pour ce jeu.
La lumière du décor vient de `forest.exr`, du paquet `@pmndrs/assets` (licence CC0, domaine public).
Une planche contient 12 vues : 1 à 4 la sortie, 5 à 9 en vie, 10 à 12 assommée.

## Capteur de mouvement (L'Équilibriste)
Il ne fonctionne qu'en https. Un iPhone demande l'autorisation après une touche du joueur ; sans autorisation
ou sans capteur, la bille se dirige avec le doigt.

## Dessin mystère et Qui de nous ?
Les mots sont dans `MOTS` (`dessin.js`, une famille par ligne), les questions dans `QUESTIONS` (`quidenous.js`, une par ligne).

## Le dernier en jeu
Réglages en haut de `dernier.js` : rythme et nombre des clignotements, temps pour trouver son animal. Garder moins de
3 clignotements par seconde : au-delà, ils peuvent déclencher une crise chez une personne photosensible.

## La Bombe sur table
Durée des bombes : en haut de `bombe.js`, commune aux deux jeux (`A_DEUX`, `A_HUIT`, `MAX`). Autres réglages en haut de `bombetable.js` : vitesse du clignotement (rester sous 3 par seconde, même raison).
Les écrans « éliminé » et « Finale ! » viennent de `dernier.js`, qui doit être chargé avant.

## Doigts mêlés
Réglages en haut de `doigts.js`. Ne pas dépasser 4 places par téléphone (`PLACES`) : un iPhone suit 5 doigts, et annule tout au sixième.
`ANNULE` est le temps laissé pour reposer ses doigts après une annulation, `REBOND` la tolérance d'un doigt relevé un instant.

## Le Bonneteau
`LENT` et `VITE` en haut de `bonneteau.js` : durée d'un échange au début et au plus court.

## Le Mot en morceaux
Mots dans `MOTS` (`morceaux.js`), par thème, en majuscules sans accents, de 5 à 8 lettres. Ne pas ajouter un mot qui a une anagramme
(CHIEN et NICHE) : le jeu refuserait l'autre mot, pourtant juste.

## Écrans de manche

Les écrans `#plateau.liste` (résultat d'une manche), `#plateau.choix` (votes) et `#reflexe.bilan` ont le fond à la couleur de l'animal du joueur et la trame de petits points (`style.css`, `.ma-couleur`). Un texte posé à même ce fond prend `--encre`, pas du noir. La page de fin reste jaune.
