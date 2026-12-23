// Pour les tests : l'app servie en local, et un faux GitHub en mémoire qui garde ce qu'on y écrit.
import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
export const { chromium, devices } = require('playwright');
const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const DONNEES = process.env.DONNEES || join(RACINE, '..', 'guitare-donnees');
export const present = existsSync(join(DONNEES, 'lecons', '01-epave', 'lecon.json'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json' };

export async function servir() {
  const serveur = createServer(async (req, res) => {
    const chemin = join(RACINE, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    try { const corps = await readFile(chemin); res.writeHead(200, { 'Content-Type': TYPES[extname(chemin)] || 'application/octet-stream' }); res.end(corps); } catch { res.writeHead(404); res.end(); }
  });
  await new Promise(ok => serveur.listen(0, ok));
  return { adresse: `http://localhost:${serveur.address().port}/`, fermer: () => serveur.close() };
}

// Le dépôt privé en mémoire : { chemin: Buffer }
export async function depotReel() {
  const f = {};
  for (const p of ['programme/programme-mi-solo-20-lecons.json', 'progression.json']) f[p] = await readFile(join(DONNEES, p));
  const base = join(DONNEES, 'lecons', '01-epave');
  for (const p of ['lecon.json', 'statut.json']) f[`lecons/01-epave/${p}`] = await readFile(join(base, p));
  for (const p of await readdir(join(base, 'clips'))) f[`lecons/01-epave/clips/${p}`] = await readFile(join(base, 'clips', p));
  f['sources/01-epave.mp3'] = Buffer.from('mp3');
  return f;
}

export async function ouvrir(navigateur, url, fichiers, { runs = [], refuser = {} } = {}) {
  const ctx = await navigateur.newContext({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, defaultBrowserType: undefined });
  await ctx.addInitScript(() => localStorage.setItem('guitare.reglages', JSON.stringify({ jeton: 'github_pat_faux', proprietaire: 'testeur', depot: 'guitare-donnees' })));
  ctx.setDefaultTimeout(8000);
  const p = await ctx.newPage(), erreurs = [], lancements = [];
  p.on('pageerror', e => erreurs.push(String(e)));
  p.on('console', m => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) erreurs.push(m.text()); });
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const blobs = {}, arbres = {}, commits = {};
  let n = 0;
  await p.route('https://api.github.com/**', async r => {
    const q = r.request(), u = new URL(q.url()), m = q.method(), racine = '/repos/testeur/guitare-donnees';
    const entetes = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
    if (m === 'OPTIONS') return r.fulfill({ status: 204, headers: entetes });
    const json = (s, d) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(d), headers: entetes });
    const c = decodeURIComponent(u.pathname.replace(racine, '')), corps = q.postData() ? JSON.parse(q.postData()) : null;
    for (const [motif, statut] of Object.entries(refuser)) if (`${m} ${c}`.startsWith(motif)) return json(statut, {});
    if (c.startsWith('/contents/')) {
      const chemin = c.slice(10);
      if (m === 'PUT') { fichiers[chemin] = Buffer.from(corps.content, 'base64'); return json(200, {}); }
      if (fichiers[chemin]) return (q.headers().accept || '').includes('object') ? json(200, { sha: 'sha-' + chemin }) : r.fulfill({ status: 200, body: fichiers[chemin], headers: entetes });
      const enfants = new Map();
      for (const f of Object.keys(fichiers)) if (f.startsWith(chemin + '/')) { const reste = f.slice(chemin.length + 1).split('/'); enfants.set(reste[0], reste.length > 1 ? 'dir' : 'file'); }
      return enfants.size ? json(200, [...enfants].map(([name, type]) => ({ name, type }))) : json(404, {});
    }
    if (c === '/git/blobs') { const sha = 'b' + ++n; blobs[sha] = Buffer.from(corps.content, 'base64'); return json(201, { sha }); }
    if (c === '/git/ref/heads/main') return json(200, { object: { sha: 'c0' } });
    if (c.startsWith('/git/commits/')) return json(200, { tree: { sha: 't0' } });
    if (c === '/git/commits') { const sha = 'c' + ++n; commits[sha] = corps.tree; return json(201, { sha }); }
    if (c === '/git/trees' && m === 'POST') { const sha = 't' + ++n; arbres[sha] = corps.tree; return json(201, { sha }); }
    if (c.startsWith('/git/trees/main')) return json(200, { tree: Object.keys(fichiers).map(path => ({ path, type: 'blob' })) });
    if (c === '/git/refs/heads/main') { for (const x of arbres[commits[corps.sha]]) if (x.sha === null) delete fichiers[x.path]; else fichiers[x.path] = x.content !== undefined ? Buffer.from(x.content) : blobs[x.sha]; return json(200, {}); }
    if (c.endsWith('/runs')) return json(200, { workflow_runs: runs });
    if (c.endsWith('/dispatches')) { lancements.push(corps); return r.fulfill({ status: 204, headers: entetes }); }
    return json(404, {});
  });
  await p.goto(url);
  return { p, ctx, erreurs, lancements };
}
export const largeur = p => p.evaluate(() => document.scrollingElement.scrollWidth);
