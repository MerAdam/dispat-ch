import { defineConfig } from 'vite';

// Chemins relatifs : le jeu marche aussi bien à la racine du site que dans /preview/.
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 1500, rollupOptions: { input: { main: 'index.html', jeu: 'jeu.html', voix: 'voix.html', sons: 'sons.html', motifs: 'motifs/index.html', gestion: 'gestion/index.html' } } },
});
