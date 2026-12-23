// Le manche à toucher : 6 cordes, 5 cases (plus les cordes à vide en bas du manche).
// Mi grave en haut, Mi aigu en bas : comme quand on regarde sa propre guitare, et comme dans le lecteur.
import { CORDES, NOMS_CORDES } from './atelier.js';

const X0 = 62, LARG = 60, Y0 = 4, HAUT = 40, VIDE = 34;
export const COULEURS = { fondamentale: '#ffd21f', tierce: '#3fd17f', quinte: '#39a0ff', 'septième': '#ff6fae', autre: '#c6cdd9' };

export class Manche {
  constructor(el, zone, surTouche) {
    this.el = el; this.zone = zone; this.surTouche = surTouche;
    this.marques = new Map();
    el.classList.add('manche');
    el.addEventListener('click', e => {
      const c = e.target.closest('[data-c]');
      if (!c || !this.surTouche) return;
      const [corde, cas] = c.dataset.c.split('-').map(Number);
      this.surTouche({ corde, case: cas, hauteur: CORDES[corde] + cas });
    });
    this.dessiner();
  }

  // marques : [{corde, case, texte, role, contour, faible}]
  montrer(marques) { this.marques = new Map(marques.map(m => [`${m.corde}-${m.case}`, m])); this.dessiner(); }
  ajouter(m) { this.marques.set(`${m.corde}-${m.case}`, m); this.dessiner(); }

  dessiner() {
    const vide = this.zone.de === 0, prem = vide ? 1 : this.zone.de, der = this.zone.a, nb = der - prem + 1;
    const xs = X0 + VIDE, y = s => Y0 + (5 - s) * HAUT + HAUT / 2, x = c => (c === 0 ? X0 + VIDE / 2 - 2 : xs + (c - prem + 0.5) * LARG);
    const W = xs + nb * LARG + 4, H = Y0 + 6 * HAUT + 26;
    let g = `<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="Manche de guitare, cases ${this.zone.de} à ${der}"><rect x="${xs}" y="${Y0 + 4}" width="${nb * LARG}" height="${6 * HAUT - 8}" rx="4" fill="#3b2418"/>`;
    g += `<rect x="${xs - 5}" y="${Y0 + 4}" width="6" height="${6 * HAUT - 8}" fill="${vide ? '#efe4d2' : '#6b4a35'}"/>`;
    for (let k = 0; k < nb; k++) {
      const c = prem + k;
      g += `<rect x="${xs + (k + 1) * LARG - 1.5}" y="${Y0 + 4}" width="3" height="${6 * HAUT - 8}" fill="#b9b3a8"/><text x="${xs + (k + 0.5) * LARG}" y="${H - 8}" fill="#a9b2c3" font-size="13" text-anchor="middle">case ${c}</text>`;
      if ([3, 5, 7, 9, 15, 17].includes(c)) g += `<circle cx="${xs + (k + 0.5) * LARG}" cy="${Y0 + 3 * HAUT}" r="5" fill="#d9c9b0" opacity=".35"/>`;
    }
    for (let s = 5; s >= 0; s--) {
      g += `<line x1="${X0 - 4}" x2="${W - 4}" y1="${y(s)}" y2="${y(s)}" stroke="#d8cfc2" stroke-width="${1 + s * 0.45}"/>`;
      g += `<text x="${X0 - 8}" y="${y(s) + 5}" fill="#f2f4f8" font-size="13" font-weight="700" text-anchor="end">${NOMS_CORDES[s]}</text>`;
    }
    for (let s = 5; s >= 0; s--) for (let c = this.zone.de; c <= der; c++) {
      const m = this.marques.get(`${s}-${c}`), l = c === 0 ? VIDE : LARG;
      g += `<g data-c="${s}-${c}" role="button" aria-label="corde ${NOMS_CORDES[s]}, ${c ? 'case ' + c : 'à vide'}${m && m.texte ? ', ' + m.texte : ''}">`;
      g += `<rect x="${x(c) - l / 2}" y="${y(s) - HAUT / 2}" width="${l}" height="${HAUT}" fill="transparent"/>`;
      if (m) {
        const col = COULEURS[m.role] || m.couleur || COULEURS.autre, r = c === 0 ? 15 : 17;
        g += m.contour
          ? `<circle cx="${x(c)}" cy="${y(s)}" r="${r}" fill="#171c25" stroke="${col}" stroke-width="3"/>`
          : `<circle cx="${x(c)}" cy="${y(s)}" r="${r}" fill="${col}" ${m.faible ? 'opacity=".45"' : ''}/>`;
        if (m.actif) g += `<circle cx="${x(c)}" cy="${y(s)}" r="${r + 2}" fill="none" stroke="#fff" stroke-width="3"/>`;
        g += `<text x="${x(c)}" y="${y(s) + 5}" font-size="${(m.texte || '').length > 3 ? 11 : 13}" font-weight="800" text-anchor="middle" fill="${m.contour ? '#f2f4f8' : '#141008'}">${m.texte || ''}</text>`;
      }
      g += '</g>';
    }
    this.el.innerHTML = g + '</svg>';
  }
}
