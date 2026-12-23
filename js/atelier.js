// Page « Apprendre » : la logique des exercices, sans affichage (testée dans tests/atelier.test.mjs).
// Tout part d'une partie de lecon.json (ou d'une boucle d'entraînement) : accords, tonalité, notes.
import { TYPES, TEMPS, gamme, epeler, nomNote, nomAccord, nomTonalite, degre, roleDansAccord } from './theorie.js';

export const CORDES = [64, 59, 55, 50, 45, 40];                    // 0 = Mi aigu ... 5 = Mi grave
export const NOMS_CORDES = ['Mi aigu', 'Si', 'Sol', 'Ré', 'La', 'Mi grave'];
const mod = (a, n) => ((a % n) + n) % n;
const pcDe = h => mod(h, 12);
export const memeAccord = (a, b) => !!a && !!b && a.fondamentale === b.fondamentale && a.type === b.type;

// --- La zone du manche -----------------------------------------------------------------
// Là où le guitariste garde sa main : cases 0 à 5 pour les positions basses, sinon 5 cases.
export function zone(partie) {
  const compte = {};
  for (const n of partie.notes || []) if (n.position) compte[n.position] = (compte[n.position] || 0) + 1;
  const tri = Object.entries(compte).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  const p = tri.length ? +tri[0][0] : 1;
  return p <= 2 ? { de: 0, a: 5 } : { de: p - 1, a: p + 3 };
}

export function cellules(z, cordes = [0, 1, 2, 3, 4, 5]) {
  const out = [];
  for (const corde of cordes) for (let c = z.de; c <= z.a; c++) out.push({ corde, case: c, hauteur: CORDES[corde] + c });
  return out;
}

// --- Les accords -------------------------------------------------------------------------
export function notesAccord(acc, cle) {
  return TYPES[acc.type].map(d => {
    const h = 60 + acc.fondamentale + d;
    return { role: roleDansAccord(h, acc.fondamentale, acc.type), pc: pcDe(h), nom: nomNote(h, cle), demi: d };
  });
}

const accordDe = (fond, type, cle) => ({ fondamentale: mod(fond, 12), type, nom: nomAccord(mod(fond, 12), type, cle), degre: degre(mod(fond, 12), type, cle) });

// Les six accords bâtis sur la gamme, les plus utiles d'abord : trois majeurs, trois mineurs.
export function sixAccords(cle) {
  const t = cle.tonique;
  const liste = cle.mode === 'majeur'
    ? [[0, 'maj'], [5, 'maj'], [7, 'maj'], [9, 'min'], [2, 'min'], [4, 'min']]
    : [[0, 'min'], [5, 'min'], [7, 'min'], [8, 'maj'], [3, 'maj'], [10, 'maj']];
  return liste.map(([d, ty]) => accordDe(t + d, ty, cle));
}

// Les accords à trouver dans la boucle : un par plage, sans se soucier de la septième.
export function plages(partie) {
  const out = [];
  for (const a of partie.accords) {
    const d = out[out.length - 1];
    if (d && d.fondamentale === a.fondamentale && (d.type === 'min') === (a.type === 'min')) { d.a = a.a; if (a.type === '7') d.type = '7'; } else out.push({ ...a });
  }
  return out;
}

export function accordsProposes(partie, cle) {
  const six = sixAccords(cle);
  for (const a of plages(partie)) {
    const mineur = a.type === 'min';
    if (!six.some(b => b.fondamentale === a.fondamentale && (b.type === 'min') === mineur)) six.push(accordDe(a.fondamentale, mineur ? 'min' : 'maj', cle));
  }
  return six;
}
export const bonAccord = (choix, vrai) => choix.fondamentale === vrai.fondamentale && (choix.type === 'min') === (vrai.type === 'min');

export function notesCommunes(a, b, cle) {
  const pb = notesAccord(b, cle).map(n => n.pc);
  return notesAccord(a, cle).filter(n => pb.includes(n.pc)).map(n => n.nom);
}

export function accordsDistincts(partie) {
  const out = [];
  for (const a of partie.accords) if (!out.some(b => memeAccord(a, b))) out.push(a);
  return out;
}

// --- Étape 1 : la maison -------------------------------------------------------------------
// Certaines boucles ne passent jamais par l'accord maison (par exemple Sol7 tout du long, avec les notes de Do) :
// l'oreille s'y pose alors sur l'accord qui dure. Les deux réponses sont bonnes, et l'app explique pourquoi.
export function appui(partie, cle) {
  if (!partie || partie.accords.some(a => a.fondamentale === cle.tonique)) return null;
  const duree = {};
  for (const a of partie.accords) duree[a.fondamentale] = (duree[a.fondamentale] || 0) + a.a - a.de;
  const pc = +Object.entries(duree).sort((a, b) => b[1] - a[1])[0][0];
  return partie.accords.find(a => a.fondamentale === pc);
}

export function avisMaison(hauteur, cle, partie = null) {
  const d = mod(hauteur - cle.tonique, 12), nom = nomNote(hauteur, cle), ap = appui(partie, cle), T = nomNote(60 + cle.tonique, cle);
  if (ap && d === 0) return { ok: true, texte: `Oui : ${nom}, c'est la maison. Mais cette boucle n'y passe jamais : elle insiste sur ${ap.nom} (accord ${ap.degre}), et te laisse en attente.` };
  if (ap && pcDe(hauteur) === ap.fondamentale) return { ok: true, texte: `Oui, cette boucle se pose sur ${nom} : c'est l'accord ${ap.nom} qui dure. Mais ses notes sont celles de ${T} ${cle.mode} : ${gamme(cle).map(n => n.nom).join(', ')}. La vraie maison est ${T}, et la boucle n'y passe jamais.` };
  if (d === 0) return { ok: true, texte: `Oui : ${nom}, c'est la maison. La musique peut s'y arrêter.` };
  const tierce = cle.mode === 'majeur' ? 4 : 3;
  if (d === 7) return { ok: false, texte: `${nom} sonne bien parce qu'elle fait partie de l'accord maison (c'est sa quinte), mais la musique ne s'y repose pas. La maison est 5 cases plus haut, ou 7 cases plus bas.` };
  if (d === tierce) return { ok: false, texte: `${nom} sonne bien parce qu'elle fait partie de l'accord maison (c'est sa tierce), mais la musique ne s'y repose pas. Essaie un peu plus bas.` };
  if (gamme(cle).some(n => n.pc === pcDe(hauteur))) return { ok: false, texte: `${nom} est dans la gamme du morceau, mais elle donne envie d'aller ailleurs. Cherche celle où tu pourrais t'arrêter.` };
  return { ok: false, texte: `${nom} frotte avec la musique : elle n'est pas dans la gamme du morceau. Monte ou descends d'une case.` };
}

// --- Étape 3 : les notes de chaque accord ----------------------------------------------------
const ARTICLES = { fondamentale: 'la fondamentale', tierce: 'la tierce', quinte: 'la quinte', 'septième': 'la septième' };
export const leRole = r => ARTICLES[r] || r;

// Comment trouver la note depuis la fondamentale : le déplacement, le même partout sur le manche.
// (d'une corde à la suivante, plus aiguë, on gagne 5 demi-tons ; 4 seulement de Sol à Si)
export function recette(n, acc, cle) {
  const f = epeler(acc.fondamentale, cle).nom;
  return {
    0: `C'est la note qui donne son nom à l'accord : ${f}.`,
    3: `Depuis ${f}, passe à la corde voisine plus aiguë et recule de deux cases vers la tête du manche. De la corde de Sol à celle de Si : d'une seule case.`,
    4: `Depuis ${f}, passe à la corde voisine plus aiguë et recule d'une case vers la tête du manche. De la corde de Sol à celle de Si : reste sur la même case.`,
    7: `Depuis ${f}, passe à la corde voisine plus aiguë et avance de deux cases vers le corps. De la corde de Sol à celle de Si : de trois cases.`,
    10: `Depuis ${f}, saute deux cordes vers l'aigu et reste sur la même case. Si tu arrives sur la corde de Si ou de Mi aigu : une case de plus.`,
  }[n.demi];
}

export function avisNoteAccord(hauteur, cible, acc, cle) {
  const nom = nomNote(hauteur, cle);
  if (pcDe(hauteur) === cible.pc) return { ok: true, texte: `Oui, ${nom} : ${leRole(cible.role)} de ${acc.nom}.` };
  const r = roleDansAccord(hauteur, acc.fondamentale, acc.type);
  if (r) return { ok: false, texte: `${nom} est bien dans ${acc.nom}, mais c'est ${leRole(r)}. On cherche ${leRole(cible.role)}.` };
  const e = mod(hauteur - cible.pc + 6, 12) - 6, n = Math.abs(e);
  return { ok: false, texte: `${nom} n'est pas dans l'accord ${acc.nom}. Tu es ${n} case${n > 1 ? 's' : ''} trop ${e > 0 ? 'haut' : 'bas'}.` };
}

// --- Étape 4 : le chemin le plus court entre deux accords ---------------------------------------
export function versAccord(hauteur, acc) {
  const ecarts = TYPES[acc.type].map(d => mod(acc.fondamentale + d - hauteur + 6, 12) - 6);
  const min = Math.min(...ecarts.map(Math.abs));
  return [...new Set(ecarts.filter(e => Math.abs(e) === min))].map(e => hauteur + e);
}

export function questionsChemin(partie, cle, z, max = 6) {
  const P = partie.accords, qs = [], vus = new Set();
  const cel = cellules(z, [1, 2, 0, 3]);
  const n = partie.type === 'passage' ? P.length - 1 : P.length;
  for (let k = 0; k < n; k++) {
    const a = P[k], b = P[(k + 1) % P.length], cleQ = `${a.fondamentale}${a.type}>${b.fondamentale}${b.type}`;
    if (memeAccord(a, b) || vus.has(cleQ)) continue;
    vus.add(cleQ);
    for (const note of notesAccord(a, cle)) {
      if (note.role === 'septième') continue;
      // une case de départ dont l'arrivée existe aussi dans la zone
      const depart = cel.filter(c => pcDe(c.hauteur) === note.pc)
        .find(c => versAccord(c.hauteur, b).every(h => cel.some(x => x.hauteur === h)));
      if (depart) qs.push({ de: a, vers: b, depart, cibles: versAccord(depart.hauteur, b) });
    }
  }
  if (qs.length <= max) return qs;
  // garder un peu de chaque changement d'accord
  const paquets = Object.values(qs.reduce((o, q) => { const c = `${q.de.nom}>${q.vers.nom}`; (o[c] = o[c] || []).push(q); return o; }, {}));
  const out = [];
  for (let i = 0; out.length < max && paquets.some(p => p[i]); i++) for (const p of paquets) if (p[i] && out.length < max) out.push(p[i]);
  return out;
}

export function avisChemin(hauteur, q, cle) {
  const nom = nomNote(hauteur, cle), dep = nomNote(q.depart.hauteur, cle);
  if (q.cibles.includes(hauteur)) {
    const e = Math.abs(hauteur - q.depart.hauteur);
    return { ok: true, texte: e === 0
      ? `Oui : tu ne bouges pas. ${nom} est dans les deux accords.`
      : `Oui : de ${dep} à ${nom}, ${e} case${e > 1 ? 's' : ''} seulement. Ça s'entend : l'accord a changé, ta main presque pas.` };
  }
  const r = roleDansAccord(hauteur, q.vers.fondamentale, q.vers.type);
  if (r) return { ok: false, texte: `${nom} est bien dans ${q.vers.nom}, mais elle est à ${Math.abs(hauteur - q.depart.hauteur)} demi-tons de ${dep}. Il y a plus près.` };
  return { ok: false, texte: `${nom} n'est pas dans ${q.vers.nom}. Ses notes : ${notesAccord(q.vers, cle).map(n => n.nom).join(', ')}.` };
}

// --- Étape 5 : le geste ----------------------------------------------------------------------------
// Un geste est une suite de trois notes, écrite par rapport à l'accord : 0 = fondamentale,
// 1 = la note de gamme suivante, 2 = tierce, 4 = quinte... La même recette marche sur tous les accords.
const PAS_NOMS = ['la fondamentale', 'la note juste au-dessus de la fondamentale', 'la tierce', 'la note juste au-dessus de la tierce', 'la quinte', 'la note juste au-dessus de la quinte', 'la note juste sous la fondamentale'];
export const nomPas = (pas, acc) => (pas === 6 && acc.type === '7' ? 'la septième' : PAS_NOMS[pas]);

export function pasDansAccord(hauteur, acc, cle) {
  const r = roleDansAccord(hauteur, acc.fondamentale, acc.type);
  if (r) return { fondamentale: 0, tierce: 2, quinte: 4, 'septième': 6 }[r];
  const g = gamme(cle), i = g.findIndex(n => n.pc === pcDe(hauteur)), f = g.findIndex(n => n.pc === acc.fondamentale);
  return i < 0 || f < 0 ? null : mod(i - f, 7);
}

export function pcDuPas(pas, acc, cle) {
  const chord = { 0: 0, 2: 1, 4: 2, ...(acc.type === '7' ? { 6: 3 } : {}) };
  if (pas in chord) return pcDe(acc.fondamentale + TYPES[acc.type][chord[pas]]);
  const g = gamme(cle), f = g.findIndex(n => n.pc === acc.fondamentale);
  if (f >= 0) return g[(f + pas) % 7].pc;
  return pcDe(acc.fondamentale + { 1: 2, 3: 5, 5: 9, 6: 10 }[pas]);  // accord emprunté : écart habituel
}

const GESTE_SIMPLE = { forme: [2, 1, 0], sens: [-1, -1] };

export function geste(partie, cle) {
  const seq = [];
  for (const at of partie.notes || []) {
    const acc = partie.accords.find(a => at.grille >= a.de && at.grille < a.a);
    const haut = [...at.sons].sort((x, y) => y.hauteur - x.hauteur)[0];
    const d = seq[seq.length - 1];
    if (d && d.hauteur === haut.hauteur && d.acc === acc) { d.grille = at.grille; continue; }   // note répétée
    seq.push({ hauteur: haut.hauteur, son: haut, acc, grille: at.grille, seul: at.sons.length === 1 });
  }
  const trouves = {};
  for (let k = 0; k + 2 < seq.length; k++) {
    const t = seq.slice(k, k + 3);
    if (!t[0].acc || t.some(x => x.acc !== t[0].acc) || t[2].grille - t[0].grille > 12) continue;
    const forme = t.map(x => pasDansAccord(x.hauteur, x.acc, cle));
    if (forme.includes(null) || new Set(forme).size < 3) continue;
    const sens = [Math.sign(t[1].hauteur - t[0].hauteur), Math.sign(t[2].hauteur - t[1].hauteur)];
    const c = forme.join() + sens.join();
    const e = trouves[c] = trouves[c] || { forme, sens, exemples: [] };
    e.exemples.push({ accord: t[0].acc, grilles: t.map(x => x.grille), sons: t.map(x => x.son), noms: t.map(x => nomNote(x.hauteur, cle)) });
  }
  const note = e => e.exemples.length * new Set(e.exemples.map(x => x.accord.nom)).size;
  const meilleur = Object.values(trouves).sort((a, b) => note(b) - note(a) || (b.forme[2] === 0) - (a.forme[2] === 0))[0];
  return meilleur && meilleur.exemples.length > 1 ? meilleur : { ...GESTE_SIMPLE, exemples: [] };
}

// Les accords où refaire le geste : ceux du morceau, puis I, IV et V.
export function accordsPourGeste(partie, cle, g, max = 3) {
  const montre = g.exemples[0] ? g.exemples[0].accord : null;
  const out = [];
  for (const a of [...accordsDistincts(partie), ...sixAccords(cle).slice(0, 3)]) {
    if (montre && a.fondamentale === montre.fondamentale) continue;
    if (!out.some(b => b.fondamentale === a.fondamentale)) out.push(a);
  }
  return out.slice(0, max);
}

// k = 0, 1, 2 : la note du geste attendue ; prec = hauteur jouée juste avant (ou null).
export function avisGeste(hauteur, k, prec, g, acc, cle, z) {
  const pc = pcDuPas(g.forme[k], acc, cle), nom = nomNote(hauteur, cle), voulu = nomNote(60 + pc, cle);
  if (pcDe(hauteur) !== pc) return { ok: false, texte: `${nom} : non. Sur ${acc.nom}, il faut ${nomPas(g.forme[k], acc)}.` };
  if (k > 0 && prec !== null) {
    const sens = g.sens[k - 1];
    const existe = cellules(z).some(c => pcDe(c.hauteur) === pc && Math.sign(c.hauteur - prec) === sens && Math.abs(c.hauteur - prec) < 12);
    if (existe && Math.sign(hauteur - prec) !== sens) return { ok: false, texte: `C'est bien ${voulu}, mais le geste ${sens < 0 ? 'descend' : 'monte'} : prends le ${voulu} ${sens < 0 ? 'plus grave' : 'plus aigu'}.` };
  }
  return { ok: true, texte: `${nom} : ${nomPas(g.forme[k], acc)}.` };
}

// --- Étape 6 : inventer --------------------------------------------------------------------------------
// Une figure = un motif par accord, répété tant que l'accord dure : { "<accord>": { "<case>": hauteur|null } }.
export const cleAccord = a => `${a.fondamentale}-${a.type}`;

export function longueurMotif(partie) {
  const court = Math.min(...plagesExactes(partie).map(a => a.a - a.de), 16);
  return court >= 16 ? 16 : court >= 8 ? 8 : 4;
}
function plagesExactes(partie) {
  const out = [];
  for (const a of partie.accords) {
    const d = out[out.length - 1];
    if (d && memeAccord(d, a)) d.a = a.a; else out.push({ ...a });
  }
  return out;
}

export function rythmes(partie) {
  const L = longueurMotif(partie), out = [];
  const N = partie.notes || [];
  if (N.length) {
    // la mesure la plus « typique » du guitariste : celle qui ressemble le plus aux autres
    const blocs = [];
    for (let d = 0; d + L <= partie.cases; d += L) blocs.push(N.filter(n => n.grille >= d && n.grille < d + L).map(n => n.grille - d));
    const pleins = blocs.filter(b => b.length >= 2);
    const proche = (a, b) => a.filter(x => b.includes(x)).length / Math.max(new Set([...a, ...b]).size, 1);
    const tri = pleins.map(b => [pleins.reduce((s, c) => s + proche(b, c), 0), b]).sort((x, y) => y[0] - x[0]);
    if (tri.length) out.push({ id: 'guitariste', nom: 'Celui du guitariste', cases: [...new Set(tri[0][1])].sort((a, b) => a - b) });
  }
  const garde = c => c.filter(x => x < L);
  out.push({ id: 'contretemps', nom: 'Entre les temps', cases: garde([2, 6, 10, 14]) });
  out.push({ id: 'balance', nom: 'Balancé', cases: garde([0, 3, 6, 8, 11, 14]) });
  return out;
}

// Cases des quatre cordes aiguës, sans doublon de hauteur (la corde la plus aiguë d'abord dans la zone).
function reservoir(z) {
  const vus = new Set();
  return cellules(z, [1, 2, 0, 3]).filter(c => (vus.has(c.hauteur) ? false : vus.add(c.hauteur))).sort((a, b) => a.hauteur - b.hauteur);
}

// Une proposition toute faite, pour démarrer : notes de l'accord, et le geste quand trois notes se suivent.
export function proposer(partie, cle, z, cases, graine = 0) {
  const g = geste(partie, cle), figure = {};
  const formes = [[1, 2, 1, 0, 1, 2], [2, 1, 0, 1, 2, 3], [0, 1, 2, 1, 2, 1], [2, 0, 1, 2, 1, 0]];
  const L = reservoir(z);
  let centre = null;
  for (const acc of accordsDistincts(partie)) {
    const m = {}, pcs = TYPES[acc.type].map(d => pcDe(acc.fondamentale + d));
    const notes = L.filter(c => pcs.includes(pcDe(c.hauteur)));
    const milieu = centre === null ? notes[Math.floor(notes.length / 2)].hauteur : centre;
    let base = notes.reduce((b, n, i) => (Math.abs(n.hauteur - milieu) < Math.abs(notes[b].hauteur - milieu) ? i : b), 0);
    base = Math.max(0, Math.min(notes.length - 3, base - 1));
    const f = formes[graine % formes.length];
    cases.forEach((c, k) => { m[c] = notes[Math.min(notes.length - 1, base + f[k % f.length])].hauteur; });
    // le geste, posé sur les trois dernières notes une fois sur deux
    if (graine % 2 === 0 && cases.length >= 3) {
      const suite = suiteGeste(g, acc, cle, L, notes[Math.min(notes.length - 1, base + 1)].hauteur);
      if (suite) cases.slice(-3).forEach((c, k) => { m[c] = suite[k]; });
    }
    centre = m[cases[cases.length - 1]];
    figure[cleAccord(acc)] = m;
  }
  return figure;
}

function suiteGeste(g, acc, cle, L, pres) {
  const pcs = g.forme.map(p => pcDuPas(p, acc, cle));
  const debuts = L.filter(c => pcDe(c.hauteur) === pcs[0]).map(c => c.hauteur).sort((a, b) => Math.abs(a - pres) - Math.abs(b - pres));
  for (const h0 of debuts) {
    const s = [h0];
    for (let k = 1; k < 3; k++) {
      const n = L.map(c => c.hauteur).filter(h => pcDe(h) === pcs[k] && Math.sign(h - s[k - 1]) === g.sens[k - 1] && Math.abs(h - s[k - 1]) < 12).sort((a, b) => Math.abs(a - s[k - 1]) - Math.abs(b - s[k - 1]))[0];
      if (n === undefined) break;
      s.push(n);
    }
    if (s.length === 3) return s;
  }
  return null;
}

// Déroule la figure sur toute la boucle : [{grille, hauteur, accord, case}]
export function derouler(figure, partie) {
  const L = longueurMotif(partie), out = [];
  for (const a of plagesExactes(partie)) {
    const m = figure[cleAccord(a)] || {};
    for (let d = a.de; d < a.a; d += L) for (const [c, h] of Object.entries(m)) if (h !== null && d + +c < a.a) out.push({ grille: d + +c, hauteur: h, accord: a, case: +c });
  }
  return out.sort((x, y) => x.grille - y.grille);
}

// La tierce au-dessus dans la gamme (pour « jouer en tierces »).
export function tierceAuDessus(hauteur, cle) {
  const g = gamme(cle), i = g.findIndex(n => n.pc === pcDe(hauteur));
  if (i < 0) return null;
  return hauteur + mod(g[(i + 2) % 7].pc - pcDe(hauteur), 12);
}

// L'avis : ce qui marche, ce qui peut être mieux, et quoi essayer à la place.
export function avisFigure(figure, partie, cle) {
  const N = derouler(figure, partie), avis = [];
  const vides = accordsDistincts(partie).filter(a => !Object.values(figure[cleAccord(a)] || {}).some(h => h !== null && h !== undefined));
  if (vides.length) return [{ ok: false, texte: `Il manque des notes sur ${vides.map(a => a.nom).join(' et ')}.` }];
  const n = h => nomNote(h, cle), dedans = (h, a) => roleDansAccord(h, a.fondamentale, a.type) !== null;
  const plus = N.map((x, k) => ({ ...x, suiv: N[(k + 1) % N.length] }));
  // 1. l'arrivée sur chaque accord
  const P = plagesExactes(partie), ratees = [];
  for (const a of P) {
    const premiere = N.find(x => x.grille >= a.de && x.grille < a.a);
    if (premiere && !dedans(premiere.hauteur, a) && !ratees.some(r => memeAccord(r.a, a))) ratees.push({ a, h: premiere.hauteur });
  }
  if (!ratees.length) avis.push({ ok: true, texte: P.length > 1 ? 'À chaque changement d\'accord, ta première note est dans le nouvel accord : on entend l\'harmonie bouger.' : 'Ta première note est dans l\'accord.' });
  for (const r of ratees) avis.push({ ok: false, texte: `Quand ${r.a.nom} arrive, tu joues ${n(r.h)}, qui n'est pas dedans. Essaie plutôt ${versAccord(r.h, r.a).map(n).join(' ou ')}, juste à côté.` });
  // 2. les notes hors de l'accord doivent mener quelque part
  const perdues = [];
  for (const x of plus) {
    if (dedans(x.hauteur, x.accord)) continue;
    const e = Math.abs(x.suiv.hauteur - x.hauteur);
    if ((e > 2 || e === 0) && !perdues.some(p => p.hauteur === x.hauteur && memeAccord(p.accord, x.accord))) perdues.push(x);
  }
  const passages = plus.filter(x => !dedans(x.hauteur, x.accord)).length - perdues.length;
  for (const x of perdues.slice(0, 2)) avis.push({ ok: false, texte: `Sur ${x.accord.nom}, ${n(x.hauteur)} n'est pas dans l'accord et saute ensuite loin. Fais-la suivre par ${versAccord(x.hauteur, x.accord).map(n).join(' ou ')}, ou remplace-la.` });
  if (!perdues.length && passages > 0) avis.push({ ok: true, texte: 'Tes notes de passage glissent toutes vers une note voisine : c\'est ce qui les rend belles.' });
  // 3. le rythme
  const motif = [...new Set(N.map(x => x.case))], entre = motif.filter(c => c % 4 !== 0).length, L = longueurMotif(partie);
  if (!entre) avis.push({ ok: false, texte: 'Toutes tes notes sont sur les temps, au même endroit que la batterie. Déplace-en quelques-unes entre les temps.' });
  else avis.push({ ok: true, texte: 'Tu joues entre les temps : ta guitare a sa place à côté de la batterie et de la voix.' });
  if (motif.length > 0.7 * L) avis.push({ ok: false, texte: 'C\'est très rempli. Enlève deux ou trois notes : le silence fait partie de la figure.' });
  // 4. l'enchaînement
  const sauts = [];
  for (let k = 0; k < N.length; k++) { const a = N[k], b = N[(k + 1) % N.length]; if (!memeAccord(a.accord, b.accord)) sauts.push(Math.abs(a.hauteur - b.hauteur)); }
  if (sauts.length) avis.push(Math.max(...sauts) <= 5
    ? { ok: true, texte: 'Tu passes d\'un accord à l\'autre sans grand saut : ta main reste en place.' }
    : { ok: false, texte: 'Entre deux accords, ta main saute loin. Termine ou commence le motif sur une note plus proche.' });
  return avis;
}

// --- Boucles d'entraînement (sans chanson) -----------------------------------------------------------------
// Des « temps » du sebene, dans la tonalité choisie (source : voir lexique.html#temps). Le « 4 temps »
// n'est pas proposé : la source ne dit pas si son accord VII est majeur ou mineur.
export const ENTRAINEMENTS = ['2 temps', 'demi-temps', '3 temps'];
const DEGRES = { I: [0, 'maj'], IV: [5, 'maj'], V: [7, 'maj'] };
export function boucleEntrainement(nom, tonique, tempo = 110) {
  const t = TEMPS.find(x => x.nom === nom && ENTRAINEMENTS.includes(nom)) || TEMPS.find(x => x.nom === ENTRAINEMENTS[0]);
  const cle = { tonique: mod(tonique, 12), mode: 'majeur' };
  cle.nom = nomTonalite(cle);
  const accords = t.degres.map((d, k) => ({ de: 16 * k, a: 16 * (k + 1), ...accordDe(tonique + DEGRES[d][0], DEGRES[d][1], cle) }));
  return { cle, partie: { id: 'entrainement-' + t.nom.replace(/[^a-z0-9]+/g, '-'), nom: `Boucle « ${t.nom} »`, type: 'boucle', cases: 64, mesures: 4, tempo, duree_cycle: 64 * 60 / tempo / 4, accords, notes: [], entrainement: true } };
}
