// La page Oreille : la logique des exercices, puis la page au doigt à 390 px sur la vraie leçon d'Épave.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, servir, depotReel, ouvrir, largeur, present } from './faux-github.mjs';
import { annoterLecon, gamme } from '../js/theorie.js';
import * as A from '../js/atelier.js';
import * as O from '../js/oreille.js';
import * as G from '../js/guitares.js';

const LA = { tonique: 9, mode: 'majeur' }, REM = { tonique: 2, mode: 'mineur' };
const des = graine => () => (graine = (graine * 16807) % 2147483647) / 2147483647;

test('intervalles : les deux notes sont dans la gamme, les explications sont justes', () => {
  for (const cle of [LA, REM, { tonique: 0, mode: 'majeur' }, { tonique: 10, mode: 'majeur' }]) {
    const pcs = gamme(cle).map(n => n.pc), h = des(5);
    let avant = null;
    for (let n = 0; n < O.NIVEAUX_INTERVALLES.length; n++) for (let k = 0; k < 40; k++) {
      const q = O.questionIntervalle(n, cle, h, avant);
      assert.ok(pcs.includes(q.base % 12) && pcs.includes(q.haut % 12) && q.choix.includes(q.demi) && q.haut - q.base === q.demi);
      assert.ok(q.haut <= 69 && q.base >= 45, 'jouable dans les cinq premières cases');
      assert.ok(!avant || avant.base !== q.base || avant.demi !== q.demi, 'jamais deux fois la même question de suite');
      avant = q;
    }
  }
  const q = { base: 57, demi: 4, haut: 61, choix: [4, 12] };
  assert.match(O.avisIntervalle(q, 4, LA).texte, /tierce majeure : La puis Do#, 4 cases/);
  assert.match(O.avisIntervalle(q, 12, LA).texte, /c'était La puis Do#, une tierce majeure \(4 cases\).*une octave, c'est 12 cases, soit 8 de plus/);
});

test('accords : la bonne explication pour le IV, le V et le vi', () => {
  const [I, IV, V, vi] = O.choixAccords(2, LA);
  assert.deepEqual([I, IV, V, vi].map(a => a.nom), ['La', 'Ré', 'Mi', 'Fa# mineur']);
  const dit = (a, r) => O.avisAccord({ type: 'degre', maison: I, accord: a }, r, LA);
  assert.match(dit(V, V).texte, /Sol#, une case sous la maison/);
  assert.match(dit(IV, V).texte, /Non, c'était Ré \(accord IV\)\. Il ne garde qu'une note de la maison \(La\).*Compare avec Mi/);
  assert.match(dit(vi, vi).texte, /deux notes de la maison \(La et Do#\)/);
  assert.match(O.avisAccord({ type: 'couleur', accord: vi }, 'maj', LA).texte, /^Non, Fa# mineur\. Sa tierce est La, 3 cases/);
  for (let k = 0, h = des(9), a = null; k < 60; k++) { a = O.questionAccord(k % 4, k % 2 ? LA : REM, h, a); assert.ok(a.accord && a.accord.nom); }
});

test('niveaux : cinq bonnes réponses, une erreur en enlève une', () => {
  let p = 0; for (const j of [true, true, false, false, false, true, true, true, true, true]) p = O.avancer(p, j);
  assert.equal(p, O.A_REUSSIR);
});

test('note à retrouver : le conseil va dans le bon sens', () => {
  assert.ok(O.avisNote(61, 61, 57, LA).ok);
  assert.match(O.avisNote(64, 61, 57, LA).texte, /trop haute\. La mélodie monte, d'un petit saut depuis La/);
  assert.match(O.avisNote(49, 61, 57, LA).texte, /trop bas : cherche Do# une octave plus haut/);
});

test('endroits audibles : le silence et ce qui est noyé sont écartés', () => {
  const sr = 1000, x = new Float32Array(4000); for (let i = 1000; i < 2000; i++) x[i] = Math.sin(i) * 0.3;
  const f = O.forces(x, sr, 0, 4, 4);
  assert.deepEqual(O.endroits(f), [1]);
  assert.deepEqual(O.endroits(f, [9, 9, 9, 9]), []);
  assert.deepEqual(O.endroits([0, 0, 0]), []);
});

test('guitares : noms, vue d\'une seule guitare, échange des noms', () => {
  const p = { id: 'x', notes: [1, 2, 3], pistes: { basse: 'b' }, clip_guitare: 'g', guitares: [{ id: 'g1', role: 'solo', notes: [1], clip: 'c1' }, { id: 'g2', role: 'mi-solo', notes: [2], clip: 'c2' }, { id: 'g3', role: 'solo', notes: [], clip: 'c3' }] };
  assert.deepEqual(G.guitares(p).map(g => g.nom), ['Mi-solo', 'Solo 1', 'Solo 2']);
  assert.deepEqual(G.vue(p, G.miSolo(p)).notes, [2]);
  assert.deepEqual(G.pistes(p).map(x => x.nom), ['Mi-solo', 'Solo 1', 'Solo 2', 'Basse']);
  const L = { parties: [p] };
  G.renommer(L, 'x', 'g1', 'mi-solo');
  assert.deepEqual(p.guitares.map(g => g.role), ['mi-solo', 'solo', 'solo']);
  assert.deepEqual(G.pistes({ pistes: { basse: 'b' }, clip_guitare: 'g' }).map(x => x.nom), ['Les guitares', 'Basse']);
  assert.deepEqual(G.pistes({ clip_guitare: 'g' }), []);       // leçon analysée avant la séparation
});

/* ---------- la page ---------- */
let srv, nav;
const opt = { skip: !present && 'données absentes' };
before(async () => { srv = await servir(); nav = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); });
after(async () => { await nav.close(); srv.fermer(); });
const dit = (p, re) => p.waitForFunction(([s, f]) => new RegExp(s, f).test((document.querySelector('.retour') || {}).textContent || ''), [re.source, re.flags], { timeout: 4000 });
const lecon = f => annoterLecon(JSON.parse(f['lecons/01-epave/lecon.json']));

test('écouter chaque guitare, en couper une, corriger un nom', opt, async () => {
  const f = await depotReel();
  const { p, ctx, erreurs } = await ouvrir(nav, srv.adresse + 'oreille.html?lecon=01-epave&partie=partie-chantee', f);
  await p.waitForSelector('[data-piste]');
  assert.deepEqual(await p.locator('[data-piste] b').allTextContents(), ['Mi-solo', 'Solo', 'Basse', 'Batterie', 'Voix', 'Le reste']);
  await p.tap('#btn-mixeur');
  await p.waitForFunction(() => /^Mesure \d/.test(document.querySelector('.ou').textContent), null, { timeout: 15000 });
  await p.tap('[data-seule=g2]');
  assert.equal(await p.locator('.piste.muette').count(), 5);
  await p.tap('[data-seule=g2]');
  await p.tap('[data-couper=basse]');
  assert.equal(await p.locator('.piste.muette').count(), 1);
  await p.getByRole('button', { name: 'Les guitares', exact: true }).tap();
  assert.equal(await p.locator('.piste.muette').count(), 4);
  await p.getByRole('button', { name: 'Sans le mi-solo' }).tap();
  assert.equal(await p.locator('.piste.muette').count(), 1);
  assert.ok((await largeur(p)) <= 390, 'pas de débordement');
  await p.tap('#btn-mixeur');
  assert.equal(await p.textContent('#btn-mixeur'), 'Écouter');
  // un nom faux : les deux guitares échangent leur nom, et c'est enregistré
  await p.getByText('Un nom est faux ?').tap();
  await p.selectOption('#role-g1', 'mi-solo');
  await p.waitForFunction(() => document.querySelector('[data-piste=g1] b').textContent === 'Mi-solo');
  assert.deepEqual(lecon(f).parties.find(x => x.id === 'partie-chantee').guitares.map(g => g.role), ['mi-solo', 'solo']);
  // une partie où les guitares ne se séparent pas : c'est dit
  await p.selectOption('#partie', 'debut-sebene');
  await p.waitForSelector('[data-piste=guitare]');
  assert.match(await p.textContent('#etape'), /n'a pas pu séparer/);
  assert.deepEqual(erreurs, []);
  await ctx.close();
});

test('qui joue ? : bonne et mauvaise réponse, puis ce qui manque', opt, async () => {
  const f = await depotReel();
  const { p, ctx, erreurs } = await ouvrir(nav, srv.adresse + 'oreille.html?lecon=01-epave&partie=partie-chantee&exo=qui', f);
  await p.waitForSelector('[data-qui]');
  assert.ok(await p.isDisabled('[data-qui=g1]'), 'on écoute avant de répondre');
  await p.tap('#btn-ecoute');
  await p.waitForSelector('.reponses[data-reponse] [data-qui]:not([disabled])', { timeout: 15000 });
  const vrai = () => p.getAttribute('.reponses', 'data-reponse');
  await p.tap(`[data-qui=${await vrai()}]`); await dit(p, /^Oui/);
  assert.equal(await p.locator('.points .on').count(), 1);
  await p.tap('#btn-suivant');
  await p.waitForSelector('.reponses[data-reponse] [data-qui]:not([disabled])');
  const v = await vrai();
  await p.tap(`[data-qui]:not([data-qui=${v}])`); await dit(p, /^Non/);
  assert.equal(await p.locator('.points .on').count(), 0);
  await p.locator('.niveaux button').nth(1).tap();
  await p.tap('#btn-ecoute');
  await p.waitForSelector('.reponses[data-reponse] [data-qui]:not([disabled])');
  await p.tap(`[data-qui=${await vrai()}]`); await dit(p, /^Oui/);
  await p.getByRole('button', { name: 'Avec tout' }).tap();
  assert.ok((await largeur(p)) <= 390);
  assert.deepEqual(erreurs, []);
  await ctx.close();
});

test('rejouer la phrase, jusqu\'au niveau suivant, enregistré', opt, async () => {
  const f = await depotReel();
  const L = lecon(f), P = L.parties.find(x => x.id === 'partie-chantee'), z = A.zone(G.vue(P, G.miSolo(P)));
  const { p, ctx, erreurs } = await ouvrir(nav, srv.adresse + 'oreille.html?lecon=01-epave&partie=partie-chantee&exo=phrase', f);
  await p.waitForSelector('.manche[data-phrase]');
  const touche = async h => { const c = A.cellules(z).find(x => x.hauteur === h); await p.locator(`.manche [data-c="${c.corde}-${c.case}"]`).tap(); };
  const phrase = async () => (await p.getAttribute('.manche', 'data-phrase')).split(' ').map(Number);
  // deux erreurs : on propose de montrer
  let F = await phrase();
  const faux = A.cellules(z).find(c => c.hauteur !== F[1]).hauteur;
  await touche(faux); await touche(faux); await dit(p, /Pas celle-là|bonne note/);
  await p.tap('#btn-montre'); await dit(p, /ce tour ne compte pas/);
  for (let k = 0; k < O.A_REUSSIR; k++) {
    await p.tap('#btn-suivant');
    F = await phrase();
    for (const h of F.slice(1)) await touche(h);
    await dit(p, /La phrase/);
  }
  await dit(p, /Niveau 1 réussi/);
  await p.waitForFunction(() => document.querySelector('.niveaux button').classList.contains('reussie'));
  await p.waitForTimeout(500);
  assert.ok(JSON.parse(f['progression.json']).oreille.phrase['1']);
  await p.tap('[data-son=disque]');
  await p.getByRole('button', { name: 'Plus lentement' }).tap();
  assert.ok((await largeur(p)) <= 390);
  assert.deepEqual(erreurs, []);
  await ctx.close();
});

test('intervalles et accords', opt, async () => {
  const f = await depotReel();
  const { p, ctx, erreurs } = await ouvrir(nav, srv.adresse + 'oreille.html?lecon=01-epave&exo=intervalles', f);
  await p.waitForSelector('[data-demi]');
  await p.getByRole('button', { name: 'Écouter', exact: true }).tap();
  const demi = await p.getAttribute('.reponses', 'data-reponse');
  await p.tap(`[data-demi]:not([data-demi="${demi}"])`); await dit(p, /^Non/);
  assert.equal(await p.locator('.manche circle[r="17"], .manche circle[r="15"]').count(), 2, 'les deux notes sont montrées');
  await p.getByRole('button', { name: /^La bonne/ }).tap();
  await p.tap('#btn-suivant');
  await p.tap(`[data-demi="${await p.getAttribute('.reponses', 'data-reponse')}"]`); await dit(p, /^Oui/);
  await p.tap('[data-exo=accords]');
  await p.waitForSelector('[data-rep=maj]');
  await p.tap(`[data-rep=${await p.getAttribute('.reponses', 'data-reponse')}]`); await dit(p, /^Oui/);
  await p.locator('.niveaux button').nth(3).tap();
  assert.equal(await p.locator('[data-rep]').count(), 5);
  await p.getByRole('button', { name: 'Écouter', exact: true }).tap();
  await p.tap(`[data-rep="${await p.getAttribute('.reponses', 'data-reponse')}"]`); await dit(p, /^Oui, c'était/);
  assert.ok(!/null|undefined|NaN/.test(await p.textContent('main')));
  assert.ok((await largeur(p)) <= 390);
  assert.deepEqual(erreurs, []);
  await ctx.close();
});

test('sans chanson, et avec une chanson analysée avant la séparation', opt, async () => {
  const f = await depotReel();
  const L = JSON.parse(f['lecons/01-epave/lecon.json']);
  for (const x of L.parties) { delete x.guitares; delete x.pistes; }
  f['lecons/01-epave/lecon.json'] = Buffer.from(JSON.stringify(L));
  let o = await ouvrir(nav, srv.adresse + 'oreille.html', f);
  await o.p.getByText('Relancer l\'analyse').waitFor();
  await o.p.tap('[data-exo=phrase]'); await o.p.waitForSelector('.manche[data-phrase]');   // les notes suffisent
  assert.deepEqual(o.erreurs, []);
  await o.ctx.close();
  for (const c of Object.keys(f)) if (c.startsWith('lecons/')) delete f[c];
  o = await ouvrir(nav, srv.adresse + 'oreille.html', f);
  await o.p.getByText('Il faut une chanson analysée').waitFor();
  await o.p.tap('[data-exo=accords]'); await o.p.waitForSelector('[data-rep]');
  assert.deepEqual(o.erreurs, []);
  await o.ctx.close();
});
