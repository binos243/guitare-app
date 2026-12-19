// Théorie musicale : noms des notes, accords, degrés, intervalles, rôle de chaque note,
// phrase « pourquoi ». Un seul code, utilisé par le pipeline (Node) et par l'app (navigateur),
// pour que l'écran Corriger recalcule exactement la même chose.

export const LETTRES = ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
const NAT = [0, 2, 4, 5, 7, 9, 11];
const PAS = { majeur: [0, 2, 4, 5, 7, 9, 11], mineur: [0, 2, 3, 5, 7, 8, 10] };
// Orthographe de la tonique (tonalités usuelles)
const TONIQUE = {
  majeur: ['Do', 'Réb', 'Ré', 'Mib', 'Mi', 'Fa', 'Fa#', 'Sol', 'Lab', 'La', 'Sib', 'Si'],
  mineur: ['Do', 'Do#', 'Ré', 'Mib', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'Sib', 'Si'],
};
const ROMAINS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const NOMBRES = ['unisson', 'seconde', 'tierce', 'quarte', 'quinte', 'sixte', 'septième', 'octave'];
export const TYPES = { maj: [0, 4, 7], min: [0, 3, 7], '7': [0, 4, 7, 10] };
const ROLES = { 0: 'fondamentale', 3: 'tierce', 4: 'tierce', 7: 'quinte', 10: 'septième' };

const mod = (a, n) => ((a % n) + n) % n;
const alt = a => (a > 0 ? '#'.repeat(a) : 'b'.repeat(-a));
const lettreDe = nom => LETTRES.findIndex(l => nom.startsWith(l) && !(l === 'Si' && nom.startsWith('Sol')));

// --- Tonalité et orthographe ---------------------------------------------------------
export function gamme(cle) {
  const t = TONIQUE[cle.mode][cle.tonique];
  const L0 = lettreDe(t);
  return PAS[cle.mode].map((s, k) => {
    const L = (L0 + k) % 7, pc = mod(cle.tonique + s, 12);
    const a = mod(pc - NAT[L] + 6, 12) - 6;
    return { lettre: L, alt: a, pc, nom: LETTRES[L] + alt(a) };
  });
}

// Notes hors gamme, par écart (demi-tons) avec la tonique : [degré 0-6, altération]
// majeur : b2, b3, #4, b6, b7 ; mineur : b2, 3 haussée, #4, 6 haussée, sensible.
const HORS = {
  majeur: { 1: [1, -1], 3: [2, -1], 6: [3, 1], 8: [5, -1], 10: [6, -1] },
  mineur: { 1: [1, -1], 4: [2, 1], 6: [3, 1], 9: [5, 1], 11: [6, 1] },
};

export function epeler(pc, cle) {
  pc = mod(pc, 12);
  const g = gamme(cle);
  const d = g.find(n => n.pc === pc);
  if (d) return d;
  const [k] = HORS[cle.mode][mod(pc - cle.tonique, 12)];
  const L = g[k].lettre, a = mod(pc - NAT[L] + 6, 12) - 6;
  return { lettre: L, alt: a, pc, nom: LETTRES[L] + alt(a) };
}

export const nomNote = (midi, cle) => epeler(mod(midi, 12), cle).nom;
export const nomTonalite = cle => `${TONIQUE[cle.mode][cle.tonique]} ${cle.mode}`;

// Position diatonique absolue (pour compter les intervalles par lettres)
function marche(midi, cle) {
  const e = epeler(mod(midi, 12), cle);
  const oct = Math.round((midi - NAT[e.lettre] - e.alt) / 12);
  return 7 * oct + e.lettre;
}

// --- Intervalles ---------------------------------------------------------------------
function qualite(num, demi) {
  const juste = { 1: 0, 4: 5, 5: 7, 8: 12 }, maj = { 2: 2, 3: 4, 6: 9, 7: 11 };
  if (num in juste) return { '-1': 'diminuée', 0: 'juste', 1: 'augmentée' }[demi - juste[num]] || '';
  return { '-2': 'diminuée', '-1': 'mineure', 0: 'majeure', 1: 'augmentée' }[demi - maj[num]] || '';
}

export function intervalle(p1, p2, cle) {
  const demi = Math.abs(p2 - p1);
  const sensI = p2 > p1 ? 'montante' : p2 < p1 ? 'descendante' : '';
  if (demi === 0) return { nom: 'même note', demi_tons: 0, sens: '' };
  const num = Math.abs(marche(p2, cle) - marche(p1, cle)) + 1;
  let oct = Math.floor((num - 1) / 7), n = num - 7 * oct, d = demi - 12 * oct;
  if (n === 1 && oct > 0) { n = 8; d += 12; oct--; }
  const q = qualite(n, d);
  let nom;
  if (n === 1) nom = 'unisson ' + q.replace('ée', 'é');
  else if (n === 8 && q === 'juste') { nom = oct ? `${oct + 1} octaves` : 'octave'; oct = 0; }
  else if (n === 8) nom = 'octave ' + q;
  else if (q === 'juste') nom = NOMBRES[n - 1] + ' juste';
  else nom = (NOMBRES[n - 1] + ' ' + q).trim();
  if (oct) nom += oct === 1 ? ' plus une octave' : ` plus ${oct} octaves`;
  return { nom, demi_tons: demi, sens: sensI };
}

// --- Accords et degrés ---------------------------------------------------------------
export function nomAccord(fond, type, cle) {
  const r = epeler(fond, cle).nom;
  return type === 'min' ? `${r} mineur` : type === '7' ? `${r}7` : r;
}

export function degre(fond, type, cle) {
  const t = gamme(cle)[0];
  const e = epeler(fond, cle);
  const k = mod(e.lettre - t.lettre, 7);
  const attendu = mod(cle.tonique + PAS[cle.mode][k], 12);
  const a = mod(fond - attendu + 6, 12) - 6;
  return (a < 0 ? 'b' : a > 0 ? '#' : '') + ROMAINS[k] + (type === '7' ? '7' : '');
}

export function roleDansAccord(midi, fond, type) {
  const d = mod(midi - fond, 12);
  return TYPES[type].includes(d) ? ROLES[d] : null;
}

// --- Place dans le temps -------------------------------------------------------------
export function place(i, cases) {
  const mesures = Math.max(1, Math.round(cases / 16));
  const bar = Math.floor(i / 16) + 1, t = Math.floor((i % 16) / 4) + 1, s = i % 4, nx = t === 4 ? 1 : t + 1;
  let texte;
  if (s === 3 && t === 4) texte = 'juste avant la mesure ' + ((bar % mesures) + 1);
  else texte = ['sur le temps ' + t, 'juste après le temps ' + t, 'pile entre le temps ' + t + ' et le ' + nx, 'juste avant le temps ' + nx][s] + ', mesure ' + bar;
  return { texte, type: ['sur le temps', 'juste après', 'entre les deux', 'juste avant'][s] };
}

// --- Annotation d'une partie ---------------------------------------------------------
function accordA(partie, i) {
  return partie.accords.find(a => i >= a.de && i < a.a) || null;
}

function voisin(attaque, p) {
  if (!attaque) return null;
  return attaque.sons.map(s => s.hauteur).sort((a, b) => Math.abs(a - p) - Math.abs(b - p))[0];
}

function estNoteAccord(p, acc) {
  return acc && roleDansAccord(p, acc.fondamentale, acc.type) !== null;
}

function pourquoiRole(son, acc, cle, plusieurs) {
  const f = [];
  const r = son.role;
  if (r === 'fondamentale') f.push(`C'est la note qui donne son nom à l'accord ${acc.nom} : elle l'affirme.`);
  else if (r === 'tierce') {
    const d = mod(son.hauteur - acc.fondamentale, 12);
    f.push(`C'est la tierce : elle dit si l'accord est majeur (4 demi-tons au-dessus de la fondamentale) ou mineur (3 demi-tons). Ici ${d} demi-tons au-dessus de ${epeler(acc.fondamentale, cle).nom} : l'accord est ${d === 4 ? 'majeur' : 'mineur'}.`);
  } else if (r === 'quinte') f.push('C\'est la quinte : solide, neutre, elle remplit l\'accord sans changer sa couleur.');
  else if (r === 'septième') {
    f.push(acc.degre === 'V7'
      ? 'C\'est la septième de l\'accord V7 : elle crée une tension qui appelle le retour à l\'accord I.'
      : 'C\'est la septième : elle crée une tension qui appelle l\'accord situé une quarte au-dessus.');
  } else if (r === 'note de passage') f.push(`Elle n'est pas dans l'accord : elle relie ${son.de} à ${son.vers} en avançant d'un ton ou d'un demi-ton.`);
  else if (r === 'broderie') f.push(`Elle n'est pas dans l'accord : elle quitte ${son.de} d'un pas puis y revient, pour orner.`);
  else if (acc) f.push(`Elle n'est pas dans l'accord ${acc.nom} : c'est une ${son.par_rapport} au-dessus de la fondamentale, ajoutée pour colorer.`);
  const t = f.join(' ');
  return plusieurs && t ? `${son.nom} : ${t}` : t;
}

function pourquoiEnsemble(ensemble, pl) {
  const f = [];
  if (ensemble && /^sixte/.test(ensemble.nom)) {
    f.push(ensemble.cordes_sautees === 1
      ? 'Les deux notes forment une sixte : une tierce retournée, le son « rumba » des deux notes séparées par une corde.'
      : 'Les deux notes forment une sixte : une tierce retournée.');
  } else if (ensemble && /^tierce/.test(ensemble.nom)) f.push('Les deux notes forment une tierce : elles chantent ensemble.');
  else if (ensemble && /octave/.test(ensemble.nom) && !/plus/.test(ensemble.nom)) f.push('Les deux notes sont la même note à l\'octave : le son est renforcé.');
  if (pl.type !== 'sur le temps') f.push('Placée entre les temps, elle laisse les temps à la batterie et à la voix, et crée le balancement.');
  return f.join(' ');
}

export function annoterPartie(partie, cle) {
  for (const a of partie.accords) {
    a.nom = nomAccord(a.fondamentale, a.type, cle);
    a.degre = degre(a.fondamentale, a.type, cle);
  }
  const N = partie.notes, boucle = partie.type === 'boucle';
  N.forEach((at, k) => {
    const prec = k > 0 ? N[k - 1] : boucle ? N[N.length - 1] : null;
    const suiv = k < N.length - 1 ? N[k + 1] : boucle ? N[0] : null;
    const acc = accordA(partie, at.grille);
    const pl = place(at.grille, partie.cases);
    const sons = [...at.sons].sort((x, y) => x.hauteur - y.hauteur);
    let ensemble = null;
    if (sons.length >= 2) {
      const lo = sons[0], hi = sons[sons.length - 1];
      ensemble = { ...intervalle(lo.hauteur, hi.hauteur, cle), cordes_sautees: Math.abs(lo.corde - hi.corde) - 1 };
      delete ensemble.sens;
    }
    for (const s of at.sons) {
      s.nom = nomNote(s.hauteur, cle);
      const p = voisin(prec, s.hauteur), n = voisin(suiv, s.hauteur);
      s.intervalle_prec = p === null || p === undefined ? null : intervalle(p, s.hauteur, cle);
      let role = acc ? roleDansAccord(s.hauteur, acc.fondamentale, acc.type) : null;
      delete s.de; delete s.vers; delete s.par_rapport;
      if (!role && acc) {
        const accP = prec ? accordA(partie, prec.grille) : null, accS = suiv ? accordA(partie, suiv.grille) : null;
        const pas = (a, b) => a != null && b != null && Math.abs(a - b) >= 1 && Math.abs(a - b) <= 2;
        if (pas(p, s.hauteur) && pas(s.hauteur, n) && (p - s.hauteur) * (s.hauteur - n) > 0 && estNoteAccord(p, accP) && estNoteAccord(n, accS)) {
          role = 'note de passage'; s.de = nomNote(p, cle); s.vers = nomNote(n, cle);
        } else if (pas(p, s.hauteur) && p === n) {
          role = 'broderie'; s.de = nomNote(p, cle);
        } else {
          role = 'note ajoutée';
          const iv = intervalle(acc.fondamentale + 60, acc.fondamentale + 60 + mod(s.hauteur - acc.fondamentale, 12), cle);
          s.par_rapport = iv.nom;
        }
      }
      s.role = role || 'sans accord';
    }
    at.theorie = {
      accord: acc ? acc.nom : null,
      degre: acc ? acc.degre : null,
      temps: pl.texte,
      place: pl.type,
      ensemble,
      pourquoi: [...at.sons.map(s => pourquoiRole(s, acc, cle, at.sons.length > 1)), pourquoiEnsemble(ensemble, pl)].filter(Boolean).join(' '),
    };
  });
  return partie;
}

export function annoterLecon(lecon) {
  const cle = lecon.tonalite;
  cle.nom = nomTonalite(cle);
  cle.gamme = gamme(cle).map(n => n.nom);
  for (const p of lecon.parties) annoterPartie(p, cle);
  return lecon;
}
