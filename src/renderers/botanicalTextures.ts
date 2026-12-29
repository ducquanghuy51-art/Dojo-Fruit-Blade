import * as THREE from 'three';
import { FRUIT_SPECS, FruitKind } from '../core/types';

// Fast deterministic tileable hash & 2D FBM / Worley cellular noise for botanical PBR skins
function hash2(ix: number, iy: number, seed: number): number {
  let n = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

export function tileValueNoise(
  u: number,
  v: number,
  periodX: number,
  periodY: number,
  seed: number,
): number {
  const x = u * periodX;
  const y = v * periodY;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const x0 = ((ix % periodX) + periodX) % periodX;
  const x1 = (x0 + 1) % periodX;
  const y0 = ((iy % periodY) + periodY) % periodY;
  const y1 = (y0 + 1) % periodY;

  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function tileFbm(u: number, v: number, basePeriod: number, seed: number): number {
  let val = 0;
  let amp = 0.55;
  let p = basePeriod;
  for (let o = 0; o < 3; o++) {
    val += tileValueNoise(u, v, p, p, seed + o * 31) * amp;
    p *= 2;
    amp *= 0.48;
  }
  return val;
}

/**
 * Tileable Worley (Cellular) distance — generates organic citrus oil pores,
 * Hass avocado bumps, pineapple diamond eyes, and juicy citrus vesicle sacs!
 */
export function tileWorley(
  u: number,
  v: number,
  cellsX: number,
  cellsY: number,
  seed: number,
): number {
  const x = u * cellsX;
  const y = v * cellsY;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let minD2 = 9.0;

  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = (((ix + dx) % cellsX) + cellsX) % cellsX;
      const cy = (((iy + dy) % cellsY) + cellsY) % cellsY;
      const px = ix + dx + 0.15 + hash2(cx, cy, seed) * 0.7;
      const py = iy + dy + 0.15 + hash2(cx, cy, seed + 17) * 0.7;
      const ddx = px - x;
      const ddy = py - y;
      const d2 = ddx * ddx + ddy * ddy;
      if (d2 < minD2) minD2 = d2;
    }
  }
  return Math.min(1, Math.sqrt(minD2));
}

/**
 * Sobel heightmap -> tangent-space Normal Map for crisp tactile micro-relief.
 */
export function buildSobelNormalMap(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d')!.getImageData(0, 0, w, h).data;

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d')!;
  const outImg = octx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      const dY = bl + 2 * b + br - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv;
      ny *= inv;
      nz *= inv;

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  octx.putImageData(outImg, 0, 0);
  const tex = new THREE.CanvasTexture(out);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Stamps chilled micro-condensation dewdrops onto both Albedo & Heightmap
 * so fresh fruits (apples, grapes, strawberries, watermelons) look crisp and freshly washed!
 */
function paintDewdrops(
  ctx: CanvasRenderingContext2D,
  hctx: CanvasRenderingContext2D,
  size: number,
  count: number,
  seed: number,
): void {
  for (let i = 0; i < count; i++) {
    const x = hash2(i, 1, seed) * size;
    const y = (0.12 + hash2(i, 2, seed) * 0.76) * size;
    const r = 1.6 + hash2(i, 3, seed) * 2.8;

    // Soft cast shadow beneath droplet
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.arc(x + r * 0.25, y + r * 0.35, r * 1.05, 0, Math.PI * 2);
    ctx.fill();

    // Bright upper-left specular glint
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.arc(x - r * 0.28, y - r * 0.28, r * 0.42, 0, Math.PI * 2);
    ctx.fill();

    // Raised dome in heightmap so real 3D lights sparkle off the water bead
    const hg = hctx.createRadialGradient(x, y, 0, x, y, r);
    hg.addColorStop(0, '#ffffff');
    hg.addColorStop(0.75, '#c8c8c8');
    hg.addColorStop(1, 'rgba(128,128,128,0)');
    hctx.fillStyle = hg;
    hctx.beginPath();
    hctx.arc(x, y, r, 0, Math.PI * 2);
    hctx.fill();
  }
}

/**
 * Injects lightweight Fake Subsurface Scattering (SSS) wrap-glow + rim translucency
 * into MeshPhysicalMaterial so sliced wet fruit flesh & translucent grapes/citrus
 * glow juicily under dojo lighting!
 */
export function applyFruitSubsurfaceShader(
  material: THREE.MeshPhysicalMaterial,
  sssHex: string,
  intensity = 0.26,
): void {
  const sssColor = new THREE.Color(sssHex);
  material.customProgramCacheKey = () => `fruit-sss-${sssHex}-${intensity.toFixed(2)}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSssColor = { value: sssColor };
    shader.uniforms.uSssIntensity = { value: intensity };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uSssColor;
        uniform float uSssIntensity;`,
      )
      .replace(
        '#include <dithering_fragment>',
        `
        vec3 sssViewDir = normalize(vViewPosition);
        float sssRim = pow(1.0 - clamp(abs(dot(normal, sssViewDir)), 0.0, 1.0), 2.1);
        float sssWarm = 0.38 + 0.62 * sssRim;
        gl_FragColor.rgb += uSssColor * uSssIntensity * sssWarm;
        #include <dithering_fragment>
        `,
      );
  };
}

export interface BotanicalMapPair {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
}

export function generateBotanicalRindMaps(
  kind: FruitKind,
  maxAnisotropy: number,
): BotanicalMapPair {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const hc = document.createElement('canvas');
  hc.width = size;
  hc.height = size;
  const hctx = hc.getContext('2d')!;
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, size, size);

  const img = ctx.createImageData(size, size);
  const himg = hctx.createImageData(size, size);
  const d = img.data;
  const hd = himg.data;

  const setPx = (
    idx: number,
    r: number,
    g: number,
    b: number,
    height01: number,
  ) => {
    d[idx] = Math.max(0, Math.min(255, r));
    d[idx + 1] = Math.max(0, Math.min(255, g));
    d[idx + 2] = Math.max(0, Math.min(255, b));
    d[idx + 3] = 255;
    const hv = Math.max(0, Math.min(255, Math.round(height01 * 255)));
    hd[idx] = hv;
    hd[idx + 1] = hv;
    hd[idx + 2] = hv;
    hd[idx + 3] = 255;
  };

  if (kind === 'watermelon') {
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const n = tileFbm(u, v, 8, 11);
        const fine = tileFbm(u, v, 24, 29);
        const stripePhase = u * 10.0 + (n - 0.5) * 1.15;
        const sWave = Math.sin(stripePhase * Math.PI * 2);
        const isDark = sWave + (fine - 0.5) * 0.65 > 0.12;
        const rib = 0.5 + 0.16 * Math.cos(stripePhase * Math.PI * 2);

        let r = isDark ? 16 + fine * 14 : 42 + n * 48;
        let g = isDark ? 56 + fine * 22 : 126 + n * 46;
        let b = isDark ? 26 + fine * 12 : 52 + n * 24;

        // Natural sunlit cream field spot on one patch of rind
        const dx = u - 0.28;
        const dy = v - 0.62;
        const spot = Math.max(0, 1 - Math.hypot(dx * 2.6, dy * 3.1));
        if (spot > 0.05) {
          const blend = spot * spot * 0.72;
          r = r * (1 - blend) + 216 * blend;
          g = g * (1 - blend) + 206 * blend;
          b = b * (1 - blend) + 124 * blend;
        }
        setPx((y * size + x) * 4, r, g, b, rib + (fine - 0.5) * 0.12);
      }
    }
    ctx.putImageData(img, 0, 0);
    hctx.putImageData(himg, 0, 0);
    paintDewdrops(ctx, hctx, size, 32, 91);
  } else if (kind === 'pineapple') {
    // Fibonacci spiral diamond eyes with dark AO crevices & golden amber center bumps
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        // Diagonal diamond lattice (8x6 spiral eyes)
        const du = (u * 8 + v * 6) % 1;
        const dv = ((u * 8 - v * 6) % 1 + 1) % 1;
        const cx = Math.abs(du - 0.5) * 2;
        const cy = Math.abs(dv - 0.5) * 2;
        const edge = Math.max(cx, cy); // 0 at eye center, 1 at diamond seam
        const n = tileFbm(u, v, 12, 71);

        // Deep amber-brown seam -> bright golden honey dome -> crisp eye bract tip
        const dome = Math.pow(Math.max(0, 1 - edge), 0.75);
        const bract = Math.exp(-((du - 0.5) ** 2 + (dv - 0.35) ** 2) * 32);
        const greenShift = v < 0.24 ? (0.24 - v) * 2.4 : 0;

        let r = 82 + dome * 158 + n * 22 - greenShift * 95;
        let g = 46 + dome * 116 + n * 18 + greenShift * 35;
        let b = 12 + dome * 18;
        if (bract > 0.38) {
          r = r * 0.55 + 95 * 0.45;
          g = g * 0.55 + 54 * 0.45;
          b = b * 0.55 + 16 * 0.45;
        }
        const hVal = 0.12 + dome * 0.72 + bract * 0.16;
        setPx((y * size + x) * 4, r, g, b, hVal);
      }
    }
    ctx.putImageData(img, 0, 0);
    hctx.putImageData(himg, 0, 0);
  } else if (kind === 'orange' || kind === 'lime') {
    const isLime = kind === 'lime';
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        // Real Worley cellular oil pores + subtle macro color blotch
        const pore = tileWorley(u, v, 28, 28, isLime ? 53 : 41);
        const mottle = tileFbm(u, v, 6, isLime ? 59 : 47);
        const dimple = Math.pow(pore, 0.75);

        const r = isLime
          ? 28 + mottle * 42 + dimple * 26
          : 222 + mottle * 32 + (dimple - 0.5) * 24;
        const g = isLime
          ? 122 + mottle * 48 + dimple * 34
          : 102 + mottle * 46 + (dimple - 0.5) * 22;
        const b = isLime ? 22 + mottle * 16 : 8 + mottle * 14;
        setPx((y * size + x) * 4, r, g, b, 0.25 + dimple * 0.7);
      }
    }
    ctx.putImageData(img, 0, 0);
    hctx.putImageData(himg, 0, 0);
    paintDewdrops(ctx, hctx, size, 20, isLime ? 61 : 63);
  } else if (kind === 'avocado') {
    // Pebbled bumpy dark-emerald Hass avocado skin
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const pebble = 1 - tileWorley(u, v, 24, 24, 103);
        const macro = tileFbm(u, v, 6, 107);
        const bump = Math.pow(Math.max(0, pebble), 1.35);

        const r = 24 + macro * 26 + bump * 24;
        const g = 44 + macro * 38 + bump * 34;
        const b = 16 + macro * 14 + bump * 12;
        setPx((y * size + x) * 4, r, g, b, 0.2 + bump * 0.78);
      }
    }
    ctx.putImageData(img, 0, 0);
    hctx.putImageData(himg, 0, 0);
  } else if (kind === 'apple') {
    // Fuji apple: vertical crimson pigment striations over honey-gold underlayer + lenticels
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const streak = tileValueNoise(u, v * 0.25, 42, 6, 131);
        const blush = tileFbm(u, v, 5, 137);
        const redAmt = Math.min(1, Math.max(0, blush * 0.85 + streak * 0.42 - (v < 0.16 ? 0.45 : 0)));
        const r = 232 * (1 - redAmt) + (178 + streak * 45) * redAmt;
        const g = 198 * (1 - redAmt) + (24 + (1 - streak) * 28) * redAmt;
        const b = 96 * (1 - redAmt) + (32 + (1 - streak) * 18) * redAmt;
        setPx((y * size + x) * 4, r, g, b, 0.5 + (streak - 0.5) * 0.08);
      }
    }
    ctx.putImageData(img, 0, 0);
    hctx.putImageData(himg, 0, 0);
    // Subtle pale apple lenticel speckles
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = 'rgba(255, 240, 195, 0.42)';
      ctx.beginPath();
      ctx.arc(hash2(i, 1, 141) * size, hash2(i, 2, 141) * size, 1.0, 0, Math.PI * 2);
      ctx.fill();
    }
    paintDewdrops(ctx, hctx, size, 28, 149);
  } else if (kind === 'peach') {
    // Sun-kissed velvety white peach: warm cream base -> rosy coral crimson blush
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const blush = tileFbm(u, v, 4, 163);
        const fuzz = tileValueNoise(u, v, 48, 48, 167);
        const crimson = Math.min(1, Math.max(0, (1 - v) * 0.55 + blush * 0.65 - 0.18));
        const r = 248 * (1 - crimson) + 214 * crimson + (fuzz - 0.5) * 10;
        const g = 212 * (1 - crimson) + 64 * crimson + (fuzz - 0.5) * 10;
        const b = 152 * (1 - crimson) + 74 * crimson + (fuzz - 0.5) * 8;
        setPx((y * size + x) * 4, r, g, b, 0.45 + fuzz * 0.25);
      }
    }
    ctx.putImageData(img, 0, 0);
    hctx.putImageData(himg, 0, 0);
  } else if (kind === 'mango') {
    // Sunset gradient mango: jade-gold tail -> saffron amber -> ruby red shoulder + lenticels
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const n = tileFbm(u, v, 5, 179);
        const blush = Math.max(0, Math.min(1, (1 - v) * 1.15 + (n - 0.45) * 0.5));
        const greenTip = Math.max(0, (v - 0.72) * 3.0);
        let r = 246 * (1 - blush) + 216 * blush;
        let g = 178 * (1 - blush) + 46 * blush;
        let b = 28 * (1 - blush) + 38 * blush;
        r = r * (1 - greenTip * 0.45) + 92 * greenTip * 0.45;
        g = g * (1 - greenTip * 0.45) + 168 * greenTip * 0.45;
        setPx((y * size + x) * 4, r, g, b, 0.5 + (n - 0.5) * 0.12);
      }
    }
    ctx.putImageData(img, 0, 0);
    hctx.putImageData(himg, 0, 0);
    for (let i = 0; i < 110; i++) {
      ctx.fillStyle = 'rgba(255, 245, 185, 0.36)';
      ctx.beginPath();
      ctx.arc(hash2(i, 3, 181) * size, hash2(i, 4, 181) * size, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    paintDewdrops(ctx, hctx, size, 18, 187);
  } else if (kind === 'pear') {
    // Golden-sage Japanese Nashi / Bartlett pear with fine russet speckles
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const n = tileFbm(u, v, 6, 191);
        const fine = tileValueNoise(u, v, 36, 36, 193);
        const r = 166 + n * 58 + (fine - 0.5) * 18;
        const g = 182 + n * 42 + (fine - 0.5) * 16;
        const b = 52 + n * 34;
        setPx((y * size + x) * 4, r, g, b, 0.46 + fine * 0.18);
      }
    }
    ctx.putImageData(img, 0, 0);
    hctx.putImageData(himg, 0, 0);
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = 'rgba(132, 96, 48, 0.42)';
      ctx.beginPath();
      ctx.arc(hash2(i, 1, 197) * size, hash2(i, 2, 197) * size, 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'starfruit') {
    // Translucent waxy golden-chartreuse carambola with crisp green ridge margins
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const n = tileFbm(u, v, 6, 211);
        const ridge = Math.pow(Math.abs(Math.sin(u * Math.PI * 5)), 6);
        const r = 216 + n * 28 - ridge * 85;
        const g = 212 + n * 28 - ridge * 24;
        const b = 42 + n * 22 - ridge * 16;
        setPx((y * size + x) * 4, r, g, b, 0.5 + ridge * 0.3);
      }
    }
    ctx.putImageData(img, 0, 0);
    hctx.putImageData(himg, 0, 0);
    paintDewdrops(ctx, hctx, size, 16, 223);
  } else if (kind === 'mangosteen') {
    // Deep satin royal-plum shell with subtle organic maroon sheen
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const n = tileFbm(u, v, 6, 227);
        const fine = tileValueNoise(u, v, 24, 24, 229);
        const r = 68 + n * 44;
        const g = 14 + n * 16;
        const b = 52 + n * 34;
        setPx((y * size + x) * 4, r, g, b, 0.48 + fine * 0.16);
      }
    }
    ctx.putImageData(img, 0, 0);
    hctx.putImageData(himg, 0, 0);
    paintDewdrops(ctx, hctx, size, 16, 233);
  } else if (kind === 'grapes') {
    // Royal purple grape skin with subtle dusty epicuticular wax bloom
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const bloom = tileFbm(u, v, 6, 239);
        const r = 62 + bloom * 56;
        const g = 22 + bloom * 44;
        const b = 104 + bloom * 68;
        setPx((y * size + x) * 4, r, g, b, 0.5 + (bloom - 0.5) * 0.1);
      }
    }
    ctx.putImageData(img, 0, 0);
    hctx.putImageData(himg, 0, 0);
    paintDewdrops(ctx, hctx, size, 18, 241);
  } else if (kind === 'kiwi') {
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const fuzz = tileValueNoise(u, v, 56, 56, 251);
        const mottle = tileFbm(u, v, 8, 257);
        const r = 106 + mottle * 48 + (fuzz - 0.5) * 28;
        const g = 78 + mottle * 36 + (fuzz - 0.5) * 22;
        const b = 42 + mottle * 24 + (fuzz - 0.5) * 14;
        setPx((y * size + x) * 4, r, g, b, 0.25 + fuzz * 0.7);
      }
    }
    ctx.putImageData(img, 0, 0);
    hctx.putImageData(himg, 0, 0);
  } else if (kind === 'dragonfruit') {
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const n = tileFbm(u, v, 7, 263);
        const scaleWave = Math.sin(u * Math.PI * 10 + v * 6) * Math.sin(v * Math.PI * 8);
        const r = 212 + n * 38 + scaleWave * 14;
        const g = 20 + n * 28;
        const b = 98 + n * 34;
        setPx((y * size + x) * 4, r, g, b, 0.45 + scaleWave * 0.24 + (n - 0.5) * 0.16);
      }
    }
    ctx.putImageData(img, 0, 0);
    hctx.putImageData(himg, 0, 0);
  } else if (kind === 'coconut') {
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const strand = tileValueNoise(u * 0.5, v, 14, 48, 271);
        const coarse = tileFbm(u, v, 8, 277);
        const r = 74 + strand * 48 + coarse * 26;
        const g = 46 + strand * 32 + coarse * 18;
        const b = 24 + strand * 18 + coarse * 10;
        setPx((y * size + x) * 4, r, g, b, 0.15 + strand * 0.78);
      }
    }
    ctx.putImageData(img, 0, 0);
    hctx.putImageData(himg, 0, 0);
  } else if (kind === 'strawberry') {
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const n = tileFbm(u, v, 8, 281);
        const ripeness = Math.min(1, v * 1.6 + 0.35);
        const r = 195 + n * 52;
        const g = 18 + (1 - ripeness) * 60 + n * 18;
        const b = 36 + n * 16;
        setPx((y * size + x) * 4, r, g, b, 0.58 + (n - 0.5) * 0.1);
      }
    }
    ctx.putImageData(img, 0, 0);
    hctx.putImageData(himg, 0, 0);
    // Deep recessed achene seed pits with golden seeds
    for (let y = 14; y < size; y += 20) {
      for (let x = 10; x < size; x += 20) {
        const ox = x + ((y / 20) % 2) * 10;
        ctx.fillStyle = '#6b0a1b';
        ctx.beginPath();
        ctx.ellipse(ox, y, 3.8, 5.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde26a';
        ctx.beginPath();
        ctx.ellipse(ox, y, 2.0, 3.4, 0, 0, Math.PI * 2);
        ctx.fill();

        const pg = hctx.createRadialGradient(ox, y, 0.5, ox, y, 5.5);
        pg.addColorStop(0, '#181818');
        pg.addColorStop(0.65, '#484848');
        pg.addColorStop(1, '#989898');
        hctx.fillStyle = pg;
        hctx.beginPath();
        hctx.ellipse(ox, y, 5.2, 6.2, 0, 0, Math.PI * 2);
        hctx.fill();
      }
    }
    paintDewdrops(ctx, hctx, size, 16, 283);
  } else if (kind === 'pomegranate') {
    // Hammered Imperial Gold & subtle ruby blush patina (no cartoonish circles!)
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const hammer = 1 - tileWorley(u, v, 14, 14, 293);
        const patina = tileFbm(u, v, 5, 307);
        const blush = Math.max(0, patina - 0.55) * 1.4;
        const r = 232 + hammer * 24;
        const g = 178 + hammer * 42 - blush * 95;
        const b = 34 + hammer * 28 + blush * 18;
        setPx((y * size + x) * 4, r, g, b, 0.35 + hammer * 0.55);
      }
    }
    ctx.putImageData(img, 0, 0);
    hctx.putImageData(himg, 0, 0);
  } else {
    // Special Arcade Bananas with luminous organic streaks
    const spec = FRUIT_SPECS[kind];
    ctx.fillStyle = spec.rindColor;
    ctx.fillRect(0, 0, size, size);
    const stripeColor =
      kind === 'banana_freeze' ? '#ffffff' : kind === 'banana_double' ? '#ff7b00' : '#ffd000';
    ctx.fillStyle = stripeColor;
    ctx.globalAlpha = 0.42;
    for (let y = 0; y < size; y += 28) {
      ctx.fillRect(0, y, size, 10);
    }
    ctx.globalAlpha = 1;
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;

  const strength =
    kind === 'pineapple' || kind === 'avocado'
      ? 3.2
      : kind === 'orange' || kind === 'lime' || kind === 'coconut'
        ? 2.6
        : 1.9;
  const normalMap = buildSobelNormalMap(hc, strength, maxAnisotropy);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.ClampToEdgeWrapping;

  return { map, normalMap };
}

export function generateBotanicalFleshMaps(
  kind: FruitKind,
  maxAnisotropy: number,
): BotanicalMapPair {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const hc = document.createElement('canvas');
  hc.width = size;
  hc.height = size;
  const hctx = hc.getContext('2d')!;
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.49;
  const spec = FRUIT_SPECS[kind];

  // Outer rind rim
  ctx.fillStyle = spec.rindColor;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  if (kind === 'watermelon') {
    ctx.fillStyle = '#edf2d0';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
    ctx.fill();

    const g = ctx.createRadialGradient(cx, cy, 6, cx, cy, r * 0.83);
    g.addColorStop(0, '#ff4d63');
    g.addColorStop(0.65, '#e81f38');
    g.addColorStop(0.92, '#c8142c');
    g.addColorStop(1, '#f4b8bf');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.83, 0, Math.PI * 2);
    ctx.fill();

    // Subtle crystalline juicy pulp grain + radial dark veins
    ctx.strokeStyle = 'rgba(255, 195, 200, 0.22)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.quadraticCurveTo(
        cx + Math.cos(a + 0.25) * r * 0.35,
        cy + Math.sin(a + 0.25) * r * 0.35,
        cx + Math.cos(a) * r * 0.62,
        cy + Math.sin(a) * r * 0.62,
      );
      ctx.stroke();
    }

    // Seed sockets (3D seeds also sit on top in FruitFactory!)
    ctx.fillStyle = '#241212';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const dist = r * (i % 2 === 0 ? 0.56 : 0.44);
      ctx.save();
      ctx.translate(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.5, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      hctx.save();
      hctx.translate(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist);
      hctx.rotate(a);
      hctx.fillStyle = '#c8c8c8';
      hctx.beginPath();
      hctx.ellipse(0, 0, 6.5, 3.8, 0, 0, Math.PI * 2);
      hctx.fill();
      hctx.restore();
    }
  } else if (kind === 'pineapple') {
    // Luminous golden pineapple ring with radial fibrous rays & dense paler core
    const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, r * 0.9);
    g.addColorStop(0, '#fff29c');
    g.addColorStop(0.26, '#ffe666');
    g.addColorStop(0.32, '#ffd026');
    g.addColorStop(0.88, '#f5b800');
    g.addColorStop(1, '#c97b10');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.91, 0, Math.PI * 2);
    ctx.fill();

    // Fibrous radial juice strands & eye pockets around rim
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 250, 200, 0.45)' : 'rgba(205, 132, 0, 0.35)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.25, cy + Math.sin(a) * r * 0.25);
      ctx.lineTo(cx + Math.cos(a) * r * 0.88, cy + Math.sin(a) * r * 0.88);
      ctx.stroke();

      hctx.strokeStyle = i % 2 === 0 ? '#a8a8a8' : '#646464';
      hctx.lineWidth = 2;
      hctx.beginPath();
      hctx.moveTo(cx + Math.cos(a) * r * 0.25, cy + Math.sin(a) * r * 0.25);
      hctx.lineTo(cx + Math.cos(a) * r * 0.88, cy + Math.sin(a) * r * 0.88);
      hctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 252, 224, 0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.27, 0, Math.PI * 2);
    ctx.stroke();
  } else if (kind === 'starfruit') {
    // 5-pointed starfruit juicy golden-chartreuse cross-section with crisp green star rim & 5 radial amber seeds
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r * 0.96);
    g.addColorStop(0, '#f5e27a');
    g.addColorStop(0.45, '#e8cd2e');
    g.addColorStop(0.76, '#b8c41c');
    g.addColorStop(0.92, '#739e14');
    g.addColorStop(1, '#4c730c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);

    // Subtle crisp 5-star perimeter border hugging the 5 sculpted tips
    ctx.strokeStyle = '#4e7d10';
    ctx.lineWidth = 7;
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const th = (i / 60) * Math.PI * 2;
      const c = Math.cos(5 * (th + Math.PI / 2));
      const rad = (0.44 + 0.58 * Math.pow(0.5 + 0.5 * c, 1.35)) * r * 0.96;
      const px = cx + Math.cos(th) * rad;
      const py = cy + Math.sin(th) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();

    // 5 translucent seed chambers & rich amber pips
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.strokeStyle = 'rgba(255, 252, 210, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72);
      ctx.stroke();

      const sx = cx + Math.cos(a) * r * 0.28;
      const sy = cy + Math.sin(a) * r * 0.28;
      ctx.fillStyle = '#6e3a10';
      ctx.beginPath();
      ctx.ellipse(sx, sy, 8.5, 4.5, a, 0, Math.PI * 2);
      ctx.fill();
      hctx.fillStyle = '#c8c8c8';
      hctx.beginPath();
      hctx.ellipse(sx, sy, 8.5, 4.5, a, 0, Math.PI * 2);
      hctx.fill();
    }
  } else if (kind === 'avocado') {
    // Creamy buttery pale-yellow heart fading to vibrant avocado-green outer flesh + shadowed pit hollow
    const g = ctx.createRadialGradient(cx, cy, 12, cx, cy, r * 0.9);
    g.addColorStop(0, '#f2ec9b');
    g.addColorStop(0.58, '#d9e374');
    g.addColorStop(0.86, '#6ea62c');
    g.addColorStop(0.95, '#3b661a');
    g.addColorStop(1, '#253b1c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.94, 0, Math.PI * 2);
    ctx.fill();

    // Recessed pit shadow cavity (visible on the half without the 3D seed!)
    const hollow = ctx.createRadialGradient(cx, cy, 4, cx, cy, r * 0.36);
    hollow.addColorStop(0, '#6e4e28');
    hollow.addColorStop(0.65, '#a68c48');
    hollow.addColorStop(1, 'rgba(217, 227, 116, 0)');
    ctx.fillStyle = hollow;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.36, 0, Math.PI * 2);
    ctx.fill();

    const hHollow = hctx.createRadialGradient(cx, cy, 2, cx, cy, r * 0.36);
    hHollow.addColorStop(0, '#141414');
    hHollow.addColorStop(0.8, '#555555');
    hHollow.addColorStop(1, '#808080');
    hctx.fillStyle = hHollow;
    hctx.beginPath();
    hctx.arc(cx, cy, r * 0.36, 0, Math.PI * 2);
    hctx.fill();
  } else if (kind === 'peach') {
    // Juicy cream-peach flesh with crimson sunburst halo around the stone pit
    const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, r * 0.9);
    g.addColorStop(0, '#b82530');
    g.addColorStop(0.32, '#e64952');
    g.addColorStop(0.48, '#ffd49e');
    g.addColorStop(0.9, '#fff0cc');
    g.addColorStop(1, '#f0685c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.93, 0, Math.PI * 2);
    ctx.fill();

    const hHollow = hctx.createRadialGradient(cx, cy, 2, cx, cy, r * 0.32);
    hHollow.addColorStop(0, '#222222');
    hHollow.addColorStop(1, '#808080');
    hctx.fillStyle = hHollow;
    hctx.beginPath();
    hctx.arc(cx, cy, r * 0.32, 0, Math.PI * 2);
    hctx.fill();
  } else if (kind === 'mango') {
    const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, r * 0.92);
    g.addColorStop(0, '#ffe89e');
    g.addColorStop(0.3, '#ffbc1f');
    g.addColorStop(0.86, '#ff9900');
    g.addColorStop(1, '#d94814');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2);
    ctx.fill();

    // Fibrous central mango seed plate
    ctx.fillStyle = '#f5dfb0';
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.24, r * 0.14, 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'apple' || kind === 'pear') {
    // Crisp creamy-ivory flesh + 5-pointed star carpel core + twin shiny brown pips
    const g = ctx.createRadialGradient(cx, cy, 6, cx, cy, r * 0.92);
    g.addColorStop(0, '#f5eccb');
    g.addColorStop(0.75, '#faf5e4');
    g.addColorStop(0.94, kind === 'apple' ? '#f5dfaa' : '#dce892');
    g.addColorStop(1, spec.rindColor);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.93, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(186, 168, 120, 0.52)';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * 16, cy + Math.sin(a) * 16, 14, 7, a, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#3d1f0e';
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * 17, cy + Math.sin(a) * 17, 6.5, 3.6, a, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'orange' || kind === 'lime') {
    const isLime = kind === 'lime';
    ctx.fillStyle = isLime ? '#e6f7c8' : '#fff5dc';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.91, 0, Math.PI * 2);
    ctx.fill();

    const segs = isLime ? 9 : 10;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2 + 0.055;
      const a1 = ((i + 1) / segs) * Math.PI * 2 - 0.055;
      const segGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, r * 0.84);
      if (isLime) {
        segGrad.addColorStop(0, '#dcf794');
        segGrad.addColorStop(0.65, '#8ee036');
        segGrad.addColorStop(1, '#58b31c');
      } else {
        segGrad.addColorStop(0, '#ffc44d');
        segGrad.addColorStop(0.65, '#ff9214');
        segGrad.addColorStop(1, '#e66c00');
      }
      ctx.fillStyle = segGrad;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r * 0.83, a0, a1);
      ctx.closePath();
      ctx.fill();

      // Tiny juicy citrus vesicles inside each wedge for realistic sparkle!
      for (let v = 0; v < 10; v++) {
        const va = a0 + 0.08 + ((v * 37) % 100) / 100 * (a1 - a0 - 0.16);
        const vr = r * (0.24 + (v / 10) * 0.54);
        ctx.fillStyle = 'rgba(255, 255, 230, 0.36)';
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(va) * vr, cy + Math.sin(va) * vr, 6, 2.2, va, 0, Math.PI * 2);
        ctx.fill();

        hctx.fillStyle = '#c4c4c4';
        hctx.beginPath();
        hctx.ellipse(cx + Math.cos(va) * vr, cy + Math.sin(va) * vr, 6, 2.4, va, 0, Math.PI * 2);
        hctx.fill();
      }
    }
    ctx.fillStyle = isLime ? '#eefad9' : '#fff8e3';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.13, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'mangosteen') {
    // Thick lush magenta rind housing 6 pearlescent snow-white mangosteen segments!
    ctx.fillStyle = '#781448';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a82266';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
    ctx.fill();

    const segs = 6;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const sx = cx + Math.cos(a) * r * 0.3;
      const sy = cy + Math.sin(a) * r * 0.3;
      const sg = ctx.createRadialGradient(sx - 4, sy - 4, 2, sx, sy, 28);
      sg.addColorStop(0, '#ffffff');
      sg.addColorStop(0.75, '#f7f2eb');
      sg.addColorStop(1, '#dfd4cc');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 24, 18, a, 0, Math.PI * 2);
      ctx.fill();

      hctx.fillStyle = '#d4d4d4';
      hctx.beginPath();
      hctx.ellipse(sx, sy, 22, 16, a, 0, Math.PI * 2);
      hctx.fill();
    }
  } else if (kind === 'kiwi') {
    const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, r * 0.92);
    g.addColorStop(0, '#f3fad0');
    g.addColorStop(0.28, '#d4ee78');
    g.addColorStop(0.55, '#6ec72e');
    g.addColorStop(1, '#4a9b1c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.91, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(244, 252, 205, 0.58)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14);
      ctx.lineTo(cx + Math.cos(a) * r * 0.68, cy + Math.sin(a) * r * 0.68);
      ctx.stroke();
    }

    ctx.fillStyle = '#181a10';
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const dist = r * (0.37 + (i % 2) * 0.07);
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, 4.5, 2.5, a, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'dragonfruit') {
    ctx.fillStyle = '#fcf8fb';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1d141f';
    for (let i = 0; i < 72; i++) {
      const a = i * 2.39996;
      const dist = Math.sqrt(i / 72) * r * 0.78;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'coconut') {
    ctx.fillStyle = '#fcf9f4';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2);
    ctx.fill();

    const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, r * 0.58);
    g.addColorStop(0, '#b8d2e0');
    g.addColorStop(1, '#e4edf2');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.58, 0, Math.PI * 2);
    ctx.fill();

    hctx.fillStyle = '#303030';
    hctx.beginPath();
    hctx.arc(cx, cy, r * 0.58, 0, Math.PI * 2);
    hctx.fill();
  } else if (kind === 'strawberry') {
    ctx.fillStyle = '#ff425b';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.89, 0, Math.PI * 2);
    ctx.fill();

    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r * 0.56);
    g.addColorStop(0, '#fff4f5');
    g.addColorStop(0.62, '#ff9aa8');
    g.addColorStop(1, '#ff425b');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.56, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'pomegranate') {
    ctx.fillStyle = '#ffe599';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 58; i++) {
      const a = i * 2.39996;
      const dist = Math.sqrt(i / 58) * r * 0.77;
      const rx = cx + Math.cos(a) * dist;
      const ry = cy + Math.sin(a) * dist;
      ctx.fillStyle = i % 3 === 0 ? '#e11d48' : '#b3122d';
      ctx.beginPath();
      ctx.arc(rx, ry, 9.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 224, 166, 0.72)';
      ctx.beginPath();
      ctx.arc(rx - 2.6, ry - 2.6, 2.8, 0, Math.PI * 2);
      ctx.fill();

      hctx.fillStyle = '#e0e0e0';
      hctx.beginPath();
      hctx.arc(rx, ry, 8.8, 0, Math.PI * 2);
      hctx.fill();
    }
  } else {
    ctx.fillStyle = spec.fleshColor;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  const normalMap = buildSobelNormalMap(hc, 2.2, maxAnisotropy);
  return { map, normalMap };
}
