import { GameAssets } from './assets';
import { AudioEngine, type AudioSettings } from './audio';
import { Game } from './game';
import { InputManager, type JumpAction } from './input';
import { saveProgress, loadSave } from './save';
import type { Screen } from './render';

const byId = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing #${id}`);
  return element as T;
};

const canvas = byId<HTMLCanvasElement>('game');
const stage = byId<HTMLElement>('stage');
const loading = byId<HTMLElement>('loading');
const loadingFill = byId<HTMLElement>('loading-fill');
const loadingText = byId<HTMLElement>('loading-text');
const menu = byId<HTMLElement>('menu');
const instructions = byId<HTMLElement>('instructions');
const settings = byId<HTMLElement>('settings');
const pause = byId<HTMLElement>('pause');
const gameover = byId<HTMLElement>('gameover');
const liveStatus = byId<HTMLElement>('sr-status');

const save = loadSave();
const assets = new GameAssets();
const audio = new AudioEngine(save.audio);

let game: Game | null = null;
let lastScreen: Screen | null = null;
let lastBackground = false;
let statusTimer = 0;
let toastTimer = 0;

const input = new InputManager({
  onPause: () => game?.togglePause(),
  onMute: () => toggleMute(),
  onFullscreen: () => void toggleFullscreen(),
});

function persist(): void {
  saveProgress(game?.save ?? save);
}

function applyButtonArt(): void {
  for (const element of document.querySelectorAll<HTMLElement>('[data-sheet][data-frame]')) {
    const sheet = element.dataset.sheet;
    const frame = element.dataset.frame;
    if (!sheet || !frame) continue;
    const url = assets.frameDataUrl(sheet, frame);
    if (!url) continue;
    element.style.backgroundImage = `url("${url}")`;
    element.classList.add('has-art');
  }
}

function setAudioSettings(next: AudioSettings): void {
  audio.setSettings(next);
  if (game) game.setAudioSettings(next);
  else {
    save.audio = { ...next };
    persist();
  }
  syncAudioControls();
}

function syncAudioControls(): void {
  const current = game?.save.audio ?? save.audio;
  const music = byId<HTMLInputElement>('music-volume');
  const sfx = byId<HTMLInputElement>('sfx-volume');
  const mute = byId<HTMLInputElement>('mute-toggle');
  const motion = byId<HTMLInputElement>('motion-toggle');
  music.value = String(current.musicVolume);
  sfx.value = String(current.sfxVolume);
  byId<HTMLOutputElement>('music-output').value = `${Math.round(current.musicVolume * 100)}%`;
  byId<HTMLOutputElement>('sfx-output').value = `${Math.round(current.sfxVolume * 100)}%`;
  mute.checked = current.muted;
  motion.checked = game?.save.reducedMotion ?? save.reducedMotion;

  const soundButton = byId<HTMLButtonElement>('header-sound');
  soundButton.textContent = current.muted ? 'MUTE' : 'SND';
  soundButton.setAttribute('aria-label', current.muted ? 'Unmute sound' : 'Mute sound');
}

function toggleMute(): void {
  const current = game?.save.audio ?? save.audio;
  setAudioSettings({ ...current, muted: !current.muted });
  if (game && !game.save.audio.muted && game.screen === 'playing') {
    void audio.unlock();
    audio.resume();
  }
}

async function toggleFullscreen(): Promise<void> {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else if (document.fullscreenEnabled) {
      await document.documentElement.requestFullscreen();
    } else {
      showToast('Fullscreen is not available in this browser.');
    }
  } catch {
    showToast('Fullscreen was blocked by the browser.');
  }
}

function showToast(message: string): void {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.className = 'toast';
    stage.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast?.classList.remove('visible'), 2600);
}

function updateStats(): void {
  if (!game) return;
  const session = game.session;
  byId('menu-best').textContent = String(session.highScore);
  byId('menu-coins').textContent = String(session.totalCoins);
  byId('menu-bananas').textContent = String(session.totalBananas);
  byId('pause-score').textContent = String(session.score);
  byId('go-score').textContent = String(session.score);
  byId('go-best').textContent = String(session.highScore);
  byId('go-bananas').textContent = String(session.bananas);
  byId('go-coins').textContent = String(session.coins);
  byId('new-best').hidden = !session.isNewHighScore();

  const revive = byId<HTMLButtonElement>('go-revive');
  revive.disabled = session.totalCoins < 50;
  revive.textContent = session.totalCoins >= 50
    ? 'USE ANGEL WINGS · 50 COINS'
    : 'ANGEL WINGS NEED 50 COINS';
}

function syncUI(force = false): void {
  if (!game) return;
  const screen = game.screen;
  if (!force && screen === lastScreen && game.backgroundGame === lastBackground) {
    return;
  }
  lastScreen = screen;
  lastBackground = game.backgroundGame;

  loading.hidden = screen !== 'loading';
  menu.hidden = screen !== 'menu';
  instructions.hidden = screen !== 'instructions';
  settings.hidden = screen !== 'settings';
  pause.hidden = screen !== 'paused';
  gameover.hidden = screen !== 'gameover';
  stage.classList.toggle('is-playing', screen === 'playing');

  const immersive = screen === 'playing'
    || screen === 'paused'
    || screen === 'gameover'
    || (screen === 'settings' && game.backgroundGame);
  document.body.classList.toggle('is-playing', immersive);

  if (screen === 'menu' || screen === 'paused' || screen === 'gameover') updateStats();
  if (screen === 'gameover') {
    const best = game.session.isNewHighScore();
    byId('new-best').hidden = !best;
  }
  syncCanvasSize();
  requestAnimationFrame(syncCanvasSize);
  syncAudioControls();
  statusTimer = 0;
  updateLiveStatus();
}

function updateLiveStatus(): void {
  if (!game) return;
  liveStatus.textContent = game.statusText();
}

function syncCanvasSize(): void {
  if (!game) return;
  const box = stage.getBoundingClientRect();
  if (box.width <= 0 || box.height <= 0) return;
  game.renderer.setLogicalWidth((box.width / box.height) * 320);
}

function startGameFromUi(fromMenu: boolean): void {
  if (!game) return;
  game.startGame();
  void audio.unlock().then(() => {
    if (fromMenu) audio.play('YaYaYaYa.wav');
    audio.play('Baby Monkey Intro.wav');
  });
  syncUI();
}

const playButton = byId<HTMLButtonElement>('menu-play');
playButton.addEventListener('click', () => startGameFromUi(true));

byId('menu-help').addEventListener('click', () => {
  if (!game) return;
  void audio.unlock();
  game.openInstructions();
  syncUI();
});
byId('instructions-close').addEventListener('click', () => {
  game?.closePanel();
  syncUI();
});
byId('instructions-ok').addEventListener('click', () => {
  game?.closePanel();
  syncUI();
});

byId('menu-settings').addEventListener('click', () => {
  if (!game) return;
  void audio.unlock();
  game.openSettings(false);
  syncUI();
});

byId('pause-button').addEventListener('click', () => {
  game?.pause();
  syncUI();
});
byId('pause-resume').addEventListener('click', () => {
  game?.resume();
  syncUI();
});
byId('pause-restart').addEventListener('click', () => {
  startGameFromUi(false);
});
byId('pause-settings').addEventListener('click', () => {
  game?.openSettings(true);
  syncUI();
});
byId('pause-menu').addEventListener('click', () => {
  game?.returnToMenu();
  syncUI();
});

byId('go-replay').addEventListener('click', () => {
  startGameFromUi(false);
});
byId('go-menu').addEventListener('click', () => {
  game?.returnToMenu();
  syncUI();
});
byId('go-revive').addEventListener('click', () => {
  game?.revive();
  syncUI();
});

byId('settings-close').addEventListener('click', () => {
  game?.closePanel();
  syncUI();
});
byId('settings-ok').addEventListener('click', () => {
  game?.closePanel();
  syncUI();
});
byId('settings-fullscreen').addEventListener('click', () => void toggleFullscreen());
byId('settings-reset-audio').addEventListener('click', () => {
  setAudioSettings({ muted: false, musicVolume: 0.6, sfxVolume: 0.8 });
});
byId('header-fullscreen').addEventListener('click', () => void toggleFullscreen());
byId('header-sound').addEventListener('click', () => toggleMute());

const musicVolume = byId<HTMLInputElement>('music-volume');
const sfxVolume = byId<HTMLInputElement>('sfx-volume');
musicVolume.addEventListener('input', () => {
  const current = game?.save.audio ?? save.audio;
  setAudioSettings({ ...current, musicVolume: Number(musicVolume.value) });
});
sfxVolume.addEventListener('input', () => {
  const current = game?.save.audio ?? save.audio;
  setAudioSettings({ ...current, sfxVolume: Number(sfxVolume.value) });
});
byId<HTMLInputElement>('mute-toggle').addEventListener('change', () => toggleMute());
byId<HTMLInputElement>('motion-toggle').addEventListener('change', (event) => {
  const checked = (event.target as HTMLInputElement).checked;
  if (game) game.setReducedMotion(checked);
  else {
    save.reducedMotion = checked;
    persist();
  }
});

input.bindHold(byId<HTMLElement>('touch-left'), 'monkey');
input.bindHold(byId<HTMLElement>('touch-right'), 'pig');

const canvasPointers = new Map<number, JumpAction>();
canvas.addEventListener('pointerdown', (event) => {
  if (!game || game.screen !== 'playing') return;
  event.preventDefault();
  canvas.focus({ preventScroll: true });
  const box = canvas.getBoundingClientRect();
  const action: JumpAction = event.clientX - box.left < box.width / 2 ? 'monkey' : 'pig';
  input.press(action);
  canvasPointers.set(event.pointerId, action);
  try {
    canvas.setPointerCapture(event.pointerId);
  } catch {
    // Pointer capture is a nicety, not a requirement.
  }
});
const endCanvasPointer = (event: PointerEvent): void => {
  const action = canvasPointers.get(event.pointerId);
  if (!action) return;
  canvasPointers.delete(event.pointerId);
  input.release(action);
};
canvas.addEventListener('pointerup', endCanvasPointer);
canvas.addEventListener('pointercancel', endCanvasPointer);
canvas.addEventListener('lostpointercapture', endCanvasPointer);

window.addEventListener('keydown', () => {
  void audio.unlock();
}, { once: true });
window.addEventListener('pointerdown', () => {
  void audio.unlock();
  if (game?.screen === 'menu') audio.playMusic('menu');
}, { once: true });

document.addEventListener('visibilitychange', () => {
  if (!game) return;
  if (document.hidden) {
    if (game.screen === 'playing') game.pause();
    else game.saveNow();
    audio.pause();
    syncUI();
  } else if (
    game.screen === 'menu'
    || game.screen === 'instructions'
    || (game.screen === 'settings' && !game.backgroundGame)
  ) {
    audio.resume();
  }
});

window.addEventListener('pagehide', () => {
  game?.saveNow();
});
window.addEventListener('beforeunload', () => {
  game?.saveNow();
});

document.addEventListener('fullscreenchange', () => {
  const button = byId<HTMLButtonElement>('header-fullscreen');
  button.textContent = document.fullscreenElement ? 'EXIT' : 'FULL';
  button.setAttribute('aria-label', document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen');
});

const stageObserver = new ResizeObserver(() => syncCanvasSize());
stageObserver.observe(stage);
window.addEventListener('resize', syncCanvasSize);
window.addEventListener('orientationchange', () => requestAnimationFrame(syncCanvasSize));

function updateLoading(loaded: number, total: number): void {
  const percent = Math.round((loaded / total) * 100);
  loadingFill.style.width = `${percent}%`;
  loadingText.textContent = percent < 35
    ? 'Waking the pig…'
    : percent < 75
      ? 'Releasing the monkeys…'
      : 'Warming up the bananas…';
}

async function boot(): Promise<void> {
  audio.preloadMusic();
  try {
    await assets.load(updateLoading);
  } catch (error) {
    console.error(error);
    loadingText.textContent = 'Could not load the original assets. Check that web/public/assets was prepared.';
    return;
  }

  game = new Game(canvas, assets, input, audio, save, (next) => {
    saveProgress(next);
  });
  syncAudioControls();
  applyButtonArt();
  game.startMenu();
  syncUI(true);
  syncCanvasSize();
  lastScreen = game.screen;
  updateLoading(1, 1);

  let last = performance.now();
  const frame = (now: number): void => {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (game) {
      input.pollGamepad();
      game.update(dt);
      game.render();
      if (game.screen !== lastScreen || game.backgroundGame !== lastBackground) {
        syncUI();
      } else {
        statusTimer += dt;
        if (statusTimer > 0.5) {
          statusTimer = 0;
          updateStats();
          updateLiveStatus();
        }
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

void boot();
