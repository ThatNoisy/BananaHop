import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { MUSIC_TRACKS } from '../src/audio';

const assetRoot = fileURLToPath(new URL('../../assets/', import.meta.url));

describe('music tracks', () => {
  for (const [kind, file] of Object.entries(MUSIC_TRACKS)) {
    it(`ships the ${kind} track used by the game`, () => {
      const fullPath = path.join(assetRoot, file);
      expect(existsSync(fullPath), fullPath).toBe(true);

      const bytes = readFileSync(fullPath);
      expect(bytes.byteLength).toBeGreaterThan(500_000);
      expect(bytes.subarray(0, 3).toString('latin1')).toBe('ID3');
    });
  }
});
