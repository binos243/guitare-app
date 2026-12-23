// Page « Oreille » : la logique des exercices, sans affichage (testée dans tests/oreille.test.mjs).
import { nomNote, gamme } from './theorie.js';
import { sixAccords, notesCommunes, cellules, notesAccord } from './atelier.js';

const mod = (a, n) => ((a % n) + n) % n;
// Tirage au sort que les tests peuvent fixer : hasard() donne un nombre entre 0 et 1.
const tirer = (liste, hasard = Math.random) => liste[Math.floor(hasard() * liste.length)];

// --- Les niveaux : cinq bonnes réponses remplissent un niveau, une erreur en enlève une. ---
export const A_REUSSIR = 5;
export const avancer = (points, juste) => (juste ? Math.min(A_REUSSIR, points + 1) : Math.max(0, points - 1));

// --- Les intervalles --------------------------------------------------------------------
export const INTERVALLES = {
  2: { nom: 'seconde majeure', court: 'Seconde', repere: 'un pas dans la gamme : les deux notes se touchent presque' },
  3: { nom: 'tierce mineure', court: 'Tierce mineure', repere: 'proche et plutôt sombre : le début d\'un accord mineur' },
  4: { nom: 'tierce majeure', court: 'Tierce majeure', repere: 'proche et claire : le début d\'un accord majeur' },
  5: { nom: 'quarte', court: 'Quarte', repere: 'l\'écart entre deux cordes voisines de la guitare, par exemple La et Ré' },
  7: { nom: 'quinte', court: 'Quinte', repere: 'large et solide, sans couleur : ni majeur ni mineur' },
  9: { nom: 'sixte majeure', court: 'Sixte', repere: 'large mais douce : une tierce retournée' },
  12: { nom: 'octave', court: 'Octave', repere: 'la même note, plus haut' },
};
export const NIVEAUX_INTERVALLES = [
  { demis: [4, 12], but: 'Tierce ou octave : un petit écart, ou la même note plus haut.' },
  { demis: [4, 7, 12], but: 'La quinte arrive, entre les deux.' },
  { demis: [3, 4], but: 'Les deux tierces : c\'est ce qui sépare le mineur du majeur.' },
  { demis: [4, 9, 12], but: 'La tierce et la sixte : les deux façons de doubler une mélodie.' },
  { demis: [5, 7], but: 'Quarte ou quinte : les plus faciles à confondre.' },
  { demis: [2, 3, 4, 5, 7, 9, 12], but: 'Tous ensemble.' },
];

// Une question : deux notes de la gamme de la chanson, de la plus basse à la plus haute.
export function questionIntervalle(niveau, cle, hasard, avant = null) {
  const demis = NIVEAUX_INTERVALLES[niveau].demis, pcs = gamme(cle).map(n => n.pc);
  const demi = tirer(demis, hasard);
  const bases = [];          // les deux notes se jouent dans les cinq premières cases
  for (let h = 45; h + demi <= 69; h++) if (pcs.includes(h % 12) && pcs.includes((h + demi) % 12)) bases.push(h);
  let base = tirer(bases, hasard);
  if (avant && avant.base === base && avant.demi === demi) base = bases[(bases.indexOf(base) + 1) % bases.length];
  return { base, demi, haut: base + demi, choix: demis };
}

export function avisIntervalle(q, reponse, cle) {
  const v = INTERVALLES[q.demi], notes = `${nomNote(q.base, cle)} puis ${nomNote(q.haut, cle)}`, cases = n => `${n} case${n > 1 ? 's' : ''}`;
  if (reponse === q.demi) return { ok: true, texte: `Oui, ${v.nom} : ${notes}, ${cases(q.demi)} plus haut. Retiens : ${v.repere}.` };
  const r = INTERVALLES[reponse], ecart = Math.abs(reponse - q.demi);
  return { ok: false, texte: `Non : c'était ${notes}, une ${v.nom} (${cases(q.demi)}). ${reponse > q.demi ? 'L\'écart est plus petit que tu croyais' : 'L\'écart est plus grand que tu croyais'} : une ${r.nom}, c'est ${cases(reponse)}, soit ${ecart} de ${reponse > q.demi ? 'plus' : 'moins'}. Écoute les deux à la suite.` };
}

// --- Les accords ------------------------------------------------------------------------
export const NIVEAUX_ACCORDS = [
  { type: 'couleur', but: 'Majeur ou mineur ?' },
  { type: 'degre', combien: 2, but: 'D\'abord l\'accord maison, puis un autre. Lequel ?' },
  { type: 'degre', combien: 3, but: 'Trois possibilités, toujours après l\'accord maison.' },
  { type: 'degre', combien: 5, but: 'Tous les accords de la chanson.' },
];

export function choixAccords(niveau, cle) {
  const six = sixAccords(cle), n = NIVEAUX_ACCORDS[niveau];
  return n.type === 'couleur' ? six : [six[0], ...six.slice(1, 1 + n.combien)];
}

export function questionAccord(niveau, cle, hasard = Math.random, avant = null) {
  const n = NIVEAUX_ACCORDS[niveau], liste = choixAccords(niveau, cle);
  if (n.type === 'couleur') {
    const type = hasard() < 0.5 ? 'maj' : 'min';
    const possibles = liste.filter(a => a.type === type && !(avant && avant.accord.nom === a.nom));
    return { type: 'couleur', accord: tirer(possibles, hasard) };
  }
  return { type: 'degre', maison: liste[0], accord: tirer(liste.slice(1), hasard) };
}

const enListe = l => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} et ${l[l.length - 1]}`);
export function avisAccord(q, reponse, cle) {
  if (q.type === 'couleur') {
    const ok = reponse === q.accord.type, tierce = notesAccord(q.accord, cle)[1];
    return { ok, texte: `${ok ? 'Oui' : 'Non'}, ${q.accord.nom}${q.accord.type === 'maj' ? ' est majeur' : ''}. Sa tierce est ${tierce.nom}, ${tierce.demi} cases au-dessus de la fondamentale : ${q.accord.type === 'maj' ? 'c\'est elle qui le rend clair' : 'une case plus bas que dans l\'accord majeur, et tout s\'assombrit'}.` };
  }
  const ok = reponse.nom === q.accord.nom, a = q.accord, communes = notesCommunes(q.maison, a, cle);
  const sensible = cle.mode === 'majeur' && mod(a.fondamentale - cle.tonique, 12) === 7;
  const pourquoi = sensible
    ? `Il contient ${nomNote(60 + mod(cle.tonique - 1, 12), cle)}, une case sous la maison : tu sens que ça veut rentrer.`
    : communes.length === 2 ? `Il garde deux notes de la maison (${enListe(communes)}) : on dirait qu'on n'est presque pas parti.`
      : communes.length === 1 ? `Il ne garde qu'une note de la maison (${communes[0]}) : on est parti, mais sans tension.`
        : 'Il n\'a aucune note de la maison : le changement est net.';
  return { ok, texte: `${ok ? 'Oui' : 'Non'}, c'était ${a.nom} (accord ${a.degre}). ${pourquoi}${ok ? '' : ` Compare avec ${reponse.nom}.`}` };
}

// --- Rejouer une phrase entendue -----------------------------------------------------------
// Des notes qui se suivent, une à la fois, toutes jouables dans la zone du manche affichée.
export function phrases(partie, zone, combien) {
  const dispo = new Set(cellules(zone).map(c => c.hauteur)), out = [], N = partie.notes;
  for (let i = 0; i + combien <= N.length; i++) {
    const bout = N.slice(i, i + combien);
    if (bout.some(n => n.sons.length !== 1 || !dispo.has(n.sons[0].hauteur))) continue;
    if (new Set(bout.map(n => n.sons[0].hauteur)).size < 2) continue;
    if (bout.some((n, k) => k && n.grille - bout[k - 1].grille > 6)) continue;     // pas de grand silence au milieu
    const suivante = N[i + combien] ? N[i + combien].grille : partie.cases;
    out.push({ de: bout[0].grille, a: Math.min(suivante, bout[combien - 1].grille + 4), notes: bout.map(n => ({ grille: n.grille, ...n.sons[0] })) });
  }
  return out;
}

export function avisNote(hauteur, attendue, precedente, cle) {
  if (hauteur === attendue) return { ok: true, texte: `Oui, ${nomNote(attendue, cle)}.` };
  if (mod(hauteur - attendue, 12) === 0) return { ok: false, texte: `Tu as la bonne note, mais trop ${hauteur > attendue ? 'haut' : 'bas'} : cherche ${nomNote(attendue, cle)} une octave ${hauteur > attendue ? 'plus bas' : 'plus haut'}.` };
  const d = attendue - precedente, sens = d === 0 ? 'La mélodie reste sur la même note' : d > 0 ? 'La mélodie monte' : 'La mélodie descend';
  const taille = Math.abs(d) === 0 ? '' : Math.abs(d) <= 2 ? ', d\'un petit pas' : Math.abs(d) <= 4 ? ', d\'un petit saut' : ', d\'un grand saut';
  return { ok: false, texte: `Pas celle-là : elle est trop ${hauteur > attendue ? 'haute' : 'basse'}. ${sens}${taille} depuis ${nomNote(precedente, cle)}.` };
}

// --- Reconnaître les instruments ------------------------------------------------------------
// Force du son d'une piste, mesure par mesure, dans la partie jouée. -> [force, ...]
export function forces(donnees, frequence, debut, duree, morceaux) {
  const out = [];
  for (let m = 0; m < morceaux; m++) {
    const i0 = Math.floor((debut + (m * duree) / morceaux) * frequence), i1 = Math.min(donnees.length, Math.floor((debut + ((m + 1) * duree) / morceaux) * frequence));
    let s = 0;
    for (let i = i0; i < i1; i += 4) s += donnees[i] * donnees[i];
    out.push(Math.sqrt((4 * s) / Math.max(1, i1 - i0)));
  }
  return out;
}

// Les endroits où une piste s'entend vraiment : au moins la moitié de sa force habituelle, et pas noyée.
export function endroits(force, tout = null) {
  const max = Math.max(...force);
  if (max < 0.004) return [];
  return force.map((f, m) => (f >= max * 0.5 && (!tout || f >= tout[m] * 0.12) ? m : -1)).filter(m => m >= 0);
}
