import * as THREE from "three";

/**
 * Surface textures painted in code. Nothing here is a photograph or a
 * downloaded image: every pattern is drawn on a canvas from a seeded random
 * sequence, so a set looks the same on every render.
 */

export const seeded = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

type Paint = (ctx: CanvasRenderingContext2D, size: number) => void;

const cache = new Map<string, THREE.CanvasTexture>();

export const painted = (
  key: string,
  size: number,
  paint: Paint,
  repeat: [number, number] = [1, 1],
  colour = true,
) => {
  const id = `${key}:${repeat[0]}x${repeat[1]}`;
  const hit = cache.get(id);
  if (hit) {
    return hit;
  }
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("2D canvas is not available");
  }
  paint(ctx, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  texture.anisotropy = 8;
  if (colour) {
    texture.colorSpace = THREE.SRGBColorSpace;
  }
  cache.set(id, texture);
  return texture;
};

const speckle = (
  ctx: CanvasRenderingContext2D,
  size: number,
  seed: number,
  count: number,
  alpha: number,
  max = 2,
) => {
  const random = seeded(seed);
  for (let i = 0; i < count; i++) {
    const shade = random() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${shade},${shade},${shade},${alpha * random()})`;
    const s = 1 + random() * max;
    ctx.fillRect(random() * size, random() * size, s, s);
  }
};

/** Office carpet tiles: a quiet two-tone weave with tile seams. */
export const carpet = (base: string, repeat: [number, number]) =>
  painted(
    `carpet-${base}`,
    512,
    (ctx, size) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, size, size);
      speckle(ctx, size, 11, 26000, 0.09);
      const half = size / 2;
      for (let i = 0; i < 2; i++) {
        for (let j = 0; j < 2; j++) {
          if ((i + j) % 2 === 0) {
            ctx.fillStyle = "rgba(255,255,255,0.025)";
            ctx.fillRect(i * half, j * half, half, half);
          }
        }
      }
      ctx.strokeStyle = "rgba(0,0,0,0.22)";
      ctx.lineWidth = 2;
      ctx.strokeRect(0, 0, half, half);
      ctx.strokeRect(half, half, half, half);
      ctx.strokeRect(half, 0, half, half);
      ctx.strokeRect(0, half, half, half);
    },
    repeat,
  );

/** Wood: long grain lines with a few darker bands. */
export const wood = (base: string, dark: string, repeat: [number, number] = [1, 1]) =>
  painted(
    `wood-${base}`,
    512,
    (ctx, size) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, size, size);
      const random = seeded(23);
      for (let i = 0; i < 260; i++) {
        const y = random() * size;
        ctx.strokeStyle = dark;
        ctx.globalAlpha = 0.05 + random() * 0.16;
        ctx.lineWidth = 0.6 + random() * 2.2;
        ctx.beginPath();
        ctx.moveTo(0, y);
        const wobble = (random() - 0.5) * 14;
        ctx.bezierCurveTo(size * 0.3, y + wobble, size * 0.7, y - wobble, size, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      speckle(ctx, size, 5, 5000, 0.05);
    },
    repeat,
  );

/** Painted plaster: almost flat, with the faint mottling real walls have. */
export const plaster = (base: string, repeat: [number, number] = [1, 1]) =>
  painted(
    `plaster-${base}`,
    512,
    (ctx, size) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, size, size);
      const random = seeded(3);
      for (let i = 0; i < 90; i++) {
        const x = random() * size;
        const y = random() * size;
        const r = 30 + random() * 90;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        const shade = random() > 0.5 ? 255 : 0;
        g.addColorStop(0, `rgba(${shade},${shade},${shade},0.035)`);
        g.addColorStop(1, `rgba(${shade},${shade},${shade},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      speckle(ctx, size, 8, 9000, 0.04, 1);
    },
    repeat,
  );

/** Woven upholstery. */
export const cloth = (base: string, repeat: [number, number] = [4, 4]) =>
  painted(
    `cloth-${base}`,
    256,
    (ctx, size) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < size; i += 4) {
        ctx.fillStyle = "rgba(0,0,0,0.10)";
        ctx.fillRect(i, 0, 1, size);
        ctx.fillStyle = "rgba(255,255,255,0.05)";
        ctx.fillRect(0, i, size, 1);
      }
      speckle(ctx, size, 2, 6000, 0.08, 1);
    },
    repeat,
  );

/** Suspended ceiling tiles. */
export const ceilingTiles = (repeat: [number, number]) =>
  painted(
    "ceiling",
    256,
    (ctx, size) => {
      ctx.fillStyle = "#d9d8d2";
      ctx.fillRect(0, 0, size, size);
      speckle(ctx, size, 31, 7000, 0.07, 1);
      ctx.strokeStyle = "rgba(90,90,90,0.55)";
      ctx.lineWidth = 3;
      ctx.strokeRect(0, 0, size, size);
    },
    repeat,
  );

/**
 * A city at night as seen through an office window: towers of lit and
 * unlit windows under a dusk sky. Used as a distant backdrop.
 */
export const cityNight = () =>
  painted(
    "city-night",
    2048,
    (ctx, size) => {
      const sky = ctx.createLinearGradient(0, 0, 0, size);
      sky.addColorStop(0, "#0b1224");
      sky.addColorStop(0.4, "#1c2a4a");
      sky.addColorStop(0.62, "#4a4668");
      sky.addColorStop(0.8, "#7a5a6a");
      sky.addColorStop(1, "#a9785f");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, size, size);
      const random = seeded(77);
      // Far towers are small, hazy and dim; near ones larger and sharper.
      const main = ctx;
      for (let layer = 0; layer < 4; layer++) {
        const depth = layer / 3;
        // Each layer is painted sharp on its own canvas and laid down once
        // through a blur; filtering every window separately is far too slow.
        const sheet = document.createElement("canvas");
        sheet.width = size;
        sheet.height = size;
        const ctx = sheet.getContext("2d")!;
        let x = -40;
        while (x < size) {
          const w = (34 + random() * 70) * (0.7 + depth);
          const h = size * (0.16 + random() * 0.36) * (0.5 + depth * 0.45);
          const top = size - h;
          const tone = 26 - layer * 4;
          ctx.fillStyle = `rgb(${tone},${tone + 5},${tone + 18})`;
          ctx.fillRect(x, top, w, h);
          const cell = 4 + layer * 1.3;
          for (let wy = top + 8; wy < size - 6; wy += cell * 1.7) {
            const floorLit = random() < 0.14;
            for (let wx = x + 4; wx < x + w - cell; wx += cell * 1.15) {
              if (random() < (floorLit ? 0.8 : 0.16)) {
                const warm = random();
                const a = (0.35 + random() * 0.5) * (0.55 + depth * 0.45);
                ctx.fillStyle =
                  warm < 0.65
                    ? `rgba(255,${196 + Math.floor(random() * 40)},${120 + Math.floor(random() * 50)},${a})`
                    : `rgba(${190 + Math.floor(random() * 40)},225,255,${a})`;
                ctx.fillRect(wx, wy, cell * 0.6, cell * 0.85);
              }
            }
          }
          x += w + random() * 18;
        }
        main.filter = `blur(${(1 - depth) * 2.2 + 0.6}px)`;
        main.drawImage(sheet, 0, 0);
        main.filter = "none";
      }
      const haze = ctx.createLinearGradient(0, size * 0.7, 0, size);
      haze.addColorStop(0, "rgba(255,170,110,0)");
      haze.addColorStop(1, "rgba(255,170,110,0.3)");
      ctx.fillStyle = haze;
      ctx.fillRect(0, size * 0.7, size, size * 0.3);
    },
    [1, 1],
  );

/** A spreadsheet on a monitor: rows of figures, one highlighted. */
export const sheetScreen = (seed: number) =>
  painted(
    `sheet-${seed}`,
    1024,
    (ctx, size) => {
      ctx.fillStyle = "#f4f6f9";
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = "#1f6f4a";
      ctx.fillRect(0, 0, size, 64);
      ctx.fillStyle = "#e3e8ee";
      ctx.fillRect(0, 64, size, 52);
      const random = seeded(seed);
      const rows = 24;
      const rowH = (size - 116) / rows;
      const cols = [0, 90, 330, 520, 700, 860, size];
      for (let r = 0; r < rows; r++) {
        const y = 116 + r * rowH;
        if (r === 9) {
          ctx.fillStyle = "#fff1b8";
          ctx.fillRect(0, y, size, rowH);
        }
        ctx.strokeStyle = "#cfd6de";
        ctx.lineWidth = 1;
        ctx.strokeRect(0, y, size, rowH);
        for (let c = 0; c < cols.length - 1; c++) {
          ctx.strokeRect(cols[c], y, cols[c + 1] - cols[c], rowH);
          const w = (cols[c + 1] - cols[c]) * (0.3 + random() * 0.5);
          ctx.fillStyle = c === 0 ? "#9aa5b1" : r === 0 ? "#3d4852" : "#5f6b78";
          ctx.fillRect(cols[c] + 10, y + rowH * 0.36, w, rowH * 0.28);
        }
      }
    },
    [1, 1],
  );

/** Soft radial falloff, for light pools and fake contact shadows. */
export const radial = (inner: string, outer: string) =>
  painted(
    `radial-${inner}-${outer}`,
    256,
    (ctx, size) => {
      const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      g.addColorStop(0, inner);
      g.addColorStop(1, outer);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    },
    [1, 1],
  );
