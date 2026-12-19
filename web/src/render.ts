import { GameAssets } from './assets';
import type { CameraController } from './camera';
import {
  HERO_FRAMES,
  SEASON_FRAMES,
  type Hero,
} from './hero';
import type { LevelManager } from './level';
import { clamp, lerpWrapped } from './math';
import type { GameSession } from './session';
import type { Particle, Season } from './types';

export type Screen = 'loading' | 'menu' | 'instructions' | 'settings' | 'playing' | 'paused' | 'gameover';

export interface ParallaxState {
  mountains: number;
  hills: number;
  trees: number;
  grass: number;
  prevMountains: number;
  prevHills: number;
  prevTrees: number;
  prevGrass: number;
}

export interface RenderModel {
  screen: Screen;
  backgroundGame: boolean;
  alpha: number;
  groundY: number;
  season: Season;
  menuFrame: number;
  parallax: ParallaxState;
  level: LevelManager;
  hero: Hero;
  session: GameSession;
  camera: CameraController;
  tierText: string;
  tierTimer: number;
  reducedMotion: boolean;
}

const VIEW_H = 320;
const GROUND_Y = 240;

interface SeasonalFrames {
  pigSheet: string;
  monkeySheet: string;
  pigRun: readonly string[];
  monkeyRide: readonly string[];
  monkeyJump: readonly string[];
  monkeyBounce: readonly string[];
  pigJump: string;
  pigJumpTail: string;
  pigCrash: string;
  monkeyTail: string;
  monkeyFall: string;
}

function seasonalFrames(season: Season): SeasonalFrames | null {
  if (season === 'halloween') return SEASON_FRAMES.halloween;
  if (season === 'christmas') return SEASON_FRAMES.christmas;
  return null;
}

export class Renderer {
  private viewW = 480;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly assets: GameAssets;

  constructor(canvas: HTMLCanvasElement, assets: GameAssets) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D is unavailable');
    this.ctx = ctx;
    this.assets = assets;
    this.canvas.width = this.viewW;
    this.canvas.height = VIEW_H;
  }

  /** Match the canvas backing store to the stage aspect while keeping 320px of world height. */
  setLogicalWidth(width: number): void {
    const next = Math.max(480, Math.round(width));
    if (next === this.viewW) return;
    this.viewW = next;
    this.canvas.width = next;
    this.canvas.height = VIEW_H;
  }

  render(model: RenderModel): void {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, this.viewW, VIEW_H);
    if (model.screen === 'loading') return;

    const showMenu = (model.screen === 'menu' || model.screen === 'instructions' || model.screen === 'settings')
      && !model.backgroundGame;
    const inGame = model.backgroundGame || model.screen === 'playing' || model.screen === 'paused' || model.screen === 'gameover';

    ctx.save();
    if (inGame && !showMenu) {
      const cx = this.viewW * 0.5;
      const cy = VIEW_H * 0.5;
      if (!model.reducedMotion) {
        ctx.translate(cx, cy);
        ctx.rotate(model.camera.angle);
        ctx.translate(-cx, -cy);
      }
      ctx.translate(model.camera.offsetX, model.camera.offsetY);
    }

    this.drawParallax(model, showMenu);

    if (showMenu) {
      this.drawMenuCharacters(model);
      this.drawForegroundGrass(model, true);
    } else if (inGame) {
      this.drawLevel(model.level, model.alpha);
      this.drawHero(model);
      this.drawForegroundGrass(model);
    }
    ctx.restore();

    if (model.screen === 'playing' || model.screen === 'paused') {
      this.drawHud(model);
    }
    if (model.tierTimer > 0 && model.tierText) {
      const font = this.assets.font('hvd_44');
      const alpha = Math.min(1, model.tierTimer * 2);
      this.ctx.globalAlpha = alpha;
      font?.drawShadowed(this.ctx, model.tierText, this.viewW / 2, 150, 25, '#fff3b0', 'center');
      this.ctx.globalAlpha = 1;
    }
  }

  private drawFrame(
    sheet: string | null,
    frameName: string | null,
    x: number,
    y: number,
    anchor: 'center' | 'bottom' | 'topleft' = 'bottom',
    scaleX = 1,
    scaleY = 1,
    alpha = 1,
  ): void {
    const resolved = this.assets.frame(sheet, frameName);
    if (!resolved) return;
    const image = this.assets.image(resolved.sheet);
    if (!image) return;
    const [rx, ry, rw, rh, sw, sh, cx, cy, trimmed] = resolved.frame;
    const drawW = trimmed ? sw : rw;
    const drawH = trimmed ? sh : rh;
    const offsetX = trimmed ? cx : 0;
    const offsetY = trimmed ? cy : 0;

    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha *= alpha;
    if (scaleX !== 1 || scaleY !== 1) {
      ctx.translate(x, y);
      ctx.scale(scaleX, scaleY);
      x = 0;
      y = 0;
    }

    let dx = x - drawW * 0.5 + offsetX;
    let dy = y - drawH + offsetY;
    if (anchor === 'center') {
      dx = x - drawW * 0.5 + offsetX;
      dy = y - drawH * 0.5 + offsetY;
    } else if (anchor === 'topleft') {
      dx = x + offsetX;
      dy = y + offsetY;
    }
    ctx.drawImage(image, rx, ry, rw, rh, dx, dy, rw, rh);
    ctx.restore();
  }

  private drawFrameTopLeft(
    sheet: string | null,
    frameName: string | null,
    x: number,
    y: number,
    width = 0,
    alpha = 1,
  ): void {
    const resolved = this.assets.frame(sheet, frameName);
    if (!resolved) return;
    const image = this.assets.image(resolved.sheet);
    if (!image) return;
    const [rx, ry, rw, rh, sw, sh, cx, cy, trimmed] = resolved.frame;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha *= alpha;
    const w = width || rw;
    ctx.drawImage(image, rx, ry, rw, rh, x + (trimmed ? cx : 0), y + (trimmed ? cy : 0), w, rh);
    // Draw the transparent source area explicitly only when the caller wants
    // the original draw-size alignment; the visible pixels are above.
    void sw;
    void sh;
    ctx.restore();
  }

  private drawParallax(model: RenderModel, menu: boolean): void {
    const ctx = this.ctx;
    const groundY = model.groundY || GROUND_Y;
    const alpha = model.alpha;
    ctx.fillStyle = 'rgb(119,166,184)';
    ctx.fillRect(0, 0, this.viewW, groundY + 4);
    ctx.fillStyle = 'rgb(51,82,31)';
    ctx.fillRect(0, groundY, this.viewW, VIEW_H - groundY);

    const sky = this.assets.frame('map_images.kss', 'sky.png');
    if (sky) {
      const skySize = sky.frame[8] ? sky.frame[4] : sky.frame[2];
      let sx = 0;
      while (sx < this.viewW) {
        this.drawFrameTopLeft('map_images.kss', 'sky.png', sx, groundY - GROUND_Y);
        sx += skySize;
      }
    }

    const bgM = lerpWrapped(model.parallax.prevMountains, model.parallax.mountains, alpha, 480);
    const bgH = lerpWrapped(model.parallax.prevHills, model.parallax.hills, alpha, 480);
    const bgT = lerpWrapped(model.parallax.prevTrees, model.parallax.trees, alpha, 480);

    for (let x = -bgM; x < this.viewW; x += 480) {
      this.drawFrameTopLeft('map_images.kss', 'mountains.png', x, groundY - 180);
    }
    for (let x = -bgH; x < this.viewW; x += 480) {
      this.drawFrameTopLeft('map_images.kss', 'hills.png', x, groundY - 140);
    }
    for (let x = -bgT; x < this.viewW; x += 480) {
      this.drawFrameTopLeft('map_images.kss', 'trees.png', x, groundY - 140);
    }

    let bgG: number;
    if (menu) {
      bgG = lerpWrapped(model.parallax.prevGrass, model.parallax.grass, alpha, 480);
    } else {
      const world = model.level.prevWorldX + (model.level.currentWorldX - model.level.prevWorldX) * alpha;
      bgG = ((world % 480) + 480) % 480;
    }
    for (let x = -bgG; x < this.viewW; x += 480) {
      this.drawFrameTopLeft('map_images.kss', 'grass_terrain.png', x, groundY - 16, 481);
    }
  }

  private drawForegroundGrass(model: RenderModel, menu = false): void {
    const groundY = model.groundY || GROUND_Y;
    let bgG: number;
    if (menu) {
      bgG = lerpWrapped(model.parallax.prevGrass, model.parallax.grass, model.alpha, 480);
    } else {
      const world = model.level.prevWorldX + (model.level.currentWorldX - model.level.prevWorldX) * model.alpha;
      bgG = ((world % 480) + 480) % 480;
    }
    for (let x = -bgG; x < this.viewW; x += 480) {
      this.drawFrameTopLeft('map_images.kss', 'grass_texture.png', x, groundY - 16, 481);
    }
  }

  private drawMenuCharacters(model: RenderModel): void {
    const cx = this.viewW * 0.5;
    const groundY = model.groundY || GROUND_Y;
    const frameIdx = model.menuFrame % 7;
    const season = seasonalFrames(model.season);
    const monkeyX = cx - 23;
    const monkeyY = groundY - 42;

    this.drawFrame('pig_frames.kss', 'shadow_pig.png', cx, groundY, 'center');
    this.drawCharacterPair(
      'pig_frames.kss',
      HERO_FRAMES.pigRun[frameIdx],
      season?.pigSheet ?? null,
      season?.pigRun[frameIdx] ?? null,
      cx,
      groundY,
      1,
      1,
    );
    this.drawFrame(
      'intro_anim_sprite_sheet.kss',
      'shadow_monkey.png',
      monkeyX,
      monkeyY,
      'center',
    );
    this.drawCharacterPair(
      'monkey_frames_iphone.kss',
      HERO_FRAMES.monkeyRide[frameIdx],
      season?.monkeySheet ?? null,
      season?.monkeyRide[frameIdx] ?? null,
      monkeyX,
      monkeyY,
      1,
      1,
    );
  }

  private frameMetrics(sheet: string | null, frameName: string | null) {
    const resolved = this.assets.frame(sheet, frameName);
    if (!resolved) return null;
    const image = this.assets.image(resolved.sheet);
    if (!image) return null;
    const [rx, ry, rw, rh, sw, sh, cx, cy, trimmed] = resolved.frame;
    return {
      image,
      rx,
      ry,
      rw,
      rh,
      drawW: trimmed ? sw : rw,
      drawH: trimmed ? sh : rh,
      sourceW: sw,
      sourceH: sh,
      colorX: cx,
      colorY: cy,
      trimmed: Boolean(trimmed),
    };
  }

  private drawCharacterPair(
    baseSheet: string,
    baseFrame: string,
    overlaySheet: string | null,
    overlayFrame: string | null,
    x: number,
    y: number,
    scaleX: number,
    scaleY: number,
  ): void {
    const base = this.frameMetrics(baseSheet, baseFrame);
    if (!base) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scaleX, scaleY);
    this.drawImageLocal(base, -base.drawW * 0.5, -base.drawH);
    if (overlaySheet && overlayFrame) {
      const overlay = this.frameMetrics(overlaySheet, overlayFrame);
      if (overlay) {
        const ox = -base.drawW * 0.5 + (base.drawW - overlay.sourceW) * 0.5 + (overlay.trimmed ? 0 : overlay.colorX);
        const oy = -base.drawH + (base.drawH - overlay.sourceH) * 0.5 + (overlay.trimmed ? 0 : overlay.colorY);
        this.drawImageLocal(overlay, ox, oy);
      }
    }
    ctx.restore();
  }

  private drawCharacterPairRotated(
    baseSheet: string,
    baseFrame: string,
    overlaySheet: string | null,
    overlayFrame: string | null,
    x: number,
    yBottom: number,
    angle: number,
  ): void {
    const base = this.frameMetrics(baseSheet, baseFrame);
    if (!base) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, yBottom - base.drawH * 0.5);
    ctx.rotate(angle);
    this.drawImageLocal(base, -base.drawW * 0.5, -base.drawH * 0.5);
    if (overlaySheet && overlayFrame) {
      const overlay = this.frameMetrics(overlaySheet, overlayFrame);
      if (overlay) {
        const ox = -overlay.sourceW * 0.5 + (overlay.trimmed ? 0 : overlay.colorX);
        const oy = -overlay.sourceH * 0.5 + (overlay.trimmed ? 0 : overlay.colorY);
        this.drawImageLocal(overlay, ox, oy);
      }
    }
    ctx.restore();
  }

  private drawImageLocal(
    frame: NonNullable<ReturnType<Renderer['frameMetrics']>>,
    x: number,
    y: number,
  ): void {
    const offsetX = frame.trimmed ? frame.colorX : 0;
    const offsetY = frame.trimmed ? frame.colorY : 0;
    this.ctx.drawImage(
      frame.image,
      frame.rx,
      frame.ry,
      frame.rw,
      frame.rh,
      x + offsetX,
      y + offsetY,
      frame.rw,
      frame.rh,
    );
  }

  private drawLevel(level: LevelManager, alpha: number): void {
    const renderWorldX = level.prevWorldX + (level.currentWorldX - level.prevWorldX) * alpha;
    const groundY = level.groundY;
    const cullMin = -320;
    const cullMax = this.viewW + 320;

    for (const terrain of level.activeTerrains) {
      const tx = terrain.worldX - renderWorldX;
      if (tx < cullMin || tx > cullMax || !terrain.frame) continue;
      const resolved = this.assets.frame(terrain.sheet, terrain.frame);
      if (!resolved) continue;
      const image = this.assets.image(resolved.sheet);
      if (!image) continue;
      const [rx, ry, rw, rh, sw, sh, cx, cy, trimmed] = resolved.frame;
      const drawW = trimmed ? sw : rw;
      const drawH = trimmed ? sh : rh;
      const ox = trimmed ? cx : 0;
      const oy = trimmed ? cy : 0;
      const ty = groundY - 16;
      const ctx = this.ctx;
      ctx.save();
      if (terrain.scaleX < 0) {
        ctx.translate(tx, ty);
        ctx.scale(terrain.scaleX, 1);
        ctx.drawImage(image, rx, ry, rw, rh, -drawW * 0.5 + ox, oy, drawW + 1, rh);
      } else {
        ctx.drawImage(image, rx, ry, rw, rh, tx - drawW * 0.5 + ox, ty + oy, drawW + 1, rh);
      }
      ctx.restore();
      void drawH;
      void sh;
    }

    for (const item of level.activeEntities) {
      if (item.collected || item.exploded || !item.frame) continue;
      const ex = item.worldX - renderWorldX;
      if (ex < cullMin || ex > cullMax) continue;
      if (item.isObstacle) {
        this.drawFrame(item.sheet, item.frame, ex, groundY, 'bottom', item.scaleX, 1);
      } else {
        const alt = clamp(item.worldY - 140, 25, 120);
        this.drawFrame(item.sheet, item.frame, ex, groundY - alt, 'center', item.scaleX, 1);
      }
    }

    for (const fragment of level.activeFragments) {
      const resolved = this.assets.frame(fragment.sheet, fragment.frame);
      if (!resolved) continue;
      const image = this.assets.image(resolved.sheet);
      if (!image) continue;
      const [rx, ry, rw, rh, sw, sh, cx, cy, trimmed] = resolved.frame;
      const drawW = trimmed ? sw : rw;
      const drawH = trimmed ? sh : rh;
      const ox = trimmed ? cx : 0;
      const oy = trimmed ? cy : 0;
      const fx = fragment.prevX + (fragment.x - fragment.prevX) * alpha;
      const fy = fragment.prevY + (fragment.y - fragment.prevY) * alpha;
      const angle = fragment.prevAngle + (fragment.angle - fragment.prevAngle) * alpha;
      const ctx = this.ctx;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(angle);
      ctx.drawImage(image, rx, ry, rw, rh, -drawW * 0.5 + ox, -drawH * 0.5 + oy, rw, rh);
      ctx.restore();
    }
  }

  private drawHero(model: RenderModel): void {
    const hero = model.hero;
    const groundY = hero.groundY;
    const alpha = clamp(model.alpha, 0, 1);
    const season = seasonalFrames(model.season);

    for (const p of hero.dustParticles) this.drawParticle(p, alpha);

    const pigAlt = hero.prevPigAltitude + (hero.pigAltitude - hero.prevPigAltitude) * alpha;
    const monkeyAlt = hero.prevMonkeyAltitude + (hero.monkeyAltitude - hero.prevMonkeyAltitude) * alpha;
    const feetY = groundY - pigAlt;
    const monkeyBaseY = feetY - 42 - monkeyAlt;
    const monkeyBaseX = hero.baseX - 23;

    if (!hero.isCrashing) {
      const pigShadow = this.assets.frame('pig_frames.kss', 'shadow_pig.png');
      if (pigShadow) {
        const scale = Math.max(0.4, 1 - pigAlt / 200);
        this.drawFrame('pig_frames.kss', 'shadow_pig.png', hero.baseX, groundY, 'center', scale, scale);
      }
      if (!hero.monkeyGrounded) {
        const monkeyShadow = this.assets.frame('intro_anim_sprite_sheet.kss', 'shadow_monkey.png');
        if (monkeyShadow) {
          const scale = Math.max(0.4, 1 - monkeyAlt / 200);
          this.drawFrame(
            'intro_anim_sprite_sheet.kss',
            'shadow_monkey.png',
            monkeyBaseX,
            feetY - 42,
            'center',
            scale,
            scale,
          );
        }
      }

      let pigFrame: string;
      let pigOverlay: string | null = null;
      if (!hero.pigGrounded) {
        pigFrame = hero.monkeyGrounded ? 'pig_jump.png' : 'pig_jump_tail_pull.png';
        pigOverlay = hero.monkeyGrounded ? (season?.pigJump ?? null) : (season?.pigJumpTail ?? null);
      } else {
        const index = clamp(hero.animFrame, 0, 6);
        pigFrame = HERO_FRAMES.pigRun[index];
        pigOverlay = season?.pigRun[index] ?? null;
      }
      const pigScaleX = hero.prevPigScaleX + (hero.pigScaleX - hero.prevPigScaleX) * alpha;
      const pigScaleY = hero.prevPigScaleY + (hero.pigScaleY - hero.prevPigScaleY) * alpha;
      this.drawCharacterPair(
        'pig_frames.kss',
        pigFrame,
        season?.pigSheet ?? null,
        pigOverlay,
        hero.baseX,
        feetY,
        pigScaleX,
        pigScaleY,
      );

      let monkeyFrame: string;
      let monkeyOverlay: string | null = null;
      if (!hero.monkeyGrounded) {
        const index = clamp(Math.trunc(5 - (hero.monkeyVy + 400) / 200), 1, 5);
        monkeyFrame = HERO_FRAMES.monkeyJump[index - 1];
        monkeyOverlay = season?.monkeyJump[index - 1] ?? null;
      } else if (!hero.pigGrounded) {
        monkeyFrame = 'monkey_tail_pull.png';
        monkeyOverlay = season?.monkeyTail ?? null;
      } else if (hero.monkeyBouncing) {
        const index = clamp(hero.bounceFrameIdx, 0, 4);
        monkeyFrame = HERO_FRAMES.monkeyBounce[index];
        monkeyOverlay = season?.monkeyBounce[index] ?? null;
      } else {
        const index = clamp(hero.animFrame, 0, 6);
        monkeyFrame = HERO_FRAMES.monkeyRide[index];
        monkeyOverlay = season?.monkeyRide[index] ?? null;
      }
      const monkeyScaleX = hero.prevMonkeyScaleX + (hero.monkeyScaleX - hero.prevMonkeyScaleX) * alpha;
      const monkeyScaleY = hero.prevMonkeyScaleY + (hero.monkeyScaleY - hero.prevMonkeyScaleY) * alpha;
      this.drawCharacterPair(
        'monkey_frames_iphone.kss',
        monkeyFrame,
        season?.monkeySheet ?? null,
        monkeyOverlay,
        monkeyBaseX,
        monkeyBaseY,
        monkeyScaleX,
        monkeyScaleY,
      );
    } else {
      const crashRot = hero.prevCrashRot + (hero.crashRot - hero.prevCrashRot) * alpha;
      const crashX = hero.prevMonkeyCrashX + (hero.monkeyCrashX - hero.prevMonkeyCrashX) * alpha;
      const crashY = hero.prevMonkeyCrashY + (hero.monkeyCrashY - hero.prevMonkeyCrashY) * alpha;
      const crashMonkeyRot = hero.prevMonkeyCrashRot + (hero.monkeyCrashRot - hero.prevMonkeyCrashRot) * alpha;

      this.drawCharacterPairRotated(
        'pig_frames.kss',
        'pig_crash.png',
        season?.pigSheet ?? null,
        season?.pigCrash ?? null,
        hero.baseX,
        groundY,
        crashRot,
      );
      this.drawCharacterPairRotated(
        'monkey_frames_iphone.kss',
        'monkey_fall_1.png',
        season?.monkeySheet ?? null,
        season?.monkeyFall ?? null,
        hero.baseX + crashX,
        groundY - crashY,
        crashMonkeyRot,
      );
    }

    for (const p of hero.flameParticles) this.drawParticle(p, alpha);
  }

  private drawParticle(p: Particle, alpha: number): void {
    const life = clamp(p.life / p.maxLife, 0, 1);
    const x = p.prevX + (p.x - p.prevX) * alpha;
    const y = p.prevY + (p.y - p.prevY) * alpha;
    const [r, g, b, a] = p.color;
    this.ctx.globalAlpha = life * a;
    this.ctx.fillStyle = `rgb(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)})`;
    this.ctx.beginPath();
    this.ctx.arc(x, y, p.radius, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.globalAlpha = 1;
  }

  private drawHud(model: RenderModel): void {
    const font = this.assets.font('hvd_44');
    const small = this.assets.font('hvd_20_wht') ?? font;
    if (!font || !small) return;
    const session = model.session;

    this.ctx.fillStyle = 'rgba(0,0,0,0.16)';
    this.ctx.fillRect(0, 0, this.viewW, 42);

    this.drawFrame('menus/ui_sprite_sheet.kss', 'coins_collected_icon.png', 60, 23, 'center');
    small.drawShadowed(this.ctx, String(session.coins), 78, 30, 17, '#ffffff');
    font.drawShadowed(this.ctx, `SCORE ${session.score}`, this.viewW - 12, 30, 17, '#ffffff', 'right');

    if (session.streak > 1) {
      this.drawFrame('menus/ui_sprite_sheet.kss', 'banana_streak_icon.png', this.viewW - 72, 57, 'center');
      font.drawShadowed(this.ctx, `x${session.streak}`, this.viewW - 54, 64, 16, '#fff3b0');
    }

    if (model.hero.isInvincible) {
      const maxW = 150;
      const barH = 7;
      const ratio = clamp(model.hero.invincibleTimer / 8, 0, 1);
      const x = (this.viewW - maxW) / 2;
      const y = 10;
      this.ctx.fillStyle = 'rgba(0,0,0,0.35)';
      this.ctx.fillRect(x - 1, y - 1, maxW + 2, barH + 2);
      this.ctx.fillStyle = '#ff4a1c';
      this.ctx.fillRect(x, y, maxW * ratio, barH);
      this.ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      this.ctx.lineWidth = 1;
      this.ctx.strokeRect(x + 0.5, y + 0.5, maxW - 1, barH - 1);
      small.drawShadowed(this.ctx, 'BOOST', this.viewW / 2, y + 22, 10, '#ffffff', 'center');
    }
  }
}
