// La progression, gardée dans le dépôt privé (la même sur l'iPhone et le Mac), avec une copie sur
// l'appareil pour l'affichage immédiat. Format : voir FORMAT-LECON.md du dépôt guitare-donnees.
const CLE = 'guitare.progression';
const locale = () => { try { return JSON.parse(localStorage.getItem(CLE)) || { format: 1, lecons: {} }; } catch { return { format: 1, lecons: {} }; } };
const garder = p => { try { localStorage.setItem(CLE, JSON.stringify(p)); } catch { /* mémoire pleine */ } };

export function fusion(a, b) {
  const out = { format: 1, ...a, lecons: { ...(a.lecons || {}) } };
  for (const [id, l] of Object.entries(b.lecons || {})) {
    const x = out.lecons[id] || {};
    const etapes = { ...(x.etapes || {}) }, figures = { ...(x.figures || {}) };
    for (const [p, e] of Object.entries(l.etapes || {})) etapes[p] = { ...(etapes[p] || {}), ...e };
    for (const [p, f] of Object.entries(l.figures || {})) if (!figures[p] || (f.date || '') >= (figures[p].date || '')) figures[p] = f;
    out.lecons[id] = { ...x, ...l, etapes, figures };
  }
  // les niveaux d'oreille réussis : { exercice: { niveau: date } }
  if (a.oreille || b.oreille) {
    out.oreille = { ...(a.oreille || {}) };
    for (const [exo, n] of Object.entries(b.oreille || {})) out.oreille[exo] = { ...(out.oreille[exo] || {}), ...n };
  }
  return out;
}

export async function lire(d) {
  let p = locale();
  try { p = fusion(await d.lireJSON('progression.json'), p); garder(p); } catch { /* hors ligne : copie locale */ }
  return p;
}

let file = Promise.resolve();
// morceau : { etapes: {partie: {etape: date}}, figures: {partie: {...}} } pour une leçon
export const noter = (d, id, morceau) => enregistrer(d, { lecons: { [id]: morceau } });
// un niveau d'oreille réussi
export const noterOreille = (d, exercice, niveau) => enregistrer(d, { oreille: { [exercice]: { [niveau]: new Date().toISOString().slice(0, 10) } } });

function enregistrer(d, morceau) {
  garder(fusion(locale(), morceau));
  file = file.then(async () => {
    for (let essai = 0; essai < 3; essai++) {
      try {
        let distant = { format: 1, lecons: {} };
        try { distant = await d.lireJSON('progression.json'); } catch (e) { if (e.statut !== 404) throw e; }
        await d.ecrireJSON('progression.json', fusion(distant, locale()), 'Progression');
        return true;
      } catch (e) { if (e.statut !== 409 && e.statut !== 422) return false; }
    }
    return false;
  });
  return file;
}
