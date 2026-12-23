// Ajouter une chanson, suivre l'analyse, valider, supprimer : comme sur l'iPhone, avec un faux GitHub.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, servir, depotReel, ouvrir, largeur, present } from './faux-github.mjs';

let srv, nav;
const opt = { skip: !present && 'données absentes' };
before(async () => { srv = await servir(); nav = await chromium.launch(); });
after(async () => { await nav.close(); srv.fermer(); });
const lire = (f, c) => JSON.parse(f[c].toString());
const son = (name, taille = 300 * 1024) => ({ name, mimeType: 'audio/mpeg', buffer: Buffer.alloc(taille, 7) });

test('depuis le programme : choisir la chanson, le fichier, lancer, suivre', opt, async () => {
  const f = await depotReel();
  const { p, ctx, erreurs, lancements } = await ouvrir(nav, srv.adresse, f);
  await p.waitForSelector('#lecons li');
  assert.ok(await p.isVisible('#btn-ajouter'));
  await p.locator('#lecons li:not(.bloc)').nth(2).getByText('Choisir la chanson').tap();
  await p.waitForSelector('#ajout:not([hidden])');
  assert.equal(await p.inputValue('#lecon'), '3');
  // rien de choisi : le problème est dit
  await p.tap('#btn-lancer');
  assert.match(await p.textContent('#probleme'), /Choisis une chanson/);
  await p.getByText('Mopepe').tap();
  await p.tap('#btn-lancer');
  assert.match(await p.textContent('#probleme'), /fichier/);
  // mauvais fichier
  await p.setInputFiles('#fichier', { name: 'photo.jpg', mimeType: 'image/jpeg', buffer: Buffer.alloc(200000) });
  assert.match(await p.textContent('#probleme'), /n'est pas une chanson/);
  await p.setInputFiles('#fichier', son('Fabregas - Mopepe.mp3'));
  assert.ok(await p.isHidden('#probleme'));
  await p.tap('#btn-lancer');
  await p.waitForSelector('#suivi:not([hidden]) p');
  assert.equal(f['sources/03-mopepe.mp3'].length, 300 * 1024);
  const s = lire(f, 'lecons/03-mopepe/statut.json');
  assert.equal(s.etat, 'en attente'); assert.equal(s.chanson, 'Mopepe'); assert.equal(s.numero, 3);
  assert.equal(lancements.length, 1);
  assert.deepEqual([lancements[0].inputs.lecon, lancements[0].inputs.mp3], ['03-mopepe', 'sources/03-mopepe.mp3']);
  assert.equal(JSON.parse(lancements[0].inputs.meta).artiste, 'Fabregas le Métis Noir');
  assert.match(await p.textContent('#suivi'), /prépare la machine/);
  assert.match(p.url(), /suivi=03-mopepe/);
  assert.ok((await largeur(p)) <= 390);
  // l'analyse avance, on rouvre l'app
  f['lecons/03-mopepe/statut.json'] = Buffer.from(JSON.stringify({ etat: 'en analyse', debut: new Date().toISOString(), id: '03-mopepe', chanson: 'Mopepe', etapes: [{ id: 'separation', nom: 'x', etat: 'fait' }, { id: 'temps', nom: 'y', etat: 'en cours' }] }));
  await p.reload();
  await p.waitForSelector('ol.avance li.cours');
  assert.match(await p.textContent('ol.avance li.cours'), /Trouver les temps/);
  await p.goto(srv.adresse);
  await p.waitForSelector('#chansons article');
  assert.match(await p.textContent('#chansons'), /Mopepe[\s\S]*analyse en cours/);
  assert.deepEqual(erreurs, []);
  await ctx.close();
});

test('une chanson libre en m4a, titre pris du fichier', opt, async () => {
  const f = await depotReel();
  const { p, ctx, lancements } = await ouvrir(nav, srv.adresse + 'ajouter.html', f);
  await p.waitForSelector('#ajout:not([hidden])');
  await p.setInputFiles('#fichier', son('Été à Kin_2.m4a'));
  assert.equal(await p.inputValue('#nom'), 'Été à Kin 2');
  await p.tap('#btn-lancer');
  await p.waitForSelector('#suivi:not([hidden]) p');
  assert.ok(f['sources/libre-ete-a-kin-2.m4a']);
  assert.equal(JSON.parse(lancements[0].inputs.meta).numero, null);
  await ctx.close();
});

test('lancement refusé, puis machine arrêtée : c\'est dit, et on peut relancer', opt, async () => {
  const f = await depotReel();
  let o = await ouvrir(nav, srv.adresse + 'ajouter.html', f, { refuser: { 'POST /actions/workflows/analyse.yml/dispatches': 403 } });
  await o.p.waitForSelector('#ajout:not([hidden])');
  await o.p.fill('#nom', 'Test'); await o.p.setInputFiles('#fichier', son('a.mp3')); await o.p.tap('#btn-lancer');
  await o.p.waitForSelector('#probleme:not([hidden])');
  assert.match(await o.p.textContent('#probleme'), /bon droit/);
  assert.equal(lire(f, 'lecons/libre-test/statut.json').etat, 'erreur');
  await o.ctx.close();
  f['lecons/libre-test/statut.json'] = Buffer.from(JSON.stringify({ etat: 'en attente', id: 'libre-test', chanson: 'Test', mp3: 'sources/libre-test.mp3', demande: new Date().toISOString(), etapes: [] }));
  o = await ouvrir(nav, srv.adresse + 'ajouter.html?suivi=libre-test', f, { runs: [{ display_title: 'Analyse libre-test', created_at: new Date().toISOString(), status: 'completed', conclusion: 'failure' }] });
  await o.p.getByText('Relancer l\'analyse').tap();
  await o.p.waitForTimeout(400);
  assert.equal(o.lancements.length, 1);
  assert.equal(o.lancements[0].inputs.mp3, 'sources/libre-test.mp3');
  await o.ctx.close();
});

test('app fermée juste après l\'envoi : la chanson est là et l\'analyse repart toute seule', opt, async () => {
  const f = await depotReel(), il_y_a = min => new Date(Date.now() - min * 60000).toISOString();
  f['lecons/libre-test/statut.json'] = Buffer.from(JSON.stringify({ etat: 'en attente', id: 'libre-test', numero: null, chanson: 'Test', mp3: 'sources/libre-test.mp3', demande: il_y_a(20), etapes: [] }));
  let o = await ouvrir(nav, srv.adresse + 'ajouter.html?suivi=libre-test', f);
  await o.p.getByText('prépare la machine').waitFor();
  assert.deepEqual(o.lancements.map(l => l.inputs.lecon), ['libre-test']);
  await o.ctx.close();
  // une analyse déjà partie n'est pas relancée
  o = await ouvrir(nav, srv.adresse + 'ajouter.html?suivi=libre-test', f, { runs: [{ display_title: 'Analyse libre-test', created_at: il_y_a(19), status: 'in_progress', conclusion: null }] });
  await o.p.getByText('prépare la machine').waitFor();
  assert.equal(o.lancements.length, 0);
  await o.ctx.close();
});

test('valider Épave, puis la supprimer (avec confirmation)', opt, async () => {
  const f = await depotReel();
  const { p, ctx, erreurs } = await ouvrir(nav, srv.adresse + 'ajouter.html?suivi=01-epave', f);
  await p.waitForSelector('#btn-publier');
  await p.getByRole('button', { name: 'Mi-solo' }).first().tap();
  await p.waitForSelector('#suivi audio');
  await p.tap('#btn-publier');
  await p.getByText('Cette chanson est dans tes leçons').waitFor();
  assert.equal(lire(f, 'lecons/01-epave/lecon.json').etat, 'publiee');
  assert.equal(lire(f, 'lecons/01-epave/statut.json').etat, 'publiee');
  await p.getByText('Supprimer cette chanson').tap();
  await p.getByText('Non, garder').tap();
  assert.ok(f['lecons/01-epave/lecon.json']);
  await p.getByText('Supprimer cette chanson').tap();
  await p.getByText('Oui, supprimer').tap();
  await p.waitForURL(u => !u.href.includes('suivi'));
  assert.deepEqual(Object.keys(f).filter(x => x.includes('epave')), []);
  assert.ok(f['progression.json']);
  assert.deepEqual(erreurs, []);
  await ctx.close();
});
