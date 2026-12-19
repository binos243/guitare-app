// Tests de la théorie : node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gamme, epeler, intervalle, nomAccord, degre, nomTonalite, place } from '../js/theorie.js';

const LA = { tonique: 9, mode: 'majeur' }, FA = { tonique: 5, mode: 'majeur' }, RE_MIN = { tonique: 2, mode: 'mineur' };
const MI_B = { tonique: 3, mode: 'majeur' }, DO = { tonique: 0, mode: 'majeur' };

test('gammes', () => {
  assert.deepEqual(gamme(LA).map(n => n.nom), ['La', 'Si', 'Do#', 'Ré', 'Mi', 'Fa#', 'Sol#']);
  assert.deepEqual(gamme(FA).map(n => n.nom), ['Fa', 'Sol', 'La', 'Sib', 'Do', 'Ré', 'Mi']);
  assert.deepEqual(gamme(MI_B).map(n => n.nom), ['Mib', 'Fa', 'Sol', 'Lab', 'Sib', 'Do', 'Ré']);
  assert.deepEqual(gamme(RE_MIN).map(n => n.nom), ['Ré', 'Mi', 'Fa', 'Sol', 'La', 'Sib', 'Do']);
  assert.equal(nomTonalite(LA), 'La majeur');
});

test('notes hors gamme', () => {
  assert.equal(epeler(7, LA).nom, 'Sol');    // b7 de La
  assert.equal(epeler(0, LA).nom, 'Do');
  assert.equal(epeler(3, LA).nom, 'Ré#');
  assert.equal(epeler(10, DO).nom, 'Sib');
  assert.equal(epeler(1, RE_MIN).nom, 'Do#');  // sensible de Ré mineur
  assert.equal(epeler(6, DO).nom, 'Fa#');
});

test('intervalles', () => {
  assert.equal(intervalle(57, 61, LA).nom, 'tierce majeure');      // La -> Do#
  assert.equal(intervalle(59, 62, LA).nom, 'tierce mineure');      // Si -> Ré
  assert.equal(intervalle(57, 66, LA).nom, 'sixte majeure');       // La -> Fa#
  assert.equal(intervalle(57, 69, LA).nom, 'octave');
  assert.equal(intervalle(57, 64, LA).nom, 'quinte juste');
  assert.equal(intervalle(64, 57, LA).sens, 'descendante');
  assert.equal(intervalle(57, 73, LA).nom, 'tierce majeure plus une octave');
  assert.equal(intervalle(45, 64, LA).nom, 'quinte juste plus une octave');
  assert.equal(intervalle(45, 69, LA).nom, '2 octaves');
  assert.equal(intervalle(59, 60, LA).nom, 'seconde mineure');     // Si -> Do (b3)
  assert.equal(intervalle(60, 61, LA).nom, 'unisson augmenté');    // Do -> Do#
  assert.equal(intervalle(52, 62, LA).nom, 'septième mineure');    // Mi -> Ré
});

test('accords et degrés', () => {
  assert.equal(nomAccord(9, 'maj', LA), 'La');
  assert.equal(nomAccord(11, 'min', LA), 'Si mineur');
  assert.equal(nomAccord(4, '7', LA), 'Mi7');
  assert.equal(degre(9, 'maj', LA), 'I');
  assert.equal(degre(11, 'min', LA), 'II');
  assert.equal(degre(2, 'maj', LA), 'IV');
  assert.equal(degre(4, '7', LA), 'V7');
  assert.equal(degre(7, 'maj', LA), 'bVII');
  assert.equal(degre(10, 'maj', FA), 'IV');
});

test('place dans le temps', () => {
  assert.equal(place(0, 64).texte, 'sur le temps 1, mesure 1');
  assert.equal(place(1, 64).texte, 'juste après le temps 1, mesure 1');
  assert.equal(place(6, 64).texte, 'pile entre le temps 2 et le 3, mesure 1');
  assert.equal(place(63, 64).texte, 'juste avant la mesure 1');
  assert.equal(place(15, 64).texte, 'juste avant la mesure 2');
});
