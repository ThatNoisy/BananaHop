import type { Rect } from './types';

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

export const moveToward = (value: number, target: number, delta: number): number => {
  if (value < target) return Math.min(value + delta, target);
  if (value > target) return Math.max(value - delta, target);
  return target;
};

export const wrap = (value: number, period: number): number =>
  ((value % period) + period) % period;

export const lerpWrapped = (prev: number, curr: number, alpha: number, period: number): number => {
  let diff = curr - prev;
  if (diff < -period * 0.5) diff += period;
  return wrap(prev + diff * alpha, period);
};

export const rect = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });

export const intersects = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export const mergeRect = (a: Rect, b: Rect): Rect => {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  const right = Math.max(a.x + a.w, b.x + b.w);
  const bottom = Math.max(a.y + a.h, b.y + b.h);
  return { x, y, w: right - x, h: bottom - y };
};

function segmentIntersectsRect(p0x: number, p0y: number, p1x: number, p1y: number, box: Rect): boolean {
  if (
    (p0x >= box.x && p0x <= box.x + box.w && p0y >= box.y && p0y <= box.y + box.h) ||
    (p1x >= box.x && p1x <= box.x + box.w && p1y >= box.y && p1y <= box.y + box.h)
  ) {
    return true;
  }

  if (Math.max(p0x, p1x) < box.x || Math.min(p0x, p1x) > box.x + box.w) return false;
  if (Math.max(p0y, p1y) < box.y || Math.min(p0y, p1y) > box.y + box.h) return false;

  const dx = p1x - p0x;
  const dy = p1y - p0y;
  let t0 = 0;
  let t1 = 1;

  const clip = (p: number, d: number, min: number, max: number): boolean => {
    if (Math.abs(d) < 0.0001) return p >= min && p <= max;
    const inv = 1 / d;
    let near = (min - p) * inv;
    let far = (max - p) * inv;
    if (near > far) [near, far] = [far, near];
    t0 = Math.max(t0, near);
    t1 = Math.min(t1, far);
    return t0 <= t1;
  };

  if (!clip(p0x, dx, box.x, box.x + box.w)) return false;
  if (!clip(p0y, dy, box.y, box.y + box.h)) return false;
  return t0 <= t1;
}

/** Continuous collision, matching Scripts/Physics/SpatialGrid.cs. */
export const continuousCollision = (prev: Rect, curr: Rect, obstacle: Rect): boolean => {
  if (intersects(curr, obstacle)) return true;
  const swept = mergeRect(prev, curr);
  if (!intersects(swept, obstacle)) return false;

  const p0x = prev.x + prev.w * 0.5;
  const p0y = prev.y + prev.h * 0.5;
  const p1x = curr.x + curr.w * 0.5;
  const p1y = curr.y + curr.h * 0.5;
  const expanded: Rect = {
    x: obstacle.x - prev.w * 0.5,
    y: obstacle.y - prev.h * 0.5,
    w: obstacle.w + prev.w,
    h: obstacle.h + prev.h,
  };
  return segmentIntersectsRect(p0x, p0y, p1x, p1y, expanded);
};

/** Small deterministic PRNG so a seed reproduces a run. */
export class Rng {
  private state: number;

  constructor(seed = Date.now() >>> 0) {
    this.state = seed >>> 0;
  }

  seed(value: number): void {
    this.state = value >>> 0;
  }

  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }

  pick<T>(values: readonly T[]): T {
    return values[this.int(0, values.length - 1)];
  }
}
