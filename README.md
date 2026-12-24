# dispatCH

Jeu web gratuit de simulation de centrale d'appels d'urgence sur la vraie carte du canton de Genève :
pompiers 118, sanitaire 144 et police 117.

- **Version validée** : https://meradam.github.io/dispat-ch/
- **Version à tester** (dernière pull request ouverte) : https://meradam.github.io/dispat-ch/preview/

## Comment ça marche

- Jeu en TypeScript, construit avec Vite. Carte MapLibre avec les tuiles gratuites OpenFreeMap.
- Adresses, casernes, postes de police et hôpitaux : OpenStreetMap, téléchargés par le workflow
  « Données OSM » (`scripts/fetch-osm.mjs`) et enregistrés dans `public/data/`.
- Chaque modification de `main` ou d'une pull request est mise en ligne automatiquement par le
  workflow « Mise en ligne » (GitHub Pages).

## Gérer le contenu

La page `gestion/` permet de modifier les postes et moyens, les motifs et les appels sans toucher au code.
Seules les différences avec le contenu d'origine (`src/data/`) sont enregistrées (`src/contenu.ts`) : en
brouillon dans le navigateur, puis dans Supabase à la publication. Le jeu lit la dernière version publiée au
démarrage. À lancer une fois dans Supabase pour donner le droit de publier : `supabase/contenu.sql`.

## Sources et licences

- Données cartographiques et adresses © contributeurs [OpenStreetMap](https://www.openstreetmap.org/copyright), licence ODbL.
- Tuiles [OpenFreeMap](https://openfreemap.org), style © OpenMapTiles.
- Moyens, procédures et scénarios simplifiés et en partie fictifs. Ce jeu n'a aucun lien avec les
  services d'urgence officiels.

## Développer

```
npm ci
npm run dev
```
