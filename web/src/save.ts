import type { AudioSettings } from './audio';

export interface SaveData {
  version: number;
  highScore: number;
  totalCoins: number;
  totalBananas: number;
  recordStreak: number;
  audio: AudioSettings;
  reducedMotion: boolean;
}

const STORAGE_KEY = 'bananahop.browser.v1';

export const defaultSave: SaveData = {
  version: 1,
  highScore: 0,
  totalCoins: 0,
  totalBananas: 0,
  recordStreak: 0,
  audio: { muted: false, musicVolume: 0.6, sfxVolume: 0.8 },
  reducedMotion: false,
};

export function loadSave(): SaveData {
  try {
    const text = localStorage.getItem(STORAGE_KEY);
    if (!text) return { ...defaultSave, audio: { ...defaultSave.audio } };
    const parsed = JSON.parse(text) as Partial<SaveData>;
    const audio = { ...defaultSave.audio, ...(parsed.audio ?? {}) };
    return {
      version: 1,
      highScore: Math.max(0, Number(parsed.highScore) || 0),
      totalCoins: Math.max(0, Number(parsed.totalCoins) || 0),
      totalBananas: Math.max(0, Number(parsed.totalBananas) || 0),
      recordStreak: Math.max(0, Number(parsed.recordStreak) || 0),
      audio: {
        muted: Boolean(audio.muted),
        musicVolume: clamp01(Number(audio.musicVolume)),
        sfxVolume: clamp01(Number(audio.sfxVolume)),
      },
      reducedMotion: Boolean(parsed.reducedMotion),
    };
  } catch {
    return { ...defaultSave, audio: { ...defaultSave.audio } };
  }
}

export function saveProgress(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Private browsing or a full quota must not stop the game.
  }
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}
