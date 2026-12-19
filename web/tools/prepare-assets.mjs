#!/usr/bin/env node
// Copies the runtime art/audio the browser needs out of the Godot asset tree.
// Keeping one source of truth avoids checking a second copy of the Kihon assets
// into web/. The generated folder is ignored by git and recreated on dev/build.

import { cp, mkdir, readdir, rm, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceRoot = path.resolve(webRoot, '..', 'assets');
const targetRoot = path.join(webRoot, 'public', 'assets');
const extensions = new Set(['.png', '.mp3', '.wav', '.fnt']);
const browserNames = new Map([
  ['x_mas/x_mas_animations.png', 'x_mas/x_mas_animations_browser.png'],
]);

if (!existsSync(sourceRoot)) {
  console.error(`Asset source not found: ${sourceRoot}`);
  process.exit(1);
}

let files = 0;
let bytes = 0;

async function copyTree(from, to) {
  const entries = await readdir(from, { withFileTypes: true });
  for (const entry of entries) {
    const source = path.join(from, entry.name);
    const relative = path.relative(sourceRoot, source).split(path.sep).join('/');
    const renamed = browserNames.get(relative);
    const target = renamed
      ? path.join(targetRoot, ...renamed.split('/'))
      : path.join(to, entry.name);
    if (entry.isDirectory()) {
      await copyTree(source, target);
      continue;
    }
    if (!entry.isFile() || !extensions.has(path.extname(entry.name).toLowerCase())) {
      continue;
    }
    await mkdir(path.dirname(target), { recursive: true });
    await cp(source, target);
    files += 1;
    bytes += (await stat(source)).size;
  }
}

await rm(targetRoot, { recursive: true, force: true });
await mkdir(targetRoot, { recursive: true });
await copyTree(sourceRoot, targetRoot);
console.log(`prepared ${files} browser assets (${(bytes / 1024 / 1024).toFixed(1)} MiB) in ${path.relative(webRoot, targetRoot)}`);
