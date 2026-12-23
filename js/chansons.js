// Les chansons : liste, envoi d'un fichier, lancement et suivi de l'analyse, publication, suppression.
export const FORMATS = ['mp3', 'm4a', 'aac', 'wav', 'flac', 'ogg'];
export const TAILLE_MAX = 40 * 1024 * 1024;   // au-delà, l'envoi depuis un téléphone devient trop fragile
export const ETATS = {
  'en attente': 'analyse demandée', 'en analyse': 'analyse en cours', erreur: 'analyse arrêtée',
  'à valider': 'prête, à valider', publiee: 'publiée',
};
export const enCours = s => s.etat === 'en attente' || s.etat === 'en analyse';

export const sansAccents = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae');
export const nomDossier = t => sansAccents(t.toLowerCase()).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'chanson';

export function identifiant(numero, titre, pris = []) {
  const base = (numero ? String(numero).padStart(2, '0') : 'libre') + '-' + nomDossier(titre);
  let id = base;
  for (let k = 2; pris.includes(id); k++) id = `${base}-${k}`;
  return id;
}

export function extension(fichier) {
  const m = /\.([a-z0-9]+)$/i.exec(fichier.name || '');
  const e = m ? m[1].toLowerCase() : '';
  if (FORMATS.includes(e)) return e;
  return { 'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/flac': 'flac', 'audio/ogg': 'ogg' }[fichier.type] || null;
}

// Renvoie un message si le fichier ne convient pas, sinon ''.
export function controleFichier(f) {
  if (!f) return 'Choisis d\'abord le fichier de la chanson.';
  if (!extension(f)) return 'Ce fichier n\'est pas une chanson que je sais lire. Il faut un mp3 (ou m4a, wav, flac, aac, ogg).';
  if (f.size > TAILLE_MAX) return `Ce fichier est trop lourd (${Math.round(f.size / 1048576)} Mo, maximum ${TAILLE_MAX / 1048576} Mo). Prends la version mp3 de la chanson.`;
  if (f.size < 100 * 1024) return 'Ce fichier est trop petit pour être une chanson entière. S\'il est sur iCloud, attends qu\'il soit téléchargé sur l\'iPhone.';
  return '';
}

export async function lister(d) {
  const dossiers = (await d.lister('lecons')).filter(x => x.type === 'dir');
  const tout = await Promise.all(dossiers.map(async x => {
    let s = {};
    try { s = await d.lireJSON(`lecons/${x.name}/statut.json`); } catch (e) { if (e.statut !== 404) throw e; }
    const m = /^(\d+)-/.exec(x.name);
    return { chanson: x.name, ...s, id: x.name, numero: s.numero || (m ? +m[1] : null), etat: s.etat || 'erreur' };
  }));
  return tout.sort((a, b) => (a.numero || 99) - (b.numero || 99) || a.id.localeCompare(b.id));
}

// Envoie le fichier et lance l'analyse. avance(part) : 0 à 1 pendant l'envoi.
export async function envoyer(d, { id, numero, chanson, artiste, technique, fichier }, avance = () => {}) {
  const mp3 = `sources/${id}.${extension(fichier)}`;
  const infos = { id, numero: numero || null, chanson, artiste: artiste || null, technique: technique || null, mp3 };
  // Le fichier et la demande partent ensemble : si l'app se ferme juste après, la chanson est quand même dans la liste.
  await d.envoyerFichier(mp3, fichier, `Chanson : ${chanson}`, 'main', avance, { [`lecons/${id}/statut.json`]: JSON.stringify(attente(infos), null, 1) + '\n' });
  await lancer(d, infos);
  return id;
}

const infosDe = s => ({ id: s.id, numero: s.numero || null, chanson: s.chanson, artiste: s.artiste || null, technique: s.technique || null });
const attente = infos => ({ etat: 'en attente', ...infosDe(infos), mp3: infos.mp3, demande: new Date().toISOString(), etapes: [], erreur: null });

export async function demander(d, infos) {
  await d.ecrireJSON(`lecons/${infos.id}/statut.json`, attente(infos), `Analyse demandée : ${infos.chanson}`);
  await lancer(d, infos);
}

const demarrer = (d, s) => d.lancer({ lecon: s.id, mp3: s.mp3, meta: JSON.stringify(infosDe(s)) });
async function lancer(d, infos) {
  const { id, mp3 } = infos, meta = infosDe(infos);
  try {
    await demarrer(d, infos);
  } catch (e) {
    if (!e.statut) throw e;                 // connexion coupée : l'app réessaiera toute seule (voir suivre)
    await d.ecrireJSON(`lecons/${id}/statut.json`, { etat: 'erreur', ...meta, mp3, demande: new Date().toISOString(), etapes: [], erreur: 'le lancement a été refusé par GitHub' }, `Analyse non lancée : ${meta.chanson}`);
    throw e;
  }
}

// L'état affiché : statut.json, complété par GitHub si la machine s'est arrêtée sans prévenir.
const relances = {};
export async function suivre(d, id) {
  const s = await d.lireJSON(`lecons/${id}/statut.json`);
  s.numero = s.numero || parseInt(id, 10) || null;
  if (!enCours(s)) return s;
  try {
    // une fois l'analyse partie, statut.json ne garde que son début (la machine a été demandée un peu avant)
    const depuis = s.demande ? Date.parse(s.demande) - 60000 : Date.parse(s.debut || 0) - 30 * 60000;
    const run = (await d.analyses()).find(r => r.display_title === `Analyse ${id}` && Date.parse(r.created_at) >= depuis);
    if (run) {
      s.machine = run.status;
      if (run.status === 'completed' && run.conclusion !== 'success') { s.etat = 'erreur'; s.erreur = s.erreur || 'la machine de GitHub s\'est arrêtée'; }
    } else if (s.etat === 'en attente' && s.mp3 && Date.now() - Date.parse(s.demande || 0) > 90000) {
      // la demande est enregistrée mais l'analyse n'est jamais partie (app fermée, réseau coupé) : on la lance
      if (!relances[id]) { relances[id] = Date.now(); await demarrer(d, { ...s, id }); } else if (Date.now() - relances[id] > 5 * 60000) { s.etat = 'erreur'; s.erreur = 'l\'analyse n\'a pas démarré'; }
    }
  } catch { /* la liste des analyses est un plus : statut.json suffit */ }
  return s;
}

export async function publier(d, id) {
  const lecon = await d.lireJSON(`lecons/${id}/lecon.json`);
  await d.ecrireJSON(`lecons/${id}/lecon.json`, { ...lecon, etat: 'publiee' }, `Leçon publiée : ${lecon.chanson}`);
  const s = await d.lireJSON(`lecons/${id}/statut.json`);
  await d.ecrireJSON(`lecons/${id}/statut.json`, { ...s, etat: 'publiee' }, `Leçon publiée : ${lecon.chanson}`);
}

export async function supprimer(d, s) {
  const chemins = await d.fichiersSous(`lecons/${s.id}/`);
  chemins.push(...await d.fichiersSous(s.mp3 || `sources/${s.id}.`));
  if (chemins.length) await d.supprimerFichiers(chemins, `Chanson supprimée : ${s.chanson || s.id}`);
}
