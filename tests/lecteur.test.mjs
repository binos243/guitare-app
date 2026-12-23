// Test du lecteur dans un navigateur sans écran, largeur iPhone (390 px), avec un faux GitHub
// qui sert une vraie leçon : node --test tests/lecteur.test.mjs
// LECON=dossier d'une leçon (par défaut ../guitare-donnees/lecons/01-epave)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const LECON = process.env.LECON || join(RACINE, '..', 'guitare-donnees', 'lecons', '01-epave');
const ID = LECON.split('/').pop();
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json' };
const present = existsSync(join(LECON, 'lecon.json'));

let serveur, adresse, navigateur;

before(async () => {
  if (!present) return;
  serveur = createServer(async (req, res) => {
    const chemin = join(RACINE, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    try {
      const corps = await readFile(chemin);
      res.writeHead(200, { 'Content-Type': TYPES[extname(chemin)] || 'application/octet-stream' });
      res.end(corps);
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise(ok => serveur.listen(0, ok));
  adresse = `http://localhost:${serveur.address().port}/`;
  navigateur = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
});

after(async () => { if (navigateur) await navigateur.close(); if (serveur) serveur.close(); });

async function ouvrir(suite = '') {
  const ctx = await navigateur.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await ctx.addInitScript(() => localStorage.setItem('guitare.reglages', JSON.stringify({ jeton: 'github_pat_faux', proprietaire: 'testeur', depot: 'guitare-donnees' })));
  const p = await ctx.newPage();
  const erreurs = [];
  p.on('pageerror', e => erreurs.push(String(e)));
  p.on('console', m => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) erreurs.push(m.text()); });
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await p.route('https://api.github.com/**', async r => {
    const u = new URL(r.request().url());
    const m = u.pathname.match(/\/repos\/testeur\/guitare-donnees\/contents\/lecons\/[^/]+\/(.+)$/);
    if (!m) return r.fulfill({ status: 404, body: '{}', headers: { 'Access-Control-Allow-Origin': '*' } });
    try {
      const corps = await readFile(join(LECON, decodeURIComponent(m[1])));
      return r.fulfill({ status: 200, body: corps, headers: { 'Access-Control-Allow-Origin': '*' } });
    } catch { return r.fulfill({ status: 404, body: '{}', headers: { 'Access-Control-Allow-Origin': '*' } }); }
  });
  await p.goto(`${adresse}lecteur.html?lecon=${ID}${suite}`);
  await p.waitForSelector('#parts button');
  return { p, ctx, erreurs };
}

const largeur = p => p.evaluate(() => document.scrollingElement.scrollWidth);

test('le lecteur charge la leçon et tout reste visible à 390 px', { skip: !present && 'leçon absente' }, async () => {
  const { p, ctx, erreurs } = await ouvrir();
  const lecon = JSON.parse(await readFile(join(LECON, 'lecon.json'), 'utf8'));
  assert.equal(await p.locator('#parts button').count(), lecon.parties.length);
  assert.match(await p.textContent('#titre'), new RegExp(lecon.chanson));
  for (const id of ['play', 'prev', 'again', 'next', 'speed']) assert.ok(await p.isVisible('#' + id), id + ' visible');
  assert.ok((await largeur(p)) <= 390, 'pas de débordement');
  // le son du disque est chargé
  await p.waitForFunction(() => document.getElementById('rec').src.startsWith('blob:'), null, { timeout: 5000 });
  assert.deepEqual(erreurs, []);
  await ctx.close();
});

test('pas à pas : position, théorie, précédente, rejouer', { skip: !present && 'leçon absente' }, async () => {
  const { p, ctx, erreurs } = await ouvrir();
  await p.click('#next');
  assert.match(await p.textContent('#pos'), /^Note 1 sur \d+/);
  const theo = await p.textContent('#theo');
  assert.match(theo, /la fondamentale de La/);
  assert.match(theo, /À la place, tu pourrais jouer Do# ou Mi/);
  assert.match(await p.getAttribute('#btn-apprendre', 'href'), /apprendre\.html\?lecon=.+&partie=partie-chantee/);
  await p.click('#next');
  assert.match(await p.textContent('#pos'), /^Note 2 sur/);
  await p.click('#prev');
  assert.match(await p.textContent('#pos'), /^Note 1 sur/);
  await p.click('#again');
  assert.match(await p.textContent('#pos'), /^Note 1 sur/);
  assert.match(await p.textContent('#cap'), /Main gauche/);
  assert.deepEqual(erreurs, []);
  await ctx.close();
});

test('lecture, pause qui garde la place, reprise sans décompte', { skip: !present && 'leçon absente' }, async () => {
  const { p, ctx, erreurs } = await ouvrir();
  await p.click('[data-src="syn"]');          // son imité : ne dépend pas du décodage mp3
  await p.click('#play');
  assert.equal(await p.textContent('#play'), 'Pause');
  await p.waitForTimeout(3500);               // décompte puis quelques notes
  assert.match(await p.textContent('#theo'), /en attente/);   // l'explication ne bouge pas pendant la lecture
  await p.click('#play');
  assert.match(await p.textContent('#theo'), /Plus de détails/); // elle s'affiche à la pause
  assert.equal(await p.textContent('#play'), 'Jouer');
  assert.ok(await p.isVisible('#play'), 'le bouton Jouer reste visible');
  await p.click('#play');                     // reprise
  assert.equal(await p.textContent('#play'), 'Pause');
  await p.click('#play');
  assert.deepEqual(erreurs, []);
  await ctx.close();
});

test('glisser les notes au doigt, puis passer au médiator et changer de partie', { skip: !present && 'leçon absente' }, async () => {
  const { p, ctx, erreurs } = await ouvrir();
  const b = await p.locator('#hw').boundingBox();
  const y = b.y + b.height / 2;
  await p.mouse.move(b.x + b.width * 0.8, y);
  await p.mouse.down();
  for (let k = 1; k <= 10; k++) await p.mouse.move(b.x + b.width * (0.8 - 0.05 * k), y);
  await p.mouse.up();
  assert.match(await p.textContent('#pos'), /^Note \d+ sur/);
  await p.click('[data-hand="pick"]');
  assert.match(await p.textContent('#legend'), /médiator/);
  const parties = p.locator('#parts button');
  await parties.first().click();
  await p.click('#next');
  assert.match(await p.textContent('#pos'), /^Note 1 sur/);
  assert.ok((await largeur(p)) <= 390, 'pas de débordement');
  // retour : l'état est gardé et le bouton Jouer est là
  await p.reload();
  await p.waitForSelector('#parts button');
  assert.ok(await p.isVisible('#play'));
  assert.equal(await p.getAttribute('[data-hand="pick"]', 'aria-pressed'), 'true');
  assert.deepEqual(erreurs, []);
  await ctx.close();
});

test('choisir la guitare : ses notes, son extrait, et l\'avertissement si elle change à chaque tour', { skip: !present && 'leçon absente' }, async () => {
  const lecon = JSON.parse(await readFile(join(LECON, 'lecon.json'), 'utf8'));
  const partie = lecon.parties.find(x => (x.guitares || []).length > 1);
  if (!partie) return;
  const { p, ctx, erreurs } = await ouvrir(`&partie=${partie.id}`);
  const de = role => partie.guitares.find(g => g.role === role);
  assert.equal(await p.locator('#guitares button').count(), partie.guitares.length + 1);
  assert.equal(await p.textContent('#guitares [aria-pressed=true]'), 'Mi-solo');
  // les notes affichées sont celles de la guitare choisie, sur toute la partie
  await p.click('[data-sec=ALL]');
  for (const [role, g] of [['mi-solo', de('mi-solo')], ['solo', de('solo')]]) {
    await p.click(`#guitares [data-gk=${g.id}]`);
    await p.click('#next');
    assert.match(await p.textContent('#pos'), new RegExp(`sur ${g.notes.length} `), role);
  }
  assert.ok(await p.isVisible('#alerte'));
  assert.match(await p.textContent('#alerte'), /change à chaque tour/);
  // la guitare seule : c'est bien son extrait qui est chargé
  const avant = await p.evaluate(() => document.getElementById('rec').src);
  await p.click('[data-src=seul]');
  await p.waitForFunction(a => document.getElementById('rec').src !== a, avant, { timeout: 5000 });
  await p.click('#guitares [data-gk=toutes]');
  await p.click('#next');
  assert.match(await p.textContent('#pos'), new RegExp(`sur ${partie.notes.length} `));
  assert.ok((await largeur(p)) <= 390, 'pas de débordement');
  // une partie non séparée : pas de choix
  await p.click('#parts button >> nth=0');
  assert.ok(await p.isHidden('#guitares'));
  assert.ok(await p.isVisible('#play'));
  assert.deepEqual(erreurs, []);
  await ctx.close();
});
