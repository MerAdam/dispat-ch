import { $, type Section } from './etat';
export const ouvrirMotif = (_id: string) => {};
export const motifs: Section = { rendre() { $('#gauche').innerHTML = ''; $('#detail').innerHTML = '<div class="accueil"><h1>Les motifs arrivent</h1><p>Cette section est en construction.</p></div>'; }, clic() {} };
