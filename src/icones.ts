// Icônes météo dessinées pour le jeu (SVG, trait arrondi, 24×24). Couleurs par élément.
const svg = (corps: string) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${corps}</svg>`;
const SOLEIL = '#f2c230', NUAGE = '#c9d4dc', PLUIE = '#4a8ef5', ECLAIR = '#f2c230', NEIGE = '#e8f1f8', CHAUD = '#e5392e';
const nuage = (c = NUAGE, dy = 0) => `<path transform="translate(0 ${dy})" d="M17.5 18H7.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18.3 10.1 4 4 0 0 1 17.5 18z" stroke="${c}"/>`;
const rayons = (cx: number, cy: number, r1: number, r2: number, c: string) => Array.from({ length: 8 }, (_, i) => {
  const a = (i * Math.PI) / 4, x1 = cx + r1 * Math.cos(a), y1 = cy + r1 * Math.sin(a), x2 = cx + r2 * Math.cos(a), y2 = cy + r2 * Math.sin(a);
  return `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="${c}"/>`;
}).join('');
export const ICONES: Record<string, string> = {
  clair: svg(`<circle cx="12" cy="12" r="4.2" stroke="${SOLEIL}"/>${rayons(12, 12, 7, 9.5, SOLEIL)}`),
  nuit: svg(`<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" stroke="${NEIGE}"/><path d="M17 3.5v2M16 4.5h2" stroke="${SOLEIL}"/>`),
  pluie: svg(`${nuage(NUAGE, -4)}<path d="M8.5 17.5l-1 3M12.5 17.5l-1 3M16.5 17.5l-1 3" stroke="${PLUIE}"/>`),
  orage: svg(`${nuage(NUAGE, -4)}<path d="M12.5 15l-2.5 4h3l-2 3.5" stroke="${ECLAIR}"/><path d="M7.5 17.5l-.8 2.2M17 17.5l-.8 2.2" stroke="${PLUIE}"/>`),
  neige: svg(`${nuage(NUAGE, -4)}<path d="M8 18.5v3M6.7 20h2.6M12 18.5v3M10.7 20h2.6M16 18.5v3M14.7 20h2.6" stroke="${NEIGE}"/>`),
  canicule: svg(`<circle cx="10" cy="10" r="3.6" stroke="${SOLEIL}"/>${rayons(10, 10, 6, 8, SOLEIL)}<path d="M18 6.5v9" stroke="${CHAUD}"/><circle cx="18" cy="18" r="2.4" stroke="${CHAUD}"/>`),
  brouillard: svg(`<path d="M4 8h12M6 12h14M4 16h11M8 20h10" stroke="${NUAGE}"/>`),
  thermo: svg(`<path d="M10 14.5V5a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0z" stroke="${NUAGE}"/><path d="M12 9v7" stroke="${CHAUD}"/>`),
  vent: svg(`<path d="M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7" stroke="${NUAGE}"/>`),
};
