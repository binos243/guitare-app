// La page Apprendre, parcourue en entier au doigt à 390 px, sur la vraie leçon d'Épave.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, servir, depotReel, ouvrir, largeur, present } from './faux-github.mjs';
import { annoterLecon } from '../js/theorie.js';
import * as A from '../js/atelier.js';

let srv, nav;
const opt = { skip: !present && 'données absentes' };
before(async () => { srv = await servir(); nav = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); });
after(async () => { await nav.close(); srv.fermer(); });

const touche = (p, c, n = -1) => p.locator('.manche').nth(n).locator(`[data-c="${c.corde}-${c.case}"]`).tap();
const dit = (p, re) => p.waitForFunction(([s, f]) => [...document.querySelectorAll('.retour')].some(x => new RegExp(s, f).test(x.textContent)), [re.source, re.flags], { timeout: 4000 });

test('les sept étapes sur la partie chantée d\'Épave', opt, async () => {
  const f = await depotReel();
  const L = annoterLecon(JSON.parse(f['lecons/01-epave/lecon.json'])), P = L.parties.find(x => x.id === 'partie-chantee'), cle = L.tonalite, z = A.zone(P);
  const cel = pc => A.cellules(z).find(c => c.hauteur % 12 === pc);
  const { p, ctx, erreurs } = await ouvrir(nav, srv.adresse + 'apprendre.html?lecon=01-epave&partie=partie-chantee&etape=maison', f);
  await p.waitForSelector('#etape h2');
  // 1. la maison
  await touche(p, cel(4)); await p.tap('#btn-maison'); await dit(p, /quinte/);
  await touche(p, cel(9)); await p.tap('#btn-maison'); await dit(p, /c'est la maison/);
  await p.tap('[data-mode=mineur]'); await dit(p, /Réécoute/);
  await p.tap('[data-mode=majeur]'); await dit(p, /La majeur/);
  await p.tap('#btn-suite');
  // 2. les accords, avec la vraie boucle qui tourne
  await p.getByRole('button', { name: 'Écouter la boucle' }).tap();
  await p.waitForSelector('.plage.ici', { timeout: 8000 });
  await p.tap('[data-accord="La"]'); await p.tap('[data-accord="Ré"]'); await p.tap('#btn-verif');
  await dit(p, /ce n'est pas Ré/);
  await p.tap('[data-accord="Si mineur"]'); await p.tap('#btn-verif'); await dit(p, /Oui : La \(I\), puis Si mineur/);
  await p.tap('#btn-suite');
  // 3. les notes
  await touche(p, cel(2)); await dit(p, /n'est pas dans l'accord La/);
  for (const a of A.accordsDistincts(P)) for (const n of A.notesAccord(a, cle)) await touche(p, cel(n.pc));
  await dit(p, /Si mineur partout/);
  await p.tap('#btn-suite');
  // 4. le chemin
  const Q = A.questionsChemin(P, cle, z);
  for (let k = 0; k < Q.length; k++) {
    await touche(p, A.cellules(z).find(c => c.hauteur === Q[k].cibles[0]));
    await dit(p, /^Oui/);
    if (k < Q.length - 1) await p.tap('#btn-suivante');
  }
  await p.tap('#btn-suite');
  // 5. le geste
  assert.match(await p.textContent('#etape'), /Le geste du guitariste : Do#, Si, La/);
  const g = A.geste(P, cle), cibles = A.accordsPourGeste(P, cle, g);
  for (let k = 0; k < cibles.length; k++) {
    let prec = null;
    for (let i = 0; i < 3; i++) {
      const c = A.cellules(z).find(x => A.avisGeste(x.hauteur, i, prec, g, cibles[k], cle, z).ok && (i || x.corde <= 1));
      await touche(p, c); prec = c.hauteur;
    }
    await dit(p, /Bravo/);
    if (k < cibles.length - 1) await p.tap('#btn-suivante');
  }
  await p.tap('#btn-suite');
  // 6. inventer : à la main, puis un exemple
  assert.ok(await p.isDisabled('#btn-avis'));
  await p.tap('[data-rythme=contretemps]');
  for (let k = 0; k < 8; k++) await touche(p, { corde: 1, case: 3 });
  await p.tap('#btn-avis');
  assert.match(await p.textContent('.avis'), /Quand La arrive, tu joues Ré/);
  await p.tap('#btn-propose'); await p.tap('#btn-avis');
  await p.waitForSelector('#btn-suite');
  await p.getByRole('button', { name: 'Écouter ma figure' }).tap();
  await p.waitForSelector('.ligne16 .ici', { timeout: 8000 });
  assert.ok((await largeur(p)) <= 390);
  await p.tap('#btn-suite');
  // 7. à toi
  await p.getByRole('button', { name: 'Jouer avec le groupe' }).tap();
  await p.waitForFunction(() => /Ensuite/.test(document.getElementById('etape').textContent), null, { timeout: 8000 });
  await p.tap('[data-aide=rien]');
  assert.equal(await p.locator('.manche circle[r="17"]').count(), 0);
  await p.getByRole('button', { name: 'Arrêter' }).tap();
  assert.ok(!/null|undefined|NaN/.test(await p.textContent('main')), 'aucun texte cassé');
  assert.ok((await largeur(p)) <= 390);
  await p.waitForTimeout(300);
  const prog = JSON.parse(f['progression.json']).lecons['01-epave'];
  assert.deepEqual(Object.keys(prog.etapes['partie-chantee']), ['maison', 'accords', 'notes', 'chemin', 'geste', 'inventer']);
  assert.ok(prog.figures['partie-chantee'].motifs['9-maj']);
  // au retour : même étape, étapes réussies marquées
  await p.goto(srv.adresse + 'apprendre.html');
  await p.waitForSelector('#nav .reussie');
  assert.equal(await p.locator('#nav .reussie').count(), 6);
  assert.deepEqual(erreurs, []);
  await ctx.close();
});

test('toutes les étapes de toutes les sources s\'affichent sans erreur', opt, async () => {
  const f = await depotReel();
  const { p, ctx, erreurs } = await ouvrir(nav, srv.adresse + 'apprendre.html?lecon=01-epave&partie=sebene', f);
  await p.waitForSelector('#etape h2');
  const parcourir = async () => {
    for (let k = 0; k < await p.locator('#nav button').count(); k++) {
      await p.locator('#nav button').nth(k).tap();
      const t = await p.textContent('main');
      assert.ok(!/null|undefined|NaN/.test(t), t.slice(0, 400));
      assert.ok((await largeur(p)) <= 390);
    }
  };
  await parcourir();
  for (const s of ['*2 temps', '*demi-temps', '*3 temps']) {
    await p.selectOption('#source', s);
    assert.equal(await p.locator('#nav button').count(), 5);
    await p.selectOption('#tonique', '7');
    await parcourir();
  }
  await p.getByRole('button', { name: 'Jouer avec le groupe' }).tap();   // accompagnement imité
  await p.waitForFunction(() => /dans \d temps/.test(document.getElementById('etape').textContent), null, { timeout: 5000 });
  assert.deepEqual(erreurs, []);
  await ctx.close();
});
