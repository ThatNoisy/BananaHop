import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));

function walk(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(fullPath) : [fullPath];
  });
}

const readAll = (files: string[]): string =>
  files.map((file) => readFileSync(file, 'utf8')).join('\n');

const nativeSource = readAll(
  walk(path.join(repoRoot, 'Scripts')).filter((file) => file.endsWith('.cs')),
);
const webSource = readAll([
  ...walk(path.join(repoRoot, 'web', 'src')).filter((file) => file.endsWith('.ts') || file.endsWith('.json')),
  path.join(repoRoot, 'web', 'tools', 'extract_content.py'),
]);

// The browser edition deliberately has no store or coin-pack screen, so these
// effects only have a native trigger.
const storeOnly = new Set(['coins_purchased.wav', 'coins_spent.wav', 'costume_equip.wav']);

const effects = readdirSync(path.join(repoRoot, 'assets', 'audio'))
  .filter((file) => file.toLowerCase().endsWith('.wav'))
  .sort();

const content = JSON.parse(
  readFileSync(path.join(repoRoot, 'web', 'src', 'content.json'), 'utf8'),
) as { areas: Record<string, Array<{ sound?: string }>> };
const contentSounds = new Set(
  Object.values(content.areas).flatMap((items) => items.flatMap((item) => (item.sound ? [item.sound] : []))),
);

describe('audio assets', () => {
  it('has effects to check', () => {
    expect(effects.length).toBeGreaterThan(0);
  });

  it('wires every WAV effect in the native port', () => {
    const missing = effects.filter((file) => !nativeSource.includes(file));
    expect(missing).toEqual([]);
  });

  it('wires every non-store WAV effect in the browser port', () => {
    const missing = effects.filter((file) => !storeOnly.has(file) && !webSource.includes(file));
    expect(missing).toEqual([]);
  });

  it('maps every generated obstacle sound to a real file', () => {
    const missing = [...contentSounds].filter((file) => !effects.includes(file));
    expect(missing).toEqual([]);
    expect(contentSounds.has('witch.wav')).toBe(true);
  });
});
