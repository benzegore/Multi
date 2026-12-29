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

## Ajouter un jeu
Créer `nom.js` qui définit `GAMES.nom = { name, consigne, creer(api) }` (voir `rush.js` et `memory.js`),
puis l'ajouter dans `index.html` avant `app.js` et dans la liste `FICHIERS` de `sw.js`.
Ses réglages se mettent dans la salle (`index.html`) avec `data-jeu="nom"`, et partent dans le message `depart` (`app.js`).
