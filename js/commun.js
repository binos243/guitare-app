// Commun à toutes les pages : la barre du bas, la connexion au dépôt, de petits outils d'affichage.
import { Depot, reglages } from './github.js';

export const $ = id => document.getElementById(id);

// el('p', {class: 'soft'}, 'texte', autreElement)
export function el(balise, attributs = {}, ...enfants) {
  const e = document.createElement(balise);
  for (const [k, v] of Object.entries(attributs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...enfants.filter(x => x !== null && x !== undefined && x !== false));
  return e;
}

const PAGES = [['./', 'Chansons', 'index'], ['ajouter.html', 'Ajouter', 'ajouter'], ['apprendre.html', 'Apprendre', 'apprendre'], ['oreille.html', 'Oreille', 'oreille']];
export function barre(page) {
  document.body.append(el('nav', { class: 'barre', 'aria-label': 'Les pages de l\'app' },
    ...PAGES.map(([href, nom, id]) => el('a', { href, 'aria-current': id === page ? 'page' : null }, nom))));
}

export function erreursVisibles() {
  const dire = texte => {
    let z = $('erreur-generale');
    if (!z) { z = el('p', { id: 'erreur-generale', class: 'carte ko', role: 'alert' }); (document.querySelector('main .wrap') || document.body).prepend(z); }
    z.textContent = `Un problème est survenu : ${texte} Recharge la page ; si ça recommence, dis-le à Claude.`;
    z.hidden = false;
  };
  window.addEventListener('error', e => dire(e.message || 'erreur inconnue.'));
  window.addEventListener('unhandledrejection', e => dire(String((e.reason && e.reason.message) || e.reason)));
}

// Le dépôt privé, ou retour à l'accueil si la clé n'est pas encore sur cet appareil.
export function depot() {
  const r = reglages();
  if (!r) { location.replace('./'); return null; }
  return new Depot(r);
}

export function messageReseau(e) {
  if (e && e.statut === 401) return 'La clé ne marche plus : va dans Chansons, puis « Changer la clé ».';
  if (e && e.statut === 403) return 'GitHub refuse cette action : la clé n\'a pas le bon droit. Va dans Chansons, puis « Changer la clé ».';
  return 'Impossible de joindre tes leçons pour le moment. Vérifie la connexion internet, puis réessaie.';
}

export const duree = s => { s = Math.max(0, Math.round(s)); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`; };
