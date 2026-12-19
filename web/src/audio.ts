import { assetUrl } from './assets';

export interface AudioSettings {
  muted: boolean;
  musicVolume: number;
  sfxVolume: number;
}

const MUSIC_TRACKS = {
  menu: 'BabyMonkeySynth.mp3',
  game: 'BabyMonkeyLoopable.mp3',
} as const;

export class AudioEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private pending = new Map<string, Promise<AudioBuffer | null>>();
  private music: HTMLAudioElement | null = null;
  private musicName: string | null = null;
  private settings: AudioSettings;
  private unlocked = false;
  private suspended = false;

  constructor(settings: AudioSettings) {
    this.settings = { ...settings };
  }

  async unlock(): Promise<void> {
    if (!this.context) {
      const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.context = new Context();
      this.master = this.context.createGain();
      this.master.connect(this.context.destination);
      this.applyGain();
    }
    if (this.context.state === 'suspended') await this.context.resume();
    this.unlocked = true;
    if (this.music && this.music.paused && !this.suspended) {
      void this.music.play().catch(() => undefined);
    }
  }

  setSettings(settings: AudioSettings): void {
    this.settings = { ...settings };
    this.applyGain();
    if (this.music) {
      this.music.muted = settings.muted;
      this.music.volume = settings.musicVolume;
    }
  }

  private applyGain(): void {
    if (!this.master || !this.context) return;
    this.master.gain.setTargetAtTime(
      this.settings.muted ? 0 : this.settings.sfxVolume,
      this.context.currentTime,
      0.015,
    );
  }

  private load(name: string): Promise<AudioBuffer | null> {
    if (this.buffers.has(name)) return Promise.resolve(this.buffers.get(name)!);
    const existing = this.pending.get(name);
    if (existing) return existing;

    const task = (async () => {
      if (!this.context) return null;
      try {
        const response = await fetch(assetUrl(`audio/${name}`));
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.arrayBuffer();
        const buffer = await this.context.decodeAudioData(data);
        this.buffers.set(name, buffer);
        return buffer;
      } catch {
        return null;
      } finally {
        this.pending.delete(name);
      }
    })();
    this.pending.set(name, task);
    return task;
  }

  play(name: string, pitchVariance = 0.04, volume = 1): void {
    if (!this.unlocked || !this.context || !this.master || this.settings.muted || this.settings.sfxVolume <= 0) {
      return;
    }
    void this.load(name).then((buffer) => {
      if (!buffer || !this.context || !this.master) return;
      const source = this.context.createBufferSource();
      const gain = this.context.createGain();
      source.buffer = buffer;
      source.playbackRate.value = 1 + (Math.random() * 2 - 1) * pitchVariance;
      gain.gain.value = volume;
      source.connect(gain).connect(this.master);
      source.start();
    });
  }

  playMusic(kind: keyof typeof MUSIC_TRACKS): void {
    const name = MUSIC_TRACKS[kind];
    if (this.musicName === name && this.music && !this.music.paused) return;
    this.stopMusic();
    this.musicName = name;
    const audio = new Audio(assetUrl(name));
    audio.loop = true;
    audio.preload = 'auto';
    audio.muted = this.settings.muted;
    audio.volume = this.settings.musicVolume;
    this.music = audio;
    if (this.unlocked && !this.suspended) {
      void audio.play().catch(() => undefined);
    }
  }

  stopMusic(): void {
    if (!this.music) return;
    this.music.pause();
    this.music.removeAttribute('src');
    this.music.load();
    this.music = null;
    this.musicName = null;
  }

  pause(): void {
    this.suspended = true;
    this.music?.pause();
    void this.context?.suspend();
  }

  resume(): void {
    this.suspended = false;
    void this.context?.resume();
    if (this.music && this.unlocked) void this.music.play().catch(() => undefined);
  }
}
