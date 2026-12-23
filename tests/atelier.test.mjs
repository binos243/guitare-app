import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../js/atelier.js';
import { nomNote } from '../js/theorie.js';

const cle = { tonique: 9, mode: 'majeur' };                       // La majeur
const acc = (fondamentale, type, de, a, nom, degre) => ({ fondamentale, type, de, a, nom, degre });
const LA = acc(9, 'maj', 0, 32, 'La', 'I'), SIm = acc(11, 'min', 32, 64, 'Si mineur', 'II');
const son = (corde, c) => ({ corde, case: c, hauteur: A.CORDES[corde] + c });
const partie = {
  id: 'x', type: 'boucle', cases: 64, accords: [LA, SIm],
  notes: [[4, 1, 2], [6, 1, 0], [8, 2, 2], [38, 1, 3], [39, 1, 2], [40, 1, 0], [54, 1, 3], [55, 1, 2], [56, 1, 0]].map(([g, s, c]) => ({ grille: g, position: 2, sons: [son(s, c)] })),
};

test('les six accords de la gamme', () => {
  assert.deepEqual(A.sixAccords(cle).map(a => a.nom), ['La', 'Ré', 'Mi', 'Fa# mineur', 'Si mineur', 'Do# mineur']);
  assert.deepEqual(A.sixAccords({ tonique: 9, mode: 'mineur' }).map(a => a.nom), ['La mineur', 'Ré mineur', 'Mi mineur', 'Fa', 'Do', 'Sol']);
});

test('la maison : juste, quinte, note hors gamme', () => {
  assert.equal(A.avisMaison(57, cle).ok, true);
  assert.match(A.avisMaison(52, cle).texte, /quinte/);
  // « la maison est 5 cases plus haut, ou 7 plus bas » : vrai depuis la quinte
  assert.equal((52 + 5) % 12, 9); assert.equal((52 - 7) % 12, 9);
  assert.match(A.avisMaison(60, cle).texte, /pas dans la gamme/);
});

test('le chemin le plus court entre deux accords', () => {
  assert.deepEqual(A.versAccord(57, SIm), [59]);        // La -> Si
  assert.deepEqual(A.versAccord(61, SIm), [62]);        // Do# -> Ré
  assert.deepEqual(A.versAccord(64, SIm).sort(), [62, 66]); // Mi -> Ré ou Fa#
  const Q = A.questionsChemin(partie, cle, A.zone(partie));
  assert.equal(Q.length, 6);
  for (const q of Q) for (const h of q.cibles) {
    assert.equal(A.avisChemin(h, q, cle).ok, true);
    assert.ok(A.cellules(A.zone(partie)).some(c => c.hauteur === h), 'la réponse est sous la main');
  }
});

test('le geste d\'Épave est trouvé et se transporte', () => {
  const g = A.geste(partie, cle);
  assert.deepEqual(g.forme, [2, 1, 0]);
  assert.equal(g.exemples.length, 3);
  const sur = (f, t) => g.forme.map(p => nomNote(60 + A.pcDuPas(p, { fondamentale: f, type: t }, cle), cle));
  assert.deepEqual(sur(2, 'maj'), ['Fa#', 'Mi', 'Ré']);
  assert.deepEqual(sur(4, 'maj'), ['Sol#', 'Fa#', 'Mi']);
  const re = { fondamentale: 2, type: 'maj', nom: 'Ré' }, z = A.zone(partie);
  assert.equal(A.avisGeste(66, 0, null, g, re, cle, z).ok, true);
  assert.equal(A.avisGeste(52, 1, 66, g, re, cle, z).ok, true);
  assert.equal(A.avisGeste(64, 1, 54, g, re, cle, z).ok, false);  // bonne note, mauvais sens
});

test('la figure : une proposition est toujours bonne, une mauvaise est expliquée', () => {
  const z = A.zone(partie);
  for (const r of A.rythmes(partie)) for (let s = 0; s < 8; s++) {
    const f = A.proposer(partie, cle, z, r.cases, s);
    for (const n of A.derouler(f, partie)) assert.ok(Number.isFinite(n.hauteur));
    const a = A.avisFigure(f, partie, cle);
    assert.ok(a.filter(x => !x.ok).length <= 1, r.id + s + JSON.stringify(a));
  }
  const mauvaise = { '9-maj': { 0: 62, 4: 68 }, '11-min': { 0: 57, 4: 64 } };
  const t = A.avisFigure(mauvaise, partie, cle).filter(x => !x.ok).map(x => x.texte).join(' ');
  assert.match(t, /Quand La arrive, tu joues Ré/);
  assert.match(t, /sur les temps/);
  assert.equal(A.avisFigure({ '9-maj': { 0: 57 }, '11-min': { 0: null } }, partie, cle)[0].ok, false);
});

test('les tierces restent dans la gamme', () => {
  assert.equal(A.tierceAuDessus(57, cle), 61);  // La -> Do#
  assert.equal(A.tierceAuDessus(59, cle), 62);  // Si -> Ré
});

test('boucles d\'entraînement : le « 2 temps » en Do', () => {
  const { partie: p, cle: c } = A.boucleEntrainement('2 temps', 0, 120);
  assert.deepEqual(p.accords.map(a => a.nom), ['Do', 'Fa', 'Sol', 'Fa']);
  assert.equal(p.duree_cycle, 8);
  assert.ok(A.questionsChemin(p, c, A.zone(p)).length >= 4);
  // toutes les tonalités proposées donnent des exercices jouables
  for (const t of [0, 2, 4, 5, 7, 9, 10]) for (const nom of A.ENTRAINEMENTS) {
    const b = A.boucleEntrainement(nom, t, 100), z = A.zone(b.partie), g = A.geste(b.partie, b.cle);
    for (const a of A.accordsPourGeste(b.partie, b.cle, g)) for (const p of g.forme) assert.ok(A.cellules(z).some(x => x.hauteur % 12 === A.pcDuPas(p, a, b.cle)));
    assert.ok(A.avisFigure(A.proposer(b.partie, b.cle, z, [2, 6, 10, 14], t), b.partie, b.cle).length);
  }
});

test('les déplacements annoncés donnent la bonne note partout sur le manche', () => {
  // [cordes sautées, cases] depuis la fondamentale, et cases quand on passe la corde de Si
  const D = { 3: [1, -2, -1], 4: [1, -1, 0], 7: [1, 2, 3], 10: [2, 0, 1] };
  for (const [demi, [n, normal, parSi]] of Object.entries(D)) for (let c = 5; c - n >= 0; c--) {
    const passeSolSi = c >= 2 && c - n <= 1;                       // la corde de Sol (2) vers Si (1)
    const e = passeSolSi ? parSi : normal;
    assert.equal(A.CORDES[c - n] + 5 + e - (A.CORDES[c] + 5), +demi, `corde ${c}, ${demi} demi-tons`);
  }
});

test('une boucle qui ne passe jamais par la maison : les deux réponses sont bonnes, avec l\'explication', () => {
  const DO = { tonique: 0, mode: 'majeur' }, P = { accords: [{ de: 0, a: 48, fondamentale: 7, type: '7', nom: 'Sol7', degre: 'V7' }, { de: 48, a: 64, fondamentale: 5, type: 'maj', nom: 'Fa', degre: 'IV' }] };
  const sol = A.avisMaison(55, DO, P), do_ = A.avisMaison(60, DO, P);
  assert.ok(sol.ok && do_.ok);
  assert.match(sol.texte, /Do majeur : Do, Ré, Mi, Fa, Sol, La, Si\. La vraie maison est Do/);
  assert.match(do_.texte, /insiste sur Sol7 \(accord V7\)/);
  assert.ok(!A.avisMaison(57, DO, P).ok);
  // dès que l'accord maison est joué, rien ne change
  const Q = { accords: [...P.accords, { de: 64, a: 80, fondamentale: 0, type: 'maj', nom: 'Do', degre: 'I' }] };
  assert.match(A.avisMaison(55, DO, Q).texte, /quinte/);
});
