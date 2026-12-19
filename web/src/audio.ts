import { assetUrl } from './assets';

export interface AudioSettings {
  muted: boolean;
  musicVolume: number;
  sfxVolume: number;
}

export const MUSIC_TRACKS = {
  menu: 'BabyMonkeySynth.mp3',
  game: 'BabyMonkeyLoopable.mp3',
} as const;

export class AudioEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private pending = new Map<string, Promise<AudioBuffer | null>>();
  private readonly musicCache = new Map<string, HTMLAudioElement>();
  private music: HTMLAudioElement | null = null;
  private musicName: string | null = null;
  private settings: AudioSettings;
  private unlocked = false;
  private suspended = false;

  constructor(settings: AudioSettings) {
    this.settings = { ...settings };
  }

  /**
   * Starts downloading the two full-length tracks while the sprites and fonts
   * are loading. The elements stay in the document because iOS Safari gives
   * page media better playback support than a detached Audio object.
   */
  preloadMusic(): void {
    for (const name of Object.values(MUSIC_TRACKS)) {
      this.musicElement(name);
    }
  }

  async unlock(): Promise<void> {
    if (!this.context) {
      const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.context = new Context();
      this.master = this.context.createGain();
      this.master.connect(this.context.destination);
      this.applyGain();
    }
    this.unlocked = true;
    // Start the current track inside the click/keypress that unlocked audio.
    // Waiting for AudioContext.resume() first can lose the user gesture on iOS.
    this.startMusic();
    if (this.context.state === 'suspended') await this.context.resume();
  }

  setSettings(settings: AudioSettings): void {
    this.settings = { ...settings };
    this.applyGain();
    for (const audio of this.musicCache.values()) {
      audio.muted = settings.muted;
      audio.volume = settings.musicVolume;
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

  playMusic(kind: keyof typeof MUSIC_TRACKS, restart = false): void {
    const name = MUSIC_TRACKS[kind];
    if (this.musicName === name && this.music) {
      if (restart) this.music.currentTime = 0;
      this.startMusic();
      return;
    }

    this.stopMusic();
    const audio = this.musicElement(name);
    audio.currentTime = 0;
    audio.muted = this.settings.muted;
    audio.volume = this.settings.musicVolume;
    this.music = audio;
    this.musicName = name;
    this.startMusic();
  }

  stopMusic(): void {
    if (!this.music) return;
    this.music.pause();
    this.music.currentTime = 0;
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
    this.startMusic();
  }

  private musicElement(name: string): HTMLAudioElement {
    const cached = this.musicCache.get(name);
    if (cached) return cached;

    const audio = new Audio(assetUrl(name));
    audio.loop = true;
    audio.preload = 'auto';
    audio.muted = this.settings.muted;
    audio.volume = this.settings.musicVolume;
    audio.setAttribute('playsinline', '');
    audio.style.display = 'none';
    document.body.appendChild(audio);
    audio.load();
    this.musicCache.set(name, audio);
    return audio;
  }

  private startMusic(): void {
    if (!this.unlocked || this.suspended || !this.music) return;
    void this.music.play().catch(() => undefined);
  }
}
