/* EMBER ATLAS II — dossier entrypoint.
   Builds the make.fun dossier for this repo and writes it to argv[2],
   else $MAKEFUN_OUTPUT_DIR/dossier.bin (the grader runs cwd=/ read-only
   with MAKEFUN_OUTPUT_DIR=/output), else ./dossier.bin in cwd. */
import { writeFileSync, readdirSync, chmodSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir = dirname(fileURLToPath(import.meta.url));
const outPath = resolve(
  process.argv[2] ??
    (process.env.MAKEFUN_OUTPUT_DIR
      ? join(process.env.MAKEFUN_OUTPUT_DIR, 'dossier.bin')
      : join(process.cwd(), 'dossier.bin')),
);

const DOSSIER_CAP = 1572864; // bounty dossier_max_bytes
const dossier = buildDossier(repoDir, {
  text_max_bytes: DOSSIER_CAP,
  screenshots: { max: 4, max_bytes: 262144 },
});
if (dossier.byteLength > DOSSIER_CAP) {
  throw new Error(`dossier ${dossier.byteLength} bytes exceeds cap ${DOSSIER_CAP}`);
}

writeFileSync(outPath, dossier);
chmodSync(outPath, 0o644);
console.log(`EMBER ATLAS II dossier: ${dossier.byteLength} bytes -> ${outPath}`);
console.log(`game files: ${readdirSync(join(repoDir, 'game')).join(', ')}`);
console.log(`game/js: ${readdirSync(join(repoDir, 'game', 'js')).sort().join(', ')}`);
console.log(`screenshots: ${readdirSync(join(repoDir, 'screenshots')).sort().join(', ')}`);
