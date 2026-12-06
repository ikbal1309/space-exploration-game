// ASTRAEA — Starlight Cartographer: the entry hand-in.
//
// This program gathers the game and its screenshots into one output folder
// and asks the kit library to describe that folder as a dossier. The scorer
// rebuilds the same dossier from the same files, so the two must agree.
//
// Run it directly: `node main.ts`. Outside the grader, MAKEFUN_OUTPUT_DIR
// picks where the bundle lands; the grader itself always uses /output.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

// The repository root: the folder this file lives in.
const repoRoot = fileURLToPath(new URL('.', import.meta.url));

// Where the finished bundle goes. The grader writes to /output; a local run
// can point somewhere else through the environment.
const rawTarget = process.env.MAKEFUN_OUTPUT_DIR;
const targetDir = rawTarget !== undefined && rawTarget.trim() !== '' ? rawTarget : '/output';

// The bounty gate's limits, as the kit's gate.json states them. The text cap
// shapes the dossier; the rest only refuse a bundle that is too big.
const dossierCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Copy one top-level folder of the repo (game/ or screenshots/) into the
// output folder, whole. A missing folder is skipped: buildDossier will
// complain about it in its own words if it matters.
function mirrorFolder(folderName: string): void {
  const source = join(repoRoot, folderName);
  if (!existsSync(source)) return;
  cpSync(source, join(targetDir, folderName), { recursive: true });
}

// Build the bundle: fresh output folder, both folders mirrored in, then the
// dossier written beside them. Returns how many bytes the dossier holds.
function handIn(): number {
  mkdirSync(targetDir, { recursive: true });
  mirrorFolder('game');
  mirrorFolder('screenshots');
  const dossierBytes = buildDossier(targetDir, dossierCaps);
  writeFileSync(join(targetDir, 'dossier.json'), dossierBytes);
  return dossierBytes.length;
}

try {
  const written = handIn();
  console.log(`ASTRAEA entry written to ${targetDir} (dossier.json: ${written} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    // The library refused the bundle (a cap, a missing index.html, a bad
    // screenshot): say why and fail, so a bad entry never looks finished.
    console.error(`dossier refused: ${err.message}`);
    process.exit(1);
  }
  throw err;
}
