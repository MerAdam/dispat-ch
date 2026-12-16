// Page d'édition des motifs : Pablo commente, ajoute ou retire, puis exporte un texte à coller dans le chat.
import { MOTL, PREC, TY, QS, type Poste, type Scenario } from './data/regles';
import { SCEN } from './data/scenarios';

interface ModMotif { del?: boolean; com?: string; subDel?: string[]; subAdd?: string[] }
interface Neuf { uid: string; nom: string; subs: string[]; com?: string; del?: boolean }
interface Etat { mod: Record<string, ModMotif>; neufs: Record<Poste, Neuf[]>; gen: Record<Poste, string> }

const CLE = 'dispatch-motifs-edit-v2';
const vide = (): Etat => ({ mod: {}, neufs: { '118': [], '144': [], '117': [] }, gen: { '118': '', '144': '', '117': '' } });
let E: Etat = (() => { try { return { ...vide(), ...JSON.parse(localStorage.getItem(CLE) || '{}') }; } catch { return vide(); } })();
let P: Poste = (localStorage.getItem(CLE + '-poste') as Poste) || '118';
const sauver = () => localStorage.setItem(CLE, JSON.stringify(E));
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const M = (id: string) => (E.mod[id] ||= {});
const moyens = (need: Record<string, number>) => Object.entries(need).map(([t, n]) => `${n} × ${TY[t][0].toLowerCase()}`).join(', ') || 'aucun moyen';
const nbAppels = (id: string) => SCEN[P].filter((s) => s.m === id).length;
const ouverts = new Set<string>();
const X = { eau: 'le Rhône', ligne: '12', vehicule: '861', arret: 'Bel-Air' };
const LIEU: Record<string, string> = { eau: "près d'un cours d'eau", bar: "près d'un bar", magasin: "près d'un commerce", arret: "près d'un arrêt TPG", parking: "près d'un parking", axe: 'sur un axe routier' };
const POOL: Record<string, string> = { u: 'en ville', r: 'à la campagne', hw: 'sur autoroute', '*': 'partout' };
const NOMQ: Record<string, string> = { ou: 'Où', quoi: 'Que se passe-t-il', vict: 'Blessés', det: 'Détails', cons: 'Conscience', age: 'Âge', arme: 'Arme', desc: 'Description', tel: 'Rappel' };
function scenHTML(sc: Scenario) {
  const tags = [
    sc.prec ? `<span class="tag pr">${esc(sc.prec)}</span>` : '',
    `<span class="tag">${POOL[sc.pool]}${sc.lieu ? ', ' + LIEU[sc.lieu] : ''}</span>`,
    sc.stress != null ? `<span class="tag st${sc.stress}">${['calme', 'stressé', 'paniqué'][sc.stress]}</span>` : '',
    sc.tpg ? `<span class="tag">${/^Régulation/.test(sc.o('', X)) ? 'régulation TPG (tutoiement)' : 'conducteur TPG'}</span>` : '',
    sc.moi ? '<span class="tag">la victime appelle elle-même</span>' : '',
    sc.pa?.length ? `<span class="tag">partenaires : ${sc.pa.join(', ')}</span>` : '',
    sc.plus ? `<span class="tag">en plus : ${moyens(sc.plus)}</span>` : '',
    sc.canular ? '<span class="tag st2">canular</span>' : '',
    sc.w != null && !sc.canular ? `<span class="tag">rare (×${sc.w})</span>` : '',
  ].join('');
  const rep = QS[P].filter(([q]) => sc.a[q] != null).map(([q]) => { const v = sc.a[q]; return `<dt>${NOMQ[q] || q}</dt><dd>${(Array.isArray(v) ? v : [v]).map((t) => `<span>« ${esc(t)} »</span>`).join('')}</dd>`; }).join('');
  return `<div class="sc"><p class="o"><b>Appelant</b>${esc(sc.o('[adresse]', X))}</p><div class="tags">${tags}</div><dl>${rep}</dl>${sc.d ? `<p class="d">Deuxième appelant possible : « ${esc(sc.d('[adresse]'))} »</p>` : ''}</div>`;
}

function chips(subs: string[], del: string[], add: string[], cle: string) {
  return `<div class="chips"><span class="info">Sous-types :</span>${subs.map((s) => `<span class="chip${del.includes(s) ? ' del' : ''}">${esc(s)}<button data-subx="${cle}" data-v="${esc(s)}" title="${del.includes(s) ? 'Remettre' : 'Retirer'}">${del.includes(s) ? '↺' : '×'}</button></span>`).join('')}${add.map((s) => `<span class="chip neuf">${esc(s)}<button data-suba="${cle}" data-v="${esc(s)}" title="Retirer">×</button></span>`).join('')}${!subs.length && !add.length ? '<span class="info">aucun</span>' : ''}<input data-subin="${cle}" placeholder="+ sous-type, Entrée"></div>`;
}

function rendre() {
  document.querySelectorAll<HTMLElement>('.tabs [data-p]').forEach((b) => b.classList.toggle('on', b.dataset.p === P));
  const html = MOTL[P].map((m) => {
    const o = E.mod[m.id] || {}, modif = !!(o.del || o.com || o.subDel?.length || o.subAdd?.length);
    return `<div class="m${o.del ? ' del' : ''}"><div class="hd"><span class="nom">${esc(m.l)}</span><span class="id">${m.id}</span>${modif ? '<span class="mod">modifié</span>' : ''}<span class="sp"></span><span class="info">${moyens(m.need)}</span><button class="voir" data-voir="${m.id}">${ouverts.has(m.id) ? 'Masquer' : 'Voir'} les ${nbAppels(m.id)} appel(s)</button><button data-del="${m.id}">${o.del ? 'Remettre' : 'Retirer'}</button></div>
      ${o.del ? '' : chips(PREC[m.id] || [], o.subDel || [], o.subAdd || [], m.id)}
      ${ouverts.has(m.id) ? `<div class="scs">${SCEN[P].filter((s) => s.m === m.id).map(scenHTML).join('') || '<p class="info">Aucun appel écrit pour ce motif.</p>'}</div>` : ''}
      <textarea data-com="${m.id}" placeholder="Commentaire…">${esc(o.com || '')}</textarea></div>`;
  }).join('') + E.neufs[P].map((n) => `<div class="m neuf"><div class="hd"><span class="nom">${esc(n.nom)}</span><span class="mod">nouveau</span><span class="sp"></span><button data-ndel="${n.uid}">Supprimer</button></div>
      ${chips([], [], n.subs, 'n:' + n.uid)}
      <textarea data-ncom="${n.uid}" placeholder="Moyens à envoyer, exemples d'appels, remarques…">${esc(n.com || '')}</textarea></div>`).join('');
  $('#liste').innerHTML = html;
  $<HTMLTextAreaElement>('#gen').value = E.gen[P] || '';
}

function neuf(uid: string) { return E.neufs[P].find((n) => n.uid === uid)!; }
function ajouterSub(cle: string, v: string) {
  v = v.trim(); if (!v) return;
  if (cle.startsWith('n:')) { const n = neuf(cle.slice(2)); if (!n.subs.includes(v)) n.subs.push(v); }
  else { const o = M(cle); if ((PREC[cle] || []).includes(v)) o.subDel = (o.subDel || []).filter((x) => x !== v); else if (!(o.subAdd ||= []).includes(v)) o.subAdd.push(v); }
  sauver(); rendre();
  $<HTMLInputElement>(`[data-subin="${cle}"]`)?.focus();
}

document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return;
  const d = b.dataset;
  if (d.p) { P = d.p as Poste; localStorage.setItem(CLE + '-poste', P); rendre(); return; }
  if (d.voir) { if (!ouverts.delete(d.voir)) ouverts.add(d.voir); rendre(); return; }
  if (d.del) { const o = M(d.del); o.del = !o.del; }
  else if (d.subx) { const o = M(d.subx), l = (o.subDel ||= []); o.subDel = l.includes(d.v!) ? l.filter((x) => x !== d.v) : [...l, d.v!]; }
  else if (d.suba) { if (d.suba.startsWith('n:')) { const n = neuf(d.suba.slice(2)); n.subs = n.subs.filter((x) => x !== d.v); } else { const o = M(d.suba); o.subAdd = (o.subAdd || []).filter((x) => x !== d.v); } }
  else if (d.ndel) E.neufs[P] = E.neufs[P].filter((n) => n.uid !== d.ndel);
  else if (b.id === 'nvadd') { const i = $<HTMLInputElement>('#nvnom'); if (!i.value.trim()) return i.focus(); E.neufs[P].push({ uid: Date.now().toString(36), nom: i.value.trim(), subs: [] }); i.value = ''; }
  else if (b.id === 'raz') { if (!confirm('Effacer toutes tes modifications, sur les trois postes ?')) return; E = vide(); }
  else if (b.id === 'export') { exporter(); return; }
  else if (b.id === 'copie') { copier(); return; }
  else if (b.id === 'expx') { $('#exp').classList.remove('on'); return; }
  else return;
  sauver(); rendre();
});
document.addEventListener('keydown', (e) => {
  const t = e.target as HTMLInputElement;
  if (e.key === 'Enter' && t.dataset.subin) { e.preventDefault(); ajouterSub(t.dataset.subin, t.value); }
  if (e.key === 'Enter' && t.id === 'nvnom') { e.preventDefault(); $('#nvadd').click(); }
});
document.addEventListener('input', (e) => {
  const t = e.target as HTMLTextAreaElement;
  if (t.dataset.com) M(t.dataset.com).com = t.value;
  else if (t.dataset.ncom) neuf(t.dataset.ncom).com = t.value;
  else if (t.id === 'gen') E.gen[P] = t.value;
  else return;
  sauver();
});
// Un sous-type tapé mais pas validé par Entrée est gardé quand on quitte le champ
document.addEventListener('focusout', (e) => { const t = e.target as HTMLInputElement; if (t.dataset?.subin && t.value.trim()) ajouterSub(t.dataset.subin, t.value); });

function texteExport() {
  const L: string[] = ['MODIFS MOTIFS dispatCH'];
  for (const p of ['118', '144', '117'] as Poste[]) {
    const lp: string[] = [];
    for (const m of MOTL[p]) {
      const o = E.mod[m.id]; if (!o) continue;
      const com = o.com?.trim();
      if (o.del) { lp.push(`- RETIRER ${m.id} « ${m.l} »${com ? ` ; commentaire : ${com}` : ''}`); continue; }
      const bits = [...(o.subAdd || []).map((s) => `+ sous-type « ${s} »`), ...(o.subDel || []).map((s) => `− sous-type « ${s} »`)];
      if (com) bits.push(`commentaire : ${com}`);
      if (bits.length) lp.push(`- ${m.id} « ${m.l} » : ${bits.join(' ; ')}`);
    }
    for (const n of E.neufs[p]) lp.push(`- NOUVEAU « ${n.nom} »${n.subs.length ? ` ; sous-types : ${n.subs.map((s) => `« ${s} »`).join(', ')}` : ''}${n.com?.trim() ? ` ; commentaire : ${n.com.trim()}` : ''}`);
    if (E.gen[p]?.trim()) lp.push(`- GÉNÉRAL : ${E.gen[p].trim()}`);
    if (lp.length) L.push(`[${p}]`, ...lp);
  }
  if (L.length === 1) L.push('(aucune modification)');
  return L.join('\n');
}
function copier() { const t = $<HTMLTextAreaElement>('#exptxt'); t.select(); navigator.clipboard?.writeText(t.value).catch(() => document.execCommand('copy')); }
function exporter() { $<HTMLTextAreaElement>('#exptxt').value = texteExport(); $('#exp').classList.add('on'); copier(); }

rendre();
