// Nombres en toutes lettres, à la suisse romande (septante, huitante, nonante),
// pour que la synthèse vocale ne dise pas « soixante-dix ».
const U = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
const D = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'septante', 'huitante', 'nonante'];

function sous100(n: number): string {
  if (n < 20) return U[n];
  const d = Math.floor(n / 10), u = n % 10;
  if (u === 0) return D[d];
  if (u === 1) return `${D[d]} et un`;
  return `${D[d]}-${U[u]}`;
}
function sous1000(n: number): string {
  if (n < 100) return sous100(n);
  const c = Math.floor(n / 100), r = n % 100;
  const cent = c === 1 ? 'cent' : `${U[c]} cent${r === 0 ? 's' : ''}`;
  return r ? `${cent} ${sous100(r)}` : cent;
}
export function enLettres(n: number): string {
  if (n < 1000) return sous1000(n);
  if (n < 1e6) {
    const m = Math.floor(n / 1000), r = n % 1000;
    const mil = m === 1 ? 'mille' : `${sous1000(m)} mille`;
    return r ? `${mil} ${sous1000(r)}` : mil;
  }
  return String(n);
}

/** Remplace les nombres d'un texte par leur lecture suisse. */
export function lireALaSuisse(t: string): string {
  // Numéros de téléphone : « 079 123 45 67 » → zéro septante-neuf, cent vingt-trois…
  t = t.replace(/\b0(\d{2}) (\d{3}) (\d{2}) (\d{2})\b/g, (_, a, b, c, d) => `zéro ${sous100(+a)}, ${sous1000(+b)}, ${sous100(+c)}, ${sous100(+d)}`);
  // Numéros de rue avec lettre : « 12bis », « 7A »
  t = t.replace(/\b(\d+)\s?(bis|ter|[A-Za-z])\b/g, (_, n, s) => `${enLettres(+n)} ${s.length === 1 ? s.toUpperCase() : s}`);
  return t.replace(/\b\d+\b/g, (n) => (n.length > 1 && n[0] === '0' ? n.split('').map((c) => U[+c]).join(' ') : enLettres(+n)));
}
