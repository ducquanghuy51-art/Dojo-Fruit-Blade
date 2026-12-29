import * as THREE from 'three';
import { buildSobelNormalMap, tileFbm, tileWorley } from './botanicalTextures';

export interface InteriorMaterialSet {
  hinokiWood: THREE.MeshPhysicalMaterial;
  walnutWood: THREE.MeshPhysicalMaterial;
  ebonyWood: THREE.MeshPhysicalMaterial;
  blackLacquer: THREE.MeshPhysicalMaterial;
  vermilionLacquer: THREE.MeshPhysicalMaterial;
  castIronArare: THREE.MeshPhysicalMaterial;
  agedBronze: THREE.MeshPhysicalMaterial;
  brushedBrass: THREE.MeshPhysicalMaterial;
  celadonCeramic: THREE.MeshPhysicalMaterial;
  porcelainWhite: THREE.MeshPhysicalMaterial;
  terracottaRaw: THREE.MeshStandardMaterial;
  zabutonIndigo: THREE.MeshPhysicalMaterial;
  zabutonCrimson: THREE.MeshPhysicalMaterial;
  tatamiWoven: THREE.MeshStandardMaterial;
  washiWarmBacklit: THREE.MeshStandardMaterial;
  washiRedLantern: THREE.MeshStandardMaterial;
  washiScrollPaper: THREE.MeshStandardMaterial;
  taikoRawhide: THREE.MeshStandardMaterial;
  glassFurin: THREE.MeshPhysicalMaterial;
  slateInkstone: THREE.MeshPhysicalMaterial;
  wetSumiInk: THREE.MeshPhysicalMaterial;
  bonsaiBark: THREE.MeshStandardMaterial;
  bonsaiLeafDeep: THREE.MeshStandardMaterial;
  bonsaiLeafLight: THREE.MeshStandardMaterial;
  sakuraBlossom: THREE.MeshStandardMaterial;
  plumBlossomRed: THREE.MeshStandardMaterial;
  hankoSealStone: THREE.MeshPhysicalMaterial;
  // Cyber Dojo interior PBR materials
  cyberAlloyDark: THREE.MeshPhysicalMaterial;
  cyberCyanEmissive: THREE.MeshStandardMaterial;
  cyberMagentaEmissive: THREE.MeshStandardMaterial;
  cyberHoloMat: THREE.MeshBasicMaterial;
  // Grounding & Living VFX materials
  contactShadowMat: THREE.MeshBasicMaterial;
  smokeShaderMats: THREE.ShaderMaterial[];
  candleGlowMat: THREE.MeshBasicMaterial;
  createSmokeMaterial: (tintHex: string, opacity?: number) => THREE.ShaderMaterial;
  dispose: () => void;
}

function makeWoodMaps(
  baseRgb: [number, number, number],
  grainRgb: [number, number, number],
  seed: number,
  maxAnisotropy: number,
): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  const hc = document.createElement('canvas');
  hc.width = size;
  hc.height = size;
  const hctx = hc.getContext('2d')!;
  const himg = hctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const warp = tileFbm(u * 0.5, v * 1.5, 4, seed) * 0.16;
      const ring = Math.sin((u * 14 + warp * 12) * Math.PI * 2) * 0.5 + 0.5;
      const fine = tileFbm(u * 4, v, 8, seed + 19);
      const t = Math.min(1, Math.max(0, ring * 0.65 + fine * 0.35));

      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round(baseRgb[0] + (grainRgb[0] - baseRgb[0]) * t);
      img.data[idx + 1] = Math.round(baseRgb[1] + (grainRgb[1] - baseRgb[1]) * t);
      img.data[idx + 2] = Math.round(baseRgb[2] + (grainRgb[2] - baseRgb[2]) * t);
      img.data[idx + 3] = 255;

      const hVal = Math.round((0.35 + t * 0.55) * 255);
      himg.data[idx] = hVal;
      himg.data[idx + 1] = hVal;
      himg.data[idx + 2] = hVal;
      himg.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  hctx.putImageData(himg, 0, 0);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const normalMap = buildSobelNormalMap(hc, 1.8, maxAnisotropy);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  return { map, normalMap };
}

function makeArareCastIronMaps(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  const hc = document.createElement('canvas');
  hc.width = size;
  hc.height = size;
  const hctx = hc.getContext('2d')!;
  const himg = hctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      // Nambu Tekki cast-iron hailstone studs (Arare pattern) via Worley cellular distance
      const d = tileWorley(u, v, 18, 12, 77);
      const stud = Math.max(0, 1 - d * 2.15);
      const grain = tileFbm(u, v, 12, 93) * 0.16;
      const lum = Math.round((0.12 + stud * 0.14 + grain * 0.08) * 255);

      const idx = (y * size + x) * 4;
      img.data[idx] = lum;
      img.data[idx + 1] = Math.round(lum * 0.98);
      img.data[idx + 2] = Math.round(lum * 0.95);
      img.data[idx + 3] = 255;

      const hVal = Math.round(Math.min(1, 0.25 + stud * 0.72 + grain * 0.15) * 255);
      himg.data[idx] = hVal;
      himg.data[idx + 1] = hVal;
      himg.data[idx + 2] = hVal;
      himg.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  hctx.putImageData(himg, 0, 0);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const normalMap = buildSobelNormalMap(hc, 3.2, maxAnisotropy);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  return { map, normalMap };
}

function makeWovenTextileMaps(
  baseHex: string,
  accentHex: string,
  maxAnisotropy: number,
): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const hc = document.createElement('canvas');
  hc.width = size;
  hc.height = size;
  const hctx = hc.getContext('2d')!;
  hctx.fillStyle = '#707070';
  hctx.fillRect(0, 0, size, size);

  ctx.fillStyle = accentHex;
  for (let y = 0; y < size; y += 6) {
    for (let x = 0; x < size; x += 6) {
      const parity = ((x / 6) + (y / 6)) % 2 === 0;
      ctx.globalAlpha = parity ? 0.26 : 0.12;
      ctx.fillRect(x, y, parity ? 5 : 2, parity ? 2 : 5);
      hctx.fillStyle = parity ? '#b4b4b4' : '#525252';
      hctx.fillRect(x, y, parity ? 5 : 2, parity ? 2 : 5);
    }
  }
  ctx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.anisotropy = maxAnisotropy;

  const normalMap = buildSobelNormalMap(hc, 2.0, maxAnisotropy);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(3, 3);
  return { map, normalMap };
}

function makeWashiPaperTexture(
  topHex: string,
  midHex: string,
  botHex: string,
  ribbed: boolean,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, topHex);
  g.addColorStop(0.5, midHex);
  g.addColorStop(1, botHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Subtle organic mulberry paper fibers
  ctx.strokeStyle = 'rgba(255, 245, 220, 0.22)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 140; i++) {
    const x = ((i * 73) % size);
    const y = ((i * 131) % size);
    const ang = (i * 1.7) % (Math.PI * 2);
    const len = 8 + (i % 14);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  if (ribbed) {
    // Authentic horizontal bamboo lantern ribs + calligraphy crest silhouette
    ctx.strokeStyle = 'rgba(28, 6, 4, 0.48)';
    ctx.lineWidth = 3;
    for (let y = 16; y < size; y += 20) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    // Delicate ink emblem band on front of lantern
    ctx.strokeStyle = 'rgba(30, 8, 6, 0.65)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.5, 36, 0.25, Math.PI * 1.9);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeCeramicCrackleMaps(
  baseHex: string,
  crackleHex: string,
  maxAnisotropy: number,
): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, baseHex);
  g.addColorStop(0.75, baseHex);
  g.addColorStop(1, '#6b5e50');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const hc = document.createElement('canvas');
  hc.width = size;
  hc.height = size;
  const hctx = hc.getContext('2d')!;
  hctx.fillStyle = '#909090';
  hctx.fillRect(0, 0, size, size);

  // Subtle kiln glaze pooling & crackle lines
  ctx.strokeStyle = crackleHex;
  ctx.lineWidth = 1.1;
  hctx.strokeStyle = '#606060';
  hctx.lineWidth = 1.2;
  for (let i = 0; i < 42; i++) {
    const sx = (i * 59) % size;
    const sy = (i * 83) % (size * 0.85);
    const ex = sx + ((i % 2 === 0 ? 1 : -1) * (18 + (i % 22)));
    const ey = sy + 16 + (i % 26);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    hctx.beginPath();
    hctx.moveTo(sx, sy);
    hctx.lineTo(ex, ey);
    hctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  const normalMap = buildSobelNormalMap(hc, 1.3, maxAnisotropy);
  return { map, normalMap };
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size * 0.48);
  g.addColorStop(0, 'rgba(6, 4, 3, 0.72)');
  g.addColorStop(0.55, 'rgba(8, 5, 4, 0.34)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

export function createInteriorMaterialSet(
  isSoftwareGl: boolean,
  maxAnisotropy: number,
): InteriorMaterialSet {
  const ownedTexs: THREE.Texture[] = [];
  const ownedMats: THREE.Material[] = [];
  const smokeShaderMats: THREE.ShaderMaterial[] = [];

  const trackTex = <T extends THREE.Texture>(t: T): T => {
    ownedTexs.push(t);
    return t;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };

  // Procedural Wood Maps (Hinoki, Walnut, Ebony)
  const hinokiMaps = makeWoodMaps([182, 134, 84], [134, 92, 52], 11, maxAnisotropy);
  const walnutMaps = makeWoodMaps([96, 62, 38], [58, 36, 22], 23, maxAnisotropy);
  const ebonyMaps = makeWoodMaps([46, 36, 30], [24, 18, 16], 37, maxAnisotropy);
  trackTex(hinokiMaps.map);
  trackTex(hinokiMaps.normalMap);
  trackTex(walnutMaps.map);
  trackTex(walnutMaps.normalMap);
  trackTex(ebonyMaps.map);
  trackTex(ebonyMaps.normalMap);

  const ironMaps = makeArareCastIronMaps(maxAnisotropy);
  trackTex(ironMaps.map);
  trackTex(ironMaps.normalMap);

  const celadonMaps = makeCeramicCrackleMaps('#7a9e91', 'rgba(42, 62, 54, 0.28)', maxAnisotropy);
  const porcelainMaps = makeCeramicCrackleMaps('#e8e4da', 'rgba(130, 122, 110, 0.24)', maxAnisotropy);
  trackTex(celadonMaps.map);
  trackTex(celadonMaps.normalMap);
  trackTex(porcelainMaps.map);
  trackTex(porcelainMaps.normalMap);

  const indigoFabric = makeWovenTextileMaps('#263854', '#4d6a94', maxAnisotropy);
  const crimsonFabric = makeWovenTextileMaps('#6e2124', '#a83d3d', maxAnisotropy);
  const tatamiMaps = makeWovenTextileMaps('#9e9564', '#7a7246', maxAnisotropy);
  trackTex(indigoFabric.map);
  trackTex(indigoFabric.normalMap);
  trackTex(crimsonFabric.map);
  trackTex(crimsonFabric.normalMap);
  trackTex(tatamiMaps.map);
  trackTex(tatamiMaps.normalMap);

  const washiWarmTex = trackTex(makeWashiPaperTexture('#f2c882', '#ffe6b3', '#e0a95c', false, maxAnisotropy));
  const washiRedTex = trackTex(makeWashiPaperTexture('#8f1410', '#e33b1b', '#7d0f0b', true, maxAnisotropy));
  const washiScrollTex = trackTex(makeWashiPaperTexture('#efe5cf', '#f7f0df', '#e5d8bd', false, maxAnisotropy));
  const contactShadowTex = trackTex(makeContactShadowTexture());

  const hinokiWood = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: hinokiMaps.map,
      normalMap: hinokiMaps.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.56,
      metalness: 0.03,
      clearcoat: 0.16,
      clearcoatRoughness: 0.48,
    }),
  );

  const walnutWood = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: walnutMaps.map,
      normalMap: walnutMaps.normalMap,
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughness: 0.44,
      metalness: 0.04,
      clearcoat: 0.32,
      clearcoatRoughness: 0.34,
    }),
  );

  const ebonyWood = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: ebonyMaps.map,
      normalMap: ebonyMaps.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.34,
      metalness: 0.06,
      clearcoat: 0.48,
      clearcoatRoughness: 0.24,
    }),
  );

  const blackLacquer = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x161213,
      roughness: 0.14,
      metalness: 0.08,
      clearcoat: 0.96,
      clearcoatRoughness: 0.08,
    }),
  );

  const vermilionLacquer = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x8f1a16,
      roughness: 0.16,
      metalness: 0.08,
      clearcoat: 0.94,
      clearcoatRoughness: 0.1,
    }),
  );

  const castIronArare = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: ironMaps.map,
      normalMap: ironMaps.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughness: 0.66,
      metalness: 0.72,
      clearcoat: 0.14,
      clearcoatRoughness: 0.55,
    }),
  );

  const agedBronze = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x6e583b,
      roughness: 0.38,
      metalness: 0.84,
      clearcoat: 0.2,
      clearcoatRoughness: 0.4,
    }),
  );

  const brushedBrass = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xd9af54,
      roughness: 0.24,
      metalness: 0.92,
      clearcoat: 0.3,
    }),
  );

  const celadonCeramic = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: celadonMaps.map,
      normalMap: celadonMaps.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.16,
      metalness: 0.02,
      clearcoat: 0.94,
      clearcoatRoughness: 0.1,
    }),
  );

  const porcelainWhite = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: porcelainMaps.map,
      normalMap: porcelainMaps.normalMap,
      normalScale: new THREE.Vector2(0.3, 0.3),
      roughness: 0.15,
      metalness: 0.02,
      clearcoat: 0.95,
      clearcoatRoughness: 0.09,
    }),
  );

  const terracottaRaw = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6e4d3a,
      roughness: 0.92,
      metalness: 0.02,
    }),
  );

  const zabutonIndigo = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: indigoFabric.map,
      normalMap: indigoFabric.normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughness: 0.86,
      metalness: 0.02,
      sheen: 0.65,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color('#809ec7'),
    }),
  );

  const zabutonCrimson = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: crimsonFabric.map,
      normalMap: crimsonFabric.normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughness: 0.84,
      metalness: 0.02,
      sheen: 0.68,
      sheenRoughness: 0.7,
      sheenColor: new THREE.Color('#d47b78'),
    }),
  );

  const tatamiWoven = trackMat(
    new THREE.MeshStandardMaterial({
      map: tatamiMaps.map,
      normalMap: tatamiMaps.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.88,
      metalness: 0.02,
    }),
  );

  const washiWarmBacklit = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe4ad,
      map: washiWarmTex,
      emissive: 0xff9f2e,
      emissiveMap: washiWarmTex,
      emissiveIntensity: 1.48,
      roughness: 0.72,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
  );

  const washiRedLantern = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffd2c4,
      map: washiRedTex,
      emissive: 0xe63614,
      emissiveMap: washiRedTex,
      emissiveIntensity: 1.32,
      roughness: 0.64,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
  );

  const washiScrollPaper = trackMat(
    new THREE.MeshStandardMaterial({
      map: washiScrollTex,
      roughness: 0.85,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );

  const taikoRawhide = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6d4b5,
      roughness: 0.72,
      metalness: 0.02,
    }),
  );

  // Optical glass Furin chime (safe fallback on software WebGL per threejs skill)
  const glassFurin = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xdff6ff,
      roughness: 0.06,
      metalness: 0.02,
      transmission: isSoftwareGl ? 0 : 0.78,
      transparent: true,
      opacity: isSoftwareGl ? 0.56 : 0.92,
      ior: 1.5,
      thickness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );

  const slateInkstone = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x222428,
      roughness: 0.52,
      metalness: 0.08,
      clearcoat: 0.22,
    }),
  );

  const wetSumiInk = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x090a0c,
      roughness: 0.06,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    }),
  );

  const bonsaiBark = trackMat(
    new THREE.MeshStandardMaterial({
      map: walnutMaps.map,
      normalMap: walnutMaps.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      color: 0x8a7564,
      roughness: 0.9,
      metalness: 0.02,
    }),
  );

  const bonsaiLeafDeep = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x264d2b,
      roughness: 0.82,
      metalness: 0.02,
    }),
  );

  const bonsaiLeafLight = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b6e39,
      roughness: 0.78,
      metalness: 0.02,
    }),
  );

  const sakuraBlossom = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf5b8c8,
      emissive: 0x3b1822,
      emissiveIntensity: 0.15,
      roughness: 0.65,
      side: THREE.DoubleSide,
    }),
  );

  const plumBlossomRed = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa61d2e,
      roughness: 0.55,
      side: THREE.DoubleSide,
    }),
  );

  const hankoSealStone = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xb8241e,
      roughness: 0.22,
      metalness: 0.04,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
    }),
  );

  const cyberAlloyDark = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x161d2c,
      roughness: 0.28,
      metalness: 0.86,
      clearcoat: 0.45,
      clearcoatRoughness: 0.2,
    }),
  );

  const cyberCyanEmissive = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38f2ff,
      emissive: 0x00d9ff,
      emissiveIntensity: 2.1,
      roughness: 0.16,
      metalness: 0.15,
    }),
  );

  const cyberMagentaEmissive = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf472ff,
      emissive: 0xe61cff,
      emissiveIntensity: 1.95,
      roughness: 0.16,
      metalness: 0.15,
    }),
  );

  const cyberHoloMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const candleGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  const createSmokeMaterial = (tintHex: string, opacity = 0.36): THREE.ShaderMaterial => {
    const mat = trackMat(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uWind: { value: 0 },
          uColor: { value: new THREE.Color(tintHex) },
          uOpacity: { value: opacity },
        },
        vertexShader: `
          uniform float uTime;
          uniform float uWind;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec3 pos = position;
            float rise = uv.y;
            float wave = sin(rise * 5.2 - uTime * 2.1) * 0.11 * rise
                       + cos(rise * 8.4 - uTime * 1.4) * 0.045 * rise;
            pos.x += wave + uWind * rise * rise * 0.32;
            pos.z += cos(rise * 4.5 - uTime * 1.7) * 0.05 * rise;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uColor;
          uniform float uOpacity;
          varying vec2 vUv;
          void main() {
            float centerDist = abs(vUv.x - 0.5) * 2.0;
            float wisp = smoothstep(1.0, 0.0, centerDist + sin(vUv.y * 9.0 - uTime * 2.4) * 0.14);
            float vEnv = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.22, vUv.y);
            float alpha = wisp * vEnv * uOpacity;
            if (alpha < 0.008) discard;
            gl_FragColor = vec4(uColor, alpha);
          }
        `,
      }),
    );
    smokeShaderMats.push(mat);
    return mat;
  };

  return {
    hinokiWood,
    walnutWood,
    ebonyWood,
    blackLacquer,
    vermilionLacquer,
    castIronArare,
    agedBronze,
    brushedBrass,
    celadonCeramic,
    porcelainWhite,
    terracottaRaw,
    zabutonIndigo,
    zabutonCrimson,
    tatamiWoven,
    washiWarmBacklit,
    washiRedLantern,
    washiScrollPaper,
    taikoRawhide,
    glassFurin,
    slateInkstone,
    wetSumiInk,
    bonsaiBark,
    bonsaiLeafDeep,
    bonsaiLeafLight,
    sakuraBlossom,
    plumBlossomRed,
    hankoSealStone,
    cyberAlloyDark,
    cyberCyanEmissive,
    cyberMagentaEmissive,
    cyberHoloMat,
    contactShadowMat,
    smokeShaderMats,
    candleGlowMat,
    createSmokeMaterial,
    dispose: () => {
      for (const t of ownedTexs) t.dispose();
      for (const m of ownedMats) m.dispose();
    },
  };
}
