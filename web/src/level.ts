import { content as defaultContent } from './assets';
import { Rng, clamp, rect } from './math';
import type {
  AreaItemData,
  ContentData,
  DebrisRuntime,
  LevelItemRuntime,
  Rect,
  Season,
} from './types';


export class LevelManager {
  readonly activeEntities: LevelItemRuntime[] = [];
  readonly activeTerrains: LevelItemRuntime[] = [];
  readonly activeFragments: DebrisRuntime[] = [];
  groundY = 240;
  season: Season = 'default';
  currentWorldX = 0;
  prevWorldX = 0;
  nextSpawnX = 0;
  difficultyLevel = 0;
  elapsedTime = 0;

  private readonly data: ContentData;
  private readonly rng = new Rng();
  private readonly templates = new Map<string, readonly AreaItemData[]>();
  private pacingCounter = 0;

  constructor(data: ContentData = defaultContent, seed?: number) {
    this.data = data;
    for (const [path, items] of Object.entries(data.areas)) {
      this.templates.set(path, items);
    }
    if (seed !== undefined) this.rng.seed(seed);
  }

  setSeed(seed: number): void {
    this.rng.seed(seed);
  }

  reset(): void {
    this.activeEntities.length = 0;
    this.activeTerrains.length = 0;
    this.activeFragments.length = 0;
    this.currentWorldX = 0;
    this.prevWorldX = 0;
    this.nextSpawnX = 0;
    this.difficultyLevel = 0;
    this.elapsedTime = 0;
    this.pacingCounter = 0;

    this.spawnSafeStartArea();
    this.spawnSafeStartArea();
    for (let i = 0; i < 3; i += 1) this.spawnNextArea();
  }

  capturePreviousState(): void {
    this.prevWorldX = this.currentWorldX;
    for (const fragment of this.activeFragments) {
      fragment.prevX = fragment.x;
      fragment.prevY = fragment.y;
      fragment.prevAngle = fragment.angle;
    }
  }

  private instantiate(template: AreaItemData, forceNonObstacle: boolean): LevelItemRuntime {
    return {
      ...template,
      worldX: this.nextSpawnX + template.x,
      worldY: template.y,
      isObstacle: forceNonObstacle ? false : template.isObstacle,
      collected: false,
      exploded: false,
    };
  }

  private spawnArea(path: string, forceNonObstacle = false): void {
    const items = this.templates.get(path);
    if (!items) return;
    for (const template of items) {
      const item = this.instantiate(template, forceNonObstacle);
      if (item.isTerrain) this.activeTerrains.push(item);
      else this.activeEntities.push(item);
    }
  }

  private spawnSafeStartArea(): void {
    this.spawnArea('areas/lowArea.kfab', true);
    this.nextSpawnX += 480;
  }

  private getCandidateAreas(): readonly string[] {
    const groups = this.data.potentialAreas;
    if (groups.length === 0) return this.data.defaultFallbackAreas;
    const group = groups[clamp(this.difficultyLevel, 0, groups.length - 1)];
    if (!group || group.length === 0) return this.data.singleBushFallback;
    return group[this.rng.int(0, group.length - 1)] ?? this.data.singleBushFallback;
  }

  spawnNextArea(): void {
    const candidates = this.getCandidateAreas();
    this.pacingCounter += 1;
    let chosen: string;

    if (this.pacingCounter % 7 === 0 && this.data.bonusAreas.length > 0) {
      chosen = this.rng.pick(this.data.bonusAreas);
    } else if (this.season === 'halloween' && this.rng.next() < 0.55 && this.data.halloweenAreas.length > 0) {
      chosen = this.rng.pick(this.data.halloweenAreas);
    } else if (this.season === 'christmas' && this.rng.next() < 0.55 && this.data.christmasAreas.length > 0) {
      chosen = this.rng.pick(this.data.christmasAreas);
    } else if (this.pacingCounter % 4 === 0 && this.templates.has('areas/lowArea.kfab')) {
      chosen = 'areas/lowArea.kfab';
    } else {
      chosen = candidates.length > 0 ? this.rng.pick(candidates) : 'areas/bushArea.kfab';
    }

    this.spawnArea(chosen);
    this.nextSpawnX += 480;
  }

  update(dt: number, speed: number): void {
    this.elapsedTime += dt;
    this.currentWorldX += speed * dt;

    let timeAcc = 0;
    for (let i = 0; i < this.data.difficultyTimes.length; i += 1) {
      timeAcc += this.data.difficultyTimes[i];
      if (this.elapsedTime < timeAcc) {
        this.difficultyLevel = i;
        break;
      }
    }

    while (this.nextSpawnX - this.currentWorldX < 1200) this.spawnNextArea();

    for (let i = this.activeEntities.length - 1; i >= 0; i -= 1) {
      const item = this.activeEntities[i];
      if (item.worldX - this.currentWorldX < -300 || item.collected || item.exploded) {
        this.activeEntities.splice(i, 1);
      }
    }
    for (let i = this.activeTerrains.length - 1; i >= 0; i -= 1) {
      const item = this.activeTerrains[i];
      if (item.worldX - this.currentWorldX < -600) this.activeTerrains.splice(i, 1);
    }
    for (let i = this.activeFragments.length - 1; i >= 0; i -= 1) {
      const fragment = this.activeFragments[i];
      fragment.x += fragment.vx * dt;
      fragment.y += fragment.vy * dt;
      fragment.vy += 800 * dt;
      fragment.angle += fragment.vrot * dt;
      fragment.life -= dt;
      if (fragment.life <= 0) this.activeFragments.splice(i, 1);
    }
  }

  explodeObstacle(item: LevelItemRuntime, playSound: (name: string) => void): void {
    if (item.exploded) return;
    item.exploded = true;
    if (item.sound) playSound(item.sound);

    const ox = item.worldX - this.currentWorldX;
    const oy = this.groundY - item.boundsH * 0.5;
    const sourceFragments = item.fragments.length > 0
      ? item.fragments
      : item.frame
        ? ([[item.frame, item.sheet]] as Array<[string, string | null]>)
        : [];

    if (sourceFragments.length === 0) return;
    const copies = item.fragments.length > 0 ? sourceFragments.length : 3;
    for (let i = 0; i < copies; i += 1) {
      const [frame, sheet] = sourceFragments[i % sourceFragments.length];
      this.activeFragments.push({
        frame,
        sheet,
        x: ox,
        y: oy,
        prevX: ox,
        prevY: oy,
        vx: this.rng.range(-140, 180),
        vy: this.rng.range(item.fragments.length > 0 ? -350 : -300, item.fragments.length > 0 ? -150 : -120),
        angle: this.rng.range(0, Math.PI * 2),
        prevAngle: 0,
        vrot: this.rng.range(-Math.PI * 2.5, Math.PI * 2.5),
        life: item.fragments.length > 0 ? 1.5 : 1.0,
      });
      const fragment = this.activeFragments[this.activeFragments.length - 1];
      fragment.prevAngle = fragment.angle;
    }
  }

  getObstacleCollider(item: LevelItemRuntime): Rect {
    const ox = item.worldX - this.currentWorldX;
    const key = `${item.prefab ?? item.frame ?? ''}`.toLowerCase();
    let colW: number;
    let colH: number;

    if (key.includes('fence')) {
      colW = 44;
      colH = 68;
    } else if (key.includes('bush')) {
      colW = 46;
      colH = 36;
    } else if (key.includes('hay')) {
      colW = 74;
      colH = 62;
    } else if (key.includes('camp') || key.includes('fire')) {
      colW = 52;
      colH = 38;
    } else if (key.includes('cactus')) {
      colW = 34;
      colH = 40;
    } else if (key.includes('pumpkin')) {
      colW = 36;
      colH = 34;
    } else if (key.includes('egg')) {
      colW = 48;
      colH = 58;
    } else if (key.includes('cake')) {
      colW = 54;
      colH = 56;
    } else if (key.includes('cone')) {
      colW = 30;
      colH = 38;
    } else if (key.includes('sand')) {
      colW = 50;
      colH = 42;
    } else if (key.includes('waste')) {
      colW = 38;
      colH = 44;
    } else if (key.includes('tomb')) {
      colW = 38;
      colH = 54;
    } else if (key.includes('snowman')) {
      colW = 46;
      colH = 60;
    } else if (key.includes('tree')) {
      colW = 52;
      colH = 78;
    } else if (key.includes('present')) {
      colW = 56;
      colH = 42;
    } else if (key.includes('saguaro')) {
      colW = 42;
      colH = 96;
    } else if (key.includes('trex')) {
      colW = 120;
      colH = 90;
    } else if (key.includes('unicorn')) {
      colW = 70;
      colH = 75;
    } else {
      colW = item.boundsW > 0 ? item.boundsW * 0.7 : 40;
      colH = item.boundsH > 0 ? item.boundsH * 0.7 : 40;
    }

    return rect(
      ox - colW * 0.5 + item.boundsXOff,
      this.groundY - colH + item.boundsYOff,
      colW,
      colH,
    );
  }

  getPickupCollider(item: LevelItemRuntime): Rect {
    const ix = item.worldX - this.currentWorldX;
    const alt = clamp(item.worldY - 140, 25, 120);
    const itemY = this.groundY - alt;
    const size = item.pickupType === 'pepper' || item.pickupType === 'ripe'
      ? 44
      : item.pickupType === 'banana'
        ? 42
        : item.pickupType === 'gem'
          ? 38
          : 38;
    return rect(ix - size * 0.5, itemY - size * 0.5, size, size);
  }

}
