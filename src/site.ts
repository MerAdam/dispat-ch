// Pages de présentation du projet (site1.html, site2.html) : une vraie carte de Genève en fond,
// un faux appel qui se joue tout seul pour montrer le jeu, et quelques animations légères.
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { styleCarte, type Variante } from './style-carte';

type Poste = '118' | '144' | '117';
interface Scene { p: Poste; lieu: [number, number]; adr: string; lignes: [string, string][]; motif: string; moyens: string }
const COUL: Record<Poste, string> = { '118': '#e5392e', '144': '#f2c230', '117': '#4a8ef5' };
// Appels de démonstration (inventés), sur de vraies rues de Genève
const SCENES: Scene[] = [
  { p: '118', lieu: [6.1436, 46.1932], adr: 'Rue de Carouge 52, Genève', motif: "Feu d'appartement", moyens: '2 TP · ECH · PR',
    lignes: [['o', "Urgence pompiers, j'écoute."], ['c', "Il y a de la fumée noire qui sort d'un appartement au troisième !"], ['o', "Quelle est l'adresse exacte ?"], ['c', 'Rue de Carouge 52, en face de la boulangerie.'], ['o', "Est-ce qu'il y a quelqu'un à l'intérieur ?"], ['c', 'Je sais pas… la voisine est âgée, je la vois pas dehors.']] },
  { p: '144', lieu: [6.1612, 46.2076], adr: 'Quai Gustave-Ador, Genève', motif: 'Arrêt cardio-respiratoire', moyens: 'AMB · SMUR',
    lignes: [['o', "Urgence sanitaire, j'écoute."], ['c', "Un joggeur vient de s'effondrer sur le quai, il bouge plus !"], ['o', 'Où êtes-vous exactement ?'], ['c', 'Quai Gustave-Ador, à la hauteur du Jet d\'eau.'], ['o', "Est-ce qu'il respire ?"], ['c', 'Non… non, je crois pas !']] },
  { p: '117', lieu: [6.1449, 46.2139], adr: 'Rue de Lausanne 45, Genève', motif: 'Personne armée menaçante', moyens: 'BRI · 2 PAT',
    lignes: [['o', "Urgence police, j'écoute."], ['c', 'Deux types se battent devant le bar, un des deux a sorti un couteau !'], ['o', 'Donnez-moi l\'adresse.'], ['c', 'Rue de Lausanne 45, vers la gare.'], ['o', 'Restez à distance. Vous pouvez me le décrire ?'], ['c', 'Veste noire, casquette rouge, il part vers Cornavin.']] },
];

const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s);
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const attendre = (ms: number) => new Promise((r) => setTimeout(r, calme ? Math.min(ms, 600) : ms));

/* ---------- Carte de fond ---------- */
let map: maplibregl.Map | null = null;
let pin: maplibregl.Marker | null = null;
function creerCarte() {
  const el = $('#carte'); if (!el) return;
  try {
    maplibregl.setWorkerUrl(new URL(workerUrl, location.href).href);
    const v = (document.body.dataset.carte || 'nuit') as Variante;
    map = new maplibregl.Map({
      container: el, style: styleCarte(v, true), center: [6.1475, 46.2035], zoom: 13.4, pitch: 50, bearing: -18,
      interactive: false, attributionControl: { compact: true },
    });
  } catch { el.classList.add('sanscarte'); }
}
function voler(s: Scene) {
  if (!map) return;
  map.flyTo({ center: s.lieu, zoom: 15.6, pitch: 55, bearing: map.getBearing() + 40, duration: calme ? 0 : 4500, essential: false });
  pin?.remove();
  const d = document.createElement('div'); d.className = 'spin'; d.style.setProperty('--c', COUL[s.p]); d.innerHTML = '<i></i><i></i><b></b>';
  pin = new maplibregl.Marker({ element: d }).setLngLat(s.lieu).addTo(map);
}
/** Entre deux appels, la caméra tourne lentement autour de la ville. */
function tourner() { if (map && !calme) map.easeTo({ bearing: map.getBearing() + 25, zoom: 14.2, duration: 9000, easing: (t) => t }); }

/* ---------- Faux appel qui se joue tout seul ---------- */
async function jouerAppels() {
  const box = $('#appel'); if (!box) return;
  for (let i = 0; ; i = (i + 1) % SCENES.length) {
    const s = SCENES[i];
    box.style.setProperty('--c', COUL[s.p]);
    box.innerHTML = `<header><span class="sring"></span><b>Appel ${s.p}</b><em data-t>00:00</em></header><div class="sfil"></div><footer></footer>`;
    box.classList.remove('fini'); box.classList.add('sonne');
    const fil = box.querySelector('.sfil')!, pied = box.querySelector('footer')!, t = box.querySelector<HTMLElement>('[data-t]')!;
    await attendre(1600);
    box.classList.remove('sonne');
    const debut = performance.now();
    const chrono = setInterval(() => { const sec = Math.floor((performance.now() - debut) / 1000) * 3; t.textContent = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`; }, 250);
    for (const [n, [k, txt]] of s.lignes.entries()) {
      const p = document.createElement('p'); p.className = k; fil.appendChild(p);
      if (k === 'c' && !calme) { p.innerHTML = '<span class="sdots"><i></i><i></i><i></i></span>'; await attendre(900); }
      p.textContent = txt;
      fil.scrollTop = fil.scrollHeight;
      // La 4e réplique donne l'adresse : la carte y vole
      if (n === 3) {
        voler(s);
        pied.innerHTML = `<span class="sadr">${esc(s.adr)}</span>`;
      }
      await attendre(k === 'o' ? 1300 : 1800);
    }
    pied.innerHTML = `<span class="sadr">${esc(s.adr)}</span><span class="smot">${esc(s.motif)}</span><span class="seng">Engagé : ${esc(s.moyens)}</span>`;
    box.classList.add('fini');
    clearInterval(chrono);
    await attendre(4200);
    tourner();
    await attendre(1500);
  }
}

/* ---------- Petites animations ---------- */
function compteurs() {
  const els = document.querySelectorAll<HTMLElement>('[data-compte]');
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return; io.unobserve(e.target);
    const el = e.target as HTMLElement, fin = +el.dataset.compte!, t0 = performance.now(), duree = calme ? 1 : 1400;
    const pas = (t: number) => { const k = Math.min(1, (t - t0) / duree), v = Math.round(fin * (1 - Math.pow(1 - k, 3))); el.textContent = v.toLocaleString('fr-CH'); if (k < 1) requestAnimationFrame(pas); };
    requestAnimationFrame(pas);
  }), { threshold: 0.5 });
  els.forEach((e) => io.observe(e));
}
function apparitions() {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('vu'); io.unobserve(e.target); } }), { threshold: 0.12 });
  document.querySelectorAll('.anim').forEach((e) => io.observe(e));
}
/** Onglets « choisis ton poste » (page 2). */
function onglets() {
  document.querySelectorAll<HTMLElement>('[data-onglets]').forEach((g) => {
    const btns = g.querySelectorAll<HTMLElement>('[role="tab"]');
    btns.forEach((b) => b.addEventListener('click', () => {
      btns.forEach((x) => { const on = x === b; x.setAttribute('aria-selected', String(on)); document.getElementById(x.getAttribute('aria-controls')!)!.hidden = !on; });
      g.style.setProperty('--c', b.dataset.c || '');
    }));
  });
}
/** Bandeau du haut qui se fonce quand on descend. */
function bandeau() {
  const h = $('#nav'); if (!h) return;
  const maj = () => h.classList.toggle('plein', scrollY > 40);
  addEventListener('scroll', maj, { passive: true }); maj();
}

creerCarte();
bandeau();
compteurs();
apparitions();
onglets();
jouerAppels();
