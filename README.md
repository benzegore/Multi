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

## Sécurité
Toute personne ayant l'adresse de la page peut rejoindre un salon si elle connaît son code.
Ne pas y échanger d'informations personnelles.

## Ajouter un jeu
Créer `games/nom.js` qui définit `GAMES.nom = { name, start(zone, api) }`,
puis l'ajouter dans `index.html` avant `app.js`.
