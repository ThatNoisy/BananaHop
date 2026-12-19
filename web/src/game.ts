import { GameAssets } from './assets';
import { AudioEngine, type AudioSettings } from './audio';
import { CameraController } from './camera';
import { Hero } from './hero';
import { InputManager } from './input';
import { LevelManager } from './level';
import { collectPickup } from './pickups';
import { continuousCollision, intersects, mergeRect } from './math';
import { Renderer, type ParallaxState, type Screen } from './render';
import type { SaveData } from './save';
import { ComboTracker, GameSession } from './session';
import type { Season } from './types';

const STEP = 1 / 60;
const MAX_ACCUMULATOR = 0.25;
const BASE_SPEED = 250;
const REVIVE_COST = 50;

export class Game {
  readonly assets: GameAssets;
  readonly audio: AudioEngine;
  readonly level: LevelManager;
  readonly hero: Hero;
  readonly session = new GameSession();
  readonly combo = new ComboTracker();
  readonly camera = new CameraController();
  readonly renderer: Renderer;
  readonly input: InputManager;

  save: SaveData;
  screen: Screen = 'loading';
  backgroundGame = false;
  season: Season = currentSeason();
  menuFrame = 0;
  tierText = '';
  tierTimer = 0;
  parallax: ParallaxState = {
    mountains: 0,
    hills: 0,
    trees: 0,
    grass: 0,
    prevMountains: 0,
    prevHills: 0,
    prevTrees: 0,
    prevGrass: 0,
  };

  private accumulator = 0;
  private menuTimer = 0;
  private currentSpeed = BASE_SPEED;
  private smartControlledPig = false;
  private smartControlledMonkey = false;
  private panelReturn: Screen = 'menu';
  private readonly onPersist: (save: SaveData) => void;

  constructor(
    canvas: HTMLCanvasElement,
    assets: GameAssets,
    input: InputManager,
    audio: AudioEngine,
    save: SaveData,
    onPersist: (save: SaveData) => void,
  ) {
    this.assets = assets;
    this.input = input;
    this.audio = audio;
    this.save = save;
    this.onPersist = onPersist;
    this.session.setSavedStats(save.highScore, save.totalCoins, save.recordStreak, save.totalBananas);
    this.level = new LevelManager(assets.content);
    this.level.season = this.season;
    this.hero = new Hero((name) => this.audio.play(name));
    this.hero.season = this.season;
    this.camera.setReducedMotion(save.reducedMotion);
    this.renderer = new Renderer(canvas, assets);
  }

  startMenu(): void {
    this.screen = 'menu';
    this.backgroundGame = false;
    this.input.setEnabled(false);
    this.audio.resume();
    this.audio.playMusic('menu');
    this.menuTimer = 0;
  }

  startGame(): void {
    this.screen = 'playing';
    this.backgroundGame = true;
    this.input.setEnabled(true);
    this.session.resetRun();
    this.level.season = this.season;
    this.level.reset();
    this.hero.season = this.season;
    this.hero.reset();
    this.camera.reset();
    this.combo.reset();
    this.accumulator = 0;
    this.currentSpeed = BASE_SPEED;
    this.smartControlledPig = false;
    this.smartControlledMonkey = false;
    this.tierText = '';
    this.tierTimer = 0;
    this.parallax.prevGrass = this.parallax.grass;
    this.audio.resume();
    this.audio.playMusic('game', true);
  }

  pause(): void {
    if (this.screen !== 'playing') return;
    this.screen = 'paused';
    this.backgroundGame = true;
    this.input.setEnabled(false);
    this.audio.pause();
    this.saveNow();
  }

  resume(): void {
    if (this.screen !== 'paused') return;
    this.screen = 'playing';
    this.input.setEnabled(true);
    this.audio.resume();
  }

  togglePause(): void {
    if (this.screen === 'playing') this.pause();
    else if (this.screen === 'paused') this.resume();
  }

  openInstructions(): void {
    if (this.screen !== 'menu') return;
    this.screen = 'instructions';
    this.input.setEnabled(false);
  }

  openSettings(fromPause: boolean): void {
    this.panelReturn = fromPause ? 'paused' : 'menu';
    if (fromPause && this.screen === 'playing') this.pause();
    this.screen = 'settings';
    this.backgroundGame = fromPause;
    this.input.setEnabled(false);
    if (!fromPause) this.audio.resume();
    else this.audio.pause();
  }

  closePanel(): void {
    if (this.screen !== 'settings' && this.screen !== 'instructions') return;
    if (this.screen === 'instructions') {
      this.startMenu();
      return;
    }
    if (this.panelReturn === 'paused') {
      this.screen = 'paused';
      this.backgroundGame = true;
      this.input.setEnabled(false);
      this.audio.pause();
    } else {
      this.startMenu();
    }
  }

  returnToMenu(): void {
    this.saveNow();
    this.startMenu();
  }

  revive(): void {
    if (this.screen !== 'gameover' || !this.session.spendCoins(REVIVE_COST)) return;

    const minX = this.level.currentWorldX - 120;
    const maxX = this.level.currentWorldX + 360;
    for (const item of this.level.activeEntities) {
      if (item.worldX < minX || item.worldX > maxX) continue;
      item.exploded = true;
      item.collected = true;
    }
    this.hero.reviveWithWings();
    this.screen = 'playing';
    this.backgroundGame = true;
    this.input.setEnabled(true);
    this.audio.resume();
    this.audio.playMusic('game', true);
    this.saveNow();
  }

  update(dt: number): void {
    const frameDt = Math.min(0.05, dt);
    if (this.screen === 'playing') {
      this.accumulator += Math.min(frameDt, MAX_ACCUMULATOR);
      while (this.accumulator >= STEP) {
        this.fixedTick(STEP);
        this.accumulator -= STEP;
        if (this.screen !== 'playing') break;
      }
      this.camera.update(frameDt, this.currentSpeed, BASE_SPEED);
    }

    const menuLike = this.screen === 'menu' || this.screen === 'instructions' || this.screen === 'settings';
    if (menuLike && !this.backgroundGame) {
      this.captureParallax();
      this.menuTimer += frameDt;
      if (this.menuTimer >= 0.08) {
        this.menuTimer = 0;
        this.menuFrame = (this.menuFrame + 1) % 7;
      }
      this.updateParallax(frameDt, 150);
    }

    if (this.tierTimer > 0) {
      this.tierTimer -= frameDt;
      if (this.tierTimer <= 0) this.tierText = '';
    }
  }

  render(): void {
    this.renderer.render({
      screen: this.screen,
      backgroundGame: this.backgroundGame,
      alpha: this.screen === 'playing' ? this.accumulator / STEP : 1,
      groundY: this.level.groundY,
      season: this.season,
      menuFrame: this.menuFrame,
      parallax: this.parallax,
      level: this.level,
      hero: this.hero,
      session: this.session,
      camera: this.camera,
      tierText: this.tierText,
      tierTimer: this.tierTimer,
      reducedMotion: this.save.reducedMotion,
    });
  }

  saveNow(): void {
    this.session.endRun();
    this.save.highScore = Math.max(this.save.highScore, this.session.highScore);
    this.save.totalCoins = this.session.totalCoins;
    this.save.totalBananas = this.session.totalBananas;
    this.save.recordStreak = Math.max(this.save.recordStreak, this.session.recordStreak);
    this.onPersist(this.save);
  }

  setAudioSettings(settings: AudioSettings): void {
    this.save.audio = { ...settings };
    this.audio.setSettings(this.save.audio);
    this.onPersist(this.save);
  }

  setReducedMotion(reduced: boolean): void {
    this.save.reducedMotion = reduced;
    this.camera.setReducedMotion(reduced);
    this.onPersist(this.save);
  }

  statusText(): string {
    if (this.screen === 'playing' || this.screen === 'paused') {
      return `Score ${this.session.score}. ${this.session.bananas} bananas. ${this.session.coins} coins.`;
    }
    if (this.screen === 'gameover') {
      return `Game over. Score ${this.session.score}. Best ${this.session.highScore}.`;
    }
    return `Menu. Best score ${this.session.highScore}.`;
  }

  private fixedTick(dt: number): void {
    if (this.camera.consumeHitStop(dt)) return;
    this.combo.update(dt);
    this.captureParallax();
    this.hero.capturePreviousState();
    this.level.capturePreviousState();

    this.processInput();

    let speedMult = 1 + this.level.difficultyLevel * 0.03;
    if (this.hero.isInvincible) speedMult *= 1.25;
    this.currentSpeed = BASE_SPEED * speedMult;
    this.updateParallax(dt, this.currentSpeed);
    this.hero.update(dt);

    if (this.hero.isCrashing) {
      if (this.hero.crashTimer >= 1.8) this.finishRun();
      return;
    }

    this.session.addDistance(this.currentSpeed * dt);
    this.session.updateComboTimer(dt);
    this.level.update(dt, this.currentSpeed);
    this.checkCollisions(dt);
  }

  private processInput(): void {
    const { pressed, released } = this.input.consume();

    if (pressed.has('monkey')) this.hero.pressMonkeyJump();
    if (released.has('monkey')) this.hero.releaseMonkeyJump();
    if (pressed.has('pig')) this.hero.pressPigJump();
    if (released.has('pig')) this.hero.releasePigJump();

    if (pressed.has('smart')) {
      if (this.hero.pigGrounded) {
        this.smartControlledPig = true;
        this.hero.pressPigJump();
      } else if (this.hero.monkeyGrounded) {
        this.smartControlledMonkey = true;
        this.hero.pressMonkeyJump();
      } else {
        this.smartControlledPig = true;
        this.hero.pressPigJump();
      }
    }

    if (released.has('smart')) {
      if (this.smartControlledPig) {
        this.hero.releasePigJump();
        this.smartControlledPig = false;
      }
      if (this.smartControlledMonkey) {
        this.hero.releaseMonkeyJump();
        this.smartControlledMonkey = false;
      }
    }
  }

  private checkCollisions(dt: number): void {
    const pig = this.hero.getPigCollider();
    const monkey = this.hero.getMonkeyCollider();
    const prevPig = this.hero.getPrevPigCollider();
    const prevMonkey = this.hero.getPrevMonkeyCollider();
    const pickup = this.hero.getPickupCollectorCollider();
    const prevPickup = this.hero.getPrevPickupCollectorCollider();
    const speedDx = Math.max(8, this.currentSpeed * dt);
    let sweptPickup = mergeRect(pickup, prevPickup);
    sweptPickup = {
      x: sweptPickup.x - speedDx - 10,
      y: sweptPickup.y - 8,
      w: sweptPickup.w + speedDx + 20,
      h: sweptPickup.h + 16,
    };

    for (const item of [...this.level.activeEntities]) {
      if (item.collected || item.exploded) continue;

      if (item.isObstacle) {
        const box = this.level.getObstacleCollider(item);
        const hitPig = continuousCollision(prevPig, pig, box);
        const hitMonkey = continuousCollision(prevMonkey, monkey, box);
        if (!hitPig && !hitMonkey) continue;

        if (this.hero.isInvincible) {
          this.camera.addTrauma(0.35);
          this.camera.triggerHitStop(0.04);
          this.tierFromCombo(this.combo.addTrick(2));
          this.level.explodeObstacle(item, (name) => this.audio.play(name));
          this.session.addPickupBonus(this.combo.calculateScore(100));
        } else {
          this.camera.addTrauma(0.75);
          this.camera.triggerHitStop(0.08);
          this.combo.breakCombo();
          this.hero.crash();
          this.level.explodeObstacle(item, (name) => this.audio.play(name));
          break;
        }
      } else if (item.isPickup) {
        const box = this.level.getPickupCollider(item);
        const hit = continuousCollision(prevPig, pig, box)
          || continuousCollision(prevMonkey, monkey, box)
          || intersects(sweptPickup, box)
          || continuousCollision(prevPickup, pickup, box);
        if (!hit) continue;
        item.collected = true;
        this.tierFromCombo(collectPickup(item.pickupType, {
          hero: this.hero,
          session: this.session,
          combo: this.combo,
          addTrauma: (amount) => this.camera.addTrauma(amount),
          playSound: (name) => this.audio.play(name),
        }));
      }
    }
  }

  private tierFromCombo(tier: string | null): void {
    if (!tier) return;
    this.tierText = tier;
    this.tierTimer = 1.2;
  }

  private finishRun(): void {
    this.session.endRun();
    this.screen = 'gameover';
    this.backgroundGame = true;
    this.input.setEnabled(false);
    this.audio.stopMusic();
    this.audio.play('Baby Monkey Outro (v2).wav');
    this.saveNow();
  }

  private captureParallax(): void {
    this.parallax.prevMountains = this.parallax.mountains;
    this.parallax.prevHills = this.parallax.hills;
    this.parallax.prevTrees = this.parallax.trees;
    this.parallax.prevGrass = this.parallax.grass;
  }

  private updateParallax(dt: number, speed: number): void {
    this.parallax.mountains = (this.parallax.mountains + 10 * dt) % 480;
    this.parallax.hills = (this.parallax.hills + 30 * dt) % 480;
    this.parallax.trees = (this.parallax.trees + 50 * dt) % 480;
    this.parallax.grass = (this.parallax.grass + speed * dt) % 480;
  }
}

function currentSeason(): Season {
  const month = new Date().getMonth();
  if (month === 9) return 'halloween';
  if (month === 11) return 'christmas';
  return 'default';
}
