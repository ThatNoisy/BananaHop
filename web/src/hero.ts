import { Rng, moveToward, rect } from './math';
import type { Particle, Rect, Season } from './types';

const PIG_RUN = 7;

export class Hero {
  season: Season = 'default';
  baseX = 150;
  groundY = 240;

  pigAltitude = 0;
  pigVy = 0;
  pigIsJumping = false;
  pigGrounded = true;
  pigJumpPressed = false;
  pigCoyoteTimer = 0;
  private pigJumpBufferTimer = 0;

  monkeyAltitude = 0;
  monkeyVy = 0;
  monkeyIsJumping = false;
  monkeyGrounded = true;
  monkeyJumpPressed = false;
  private monkeyJumpBufferTimer = 0;

  monkeyBouncing = false;
  bounceFrameIdx = 0;
  bounceTimer = 0;

  animTimer = 0;
  animFrame = 0;

  warbleTimer = 5;
  screechTimer = 7;

  dustTimer = 0;
  readonly dustParticles: Particle[] = [];

  isCrashing = false;
  crashTimer = 0;
  crashRot = 0;
  monkeyCrashX = -23;
  monkeyCrashY = 42;
  monkeyCrashVx = 140;
  monkeyCrashVy = 420;
  monkeyCrashRot = 0;

  prevPigAltitude = 0;
  prevMonkeyAltitude = 0;
  prevCrashRot = 0;
  prevMonkeyCrashX = -23;
  prevMonkeyCrashY = 42;
  prevMonkeyCrashRot = 0;

  pigScaleX = 1;
  pigScaleY = 1;
  prevPigScaleX = 1;
  prevPigScaleY = 1;
  monkeyScaleX = 1;
  monkeyScaleY = 1;
  prevMonkeyScaleX = 1;
  prevMonkeyScaleY = 1;

  isInvincible = false;
  invincibleTimer = 0;
  readonly flameParticles: Particle[] = [];

  private readonly rng = new Rng();
  private readonly playSound: (name: string) => void;

  constructor(playSound: (name: string) => void) {
    this.playSound = playSound;
  }

  reset(): void {
    this.pigAltitude = 0;
    this.pigVy = 0;
    this.pigIsJumping = false;
    this.pigGrounded = true;
    this.pigJumpPressed = false;
    this.pigJumpBufferTimer = 0;

    this.monkeyAltitude = 0;
    this.monkeyVy = 0;
    this.monkeyIsJumping = false;
    this.monkeyGrounded = true;
    this.monkeyJumpPressed = false;
    this.monkeyJumpBufferTimer = 0;

    this.monkeyBouncing = false;
    this.bounceFrameIdx = 0;
    this.bounceTimer = 0;
    this.animTimer = 0;
    this.animFrame = 0;
    this.warbleTimer = this.rng.range(3, 7);
    this.screechTimer = this.rng.range(4, 8);
    this.dustTimer = 0;
    this.dustParticles.length = 0;

    this.isCrashing = false;
    this.crashTimer = 0;
    this.crashRot = 0;
    this.monkeyCrashX = -23;
    this.monkeyCrashY = 42;
    this.monkeyCrashVx = 140;
    this.monkeyCrashVy = 420;
    this.monkeyCrashRot = 0;

    this.prevPigAltitude = 0;
    this.prevMonkeyAltitude = 0;
    this.prevCrashRot = 0;
    this.prevMonkeyCrashX = -23;
    this.prevMonkeyCrashY = 42;
    this.prevMonkeyCrashRot = 0;

    this.pigScaleX = 1;
    this.pigScaleY = 1;
    this.prevPigScaleX = 1;
    this.prevPigScaleY = 1;
    this.monkeyScaleX = 1;
    this.monkeyScaleY = 1;
    this.prevMonkeyScaleX = 1;
    this.prevMonkeyScaleY = 1;

    this.isInvincible = false;
    this.invincibleTimer = 0;
    this.flameParticles.length = 0;
  }

  pressPigJump(): void {
    if (this.isCrashing) return;
    this.pigJumpPressed = true;
    if (this.pigGrounded) this.executePigJump();
    else this.pigJumpBufferTimer = 0.12;
  }

  private executePigJump(): void {
    this.pigGrounded = false;
    this.pigIsJumping = true;
    this.pigVy = 620;
    this.pigScaleX = 0.85;
    this.pigScaleY = 1.18;
    this.pigJumpBufferTimer = 0;
    this.playSound('pig_boing.wav');
  }

  releasePigJump(): void {
    this.pigJumpPressed = false;
    if (this.pigIsJumping && this.pigVy > 260) this.pigVy = 260;
  }

  pressMonkeyJump(): void {
    if (this.isCrashing) return;
    this.monkeyJumpPressed = true;
    if (this.monkeyGrounded) this.executeMonkeyJump();
    else this.monkeyJumpBufferTimer = 0.12;
  }

  private executeMonkeyJump(): void {
    this.monkeyGrounded = false;
    this.monkeyIsJumping = true;
    this.monkeyBouncing = false;
    this.monkeyVy = 560;
    this.monkeyScaleX = 0.86;
    this.monkeyScaleY = 1.16;
    this.monkeyJumpBufferTimer = 0;
    this.playSound('monkey_boing.wav');
  }

  releaseMonkeyJump(): void {
    this.monkeyJumpPressed = false;
    if (this.monkeyIsJumping && this.monkeyVy > 240) this.monkeyVy = 240;
  }

  makeInvincible(duration = 8): void {
    this.isInvincible = true;
    this.invincibleTimer = duration;
  }

  reviveWithWings(): void {
    this.isCrashing = false;
    this.crashTimer = 0;
    this.crashRot = 0;
    this.prevCrashRot = 0;

    this.monkeyCrashX = -23;
    this.monkeyCrashY = 42;
    this.monkeyCrashVx = 140;
    this.monkeyCrashVy = 420;
    this.monkeyCrashRot = 0;
    this.prevMonkeyCrashX = -23;
    this.prevMonkeyCrashY = 42;
    this.prevMonkeyCrashRot = 0;

    this.pigGrounded = false;
    this.pigIsJumping = true;
    this.pigJumpPressed = false;
    this.pigJumpBufferTimer = 0;
    this.pigAltitude = Math.max(this.pigAltitude, 48);
    this.prevPigAltitude = this.pigAltitude;
    this.pigVy = 520;

    this.monkeyGrounded = false;
    this.monkeyIsJumping = true;
    this.monkeyBouncing = false;
    this.monkeyJumpPressed = false;
    this.monkeyJumpBufferTimer = 0;
    this.monkeyAltitude = Math.max(this.monkeyAltitude, 36);
    this.prevMonkeyAltitude = this.monkeyAltitude;
    this.monkeyVy = 420;

    this.makeInvincible(4);
    this.spawnFlames(18, 60);
    this.playSound('angelwings.wav');
  }

  crash(): void {
    if (this.isCrashing) return;
    this.isCrashing = true;
    this.crashTimer = 0;
    this.monkeyCrashX = -23;
    this.monkeyCrashY = 42 + this.monkeyAltitude;
    this.monkeyCrashVx = 180;
    this.monkeyCrashVy = 450;
    this.prevCrashRot = this.crashRot;
    this.prevMonkeyCrashX = this.monkeyCrashX;
    this.prevMonkeyCrashY = this.monkeyCrashY;
    this.prevMonkeyCrashRot = this.monkeyCrashRot;
    this.playSound('Baby Monkey Wahhh (v1).wav');
    this.playSound('splat8.wav');
  }

  capturePreviousState(): void {
    this.prevPigAltitude = this.pigAltitude;
    this.prevMonkeyAltitude = this.monkeyAltitude;
    this.prevCrashRot = this.crashRot;
    this.prevMonkeyCrashX = this.monkeyCrashX;
    this.prevMonkeyCrashY = this.monkeyCrashY;
    this.prevMonkeyCrashRot = this.monkeyCrashRot;
    this.prevPigScaleX = this.pigScaleX;
    this.prevPigScaleY = this.pigScaleY;
    this.prevMonkeyScaleX = this.monkeyScaleX;
    this.prevMonkeyScaleY = this.monkeyScaleY;
  }

  update(dt: number, particlesEnabled = true): void {
    if (!particlesEnabled) {
      this.dustParticles.length = 0;
      this.flameParticles.length = 0;
    }

    if (this.isCrashing) {
      this.crashTimer += dt;
      this.crashRot = Math.min(Math.PI * 0.5, this.crashRot + Math.PI * 2 * dt);
      this.monkeyCrashX += this.monkeyCrashVx * dt;
      this.monkeyCrashY += this.monkeyCrashVy * dt;
      this.monkeyCrashVy -= 1000 * dt;
      this.monkeyCrashRot += Math.PI * 2.5 * dt;
      if (this.monkeyCrashY < 0) {
        this.monkeyCrashY = 0;
        this.monkeyCrashVx = Math.max(0, this.monkeyCrashVx - 300 * dt);
      }
      return;
    }

    if (this.pigJumpBufferTimer > 0) {
      this.pigJumpBufferTimer -= dt;
      if (this.pigGrounded && this.pigJumpBufferTimer > 0) this.executePigJump();
    }
    if (this.monkeyJumpBufferTimer > 0) {
      this.monkeyJumpBufferTimer -= dt;
      if (this.monkeyGrounded && this.monkeyJumpBufferTimer > 0) this.executeMonkeyJump();
    }

    if (this.isInvincible) {
      this.invincibleTimer -= dt;
      if (this.invincibleTimer <= 0) this.isInvincible = false;
      if (particlesEnabled && this.rng.next() < 0.4 && this.flameParticles.length < 80) {
        this.flameParticles.push({
          x: this.baseX + this.rng.range(-30, 20),
          y: this.groundY - this.pigAltitude - this.rng.range(10, 40),
          prevX: 0,
          prevY: 0,
          vx: this.rng.range(-100, -30),
          vy: this.rng.range(-20, 30),
          radius: this.rng.range(3, 7),
          life: 0.35,
          maxLife: 0.35,
          color: [1, this.rng.range(0.2, 0.8), 0, 0.8],
        });
        const p = this.flameParticles[this.flameParticles.length - 1];
        p.prevX = p.x;
        p.prevY = p.y;
      }
    }

    for (let i = this.flameParticles.length - 1; i >= 0; i -= 1) {
      const p = this.flameParticles[i];
      p.prevX = p.x;
      p.prevY = p.y;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.flameParticles.splice(i, 1);
    }

    this.animTimer += dt;
    if (this.animTimer >= 0.08) {
      this.animTimer = 0;
      this.animFrame = (this.animFrame + 1) % PIG_RUN;
    }

    if (this.pigGrounded) this.pigCoyoteTimer = 0.08;
    else this.pigCoyoteTimer = Math.max(0, this.pigCoyoteTimer - dt);

    this.pigScaleX = moveToward(this.pigScaleX, 1, 2.5 * dt);
    this.pigScaleY = moveToward(this.pigScaleY, 1, 2.5 * dt);
    this.monkeyScaleX = moveToward(this.monkeyScaleX, 1, 2.5 * dt);
    this.monkeyScaleY = moveToward(this.monkeyScaleY, 1, 2.5 * dt);

    if (!this.pigGrounded) {
      this.pigAltitude += this.pigVy * dt;
      const gravity = Math.abs(this.pigVy) < 80 ? 680 : this.pigVy < 0 ? 1320 : 1100;
      this.pigVy -= gravity * dt;
      if (this.pigAltitude <= 0) {
        this.pigAltitude = 0;
        this.pigVy = 0;
        this.pigGrounded = true;
        this.pigIsJumping = false;
        this.pigScaleX = 1.25;
        this.pigScaleY = 0.78;
      }
    } else {
      this.pigAltitude = 0;
    }

    if (!this.monkeyGrounded) {
      this.monkeyAltitude += this.monkeyVy * dt;
      const gravity = Math.abs(this.monkeyVy) < 70 ? 640 : this.monkeyVy < 0 ? 1260 : 1050;
      this.monkeyVy -= gravity * dt;
      if (this.monkeyAltitude <= 0) {
        this.monkeyAltitude = 0;
        this.monkeyVy = 0;
        this.monkeyGrounded = true;
        this.monkeyIsJumping = false;
        this.monkeyBouncing = true;
        this.bounceFrameIdx = 0;
        this.bounceTimer = 0;
        this.monkeyScaleX = 1.24;
        this.monkeyScaleY = 0.8;
      }
    } else {
      this.monkeyAltitude = 0;
    }

    if (this.monkeyBouncing) {
      this.bounceTimer += dt;
      if (this.bounceTimer >= 0.06) {
        this.bounceTimer = 0;
        this.bounceFrameIdx += 1;
        if (this.bounceFrameIdx >= 5) this.monkeyBouncing = false;
      }
    }

    if (this.pigGrounded && particlesEnabled) {
      this.dustTimer += dt;
      if (this.dustTimer >= 0.12 && this.dustParticles.length < 80) {
        this.dustTimer = 0;
        const p: Particle = {
          x: this.baseX - 25,
          y: this.groundY - 2,
          prevX: 0,
          prevY: 0,
          vx: this.rng.range(-60, -20),
          vy: this.rng.range(-20, -5),
          radius: this.rng.range(2, 5),
          life: 0.4,
          maxLife: 0.4,
          color: [0.82, 0.76, 0.63, 0.8],
        };
        p.prevX = p.x;
        p.prevY = p.y;
        this.dustParticles.push(p);
      }
    }

    for (let i = this.dustParticles.length - 1; i >= 0; i -= 1) {
      const p = this.dustParticles[i];
      p.prevX = p.x;
      p.prevY = p.y;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.dustParticles.splice(i, 1);
    }

    this.warbleTimer -= dt;
    if (this.warbleTimer <= 0) {
      this.playSound('piggie_warble.wav');
      this.warbleTimer = this.rng.range(6, 14);
    }
    this.screechTimer -= dt;
    if (this.screechTimer <= 0) {
      this.playSound('Monkey screech single_BLASTWAVEFX_10247.wav');
      this.screechTimer = this.rng.range(8, 18);
    }
  }

  getPigCollider(): Rect {
    const feetY = this.groundY - this.pigAltitude;
    return rect(this.baseX - 18, feetY - 30, 36, 28);
  }

  getPrevPigCollider(): Rect {
    const feetY = this.groundY - this.prevPigAltitude;
    return rect(this.baseX - 18, feetY - 30, 36, 28);
  }

  getSweptPigCollider(): Rect {
    const a = this.getPrevPigCollider();
    const b = this.getPigCollider();
    return {
      x: Math.min(a.x, b.x),
      y: Math.min(a.y, b.y),
      w: Math.max(a.x + a.w, b.x + b.w) - Math.min(a.x, b.x),
      h: Math.max(a.y + a.h, b.y + b.h) - Math.min(a.y, b.y),
    };
  }

  getMonkeyCollider(): Rect {
    const feetY = this.groundY - this.pigAltitude;
    const monkeyBaseY = feetY - 42 - this.monkeyAltitude;
    return rect(this.baseX - 31, monkeyBaseY - 22, 18, 20);
  }

  getPrevMonkeyCollider(): Rect {
    const feetY = this.groundY - this.prevPigAltitude;
    const monkeyBaseY = feetY - 42 - this.prevMonkeyAltitude;
    return rect(this.baseX - 31, monkeyBaseY - 22, 18, 20);
  }

  getSweptMonkeyCollider(): Rect {
    const a = this.getPrevMonkeyCollider();
    const b = this.getMonkeyCollider();
    return {
      x: Math.min(a.x, b.x),
      y: Math.min(a.y, b.y),
      w: Math.max(a.x + a.w, b.x + b.w) - Math.min(a.x, b.x),
      h: Math.max(a.y + a.h, b.y + b.h) - Math.min(a.y, b.y),
    };
  }

  getPickupCollectorCollider(): Rect {
    const feetY = this.groundY - this.pigAltitude;
    const topY = feetY - 42 - this.monkeyAltitude - 26;
    const bottomY = feetY + 4;
    const h = Math.max(36, bottomY - topY);
    return rect(this.baseX - 38, topY, 68, h);
  }

  getPrevPickupCollectorCollider(): Rect {
    const feetY = this.groundY - this.prevPigAltitude;
    const topY = feetY - 42 - this.prevMonkeyAltitude - 26;
    const bottomY = feetY + 4;
    const h = Math.max(36, bottomY - topY);
    return rect(this.baseX - 38, topY, 68, h);
  }

  private spawnFlames(count: number, cap: number): void {
    for (let i = 0; i < count && this.flameParticles.length < cap; i += 1) {
      const p: Particle = {
        x: this.baseX + this.rng.range(-28, 28),
        y: this.groundY - this.pigAltitude - this.rng.range(12, 56),
        prevX: 0,
        prevY: 0,
        vx: this.rng.range(-140, 140),
        vy: this.rng.range(-160, 40),
        radius: this.rng.range(3, 6.5),
        life: 0.55,
        maxLife: 0.55,
        color: i % 2 === 0 ? [1, 0.96, 0.75, 0.95] : [1, 1, 1, 0.95],
      };
      p.prevX = p.x;
      p.prevY = p.y;
      this.flameParticles.push(p);
    }
  }
}

export const HERO_FRAMES = {
  pigRun: [
    'pig_run_1.png',
    'pig_run_2.png',
    'pig_run_3.png',
    'pig_run_4.png',
    'pig_run_5.png',
    'pig_run_6.png',
    'pig_run_7.png',
  ],
  monkeyRide: [
    'monkey_ride_1.png',
    'monkey_ride_2.png',
    'monkey_ride_3.png',
    'monkey_ride_4.png',
    'monkey_ride_5.png',
    'monkey_ride_6.png',
    'monkey_ride_7.png',
  ],
  monkeyJump: [
    'monkey_jump_1.png',
    'monkey_jump_2.png',
    'monkey_jump_3.png',
    'monkey_jump_4.png',
    'monkey_jump_5.png',
  ],
  monkeyBounce: [
    'monkey_bounce_1.png',
    'monkey_bounce_2.png',
    'monkey_bounce_3.png',
    'monkey_bounce_4.png',
    'monkey_bounce_5.png',
  ],
} as const;

export const SEASON_FRAMES = {
  halloween: {
    pigSheet: 'halloween/halloween_costume_sprite_sheet.kss',
    monkeySheet: 'halloween/halloween_costume_sprite_sheet.kss',
    pigRun: [
      'franken_pig_run_1.png', 'franken_pig_run_2.png', 'franken_pig_run_3.png',
      'franken_pig_run_4.png', 'franken_pig_run_5.png', 'franken_pig_run_6.png',
      'franken_pig_run_7.png',
    ],
    monkeyRide: [
      'pumpkin_monkey_ride_1.png', 'pumpkin_monkey_ride_2.png', 'pumpkin_monkey_ride_3.png',
      'pumpkin_monkey_ride_4.png', 'pumpkin_monkey_ride_5.png', 'pumpkin_monkey_ride_6.png',
      'pumpkin_monkey_ride_7.png',
    ],
    monkeyJump: [
      'pumpkin_monkey_jump_1.png', 'pumpkin_monkey_jump_2.png', 'pumpkin_monkey_jump_3.png',
      'pumpkin_monkey_jump_4.png', 'pumpkin_monkey_jump_5.png',
    ],
    monkeyBounce: [
      'pumpkin_monkey_bounce_1.png', 'pumpkin_monkey_bounce_2.png', 'pumpkin_monkey_bounce_3.png',
      'pumpkin_monkey_bounce_4.png', 'pumpkin_monkey_bounce_5.png',
    ],
    pigJump: 'franken_pig_jump.png',
    pigJumpTail: 'franken_pig_jump_tail_pull.png',
    pigCrash: 'franken_pig_crash.png',
    monkeyTail: 'pumpkin_monkey_tail_pull.png',
    monkeyFall: 'pumpkin_monkey_fall_1.png',
  },
  christmas: {
    pigSheet: 'x_mas/x_mas_animations.kss',
    monkeySheet: 'x_mas/x_mas_animations.kss',
    pigRun: [
      'x_mas_pig_run_1.png', 'x_mas_pig_run_2.png', 'x_mas_pig_run_3.png',
      'x_mas_pig_run_4.png', 'x_mas_pig_run_5.png', 'x_mas_pig_run_6.png',
      'x_mas_pig_run_7.png',
    ],
    monkeyRide: [
      'x_mas_monkey_ride_1.png', 'x_mas_monkey_ride_2.png', 'x_mas_monkey_ride_3.png',
      'x_mas_monkey_ride_4.png', 'x_mas_monkey_ride_5.png', 'x_mas_monkey_ride_6.png',
      'x_mas_monkey_ride_7.png',
    ],
    monkeyJump: [
      'x_mas_monkey_jump_1.png', 'x_mas_monkey_jump_2.png', 'x_mas_monkey_jump_3.png',
      'x_mas_monkey_jump_4.png', 'x_mas_monkey_jump_5.png',
    ],
    monkeyBounce: [
      'x_mas_monkey_bounce_1.png', 'x_mas_monkey_bounce_2.png', 'x_mas_monkey_bounce_3.png',
      'x_mas_monkey_bounce_4.png', 'x_mas_monkey_bounce_5.png',
    ],
    pigJump: 'x_mas_pig_jump.png',
    pigJumpTail: 'x_mas_pig_jump_tail_pull.png',
    pigCrash: 'x_mas_pig_crash.png',
    monkeyTail: 'x_mas_monkey_tail_pull.png',
    monkeyFall: 'x_mas_monkey_fall_1.png',
  },
} as const;
