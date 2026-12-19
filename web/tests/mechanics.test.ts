import { describe, expect, it } from 'vitest';
import { GameAssets } from '../src/assets';
import { Hero } from '../src/hero';
import { LevelManager } from '../src/level';
import { continuousCollision, rect } from '../src/math';

const assets = new GameAssets();

describe('content extraction', () => {
  it('contains the source areas and every referenced sprite', () => {
    expect(Object.keys(assets.content.areas).length).toBeGreaterThan(60);
    expect(assets.content.potentialAreas.length).toBeGreaterThan(20);
    for (const items of Object.values(assets.content.areas)) {
      for (const item of items) {
        if (item.sheet && item.frame) {
          const sheet = assets.content.sheets[item.sheet];
          expect(sheet, `${item.prefab} references ${item.sheet}`).toBeTruthy();
          expect(sheet.frames[item.frame], `${item.frame} in ${item.sheet}`).toBeTruthy();
        }
      }
    }
  });

  it('contains the source trims and source sizes', () => {
    const pig = assets.content.sheets['pig_frames.kss'].frames['pig_run_1.png'];
    expect(pig[4]).toBe(97);
    expect(pig[5]).toBe(78);
    const xmas = assets.content.sheets['x_mas/x_mas_animations.kss'].frames['x_mas_pig_jump.png'];
    expect(xmas[4]).toBe(97);
    expect(xmas[5]).toBe(78);
  });
});

describe('LevelManager', () => {
  it('starts with two safe areas and three generated sections', () => {
    const level = new LevelManager(assets.content, 1234);
    level.reset();
    expect(level.activeTerrains.length).toBeGreaterThanOrEqual(2);
    expect(level.nextSpawnX).toBe(2400);
    expect(level.activeEntities.every((item) => !item.isObstacle || item.worldX > 0)).toBe(true);
  });

  it('spawns ahead and culls behind as the world moves', () => {
    const level = new LevelManager(assets.content, 9);
    level.reset();
    for (let i = 0; i < 120; i += 1) level.update(1 / 60, 250);
    expect(level.currentWorldX).toBeCloseTo(500, 1);
    expect(level.nextSpawnX).toBeGreaterThan(level.currentWorldX + 700);
    expect(level.activeTerrains.length).toBeGreaterThan(0);
  });

  it('uses the source obstacle collision boxes', () => {
    const level = new LevelManager(assets.content);
    const fence = {
      ...assets.content.areas['areas/fenceArea.kfab'].find((item) => item.prefab.includes('fence'))!,
      worldX: 240,
      worldY: 0,
      collected: false,
      exploded: false,
    };
    expect(fence).toBeTruthy();
    const box = level.getObstacleCollider(fence);
    expect(box.w).toBe(44);
    expect(box.h).toBe(68);
    expect(box.y + box.h).toBe(240);
  });

  it('explodes an obstacle into debris', () => {
    const level = new LevelManager(assets.content);
    const bush = {
      ...assets.content.areas['areas/bushArea.kfab'].find((item) => item.prefab.includes('bush'))!,
      worldX: 200,
      worldY: 0,
      collected: false,
      exploded: false,
    };
    level.explodeObstacle(bush, () => undefined);
    expect(bush.exploded).toBe(true);
    expect(level.activeFragments.length).toBeGreaterThan(0);
  });
});

describe('continuous collision', () => {
  it('catches a fast object crossing a thin obstacle between frames', () => {
    const prev = rect(100, 210, 36, 28);
    const curr = rect(180, 210, 36, 28);
    const wall = rect(150, 180, 10, 60);
    expect(continuousCollision(prev, curr, wall)).toBe(true);
    expect(continuousCollision(prev, curr, rect(150, 20, 10, 20))).toBe(false);
  });
});

describe('Hero jumps', () => {
  it('jumps independently and lands under the source gravity', () => {
    const pig = new Hero(() => undefined);
    pig.reset();
    pig.pressMonkeyJump();
    expect(pig.monkeyGrounded).toBe(false);
    expect(pig.pigGrounded).toBe(true);
    for (let i = 0; i < 300; i += 1) pig.update(1 / 60);
    expect(pig.monkeyGrounded).toBe(true);
    expect(pig.monkeyAltitude).toBe(0);
    expect(pig.pigGrounded).toBe(true);
  });

  it('clamps a released jump to the short-hop velocity', () => {
    const pig = new Hero(() => undefined);
    pig.reset();
    pig.pressPigJump();
    pig.releasePigJump();
    expect(pig.pigVy).toBe(260);
  });

  it('buffers a jump pressed just before landing', () => {
    const hero = new Hero(() => undefined);
    hero.reset();
    hero.pressPigJump();
    let guard = 0;
    while ((hero.pigGrounded || hero.pigVy > 0 || hero.pigAltitude > 30) && guard < 240) {
      hero.update(1 / 60);
      guard += 1;
    }
    hero.pressPigJump();
    for (let i = 0; i < 12; i += 1) hero.update(1 / 60);
    expect(hero.pigGrounded).toBe(false);
  });
});
