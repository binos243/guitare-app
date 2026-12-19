// Ajoute la théorie à un lecon.json : node outils/annoter.mjs chemin/lecon.json
import { readFileSync, writeFileSync } from 'node:fs';
import { annoterLecon } from '../js/theorie.js';

const chemin = process.argv[2];
const lecon = annoterLecon(JSON.parse(readFileSync(chemin, 'utf8')));
writeFileSync(chemin, JSON.stringify(lecon, null, 1) + '\n');
