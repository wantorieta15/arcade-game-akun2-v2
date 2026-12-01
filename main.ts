// Ember Breaker — the program that hands the entry in (Node 22, stdlib only).
//
// It stages this repository's game/ and screenshots/ into the output
// directory, then asks the vendored make.fun library to write dossier.json
// there, so the sealed scorer can check the entry and a judge can read it.
//
// Outside the grader, point MAKEFUN_OUTPUT_DIR at a scratch directory:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Both grading runs must produce identical bytes: nothing written here
// depends on the clock, and no build stamp is emitted anywhere.

import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readdirSync, readSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

interface StagePaths {
  repoRoot: string;
  outDir: string;
}

function resolveStagePaths(): StagePaths {
  return {
    repoRoot: fileURLToPath(new URL('.', import.meta.url)),
    outDir: process.env.MAKEFUN_OUTPUT_DIR ?? '/output',
  };
}

// The scorer's caps: only text_max_bytes changes the dossier's bytes; the
// remaining caps reject locally an entry the scorer would reject, so a
// local run fails loudly here instead of silently on the server.
function scorerCaps(): DossierCaps {
  return {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  };
}

function stageGameAssets(paths: StagePaths): void {
  mkdirSync(paths.outDir, { recursive: true });
  cpSync(join(paths.repoRoot, 'game'), join(paths.outDir, 'game'), { recursive: true });
  mkdirSync(join(paths.outDir, 'screenshots'), { recursive: true });
  if (existsSync(join(paths.repoRoot, 'screenshots'))) {
    cpSync(join(paths.repoRoot, 'screenshots'), join(paths.outDir, 'screenshots'), { recursive: true });
  }
}

function assembleManifest(paths: StagePaths, caps: DossierCaps): void {
  try {
    writeFileSync(join(paths.outDir, 'dossier.json'), buildDossier(paths.outDir, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(formatRefusalReport(paths.outDir, caps, err));
    process.exitCode = 1;
  }
}

function main(): void {
  const paths = resolveStagePaths();
  const caps = scorerCaps();
  stageGameAssets(paths);
  assembleManifest(paths, caps);
}

main();

// ---- refusal diagnostics: every reason buildDossier would refuse, in one go ----
// buildDossier stops at its first refusal; these helpers walk the same trees
// and collect all of them, so one local run shows everything to fix.

class RefusalCollector {
  readonly lines: string[] = [];

  add(line: string): void {
    this.lines.push(line);
  }

  formatCount(value: number): string {
    return value.toLocaleString('en-US');
  }
}

function pathIsDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function readEntriesOrNote(path: string, shown: string, collector: RefusalCollector) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    collector.add(`dossier: ${shown} cannot be read`);
    return [];
  }
}

function checkGameTree(outDir: string, caps: DossierCaps, collector: RefusalCollector): void {
  const n = (v: number): string => collector.formatCount(v);
  const treeDir = join(outDir, 'game');
  if (!pathIsDir(treeDir)) {
    collector.add('dossier: game/ is missing or not a directory');
    return;
  }
  let entries = 0;
  let totalBytes = 0;
  let indexBytes: number | undefined;
  const pending = [''];
  while (pending.length > 0) {
    const rel = pending.pop()!;
    const entriesHere = readEntriesOrNote(rel === '' ? treeDir : join(treeDir, rel), `game/${rel}`, collector);
    for (const e of entriesHere) {
      const path = rel === '' ? e.name : `${rel}/${e.name}`;
      if (Buffer.byteLength(path) > caps.game_path_max_bytes) {
        collector.add(`dossier cap: game/${path} is a path of ${n(Buffer.byteLength(path))} bytes (max ${n(caps.game_path_max_bytes)})`);
      }
      entries += 1;
      const st = lstatSync(join(treeDir, path));
      if (st.isDirectory()) pending.push(path);
      else if (st.isFile()) {
        totalBytes += st.size;
        if (path === 'index.html') indexBytes = st.size;
      } else {
        collector.add(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
    }
  }
  if (entries > caps.game_max_files) {
    collector.add(`dossier cap: game/ has ${n(entries)} files and directories (max ${n(caps.game_max_files)})`);
  }
  if (totalBytes > caps.game_max_bytes) {
    collector.add(`dossier cap: game/'s files come to ${n(totalBytes)} bytes (max ${n(caps.game_max_bytes)})`);
  }
  if (indexBytes === undefined) collector.add('dossier: game/index.html is missing');
  else if (indexBytes > INDEX_HTML_MAX_BYTES) {
    collector.add(`dossier cap: game/index.html is ${n(indexBytes)} bytes (max ${n(INDEX_HTML_MAX_BYTES)})`);
  }
}

function checkShotFolder(outDir: string, caps: DossierCaps, collector: RefusalCollector): void {
  const n = (v: number): string => collector.formatCount(v);
  const shotsDir = join(outDir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!pathIsDir(shotsDir)) {
    collector.add('dossier: screenshots/ is missing or not a directory');
    return;
  }
  const shots = readEntriesOrNote(shotsDir, 'screenshots/', collector)
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (shots.length === 0) collector.add('dossier: screenshots/ holds no image');
  if (shots.length > maxShots) {
    collector.add(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(maxShots)})`);
  }
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      collector.add(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    if (lstatSync(path).size > maxShotBytes) {
      collector.add(`dossier cap: screenshots/${name} is ${n(lstatSync(path).size)} bytes (max ${n(maxShotBytes)})`);
    }
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      collector.add(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
}

function collectRefusals(outDir: string, caps: DossierCaps): string[] {
  const collector = new RefusalCollector();
  checkGameTree(outDir, caps, collector);
  checkShotFolder(outDir, caps, collector);
  return collector.lines;
}

function formatRefusalReport(outDir: string, caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = collectRefusals(outDir, caps);
  } catch {
    // A file that went away mid-walk: buildDossier's own words still follow.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length} reasons):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
    `game path cap in force: ${GAME_PATH_MAX_BYTES} bytes`,
  ].join('\n');
}
