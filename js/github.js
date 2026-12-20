// Accès au dépôt privé guitare-donnees par l'API GitHub, avec le jeton collé par Aubin.
// Le jeton reste sur l'appareil (localStorage) ; il n'est jamais écrit dans un dépôt.

const API = 'https://api.github.com';
const CLE = 'guitare.reglages';

export class ErreurGitHub extends Error {
  constructor(statut, texte) {
    super(`GitHub a répondu ${statut}`);
    this.statut = statut;
    this.texte = texte;
  }
}

export function reglages() {
  try { return JSON.parse(localStorage.getItem(CLE)) || null; } catch { return null; }
}
export function enregistrerReglages(r) { localStorage.setItem(CLE, JSON.stringify(r)); }
export function oublierReglages() { localStorage.removeItem(CLE); }

// texte -> base64 (UTF-8)
export function base64Texte(texte) {
  const octets = new TextEncoder().encode(texte);
  let s = '';
  for (let i = 0; i < octets.length; i += 0x8000) s += String.fromCharCode(...octets.subarray(i, i + 0x8000));
  return btoa(s);
}

// fichier (Blob) -> base64
export function base64Fichier(blob) {
  return new Promise((ok, ko) => {
    const lecteur = new FileReader();
    lecteur.onload = () => ok(String(lecteur.result).split(',')[1]);
    lecteur.onerror = () => ko(lecteur.error);
    lecteur.readAsDataURL(blob);
  });
}

export class Depot {
  constructor({ jeton, proprietaire, depot }) {
    this.jeton = jeton;
    this.proprietaire = proprietaire;
    this.depot = depot;
  }

  get racine() { return `/repos/${this.proprietaire}/${this.depot}`; }

  async req(chemin, { methode = 'GET', corps, accept = 'application/vnd.github+json', reponse = 'json' } = {}) {
    const r = await fetch(API + chemin, {
      method: methode,
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${this.jeton}`,
        Accept: accept,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(corps ? { 'Content-Type': 'application/json' } : {}),
      },
      body: corps ? JSON.stringify(corps) : undefined,
    });
    if (!r.ok) throw new ErreurGitHub(r.status, await r.text().catch(() => ''));
    if (r.status === 204 || reponse === 'rien') return null;
    if (reponse === 'blob') return r.blob();
    if (reponse === 'texte') return r.text();
    return r.json();
  }

  utilisateur() { return this.req('/user'); }
  infos() { return this.req(this.racine); }

  // Lecture d'un fichier jusqu'à 100 Mo (au-delà de 1 Mo, seul le format « brut » est permis).
  lireTexte(chemin) { return this.req(`${this.racine}/contents/${chemin}`, { accept: 'application/vnd.github.raw+json', reponse: 'texte' }); }
  async lireJSON(chemin) { return JSON.parse(await this.lireTexte(chemin)); }
  lireFichier(chemin) { return this.req(`${this.racine}/contents/${chemin}`, { accept: 'application/vnd.github.raw+json', reponse: 'blob' }); }

  // Liste d'un dossier : [{name, type, path}, ...] ; dossier absent -> []
  async lister(chemin) {
    try {
      return await this.req(`${this.racine}/contents/${chemin}`);
    } catch (e) {
      if (e.statut === 404) return [];
      throw e;
    }
  }

  async sha(chemin) {
    try {
      const d = await this.req(`${this.racine}/contents/${chemin}`, { accept: 'application/vnd.github.object+json' });
      return d.sha;
    } catch (e) {
      if (e.statut === 404) return null;
      throw e;
    }
  }

  async ecrireJSON(chemin, donnees, message) {
    const sha = await this.sha(chemin);
    return this.req(`${this.racine}/contents/${chemin}`, {
      methode: 'PUT',
      corps: { message, content: base64Texte(JSON.stringify(donnees, null, 1) + '\n'), ...(sha ? { sha } : {}) },
    });
  }

  // Envoi d'un gros fichier (mp3) par les objets Git : jusqu'à 100 Mo par fichier.
  async envoyerFichier(chemin, blob, message, branche = 'main') {
    const contenu = await base64Fichier(blob);
    const b = await this.req(`${this.racine}/git/blobs`, { methode: 'POST', corps: { content: contenu, encoding: 'base64' } });
    const ref = await this.req(`${this.racine}/git/ref/heads/${branche}`);
    const commit = await this.req(`${this.racine}/git/commits/${ref.object.sha}`);
    const arbre = await this.req(`${this.racine}/git/trees`, {
      methode: 'POST',
      corps: { base_tree: commit.tree.sha, tree: [{ path: chemin, mode: '100644', type: 'blob', sha: b.sha }] },
    });
    const nouveau = await this.req(`${this.racine}/git/commits`, {
      methode: 'POST', corps: { message, tree: arbre.sha, parents: [ref.object.sha] },
    });
    await this.req(`${this.racine}/git/refs/heads/${branche}`, { methode: 'PATCH', corps: { sha: nouveau.sha } });
    return nouveau.sha;
  }

  workflow(nom = 'analyse.yml') { return this.req(`${this.racine}/actions/workflows/${nom}`); }

  lancer(entrees, nom = 'analyse.yml', branche = 'main') {
    return this.req(`${this.racine}/actions/workflows/${nom}/dispatches`, {
      methode: 'POST', corps: { ref: branche, inputs: entrees }, reponse: 'rien',
    });
  }

  // Vérifie le droit de lancer une analyse SANS en lancer une : on vise une branche qui
  // n'existe pas. Droit refusé -> 403 ; droit accordé -> 422 (branche introuvable).
  async peutLancer(nom = 'analyse.yml') {
    try {
      await this.lancer({}, nom, 'verification-du-jeton-sans-branche');
      return true;
    } catch (e) {
      if (e.statut === 422) return true;
      if (e.statut === 403 || e.statut === 404) return false;
      throw e;
    }
  }
}
