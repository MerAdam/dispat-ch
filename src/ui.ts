// Interface : panneaux, onglets des postes, écrans d'accueil et de bilan.
import { POSTES, QS, MOTL, MOT, PARTS, PN, NAME, TY, isNul, type Poste, type Partenaire } from './data/regles';
import { fmtA, chercher, G } from './data/lieux';
import { S, U, UL, eta, dur, mins, clock, pickCall, ask, propose, engage, closeNo, renfort, demarrer, changerPoste, ev, type Inter, type Appel } from './jeu';
import { centrerSur, dessinerMarques, vueCanton } from './carte';
import { dire, bip, initSon, couperVoix } from './son';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const memo = (e: HTMLElement & { _h?: string }, h: string) => { if (e._h !== h) { e.innerHTML = h; e._h = h; } };

export function renderTabs() {
  memo($('#tabs'), POSTES.map((p) => `<button data-tab="${p}" class="${p === S.poste ? 'on' : ''}">${p} ${NAME[p]}${S.Q[p].length ? `<em>${S.Q[p].length}</em>` : ''}</button>`).join(''));
}
function queueHTML() {
  const p = S.poste, busy = !!S.A[p];
  return `<h2>Appels entrants</h2>` + (S.Q[p].length
    ? S.Q[p].map((c) => `<button class="ring" data-pick="${c.id}" ${busy ? 'disabled' : ''}><span>${c.tpl.xf ? 'Transfert' : 'Appel ' + p}</span><b data-wait="${c.id}">${dur(S.now - c.ring)}</b><em>${busy ? 'En attente' : 'Décrocher'}</em></button>`).join('')
    : '<p class="mute">Aucun appel en attente.</p>');
}
function renderQueue() { const q = $('#queue'); if (q) q.innerHTML = queueHTML(); }
function rows(sel: Set<string>, to: [number, number], p: Poste) {
  const L = UL.filter((u) => u.po === p && u.st === 'dispo').sort((a, b) => +sel.has(b.id) - +sel.has(a.id) || eta(a, to) - eta(b, to));
  return L.length
    ? L.map((u) => `<label class="ur"><input type="checkbox" data-u="${u.id}" ${sel.has(u.id) ? 'checked' : ''}><b>${u.id}</b><span>${TY[u.t][0]}<small>${esc(u.b.name)}</small></span><i>${Math.round(eta(u, to))} min</i></label>`).join('')
    : '<p class="mute">Aucun moyen disponible.</p>';
}
const partsHTML = (p: Poste, on: (q: Partenaire) => string) => `<label class="f">Aviser un partenaire</label><div class="parts">${PARTS[p].map((q) => `<label><input type="checkbox" data-part="${q}" ${on(q)}> ${PN[q]}</label>`).join('')}</div>`;

export function renderLeft() {
  const p = S.poste, c = S.A[p];
  let h = `<section id="queue">${queueHTML()}</section>`;
  if (S.reinf) {
    const I = S.reinf.I, R = S.reinf;
    h += `<section class="call"><header><h2>Renfort</h2><span>${esc(MOT[I.c.motif].l)}</span></header><p class="mute">${esc(fmtA(I.ch))}</p>
    <label class="f">Moyens disponibles, temps d'arrivée estimé</label><div class="units">${rows(R.sel, I.target, p)}</div>
    ${partsHTML(p, (q) => (I.parts.includes(q) ? 'checked disabled' : R.parts.has(q) ? 'checked' : ''))}
    <button class="go" id="rfgo">Envoyer</button><button id="rfx" class="large">Annuler</button></section>`;
  } else if (c) {
    let eng = '';
    if (c.addrSel && c.motif && !isNul(c.motif)) {
      const to = c.addrSel.p, key = c.addrSel.i + '|' + c.motif;
      if (c.selKey !== key) { c.sel = new Set(propose(MOT[c.motif].need, to, p)); c.selKey = key; }
      eng = `<label class="f">Départ proposé, temps d'arrivée estimé</label><div class="units">${rows(c.sel, to, p)}</div>
      ${partsHTML(p, (q) => (c.parts.has(q) ? 'checked' : ''))}
      <button class="go" id="eng" ${c.sel.size ? '' : 'disabled'}>Engager</button>`;
    } else if (c.motif && isNul(c.motif)) eng = `<button class="go" id="nul">Clôturer sans engagement</button>`;
    else eng = `<p class="mute">Choisissez une adresse et un motif pour voir le départ proposé.</p>`;
    h += `<section class="call"><header><h2>Appel en cours</h2><span id="ctime">${dur(S.now - c.pick!)}</span></header>
    <div class="chat" id="chat">${c.log.map((l) => `<p class="${l.w}">${esc(l.t)}</p>`).join('')}</div>
    <div class="qs">${QS[p].map(([id, l]) => `<button data-ask="${id}" ${c.asked.has(id) ? 'disabled' : ''}>${l}</button>`).join('')}</div>
    <label class="f" for="adr">Adresse</label><input type="text" id="adr" autocomplete="off" spellcheck="false" placeholder="Rue et numéro, par ex. « lausanne 45 »" value="${c.addrSel ? esc(fmtA(c.addrSel)) : esc(c.adrTxt || '')}"><ul id="sug"></ul>
    <label class="f" for="mot">Motif</label><select id="mot"><option value="">Choisir…</option>${MOTL[p].map((m) => `<option value="${m.id}" ${c.motif === m.id ? 'selected' : ''}>${m.l}</option>`).join('')}</select>
    ${eng}</section>`;
  } else h += `<section class="idle"><p>Poste ${p} ${NAME[p].toLowerCase()} en veille. Le prochain appel sonnera ici.</p><p>Astuce : posez « Où êtes-vous exactement ? » quand l'appelant reste vague.</p></section>`;
  $('#left').innerHTML = h;
  const ch = $('#chat'); if (ch) ch.scrollTop = ch.scrollHeight;
}
function status(I: Inter) {
  const us = I.units.map((id) => U[id]).filter((u) => u.I === I.id);
  if (I.tw) return `Intervention en cours, fin dans ${mins(MOT[I.c.tpl.m].d * 60 - (S.now - I.tw))}`;
  if (us.some((u) => u.st === 'place')) return 'Sur place, en attente de renforts';
  const r = us.filter((u) => u.st === 'route'); if (!r.length) return 'Aucun moyen engagé';
  return `En route, premier sur place dans ${mins(Math.min(...r.map((u) => u.tArr!)) - S.now)}`;
}
function renderInters() {
  const L = S.inters.filter((I) => I.p === S.poste && I.st === 'run');
  memo($('#inters'), L.length
    ? L.map((I) => `<div class="it" data-go="${I.id}"><b>${esc(MOT[I.c.motif].l)}</b><span>${esc(fmtA(I.ch))}</span><div class="chips">${I.units.map((id) => U[id]).map((u) => `<em class="s-${u.I === I.id ? u.st : 'retour'}">${u.id}</em>`).join('')}</div><small>${status(I)}</small><button data-rf="${I.id}">Renforcer</button></div>`).join('')
    : '<p class="mute">Aucune intervention en cours.</p>');
}
function renderRadio() {
  $('#radio').innerHTML = S.radio[S.poste].map((r) => `<p class="${r.k || ''}"><time>${clock(r.t).slice(0, 5)}</time>${esc(r.m)}</p>`).join('') || '<p class="mute">Silence radio.</p>';
}
export function renderAll() { document.body.className = 'p' + S.poste; renderTabs(); renderLeft(); renderInters(); renderRadio(); dessinerMarques(); }
export function hud() {
  $('#clk').textContent = clock(S.now); $('#sc').textContent = S.score + ' pts';
  document.querySelectorAll<HTMLElement>('[data-wait]').forEach((e) => { const c = S.Q[S.poste].find((c) => c.id === +e.dataset.wait!); if (c) e.textContent = dur(S.now - c.ring); });
  const ct = $('#ctime'), c = S.A[S.poste]; if (ct && c) ct.textContent = dur(S.now - c.pick!);
  renderTabs(); renderInters(); dessinerMarques();
}

/* ---------- Saisie d'adresse ---------- */
function suggestions(c: Appel, txt: string) {
  const r = chercher(txt);
  const h = r.adresses.map((a) => `<li data-a="${a.i}">${esc(fmtA(a))}</li>`).join('')
    + r.rues.map((s) => `<li data-rue="${s.i}" class="rue">${esc(s.nom)}, ${esc(s.commune)}<small>${s.adr.length > 1 || s.adr[0]?.num ? 'tapez le numéro' : ''}</small></li>`).join('');
  $('#sug').innerHTML = h || (txt.trim().length >= 2 ? '<li class="mute">Aucune adresse trouvée</li>' : '');
  void c;
}

export function brancherUI() {
  ev.appel = (p) => { renderTabs(); if (p === S.poste && !S.A[p]) renderLeft(); else if (p === S.poste) renderQueue(); };
  ev.radio = (p) => { if (p === S.poste) renderRadio(); };
  ev.tout = renderAll;
  ev.sonnerie = (p) => bip(p);
  ev.voix = (t, c) => { if (S.voice) dire(t, c.pitch, c.rate); };
  ev.silence = couperVoix;

  $('#tabs').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-tab]'); if (b) changerPoste(b.dataset.tab as Poste); });
  const left = $('#left');
  left.addEventListener('click', (e) => {
    const t = e.target as HTMLElement, c = S.A[S.poste];
    const pk = t.closest<HTMLElement>('[data-pick]'); if (pk) { pickCall(+pk.dataset.pick!); return; }
    const q = t.closest<HTMLElement>('[data-ask]'); if (q) { ask(q.dataset.ask!); return; }
    const li = t.closest<HTMLElement>('[data-a]'); if (li && c) { c.addrSel = G.adresses[+li.dataset.a!]; renderLeft(); dessinerMarques(); centrerSur(c.addrSel.p); return; }
    const ru = t.closest<HTMLElement>('[data-rue]');
    if (ru && c) {
      const r = G.rues[+ru.dataset.rue!];
      if (r.adr.length === 1 && !r.adr[0].num) { c.addrSel = r.adr[0]; renderLeft(); dessinerMarques(); centrerSur(c.addrSel.p); return; }
      const inp = $<HTMLInputElement>('#adr'); inp.value = `${r.nom} , ${r.commune}`.replace(' ,', ','); c.adrTxt = inp.value;
      inp.value = `${r.nom} `; c.adrTxt = inp.value; inp.focus(); suggestions(c, inp.value + ' ' + r.commune);
      $('#sug').insertAdjacentHTML('afterbegin', `<li class="mute">Numéros : ${r.adr.slice(0, 40).map((a) => `<a data-a="${a.i}">${esc(a.num)}</a>`).join(' ')}${r.adr.length > 40 ? ' …' : ''}</li>`);
      return;
    }
    if (t.id === 'eng') engage();
    if (t.id === 'nul') closeNo();
    if (t.id === 'rfx') { S.reinf = null; renderLeft(); }
    if (t.id === 'rfgo') renfort();
  });
  left.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement, c = S.A[S.poste];
    if (t.dataset.u) { const set = S.reinf ? S.reinf.sel : c!.sel; if (t.checked) set.add(t.dataset.u); else set.delete(t.dataset.u); const b = $<HTMLButtonElement>('#eng'); if (b) b.disabled = !set.size; }
    if (t.dataset.part) { const set = S.reinf ? S.reinf.parts : c!.parts; const q = t.dataset.part as Partenaire; if (t.checked) set.add(q); else set.delete(q); }
    if (t.id === 'mot' && c) { c.motif = t.value; renderLeft(); }
  });
  left.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement; if (t.id !== 'adr') return;
    const c = S.A[S.poste]; if (!c) return;
    c.adrTxt = t.value;
    if (c.addrSel) { c.addrSel = null; dessinerMarques(); }
    suggestions(c, t.value);
  });
  left.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).id !== 'adr' || e.key !== 'Enter') return;
    const first = $('#sug li[data-a], #sug li[data-rue]'); if (first) (first as HTMLElement).click();
  });
  $('#right').addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const rf = t.closest<HTMLElement>('[data-rf]');
    if (rf) { const I = S.inters.find((I) => I.id === +rf.dataset.rf!); if (I) { S.reinf = { I, sel: new Set(), parts: new Set() }; renderLeft(); centrerSur(I.target); } return; }
    const go = t.closest<HTMLElement>('[data-go]'); if (go) { const I = S.inters.find((I) => I.id === +go.dataset.go!); if (I) centrerSur(I.target); }
  });
  $('#pause').onclick = () => { S.pause = !S.pause; $('#pause').textContent = S.pause ? 'Reprendre' : 'Pause'; };
  $('#spd').onclick = () => { S.sp = S.sp === 12 ? 24 : S.sp === 24 ? 6 : 12; $('#spd').textContent = 'Vitesse ×' + S.sp; };
  $('#voice').onclick = () => { S.voice = !S.voice; $('#voice').textContent = 'Voix : ' + (S.voice ? 'oui' : 'non'); if (!S.voice) couperVoix(); };
  $('#end').onclick = () => { S.pause = true; $('#pause').textContent = 'Reprendre'; showEnd(); };
  $('#canton').onclick = vueCanton;
}

/* ---------- Écrans ---------- */
export function showIntro() {
  const ov = $('#ov');
  ov.innerHTML = `<div class="card"><h1>dispat<i>CH</i></h1><p>Vous prenez le service à la centrale d'alarme du canton de Genève. Les appels arrivent, à vous de les traiter vite et juste.</p>
  <div class="posts"><div class="a"><b>118</b>Pompiers : feux, accidents, inondations, gaz.</div><div class="s"><b>144</b>Sanitaire : malaises, chutes, blessés.</div><div class="p"><b>117</b>Police : cambriolages, bagarres, circulation.</div></div>
  <ol><li>Décrochez l'appel et posez les bonnes questions.</li><li>Tapez la rue et le numéro (par exemple « lausanne 45 ») et choisissez l'adresse dans la liste.</li><li>Choisissez le motif : le jeu propose un départ, ajustez-le.</li><li>Avisez les partenaires utiles (144, 117, SIG…) puis engagez.</li><li>Suivez la radio : renforts, adresse erronée, fin d'intervention.</li></ol>
  <p class="small">Astuce : pour les petits feux et les inondations, les volontaires (V) suffisent et laissent les pros disponibles.</p>
  <label><input type="checkbox" id="multi"> Les appels arrivent aussi sur les postes que je ne regarde pas (difficile)</label>
  <div class="row"><button class="go" id="start">Prendre le service</button></div>
  <p class="small">Version de développement. Carte et adresses réelles (OpenStreetMap, ${G.adresses.length.toLocaleString('fr-CH')} adresses). Moyens et procédures simplifiés et en partie fictifs, sans lien avec les services officiels. Les véhicules roulent encore à vol d'oiseau.</p></div>`;
  ov.className = 'on';
  $('#start').onclick = () => { initSon(); ov.className = ''; demarrer($<HTMLInputElement>('#multi').checked); };
}
function showEnd() {
  const ov = $('#ov');
  const n = S.done.length, avg = n ? Math.round(S.score / n) : 0;
  ov.innerHTML = `<div class="card"><h1>Bilan du service</h1><p><b>${S.score} pts</b> sur ${n} appel${n > 1 ? 's' : ''} traité${n > 1 ? 's' : ''}, moyenne ${avg} pts.</p>
  ${n ? `<table class="res">${S.done.map((d) => `<tr><td>${d.p}</td><td><b>${esc(d.l)}</b><br><span class="small">${esc(d.a)}<br>${d.why.map(esc).join(' · ')}</span></td><td>${d.s}</td></tr>`).join('')}</table>` : '<p class="mute">Aucun appel terminé pour l’instant.</p>'}
  <div class="row"><button class="go" id="back">Reprendre le service</button></div></div>`;
  ov.className = 'on';
  $('#back').onclick = () => { ov.className = ''; S.pause = false; $('#pause').textContent = 'Pause'; };
}
