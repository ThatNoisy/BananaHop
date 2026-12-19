export type PickupType = 'none' | 'banana' | 'ripe' | 'coin' | 'pepper' | 'gem';

/** [x, y, width, height, sourceWidth, sourceHeight, colorX, colorY, trimmed] */
export type FrameTuple = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

export interface SheetData {
  image: string;
  frames: Record<string, FrameTuple>;
}

export interface AreaItemData {
  prefab: string;
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  frame: string | null;
  sheet: string | null;
  isObstacle: boolean;
  isPickup: boolean;
  isTerrain: boolean;
  pickupType: PickupType;
  boundsW: number;
  boundsH: number;
  boundsXOff: number;
  boundsYOff: number;
  sound: string | null;
  fragments: Array<[string, string | null]>;
}

export interface ContentData {
  logicalWidth: number;
  logicalHeight: number;
  groundY: number;
  baseSpeed: number;
  pixelsPerDistancePoint: number;
  difficultyTimes: number[];
  potentialAreas: string[][][];
  bonusAreas: string[];
  halloweenAreas: string[];
  christmasAreas: string[];
  defaultFallbackAreas: string[];
  singleBushFallback: string[];
  areas: Record<string, AreaItemData[]>;
  sheets: Record<string, SheetData>;
  requiredSheets: string[];
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Particle {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
  color: [number, number, number, number];
}

export interface LevelItemRuntime extends AreaItemData {
  worldX: number;
  worldY: number;
  collected: boolean;
  exploded: boolean;
}

export interface DebrisRuntime {
  frame: string;
  sheet: string | null;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  angle: number;
  prevAngle: number;
  vrot: number;
  life: number;
}

export type Season = 'default' | 'halloween' | 'christmas' | 'super' | 'dojo';
