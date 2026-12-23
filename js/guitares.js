// Les guitares d'une partie, une par une (champ `guitares` de lecon.json), et les pistes à écouter séparément.
// Le nom d'une guitare (mi-solo, solo, accompagnement) est proposé par l'analyse : Aubin peut le changer.
export const ROLES = { 'mi-solo': 'Mi-solo', solo: 'Solo', accompagnement: 'Accompagnement' };
const ORDRE = ['mi-solo', 'solo', 'accompagnement'];

// Ce qu'il faut écouter pour reconnaître chacun (voir le lexique pour les sources).
export const RECONNAITRE = {
  'mi-solo': 'une petite figure qui tourne, presque la même à chaque tour',
  solo: 'la mélodie la plus aiguë, celle qui change et qui répond au chant',
  accompagnement: 'les accords, grattés régulièrement',
  guitare: 'toutes les guitares mélangées',
  basse: 'le son le plus grave, celui qui donne le nom des accords',
  batterie: 'les coups, sans note',
  voix: 'le chant et l\'animation',
  autres: 'le clavier et ce qui reste',
};

export function placeEnMots(angle) {
  if (angle === null || angle === undefined) return '';
  return angle < 36 ? 'à gauche' : angle > 54 ? 'à droite' : 'au milieu';
}

// [{...guitare, nom}] : « Solo » ou « Solo 1 », « Solo 2 » s'il y en a deux.
export function guitares(partie) {
  const liste = [...((partie && partie.guitares) || [])].sort((a, b) => ORDRE.indexOf(a.role) - ORDRE.indexOf(b.role));
  return liste.map(g => {
    const memes = liste.filter(x => x.role === g.role);
    return { ...g, nom: (ROLES[g.role] || 'Guitare') + (memes.length > 1 ? ` ${memes.indexOf(g) + 1}` : '') };
  });
}

export const miSolo = partie => guitares(partie).find(g => g.role === 'mi-solo' && g.notes.length) || null;

// La partie vue par une seule guitare : mêmes accords, mêmes mesures, seulement ses notes.
export const vue = (partie, g) => (g ? { ...partie, notes: g.notes, confiance: g.confiance, guitare: g } : partie);

// Tout ce qui s'écoute à part : [{id, nom, clip, guitare, place}]
export function pistes(partie) {
  const g = guitares(partie), p = partie.pistes || {};
  const out = g.length ? g.map(x => ({ id: x.id, nom: x.nom, clip: x.clip, guitare: true, role: x.role, place: x.place }))
    : partie.pistes ? [{ id: 'guitare', nom: 'Les guitares', clip: partie.clip_guitare, guitare: true, role: 'guitare' }] : [];
  for (const [id, nom] of [['basse', 'Basse'], ['batterie', 'Batterie'], ['voix', 'Voix'], ['autres', 'Le reste']]) {
    if (p[id]) out.push({ id, nom, clip: p[id], guitare: false, role: id });
  }
  return out;
}

// Corrige le nom d'une guitare dans lecon.json. Si une autre avait déjà ce nom de « mi-solo », elles échangent :
// il n'y a qu'un mi-solo par partie.
export function renommer(lecon, idPartie, idGuitare, role) {
  const p = lecon.parties.find(x => x.id === idPartie), g = p && (p.guitares || []).find(x => x.id === idGuitare);
  if (!g || !ROLES[role]) return false;
  if (role === 'mi-solo') for (const x of p.guitares) if (x !== g && x.role === 'mi-solo') x.role = g.role;
  g.role = role;
  return true;
}
