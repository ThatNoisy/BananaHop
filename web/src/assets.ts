import rawContent from './content.json';
import type { ContentData, FrameTuple, SheetData } from './types';

export const content = rawContent as unknown as ContentData;

const assetBase = `${import.meta.env.BASE_URL}assets/`;

export function assetUrl(relativePath: string): string {
  return assetBase + relativePath.split('/').map(encodeURIComponent).join('/');
}

export interface FontGlyph {
  x: number;
  y: number;
  width: number;
  height: number;
  xOffset: number;
  yOffset: number;
  xAdvance: number;
}

export class BitmapFont {
  readonly image: HTMLImageElement;
  readonly size: number;
  readonly base: number;
  readonly lineHeight: number;
  readonly glyphs = new Map<string, FontGlyph>();

  constructor(image: HTMLImageElement, text: string) {
    this.image = image;
    let declaredSize = 0;
    let base = 0;
    let lineHeight = 0;

    for (const line of text.split(/\r?\n/)) {
      const fields = parseFields(line);
      if (line.startsWith('info ')) {
        declaredSize = Number(fields.size ?? 0);
      } else if (line.startsWith('common ')) {
        base = Number(fields.base ?? 0);
        lineHeight = Number(fields.lineHeight ?? 0);
      } else if (line.startsWith('char ')) {
        const code = Number(fields.id ?? -1);
        if (code < 0) continue;
        this.glyphs.set(String.fromCodePoint(code), {
          x: Number(fields.x ?? 0),
          y: Number(fields.y ?? 0),
          width: Number(fields.width ?? 0),
          height: Number(fields.height ?? 0),
          xOffset: Number(fields.xoffset ?? 0),
          yOffset: Number(fields.yoffset ?? 0),
          xAdvance: Number(fields.xadvance ?? 0),
        });
      }
    }

    this.size = declaredSize || 1;
    this.base = base || this.size;
    this.lineHeight = lineHeight || this.size;
  }

  measure(text: string, size: number): number {
    const scale = size / this.size;
    let width = 0;
    for (const char of text) {
      width += (this.glyphs.get(char)?.xAdvance ?? this.size * 0.5) * scale;
    }
    return width;
  }

  draw(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    baselineY: number,
    size: number,
    color: string,
    align: 'left' | 'center' | 'right' = 'left',
  ): void {
    const scale = size / this.size;
    let cursor = x;
    if (align === 'center') cursor -= this.measure(text, size) / 2;
    else if (align === 'right') cursor -= this.measure(text, size);

    ctx.save();
    ctx.fillStyle = color;
    for (const char of text) {
      const glyph = this.glyphs.get(char);
      if (!glyph) {
        cursor += this.size * 0.5 * scale;
        continue;
      }
      if (glyph.width > 0 && glyph.height > 0) {
        ctx.drawImage(
          this.image,
          glyph.x,
          glyph.y,
          glyph.width,
          glyph.height,
          cursor + glyph.xOffset * scale,
          baselineY - (this.base - glyph.yOffset) * scale,
          glyph.width * scale,
          glyph.height * scale,
        );
      }
      cursor += glyph.xAdvance * scale;
    }
    ctx.restore();
  }

  drawShadowed(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    baselineY: number,
    size: number,
    color: string,
    align: 'left' | 'center' | 'right' = 'left',
    shadow = 'rgba(0,0,0,0.62)',
  ): void {
    const offset = Math.max(1, Math.round(size * 0.055));
    this.draw(ctx, text, x + offset, baselineY + offset, size, shadow, align);
    this.draw(ctx, text, x, baselineY, size, color, align);
  }
}

function parseFields(line: string): Record<string, string> {
  const fields: Record<string, string> = {};
  const re = /([a-zA-Z]+)=("[^"]*"|\S+)/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(line))) {
    fields[match[1]] = match[2].replace(/^"|"$/g, '');
  }
  return fields;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${url}`));
    image.src = url;
  });
}

export class GameAssets {
  readonly content: ContentData;
  readonly sheets = new Map<string, SheetData>();
  readonly images = new Map<string, HTMLImageElement>();
  readonly fonts = new Map<string, BitmapFont>();
  private readonly sheetAliases = new Map<string, string>();
  private readonly frameCache = new Map<string, { sheet: string; frame: FrameTuple } | null>();
  private readonly dataUrlCache = new Map<string, string>();

  constructor(data: ContentData = content) {
    this.content = data;
    for (const [name, sheet] of Object.entries(data.sheets)) {
      this.sheets.set(name, sheet);
      this.sheetAliases.set(name, name);
      const fileName = name.split('/').pop() ?? name;
      if (!this.sheetAliases.has(fileName)) this.sheetAliases.set(fileName, name);
      const stem = fileName.replace(/\.(kss|plist)$/i, '');
      if (!this.sheetAliases.has(`${stem}.kss`)) this.sheetAliases.set(`${stem}.kss`, name);
    }
  }

  async load(onProgress?: (loaded: number, total: number) => void): Promise<void> {
    const sheetNames = this.content.requiredSheets.filter((name) => this.sheets.has(name));
    const fontNames = ['hvd_44', 'hvd_25', 'hvd_20_wht'];
    const total = sheetNames.length + fontNames.length;
    let loaded = 0;

    const bump = () => onProgress?.(++loaded, total);

    await Promise.all([
      ...sheetNames.map(async (name) => {
        const sheet = this.sheets.get(name)!;
        if (!this.images.has(sheet.image)) {
          this.images.set(sheet.image, await loadImage(assetUrl(sheet.image)));
        }
        bump();
      }),
      ...fontNames.map(async (name) => {
        const [text, image] = await Promise.all([
          fetch(assetUrl(`fonts/${name}.fnt`)).then((response) => {
            if (!response.ok) throw new Error(`Could not load font ${name}`);
            return response.text();
          }),
          loadImage(assetUrl(`fonts/${name}.png`)),
        ]);
        this.fonts.set(name, new BitmapFont(image, text));
        bump();
      }),
    ]);
  }

  sheet(name: string | null): SheetData | null {
    if (!name) return null;
    const resolved = this.sheetAliases.get(name) ?? this.sheetAliases.get(name.split('/').pop() ?? name);
    return resolved ? (this.sheets.get(resolved) ?? null) : null;
  }

  image(sheetName: string | null): HTMLImageElement | null {
    const sheet = this.sheet(sheetName);
    if (!sheet) return null;
    return this.images.get(sheet.image) ?? null;
  }

  frame(sheetName: string | null, frameName: string | null) {
    if (!frameName) return null;
    const cacheKey = `${sheetName ?? ''}::${frameName}`;
    if (this.frameCache.has(cacheKey)) return this.frameCache.get(cacheKey) ?? null;

    const preferred = this.sheet(sheetName);
    const preferredFrame = preferred?.frames[frameName];
    if (preferred && preferredFrame) {
      const result = { sheet: sheetName!, frame: preferredFrame };
      this.frameCache.set(cacheKey, result);
      return result;
    }

    for (const [name, sheet] of this.sheets) {
      const frame = sheet.frames[frameName];
      if (frame) {
        const result = { sheet: name, frame };
        this.frameCache.set(cacheKey, result);
        return result;
      }
    }
    this.frameCache.set(cacheKey, null);
    return null;
  }

  frameDataUrl(sheetName: string, frameName: string): string {
    const key = `${sheetName}::${frameName}`;
    const cached = this.dataUrlCache.get(key);
    if (cached) return cached;

    const resolved = this.frame(sheetName, frameName);
    const image = this.image(resolved?.sheet ?? sheetName);
    if (!resolved || !image) return '';

    const [x, y, w, h, sourceW, sourceH, colorX, colorY, trimmed] = resolved.frame;
    const canvas = document.createElement('canvas');
    canvas.width = trimmed ? sourceW : w;
    canvas.height = trimmed ? sourceH : h;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(image, x, y, w, h, trimmed ? colorX : 0, trimmed ? colorY : 0, w, h);
    const url = canvas.toDataURL('image/png');
    this.dataUrlCache.set(key, url);
    return url;
  }

  font(name: string): BitmapFont | null {
    return this.fonts.get(name) ?? null;
  }
}
