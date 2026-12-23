// Test de la page d'accueil dans un navigateur sans écran, largeur iPhone (390 px),
// avec un faux GitHub : node --test tests/accueil.test.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const PROGRAMME = process.env.PROGRAMME || join(RACINE, '..', 'guitare-donnees', 'programme', 'programme-mi-solo-20-lecons.json');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json' };

let serveur, adresse, navigateur;

before(async () => {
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
  navigateur = await chromium.launch();
});

after(async () => { await navigateur.close(); serveur.close(); });

async function page({ dispatch = 422 } = {}) {
  const ctx = await navigateur.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  const erreurs = [];
  p.on('pageerror', e => erreurs.push(String(e)));
  p.on('console', m => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) erreurs.push(m.text()); });
  const programme = await readFile(PROGRAMME, 'utf8');
  const ecritures = [];
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await p.route('https://api.github.com/**', async r => {
    const u = new URL(r.request().url()), m = r.request().method();
    const json = (s, d) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(d), headers: { 'Access-Control-Allow-Origin': '*' } });
    if (u.pathname === '/user') return json(200, { login: 'testeur' });
    if (u.pathname === '/repos/testeur/guitare-donnees') return json(200, { private: true });
    if (u.pathname.endsWith('/contents/programme/programme-mi-solo-20-lecons.json'))
      return r.fulfill({ status: 200, contentType: 'text/plain', body: programme, headers: { 'Access-Control-Allow-Origin': '*' } });
    if (u.pathname.endsWith('/contents/reglages/derniere-connexion.json')) {
      if (m === 'PUT') { ecritures.push(JSON.parse(r.request().postData())); return json(201, {}); }
      return json(404, {});
    }
    if (u.pathname.endsWith('/actions/workflows/analyse.yml')) return json(200, { id: 1 });
    if (u.pathname.endsWith('/actions/workflows/analyse.yml/dispatches')) return json(dispatch, {});
    return json(404, {});
  });
  await p.goto(adresse);
  return { p, ctx, erreurs, ecritures };
}

async function largeurOk(p) {
  const l = await p.evaluate(() => document.scrollingElement.scrollWidth);
  assert.ok(l <= 390, `la page déborde : ${l} px`);
}

test('premier lancement : jeton, vérifications, programme', async () => {
  const { p, ctx, erreurs, ecritures } = await page();
  assert.ok(await p.isVisible('#connexion'));
  assert.ok(await p.isVisible('#btn-verifier'));
  await largeurOk(p);
  await p.fill('#jeton', 'github_pat_faux');
  await p.click('#btn-verifier');
  await p.waitForSelector('#programme:not([hidden])', { timeout: 5000 });
  assert.equal(await p.locator('#lecons li:not(.bloc)').count(), 20);
  assert.ok(await p.isVisible('#btn-ajouter'), 'le bouton Ajouter une chanson se voit');
  assert.equal(await p.locator('.barre a').count(), 4);
  assert.equal(ecritures.length, 1);
  await p.click('#pied summary');
  assert.ok(await p.isVisible('#btn-reglages'));
  await largeurOk(p);
  // au retour, plus besoin du jeton
  await p.reload();
  await p.waitForSelector('#programme:not([hidden])', { timeout: 5000 });
  assert.deepEqual(erreurs, []);
  await ctx.close();
});

test('clé sans le droit Actions : le problème est dit clairement, rien enregistré', async () => {
  const { p, ctx } = await page({ dispatch: 403 });
  await p.fill('#jeton', 'github_pat_faux');
  await p.click('#btn-verifier');
  await p.waitForSelector('#verifs li:nth-child(5) .ko', { timeout: 5000 });
  assert.match(await p.textContent('#verifs li:nth-child(5)'), /recrée la clé/);
  assert.equal(await p.evaluate(() => localStorage.getItem('guitare.reglages')), null);
  assert.ok(await p.isHidden('#programme'));
  await ctx.close();
});
