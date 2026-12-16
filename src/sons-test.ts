// Page d'écoute des sons proposés.
import { SONS, jouerSon } from './sons';
const lettres = 'ABCDEFGHIJKLMNOP';
document.querySelector('#cats')!.innerHTML = Object.entries(SONS).map(([cat, c]) => `<h2>${c.titre}</h2><p>${c.aide}</p><div class="grid">${c.liste.map((s, i) => `<button data-c="${cat}" data-s="${s.id}"><b>${lettres[i]}. ${s.nom}</b><small>${s.desc}</small></button>`).join('')}</div>`).join('');
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('button[data-c]'); if (!b) return;
  document.querySelectorAll('button.joue').forEach((x) => x.classList.remove('joue')); b.classList.add('joue');
  jouerSon(b.dataset.c!, b.dataset.s!);
});
