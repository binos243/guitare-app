// Sons de la page « Apprendre » : guitare imitée (Karplus-Strong), accompagnement simple,
// et une boucle qui tourne sur le disque ou sur l'accompagnement, avec un appel à chaque case.
let ctx = null;
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* vieux Safari */ }

export function contexte() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state !== 'running') ctx.resume();
  return ctx;
}

const cordes = {};
function corde(midi) {
  if (cordes[midi]) return cordes[midi];
  const sr = ctx.sampleRate, len = Math.floor(sr * 1.6), N = Math.round(sr / (440 * 2 ** ((midi - 69) / 12)));
  const d = new Float32Array(len), r = new Float32Array(N);
  for (let k = 0; k < N; k++) r[k] = Math.random() * 2 - 1;
  for (let k = 0; k < len; k++) { const a = k % N, b = (k + 1) % N; d[k] = r[a]; r[a] = 0.996 * 0.5 * (r[a] + r[b]); }
  for (let k = 0; k < len; k++) d[k] *= Math.min(1, k / 40);
  const B = ctx.createBuffer(1, len, sr);
  B.copyToChannel(d, 0);
  return (cordes[midi] = B);
}

function brancher(source, t, volume, duree, sortie) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(volume, t);
  if (duree) g.gain.setTargetAtTime(0, t + duree, 0.05);
  source.connect(g).connect(sortie || ctx.destination);
  source.start(t);
  if (duree) source.stop(t + duree + 0.4);
}

export function pincer(midi, t = 0, volume = 0.5, duree = 0, sortie = null) {
  contexte();
  const s = ctx.createBufferSource();
  s.buffer = corde(midi);
  brancher(s, t || ctx.currentTime + 0.01, volume, duree, sortie);
}

const TYPES = { maj: [0, 4, 7], min: [0, 3, 7], '7': [0, 4, 7, 10] };
const grave = (pc, bas) => bas + (((pc - bas) % 12) + 12) % 12;

// Accord gratté : basse puis trois notes au milieu.
export function gratter(acc, t = 0, volume = 0.3, duree = 0, sortie = null, avecBasse = true) {
  contexte();
  t = t || ctx.currentTime + 0.01;
  if (avecBasse) pincer(grave(acc.fondamentale, 40), t, volume * 1.2, duree, sortie);
  TYPES[acc.type].map(d => grave(acc.fondamentale + d, 52)).sort((a, b) => a - b).forEach((h, k) => pincer(h, t + 0.012 * (k + 1), volume, duree, sortie));
}

export function clic(t, haut) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = haut ? 1600 : 1100;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.35, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.07);
}

let bruit = null;
function charley(t, volume, sortie) {
  if (!bruit) {
    bruit = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.05), ctx.sampleRate);
    const d = bruit.getChannelData(0);
    for (let k = 0; k < d.length; k++) d[k] = (Math.random() * 2 - 1) * (1 - k / d.length) ** 3;
  }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
  s.buffer = bruit; f.type = 'highpass'; f.frequency.value = 6500;
  s.connect(f); brancher(f2s(s, f), t, volume, 0, sortie);
}
// le filtre se branche comme une source : on démarre le bruit en amont
function f2s(source, filtre) { return { connect: x => filtre.connect(x), start: t => source.start(t), stop: t => source.stop(t) }; }
function caisse(t, volume, sortie) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.09);
  g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  o.connect(g).connect(sortie); o.start(t); o.stop(t + 0.18);
}

export async function decoder(blob) {
  contexte();
  return ctx.decodeAudioData(await blob.arrayBuffer());
}

// Une boucle : `tampon` = extrait décodé (sinon accompagnement imité), `debut` et `duree` en secondes.
// surCase(case, tour) : pour l'affichage, au bon moment. jouerCase(case, t, sortie) : pour ajouter des sons.
export class Boucle {
  constructor({ partie, tampon = null, debut = 0, vitesse = 1, surCase = null, jouerCase = null, volume = 1 }) {
    Object.assign(this, { partie, tampon, debut, surCase, jouerCase });
    this.cases = partie.cases;
    this.pas = partie.duree_cycle / partie.cases / (tampon ? 1 : vitesse);
    this.volume = volume;
    this.active = false;
  }

  jouer() {
    contexte();
    this.active = true;
    this.sortie = ctx.createGain();
    this.sortie.gain.value = this.volume;
    this.sortie.connect(ctx.destination);
    this.t0 = ctx.currentTime + 0.12;
    this.n = 0;
    this.file = [];
    if (this.tampon) {
      const s = this.source = ctx.createBufferSource();
      s.buffer = this.tampon; s.loop = true;
      s.loopStart = this.debut; s.loopEnd = Math.min(this.tampon.duration, this.debut + this.partie.duree_cycle);
      s.connect(this.sortie);
      s.start(this.t0, this.debut);
    }
    this.minuteur = setInterval(() => this._prevoir(), 25);
    this._prevoir();
    const suivre = () => {
      if (!this.active) return;
      while (this.file.length && this.file[0][0] <= ctx.currentTime) {
        const [, c, tour] = this.file.shift();
        if (this.surCase && !this.file.some(x => x[0] <= ctx.currentTime)) this.surCase(c, tour);
      }
      this.image = requestAnimationFrame(suivre);
    };
    suivre();
    return this;
  }

  _prevoir() {
    while (this.t0 + this.n * this.pas < ctx.currentTime + 0.18) {
      const t = this.t0 + this.n * this.pas, c = this.n % this.cases, tour = Math.floor(this.n / this.cases);
      if (!this.tampon) this._accompagner(c, t);
      if (this.jouerCase) this.jouerCase(c, t, this.sortie);
      this.file.push([t, c, tour]);
      this.n++;
    }
  }

  // Accompagnement simple : basse sur les temps 1 et 3, accords entre les temps, charleston, grosse caisse.
  _accompagner(c, t) {
    const acc = this.partie.accords.find(a => c >= a.de && c < a.a);
    const s = c % 16;
    if (acc) {
      if (s === 0 || c === acc.de) pincer(grave(acc.fondamentale, 40), t, 0.6, this.pas * 6, this.sortie);
      else if (s === 8) pincer(grave(acc.fondamentale + 7, 40), t, 0.5, this.pas * 5, this.sortie);
      if (s % 4 === 2) gratter(acc, t, 0.13, this.pas * 1.6, this.sortie, false);
    }
    if (s % 4 === 0) caisse(t, 0.5, this.sortie);
    if (s % 2 === 0) charley(t, s % 4 === 2 ? 0.22 : 0.1, this.sortie);
  }

  regler(volume) { this.volume = volume; if (this.sortie) this.sortie.gain.value = volume; }

  arreter() {
    if (!this.active) return;
    this.active = false;
    clearInterval(this.minuteur);
    cancelAnimationFrame(this.image);
    try { if (this.source) this.source.stop(); } catch { /* déjà arrêtée */ }
    this.sortie.disconnect();
  }
}

// Plusieurs pistes de la même partie, jouées ensemble et en boucle, chacune avec son volume.
// pistes : [{id, tampon}] ; volumes : {id: 0 à 1}
export class Melangeur {
  constructor({ pistes, debut = 0, duree, surTemps = null }) {
    Object.assign(this, { pistes, debut, duree, surTemps });
    this.gains = {}; this.active = false;
  }

  jouer(volumes) {
    contexte();
    this.active = true;
    this.t0 = ctx.currentTime + 0.12;
    this.sources = this.pistes.map(({ id, tampon }) => {
      const s = ctx.createBufferSource(), g = this.gains[id] = ctx.createGain();
      g.gain.value = volumes[id] ?? 1;
      s.buffer = tampon; s.loop = true;
      s.loopStart = this.debut; s.loopEnd = Math.min(tampon.duration, this.debut + this.duree);
      s.connect(g).connect(ctx.destination);
      s.start(this.t0, this.debut);
      return s;
    });
    const suivre = () => {
      if (!this.active) return;
      if (this.surTemps && ctx.currentTime >= this.t0) this.surTemps((ctx.currentTime - this.t0) % this.duree / this.duree);
      this.image = requestAnimationFrame(suivre);
    };
    suivre();
    return this;
  }

  regler(volumes) { for (const [id, g] of Object.entries(this.gains)) g.gain.setTargetAtTime(volumes[id] ?? 1, ctx.currentTime, 0.02); }

  arreter() {
    if (!this.active) return;
    this.active = false;
    cancelAnimationFrame(this.image);
    for (const s of this.sources) try { s.stop(); } catch { /* déjà arrêtée */ }
    for (const g of Object.values(this.gains)) g.disconnect();
  }
}

// Un morceau d'extrait, une seule fois : de `debut`, pendant `duree` secondes ; une ou plusieurs pistes ensemble.
// Renvoie de quoi l'arrêter.
export function jouerMorceau(tampons, debut, duree, volume = 0.9) {
  contexte();
  const t = ctx.currentTime + 0.05;
  const sources = [].concat(tampons).map(tampon => {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = tampon;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume, t + 0.01);
    g.gain.setValueAtTime(volume, t + duree); g.gain.linearRampToValueAtTime(0, t + duree + 0.06);
    s.connect(g).connect(ctx.destination);
    s.start(t, Math.max(0, debut), duree + 0.1);
    return s;
  });
  return () => { for (const s of sources) try { s.stop(); } catch { /* finie */ } };
}

// Plusieurs extraits additionnés en un seul (la chanson sans une guitare qu'on a renommée).
export function additionner(tampons) {
  contexte();
  const n = Math.min(...tampons.map(t => t.length)), out = ctx.createBuffer(2, n, tampons[0].sampleRate);
  for (let v = 0; v < 2; v++) {
    const d = out.getChannelData(v);
    for (const t of tampons) { const x = t.getChannelData(Math.min(v, t.numberOfChannels - 1)); for (let k = 0; k < n; k++) d[k] += x[k]; }
    for (let k = 0; k < n; k++) d[k] = Math.max(-1, Math.min(1, d[k]));
  }
  return out;
}
