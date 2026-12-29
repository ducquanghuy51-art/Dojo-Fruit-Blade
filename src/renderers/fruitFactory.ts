import * as THREE from 'three';
import { DojoThemeId, FRUIT_SPECS, FruitKind } from '../core/types';
import {
  applyFruitSubsurfaceShader,
  buildSobelNormalMap,
  generateBotanicalFleshMaps,
  generateBotanicalRindMaps,
} from './botanicalTextures';

interface FruitAssetEntry {
  outerGeoTop: THREE.BufferGeometry;
  outerGeoBottom: THREE.BufferGeometry;
  capGeo: THREE.BufferGeometry;
  outerMat: THREE.MeshPhysicalMaterial;
  fleshMat: THREE.MeshPhysicalMaterial;
  scaleVec: [number, number, number];
}

/**
 * Helper to build a custom sculpted half-dome BufferGeometry sitting flush at y = 0
 * with arbitrary radial + azimuthal deformation (apple lobes, peach cleft, 5-point starfruit).
 * Guarantee: at ring 0 (y = 0), radius profile seamlessly meets its matching bottom half.
 */
function buildSculptedHalfGeometry(
  radialSegs: number,
  heightSegs: number,
  profileFn: (t: number, theta: number) => { r: number; y: number },
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= heightSegs; iy++) {
    const t = iy / heightSegs; // 0 = equator (y = 0), 1 = pole
    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const theta = u * Math.PI * 2;
      const { r, y } = profileFn(t, theta);
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      positions.push(x, y, z);
      // Map v from 0.5 at equator to 1.0 at pole for seamless botanical wrap
      uvs.push(u, 0.5 + t * 0.5);
    }
  }

  const stride = radialSegs + 1;
  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix;
      const d = c + 1;
      // Outward-facing CCW winding in right-handed Y-up space (+theta goes +X -> +Z)
      indices.push(a, d, b);
      indices.push(a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Starfruit 5-point polar radius matching botanicalTextures.ts starfruit flesh angles.
 */
function starfruitRadius(theta: number): number {
  const c = Math.cos(5 * (theta + Math.PI / 2));
  // Sharper sculpted star tips with graceful concave valleys
  const ridge = Math.pow(0.5 + 0.5 * c, 1.35);
  return 0.44 + 0.58 * ridge;
}

/**
 * Custom 5-pointed star cross-section cap sitting flush at y = 0 facing -Y.
 */
function buildStarfruitCapGeometry(segs = 60): THREE.BufferGeometry {
  const positions: number[] = [0, 0, 0];
  const uvs: number[] = [0.5, 0.5];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const theta = (i / segs) * Math.PI * 2;
    const r = starfruitRadius(theta) * 0.985;
    const x = Math.cos(theta) * r;
    const z = Math.sin(theta) * r;
    positions.push(x, 0, z);
    uvs.push(0.5 + x * 0.49, 0.5 - z * 0.49);
  }

  for (let i = 1; i <= segs; i++) {
    indices.push(0, i, i + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved tapered botanical leaf/bract blade geometry anchored at base (0, 0, 0) growing along +Y and curving +Z.
 */
function buildCurvedBladeGeometry(
  width: number,
  length: number,
  curveBack: number,
  segs = 6,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const halfW = width * 0.5 * Math.sin(Math.pow(1 - t, 0.72) * Math.PI * 0.85 + 0.05) * (1 - t * 0.92);
    const y = t * length;
    const z = curveBack * t * t;
    const ribDrop = (1 - t) * width * 0.14;

    // Left edge, center spine (slightly cupped), right edge
    positions.push(-halfW, y, z + ribDrop);
    positions.push(0, y, z);
    positions.push(halfW, y, z + ribDrop);

    uvs.push(0, t);
    uvs.push(0.5, t);
    uvs.push(1, t);
  }

  for (let i = 0; i < segs; i++) {
    const row = i * 3;
    const next = (i + 1) * 3;
    indices.push(row, row + 1, next + 1);
    indices.push(row, next + 1, next);
    indices.push(row + 1, row + 2, next + 2);
    indices.push(row + 1, next + 2, next + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export class FruitFactory {
  private readonly assets = new Map<FruitKind, FruitAssetEntry>();
  private readonly ownedGeos: THREE.BufferGeometry[] = [];
  private readonly ownedMats: THREE.Material[] = [];
  private readonly ownedTexs: THREE.Texture[] = [];

  // Shared botanical attachment geometries & materials
  private stemCurvedGeo!: THREE.TubeGeometry;
  private shortStemGeo!: THREE.CylinderGeometry;
  private leafBladeGeo!: THREE.BufferGeometry;
  private pineappleLeafGeo!: THREE.BufferGeometry;
  private dragonBractGeo!: THREE.BufferGeometry;
  private calyxPetalGeo!: THREE.BufferGeometry;
  private mangosteenSepalGeo!: THREE.SphereGeometry;
  private pomCrownGeo!: THREE.CylinderGeometry;
  private pomAuraGeo!: THREE.TorusGeometry;
  private pomAuraMat!: THREE.MeshBasicMaterial;
  private pitSphereGeo!: THREE.SphereGeometry;
  private seedPipGeo!: THREE.SphereGeometry;
  private arilGemGeo!: THREE.OctahedronGeometry;
  private singleGrapeGeo!: THREE.SphereGeometry;
  private grapeVineGeo!: THREE.TubeGeometry;
  private grapeVineBranchGeo!: THREE.TubeGeometry;

  private stemWoodMat!: THREE.MeshStandardMaterial;
  private leafGreenMat!: THREE.MeshPhysicalMaterial;
  private pineappleCrownMat!: THREE.MeshPhysicalMaterial;
  private dragonBractMat!: THREE.MeshPhysicalMaterial;
  private mangosteenCalyxMat!: THREE.MeshStandardMaterial;
  private goldCrownMat!: THREE.MeshPhysicalMaterial;
  private avocadoPitMat!: THREE.MeshPhysicalMaterial;
  private peachPitMat!: THREE.MeshStandardMaterial;
  private watermelonSeedMat!: THREE.MeshPhysicalMaterial;
  private rubyArilMat!: THREE.MeshPhysicalMaterial;
  private grapeBerryMat!: THREE.MeshPhysicalMaterial;

  // Shared bomb parts
  private bombBodyGeo!: THREE.SphereGeometry;
  private bombBodyMat!: THREE.MeshPhysicalMaterial;
  private bombCollarGeo!: THREE.CylinderGeometry;
  private bombCollarMat!: THREE.MeshStandardMaterial;
  private bombFuseGeo!: THREE.TubeGeometry;
  private bombFuseMat!: THREE.MeshStandardMaterial;
  private bombSparkGeo!: THREE.SphereGeometry;
  private bombSparkMat!: THREE.MeshBasicMaterial;
  private bombBadgeGeo!: THREE.PlaneGeometry;
  private bombBadgeMat!: THREE.MeshBasicMaterial;

  // Shared banana half geometry
  private bananaHalfGeo!: THREE.BufferGeometry;
  private bananaTipGeo!: THREE.CylinderGeometry;
  private bananaStemMat!: THREE.MeshStandardMaterial;

  private maxAnisotropy: number;

  constructor(maxAnisotropy = 4) {
    this.maxAnisotropy = Math.min(8, maxAnisotropy);
    this.initSharedAssets();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.ownedGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.ownedMats.push(m);
    return m;
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.ownedTexs.push(t);
    return t;
  }

  private initSharedAssets(): void {
    // 1. Standard smooth hemisphere & recessed equator cap (slightly inset to eliminate whole-fruit hairline seam)
    const hemiGeo = this.trackGeo(
      new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    );
    const capGeo = this.trackGeo(new THREE.CircleGeometry(0.982, 28));
    capGeo.rotateX(Math.PI / 2);

    // 2. Sculpted organic geometries per fruit family!

    // Apple: genuine recessed stem cavity + subtle 5-lobed organic silhouette
    const appleTopGeo = this.trackGeo(
      buildSculptedHalfGeometry(28, 14, (t, theta) => {
        const ang = t * (Math.PI / 2);
        const lobe = 1 + 0.032 * Math.cos(5 * theta) * Math.sin(t * Math.PI);
        const r = Math.max(0.002, Math.cos(ang) * (1 + 0.06 * Math.sin(t * Math.PI)) * lobe);
        // Crest around t=0.72 then dip inward into authentic stem cavity at pole
        const cavityDip = Math.pow(Math.max(0, (t - 0.68) / 0.32), 2.1) * 0.34;
        const y = Math.sin(ang) * 1.06 - cavityDip;
        return { r, y };
      }),
    );
    const appleBotGeo = this.trackGeo(
      buildSculptedHalfGeometry(28, 14, (t, theta) => {
        const ang = t * (Math.PI / 2);
        const lobe = 1 + 0.025 * Math.cos(5 * theta) * Math.sin(t * Math.PI);
        const taper = 1 - 0.14 * Math.pow(t, 1.3);
        const r = Math.max(0.002, Math.cos(ang) * taper * lobe);
        const calyxDip = Math.pow(Math.max(0, (t - 0.78) / 0.22), 2.0) * 0.14;
        const y = Math.sin(ang) * 0.96 - calyxDip;
        return { r, y };
      }),
    );

    // Peach: heart-plump silhouette with authentic longitudinal cleft groove & indented stem dimple
    const peachTopGeo = this.trackGeo(
      buildSculptedHalfGeometry(30, 14, (t, theta) => {
        const ang = t * (Math.PI / 2);
        const dTheta = Math.atan2(Math.sin(theta), Math.cos(theta));
        const cleft = 1 - 0.12 * Math.exp(-(dTheta * dTheta) / 0.22) * Math.sin(t * Math.PI * 0.92 + 0.15);
        const r = Math.max(0.002, Math.cos(ang) * (1 + 0.04 * Math.sin(t * Math.PI)) * cleft);
        const cavityDip = Math.pow(Math.max(0, (t - 0.72) / 0.28), 2.0) * 0.26;
        const y = Math.sin(ang) * 1.04 - cavityDip;
        return { r, y };
      }),
    );
    const peachBotGeo = this.trackGeo(
      buildSculptedHalfGeometry(30, 14, (t, theta) => {
        const ang = t * (Math.PI / 2);
        const dTheta = Math.atan2(Math.sin(theta - Math.PI), Math.cos(theta - Math.PI));
        const cleft = 1 - 0.12 * Math.exp(-(dTheta * dTheta) / 0.22) * Math.sin(t * Math.PI * 0.92 + 0.15);
        // Subtle sweet heart-tip point at the peach apex
        const r = Math.max(0.002, Math.cos(ang) * (1 - 0.16 * Math.pow(t, 1.4)) * cleft);
        const y = Math.sin(ang) * 1.08;
        return { r, y };
      }),
    );

    // Avocado: graceful slender tapered neck (top) + full buttery belly (bottom)
    const avocadoTopGeo = this.trackGeo(
      buildSculptedHalfGeometry(28, 16, (t) => {
        const ang = t * (Math.PI / 2);
        const neckPinch = 1 - 0.42 * Math.sin(t * Math.PI * 0.85) * Math.pow(t, 0.7);
        const r = Math.max(0.002, Math.cos(ang) * neckPinch);
        const y = Math.sin(ang) * 1.44;
        return { r, y };
      }),
    );
    const avocadoBotGeo = this.trackGeo(
      buildSculptedHalfGeometry(28, 14, (t) => {
        const ang = t * (Math.PI / 2);
        const r = Math.max(0.002, Math.cos(ang) * (1 + 0.04 * Math.sin(t * Math.PI)));
        const y = Math.sin(ang) * 0.96;
        return { r, y };
      }),
    );

    // Pear: unmistakable slender Bartlett/Asian pear neck + plump wide belly
    const pearTopGeo = this.trackGeo(
      buildSculptedHalfGeometry(28, 16, (t) => {
        const ang = t * (Math.PI / 2);
        const neck = 1 - 0.52 * Math.sin(t * Math.PI * 0.9) * Math.pow(t, 0.65);
        const r = Math.max(0.002, Math.cos(ang) * neck);
        const y = Math.sin(ang) * 1.54;
        return { r, y };
      }),
    );
    const pearBotGeo = this.trackGeo(
      buildSculptedHalfGeometry(28, 14, (t) => {
        const ang = t * (Math.PI / 2);
        const r = Math.max(0.002, Math.cos(ang) * (1 + 0.05 * Math.sin(t * Math.PI)));
        const calyxDip = Math.pow(Math.max(0, (t - 0.82) / 0.18), 2) * 0.1;
        const y = Math.sin(ang) * 0.92 - calyxDip;
        return { r, y };
      }),
    );

    // Pineapple: sculptural barrel profile (full shoulders tapering softly at ends)
    const pineappleGeo = this.trackGeo(
      buildSculptedHalfGeometry(28, 14, (t) => {
        const ang = t * (Math.PI / 2);
        const barrel = Math.pow(Math.cos(ang), 0.72);
        const r = Math.max(0.002, barrel);
        const y = Math.pow(Math.sin(ang), 0.9) * 1.24;
        return { r, y };
      }),
    );

    // Starfruit (Carambola): true 5-pointed curved ribbed lofted star dome + matching 5-point cap!
    const starfruitGeo = this.trackGeo(
      buildSculptedHalfGeometry(60, 14, (t, theta) => {
        const ang = t * (Math.PI / 2);
        const taper = Math.pow(Math.cos(ang), 0.78);
        const r = Math.max(0.003, starfruitRadius(theta) * taper);
        const y = Math.sin(ang) * 1.32;
        return { r, y };
      }),
    );
    const starfruitCapGeo = this.trackGeo(buildStarfruitCapGeometry(60));

    // Lime: citrus oval with authentic pointed citrus nipples at both poles
    const limeGeo = this.trackGeo(
      buildSculptedHalfGeometry(26, 14, (t) => {
        const ang = t * (Math.PI / 2);
        const nipple = t > 0.74 ? Math.pow((t - 0.74) / 0.26, 1.8) * 0.18 : 0;
        const r = Math.max(0.002, Math.cos(ang) * (1 - 0.12 * Math.pow(t, 1.8)));
        const y = Math.sin(ang) * 1.12 + nipple;
        return { r, y };
      }),
    );

    // Strawberry: broad shouldered calyx top + tapered heart berry tip bottom!
    const strawTopGeo = this.trackGeo(
      buildSculptedHalfGeometry(26, 12, (t) => {
        const ang = t * (Math.PI / 2);
        const r = Math.max(0.002, Math.pow(Math.cos(ang), 0.78));
        const y = Math.sin(ang) * 0.72;
        return { r, y };
      }),
    );
    const strawBotGeo = this.trackGeo(
      buildSculptedHalfGeometry(26, 14, (t) => {
        const ang = t * (Math.PI / 2);
        const r = Math.max(0.002, Math.cos(ang) * (1 - 0.42 * Math.pow(t, 1.05)));
        const y = Math.sin(ang) * 1.36;
        return { r, y };
      }),
    );

    // Mango: plump asymmetric kidney-oval with subtle beak curve on bottom half
    const mangoBotGeo = this.trackGeo(
      buildSculptedHalfGeometry(28, 14, (t, theta) => {
        const ang = t * (Math.PI / 2);
        const beak = 1 + 0.08 * Math.cos(theta) * Math.sin(t * Math.PI);
        const r = Math.max(0.002, Math.cos(ang) * (1 - 0.14 * Math.pow(t, 1.4)) * beak);
        const y = Math.sin(ang) * 1.18;
        return { r, y };
      }),
    );

    // Mangosteen: smooth oblate royal-plum sphere
    const mangosteenGeo = this.trackGeo(
      buildSculptedHalfGeometry(26, 12, (t) => {
        const ang = t * (Math.PI / 2);
        const r = Math.max(0.002, Math.cos(ang));
        const y = Math.sin(ang) * 0.88;
        return { r, y };
      }),
    );

    // Curved banana half geometry
    const bananaCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.08, 0.42, 0),
      new THREE.Vector3(0.32, 0.85, 0),
      new THREE.Vector3(0.68, 1.15, 0),
    ]);
    this.bananaHalfGeo = this.trackGeo(new THREE.TubeGeometry(bananaCurve, 16, 0.24, 14, false));
    this.bananaTipGeo = this.trackGeo(new THREE.CylinderGeometry(0.07, 0.14, 0.22, 10));
    this.bananaStemMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x3f2d1b, roughness: 0.85, metalness: 0.05 }),
    );

    // 3. Multi-part botanical attachment geometries & materials
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.04, 0.18, 0.02),
      new THREE.Vector3(0.14, 0.34, 0.04),
    ]);
    this.stemCurvedGeo = this.trackGeo(new THREE.TubeGeometry(stemCurve, 8, 0.042, 7, false));
    this.shortStemGeo = this.trackGeo(new THREE.CylinderGeometry(0.045, 0.075, 0.22, 8));
    this.leafBladeGeo = this.trackGeo(buildCurvedBladeGeometry(0.32, 0.56, 0.14, 5));
    this.pineappleLeafGeo = this.trackGeo(buildCurvedBladeGeometry(0.24, 0.92, 0.28, 6));
    this.dragonBractGeo = this.trackGeo(buildCurvedBladeGeometry(0.46, 0.72, 0.24, 6));
    this.calyxPetalGeo = this.trackGeo(buildCurvedBladeGeometry(0.28, 0.44, 0.14, 4));
    this.mangosteenSepalGeo = this.trackGeo(new THREE.SphereGeometry(0.26, 12, 8));
    this.pomCrownGeo = this.trackGeo(new THREE.CylinderGeometry(0.3, 0.16, 0.3, 6));
    this.pomAuraGeo = this.trackGeo(new THREE.TorusGeometry(0.76, 0.032, 8, 30));
    this.pomAuraMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xffdf73, transparent: true, opacity: 0.78 }),
    );

    // Protruding 3D pits, seeds, ruby arils & grapes
    this.pitSphereGeo = this.trackGeo(new THREE.SphereGeometry(1, 16, 12));
    this.seedPipGeo = this.trackGeo(new THREE.SphereGeometry(1, 8, 6));
    this.arilGemGeo = this.trackGeo(new THREE.OctahedronGeometry(0.065, 0));
    this.singleGrapeGeo = this.trackGeo(new THREE.SphereGeometry(1, 14, 12));

    const vineMainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.72, 0),
      new THREE.Vector3(0.06, 0.46, 0.02),
      new THREE.Vector3(-0.02, 0.16, 0),
      new THREE.Vector3(0, -0.22, 0),
    ]);
    this.grapeVineGeo = this.trackGeo(new THREE.TubeGeometry(vineMainCurve, 10, 0.032, 6, false));
    const vineBranchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.68, 0),
      new THREE.Vector3(0.18, 0.78, 0.06),
      new THREE.Vector3(0.32, 0.74, 0.1),
    ]);
    this.grapeVineBranchGeo = this.trackGeo(new THREE.TubeGeometry(vineBranchCurve, 6, 0.026, 6, false));

    this.stemWoodMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x56391e, roughness: 0.84, metalness: 0.04 }),
    );
    this.leafGreenMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x2f8f3b,
        roughness: 0.42,
        metalness: 0.04,
        clearcoat: 0.35,
        clearcoatRoughness: 0.3,
        side: THREE.DoubleSide,
      }),
    );
    this.pineappleCrownMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x267a2e,
        roughness: 0.44,
        metalness: 0.05,
        clearcoat: 0.3,
        clearcoatRoughness: 0.34,
        side: THREE.DoubleSide,
      }),
    );
    applyFruitSubsurfaceShader(this.pineappleCrownMat, '#68b830', 0.14);

    // Dragonfruit bracts: magenta base transitioning to electric lime tips!
    const bractCanvas = document.createElement('canvas');
    bractCanvas.width = 64;
    bractCanvas.height = 128;
    const bctx = bractCanvas.getContext('2d')!;
    const bgrad = bctx.createLinearGradient(0, 128, 0, 0);
    bgrad.addColorStop(0, '#d91668');
    bgrad.addColorStop(0.55, '#eb2c78');
    bgrad.addColorStop(0.76, '#96de2c');
    bgrad.addColorStop(1, '#58b824');
    bctx.fillStyle = bgrad;
    bctx.fillRect(0, 0, 64, 128);
    const bractTex = this.trackTex(new THREE.CanvasTexture(bractCanvas));
    bractTex.colorSpace = THREE.SRGBColorSpace;
    this.dragonBractMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        map: bractTex,
        roughness: 0.38,
        metalness: 0.04,
        clearcoat: 0.45,
        side: THREE.DoubleSide,
      }),
    );

    this.mangosteenCalyxMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x5c7336, roughness: 0.68, metalness: 0.04 }),
    );
    this.goldCrownMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xffd857,
        emissive: 0x8a5200,
        emissiveIntensity: 0.42,
        roughness: 0.2,
        metalness: 0.88,
        clearcoat: 0.8,
      }),
    );
    this.avocadoPitMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x6b3519,
        roughness: 0.24,
        metalness: 0.05,
        clearcoat: 0.88,
        clearcoatRoughness: 0.16,
      }),
    );
    this.peachPitMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x803d1d,
        roughness: 0.78,
        metalness: 0.04,
      }),
    );
    this.watermelonSeedMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x170e0d,
        roughness: 0.18,
        metalness: 0.08,
        clearcoat: 0.9,
        clearcoatRoughness: 0.1,
      }),
    );
    this.rubyArilMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xd9113a,
        emissive: 0x4a0514,
        emissiveIntensity: 0.35,
        roughness: 0.12,
        metalness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      }),
    );

    // 4. Build botanical PBR materials & asset table for ALL 20 sliceable fruit kinds
    const allFruitKinds: FruitKind[] = [
      'watermelon',
      'pineapple',
      'starfruit',
      'avocado',
      'peach',
      'mango',
      'apple',
      'pear',
      'orange',
      'lime',
      'kiwi',
      'dragonfruit',
      'mangosteen',
      'coconut',
      'strawberry',
      'grapes',
      'pomegranate',
      'banana_freeze',
      'banana_double',
      'banana_frenzy',
    ];

    const sssFleshKinds = new Set<FruitKind>([
      'watermelon',
      'pineapple',
      'starfruit',
      'peach',
      'mango',
      'orange',
      'lime',
      'kiwi',
      'strawberry',
      'grapes',
      'pomegranate',
    ]);

    for (const kind of allFruitKinds) {
      const spec = FRUIT_SPECS[kind];
      const { map: rindTex, normalMap: rindNormal } = generateBotanicalRindMaps(kind, this.maxAnisotropy);
      const { map: fleshTex, normalMap: fleshNormal } = generateBotanicalFleshMaps(kind, this.maxAnisotropy);
      this.trackTex(rindTex);
      this.trackTex(rindNormal);
      this.trackTex(fleshTex);
      this.trackTex(fleshNormal);

      const isPom = kind === 'pomegranate';
      const isBanana = kind.startsWith('banana_');
      const isFuzzy = kind === 'kiwi' || kind === 'coconut' || kind === 'peach';
      const isDustyBloom = kind === 'grapes';
      const isWaxyGloss =
        kind === 'apple' ||
        kind === 'watermelon' ||
        kind === 'mango' ||
        kind === 'strawberry' ||
        kind === 'starfruit' ||
        kind === 'mangosteen' ||
        kind === 'lime';

      const normalStrength =
        kind === 'pineapple' || kind === 'avocado' || kind === 'coconut'
          ? 1.05
          : kind === 'orange' || kind === 'lime' || kind === 'strawberry'
            ? 0.82
            : 0.62;

      const outerMat = this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          map: rindTex,
          normalMap: rindNormal,
          normalScale: new THREE.Vector2(normalStrength, normalStrength),
          roughness: isPom
            ? 0.2
            : isFuzzy
              ? kind === 'peach'
                ? 0.62
                : 0.82
              : isWaxyGloss
                ? 0.26
                : 0.36,
          metalness: isPom ? 0.78 : 0.04,
          clearcoat: isPom
            ? 0.92
            : isWaxyGloss
              ? 0.68
              : isDustyBloom
                ? 0.65
                : isFuzzy
                  ? 0.06
                  : 0.34,
          clearcoatRoughness: isPom ? 0.12 : isWaxyGloss ? 0.16 : 0.28,
          sheen: isFuzzy ? 0.58 : isDustyBloom ? 0.62 : 0.0,
          sheenRoughness: kind === 'peach' ? 0.58 : 0.72,
          sheenColor: new THREE.Color(
            kind === 'peach'
              ? '#ffd9c7'
              : kind === 'grapes'
                ? '#c4a8e8'
                : kind === 'kiwi'
                  ? '#d4b886'
                  : '#8c6244',
          ),
          emissive: isPom
            ? new THREE.Color('#8a5200')
            : isBanana
              ? new THREE.Color(spec.juiceColor)
              : new THREE.Color(0x000000),
          emissiveIntensity: isPom ? 0.45 : isBanana ? 0.34 : 0,
        }),
      );

      // Subtle exterior SSS translucency for glowing starfruit & juicy grapes (kept subtle to prevent bloom blowout)
      if (kind === 'starfruit' || kind === 'grapes') {
        applyFruitSubsurfaceShader(outerMat, spec.fleshColor, kind === 'starfruit' ? 0.08 : 0.14);
      }

      // Wet glistening fruit interior (clearcoat 1.0 + low roughness + refined Fake SSS glow)
      const fleshMat = this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          map: fleshTex,
          normalMap: fleshNormal,
          normalScale: new THREE.Vector2(0.58, 0.58),
          roughness: kind === 'coconut' || kind === 'avocado' ? 0.28 : 0.16,
          metalness: isPom ? 0.18 : 0.02,
          clearcoat: kind === 'coconut' ? 0.65 : 0.92,
          clearcoatRoughness: 0.08,
          side: THREE.DoubleSide,
        }),
      );

      if (sssFleshKinds.has(kind)) {
        const isPaleFlesh = kind === 'starfruit' || kind === 'pineapple' || kind === 'peach' || kind === 'mango';
        applyFruitSubsurfaceShader(fleshMat, spec.fleshColor, isPaleFlesh ? 0.09 : 0.15);
      }

      if (kind === 'grapes') {
        this.grapeBerryMat = outerMat;
      }

      // Match custom sculpted top & bottom geometries per species
      let outerGeoTop: THREE.BufferGeometry = hemiGeo;
      let outerGeoBottom: THREE.BufferGeometry = hemiGeo;
      let chosenCapGeo: THREE.BufferGeometry = capGeo;
      let scaleVec: [number, number, number] = [1, 1, 1];

      switch (kind) {
        case 'watermelon':
          scaleVec = [1.1, 0.94, 1.0];
          break;
        case 'pineapple':
          outerGeoTop = pineappleGeo;
          outerGeoBottom = pineappleGeo;
          scaleVec = [0.9, 1.0, 0.9];
          break;
        case 'starfruit':
          outerGeoTop = starfruitGeo;
          outerGeoBottom = starfruitGeo;
          chosenCapGeo = starfruitCapGeo;
          scaleVec = [1.06, 0.98, 1.06];
          break;
        case 'avocado':
          outerGeoTop = avocadoTopGeo;
          outerGeoBottom = avocadoBotGeo;
          scaleVec = [0.88, 0.95, 0.88];
          break;
        case 'peach':
          outerGeoTop = peachTopGeo;
          outerGeoBottom = peachBotGeo;
          scaleVec = [1.0, 0.98, 0.96];
          break;
        case 'mango':
          outerGeoTop = hemiGeo;
          outerGeoBottom = mangoBotGeo;
          scaleVec = [0.96, 1.12, 0.78];
          break;
        case 'apple':
          outerGeoTop = appleTopGeo;
          outerGeoBottom = appleBotGeo;
          scaleVec = [1.02, 0.98, 1.02];
          break;
        case 'pear':
          outerGeoTop = pearTopGeo;
          outerGeoBottom = pearBotGeo;
          scaleVec = [0.88, 0.95, 0.88];
          break;
        case 'lime':
          outerGeoTop = limeGeo;
          outerGeoBottom = limeGeo;
          scaleVec = [0.86, 1.02, 0.86];
          break;
        case 'kiwi':
          scaleVec = [0.9, 1.1, 0.9];
          break;
        case 'dragonfruit':
          scaleVec = [0.92, 1.16, 0.92];
          break;
        case 'mangosteen':
          outerGeoTop = mangosteenGeo;
          outerGeoBottom = mangosteenGeo;
          scaleVec = [1.04, 1.0, 1.04];
          break;
        case 'strawberry':
          outerGeoTop = strawTopGeo;
          outerGeoBottom = strawBotGeo;
          scaleVec = [0.95, 1.0, 0.95];
          break;
        case 'banana_freeze':
        case 'banana_double':
        case 'banana_frenzy':
          outerGeoTop = this.bananaHalfGeo;
          outerGeoBottom = this.bananaHalfGeo;
          break;
        default:
          break;
      }

      this.assets.set(kind, {
        outerGeoTop,
        outerGeoBottom,
        capGeo: chosenCapGeo,
        outerMat,
        fleshMat,
        scaleVec,
      });
    }

    // 5. Cast-iron Bomb composite geometry & hammered-iron normal map
    const ironHeight = document.createElement('canvas');
    ironHeight.width = 128;
    ironHeight.height = 128;
    const ictx = ironHeight.getContext('2d')!;
    ictx.fillStyle = '#808080';
    ictx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 320; i++) {
      ictx.fillStyle = i % 2 === 0 ? '#949494' : '#6c6c6c';
      ictx.beginPath();
      ictx.arc((i * 37) % 128, (i * 71) % 128, 3, 0, Math.PI * 2);
      ictx.fill();
    }
    const ironNormal = this.trackTex(buildSobelNormalMap(ironHeight, 1.8, this.maxAnisotropy));

    this.bombBodyGeo = this.trackGeo(new THREE.SphereGeometry(0.6, 24, 18));
    this.bombBodyMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x1a1c22,
        normalMap: ironNormal,
        normalScale: new THREE.Vector2(0.5, 0.5),
        roughness: 0.32,
        metalness: 0.85,
        clearcoat: 0.25,
        clearcoatRoughness: 0.4,
      }),
    );
    this.bombCollarGeo = this.trackGeo(new THREE.CylinderGeometry(0.22, 0.25, 0.18, 14));
    this.bombCollarMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x565c6b, roughness: 0.24, metalness: 0.9 }),
    );
    const fuseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.62, 0),
      new THREE.Vector3(0.14, 0.88, 0.05),
      new THREE.Vector3(0.32, 0.98, 0.08),
    ]);
    this.bombFuseGeo = this.trackGeo(new THREE.TubeGeometry(fuseCurve, 10, 0.042, 8, false));
    this.bombFuseMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xb89668, roughness: 0.92, metalness: 0.02 }),
    );
    this.bombSparkGeo = this.trackGeo(new THREE.SphereGeometry(0.11, 10, 10));
    this.bombSparkMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfff59d }));

    const xCanvas = document.createElement('canvas');
    xCanvas.width = 128;
    xCanvas.height = 128;
    const xctx = xCanvas.getContext('2d')!;
    xctx.clearRect(0, 0, 128, 128);
    xctx.strokeStyle = '#ff3326';
    xctx.lineWidth = 18;
    xctx.lineCap = 'round';
    xctx.beginPath();
    xctx.moveTo(26, 26);
    xctx.lineTo(102, 102);
    xctx.moveTo(102, 26);
    xctx.lineTo(26, 102);
    xctx.stroke();
    const xTex = this.trackTex(new THREE.CanvasTexture(xCanvas));
    xTex.colorSpace = THREE.SRGBColorSpace;
    this.bombBadgeGeo = this.trackGeo(new THREE.PlaneGeometry(0.46, 0.46));
    this.bombBadgeMat = this.trackMat(
      new THREE.MeshBasicMaterial({ map: xTex, transparent: true, depthWrite: false }),
    );
  }

  public applyThemeLighting(theme: DojoThemeId): void {
    const isCyber = theme === 'cyber';
    for (const [kind, asset] of this.assets.entries()) {
      if (kind === 'pomegranate' || kind.startsWith('banana_')) continue;
      if (isCyber) {
        asset.outerMat.emissive.set(FRUIT_SPECS[kind].juiceColor);
        asset.outerMat.emissiveIntensity = 0.24;
      } else {
        asset.outerMat.emissive.setHex(0x000000);
        asset.outerMat.emissiveIntensity = 0;
      }
    }
  }

  public createWholeMesh(kind: FruitKind): THREE.Group {
    if (kind === 'bomb') {
      return this.createBombMesh();
    }
    if (kind === 'grapes') {
      return this.createGrapeClusterMesh();
    }

    const root = new THREE.Group();
    const halfTop = this.createHalfMesh(kind, 1, false);
    const halfBottom = this.createHalfMesh(kind, -1, false);
    root.add(halfTop, halfBottom);

    if (kind === 'pomegranate') {
      const aura = new THREE.Mesh(this.pomAuraGeo, this.pomAuraMat);
      aura.name = 'pomegranateAura';
      root.add(aura);
    }

    return root;
  }

  /**
   * Builds a sculpted 12-berry hanging grape cluster with woody vine stem & leaf.
   */
  private createGrapeClusterMesh(): THREE.Group {
    const group = new THREE.Group();
    const s = FRUIT_SPECS.grapes.radius;

    // Forked woody vine stem
    const vine = new THREE.Mesh(this.grapeVineGeo, this.stemWoodMat);
    vine.scale.setScalar(s);
    const branch = new THREE.Mesh(this.grapeVineBranchGeo, this.stemWoodMat);
    branch.scale.setScalar(s);
    group.add(vine, branch);

    // Crisp green vine leaf tucked at the crown
    const leaf = new THREE.Mesh(this.leafBladeGeo, this.leafGreenMat);
    leaf.position.set(0.08 * s, 0.56 * s, 0.08 * s);
    leaf.rotation.set(0.75, 0.4, -0.55);
    leaf.scale.setScalar(s * 0.92);
    group.add(leaf);

    // 12 plump grapes arranged in an organic tapered cluster pyramid
    const berryLayout: Array<[number, number, number, number]> = [
      // Top ring (5 berries)
      [0.34, 0.36, 0.06, 0.26],
      [-0.32, 0.34, 0.14, 0.25],
      [0.06, 0.38, 0.34, 0.26],
      [-0.08, 0.34, -0.32, 0.25],
      [0.24, 0.32, -0.24, 0.24],
      // Mid ring (4 berries)
      [0.24, 0.02, 0.22, 0.26],
      [-0.25, 0.0, 0.18, 0.25],
      [0.18, -0.02, -0.22, 0.25],
      [-0.2, 0.03, -0.2, 0.24],
      // Lower pair (2 berries)
      [0.13, -0.34, 0.09, 0.24],
      [-0.14, -0.36, -0.08, 0.24],
      // Bottom apex berry (1 berry)
      [0.0, -0.64, 0.01, 0.23],
    ];

    for (const [bx, by, bz, br] of berryLayout) {
      const berry = new THREE.Mesh(this.singleGrapeGeo, this.grapeBerryMat);
      berry.position.set(bx * s, by * s, bz * s);
      berry.scale.set(br * s, br * s * 1.08, br * s);
      berry.castShadow = true;
      group.add(berry);
    }

    return group;
  }

  /**
   * Creates a single spinning 3D grape berry used when slicing a Grape Cluster (Cluster Shatter!).
   */
  public createSingleGrapeMesh(): THREE.Group {
    const group = new THREE.Group();
    const s = FRUIT_SPECS.grapes.radius * 0.26;
    const berry = new THREE.Mesh(this.singleGrapeGeo, this.grapeBerryMat);
    berry.scale.set(s, s * 1.08, s);
    berry.castShadow = true;
    group.add(berry);
    return group;
  }

  /**
   * Creates either the upper (side = 1) or lower (side = -1) half of a sculpted 3D fruit.
   * When `includeSliceDetails` is true (default, used for sliced halves & title showcase),
   * 3D protruding pits, watermelon seeds, and ruby arils are mounted proudly on the cut face!
   */
  public createHalfMesh(
    kind: FruitKind,
    side: -1 | 1,
    includeSliceDetails = true,
  ): THREE.Group {
    if (kind === 'grapes') {
      return this.createSingleGrapeMesh();
    }

    const spec = FRUIT_SPECS[kind];
    const asset = this.assets.get(kind) ?? this.assets.get('watermelon')!;
    const group = new THREE.Group();
    const isBanana = kind.startsWith('banana_');

    if (isBanana) {
      const r = spec.radius * 0.92;
      const body = new THREE.Mesh(asset.outerGeoTop, asset.outerMat);
      body.scale.setScalar(r);
      body.castShadow = true;

      const cap = new THREE.Mesh(asset.capGeo, asset.fleshMat);
      cap.scale.setScalar(r * 0.24);
      cap.position.set(0, 0.004, 0);

      const tip = new THREE.Mesh(this.bananaTipGeo, this.bananaStemMat);
      tip.position.set(0.68 * r, 1.18 * r, 0);
      tip.rotation.z = -0.6;

      group.add(body, cap, tip);
      if (side === -1) {
        group.scale.y = -1;
      }
      return group;
    }

    const r = spec.radius;
    const [sx, sy, sz] = asset.scaleVec;
    const rx = r * sx;
    const ry = r * sy;
    const rz = r * sz;

    const geo = side === 1 ? asset.outerGeoTop : asset.outerGeoBottom;
    const shell = new THREE.Mesh(geo, asset.outerMat);
    shell.scale.set(rx, ry, rz);
    shell.castShadow = true;
    group.add(shell);

    // Cut cross-section cap (only mounted on sliced halves — omitted on whole fruits for zero equator bleed)
    if (includeSliceDetails) {
      const cap = new THREE.Mesh(asset.capGeo, asset.fleshMat);
      cap.scale.set(rx, 1, rz);
      cap.position.y = 0.002;
      group.add(cap);
    }

    // ─── BOTANICAL CROWNS, CALYCES, STEMS & BRACTS ───
    if (side === 1) {
      this.attachTopBotanicalCrown(group, kind, r, rx, ry, rz);
    }

    // Dragonfruit curved 3D scales wrapping gracefully upward around the magenta body
    if (kind === 'dragonfruit') {
      const finCount = 6;
      for (let i = 0; i < finCount; i++) {
        const a = (i / finCount) * Math.PI * 2 + (side === 1 ? 0.25 : 0.85);
        const tierY = i % 2 === 0 ? 0.26 : 0.56;
        const ringR = Math.sqrt(Math.max(0.12, 1 - tierY * tierY));
        const fin = new THREE.Mesh(this.dragonBractGeo, this.dragonBractMat);
        fin.position.set(Math.cos(a) * rx * ringR * 0.92, ry * tierY, Math.sin(a) * rz * ringR * 0.92);
        // Orient flat face outward radially so lush green-tipped leaf wraps around silhouette
        fin.rotation.order = 'YXZ';
        fin.rotation.y = -a + Math.PI / 2;
        fin.rotation.x = 0.34;
        fin.scale.setScalar(r * 0.95);
        group.add(fin);
      }
    }

    // ─── 3D PROTRUDING PITS, SEEDS & RUBY ARILS ON SLICED CUT FACE ───
    if (includeSliceDetails) {
      this.attachCutFace3DDetails(group, kind, side, r, rx, rz);
    }

    if (side === -1) {
      group.rotation.z = Math.PI;
    }

    return group;
  }

  private attachTopBotanicalCrown(
    group: THREE.Group,
    kind: FruitKind,
    r: number,
    rx: number,
    ry: number,
    rz: number,
  ): void {
    if (kind === 'pineapple') {
      // Iconic 18-leaf 3-tier spiky curved rosette crown!
      const crownBaseY = ry * 1.18;
      const tiers = [
        { count: 7, tilt: 0.92, scaleY: 0.95, scaleXZ: 0.92, yOff: 0.0, rotOff: 0 },
        { count: 6, tilt: 0.56, scaleY: 1.08, scaleXZ: 0.84, yOff: 0.04, rotOff: 0.32 },
        { count: 5, tilt: 0.24, scaleY: 1.12, scaleXZ: 0.72, yOff: 0.08, rotOff: 0.65 },
      ];
      for (const tier of tiers) {
        for (let i = 0; i < tier.count; i++) {
          const a = (i / tier.count) * Math.PI * 2 + tier.rotOff;
          const blade = new THREE.Mesh(this.pineappleLeafGeo, this.pineappleCrownMat);
          blade.position.set(
            Math.cos(a) * rx * 0.16,
            crownBaseY + tier.yOff * r,
            Math.sin(a) * rz * 0.16,
          );
          blade.rotation.order = 'YXZ';
          blade.rotation.y = -a + Math.PI / 2;
          blade.rotation.x = tier.tilt;
          blade.scale.set(r * tier.scaleXZ, r * tier.scaleY, r * tier.scaleXZ);
          group.add(blade);
        }
      }
    } else if (kind === 'strawberry') {
      // 5-petal crisp green calyx hugging the broad shoulder + short green stem
      const topY = ry * 0.7;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const sepal = new THREE.Mesh(this.calyxPetalGeo, this.leafGreenMat);
        sepal.position.set(Math.cos(a) * rx * 0.1, topY, Math.sin(a) * rz * 0.1);
        sepal.rotation.order = 'YXZ';
        sepal.rotation.y = -a + Math.PI / 2;
        sepal.rotation.x = 1.28;
        sepal.scale.setScalar(r * 1.18);
        group.add(sepal);
      }
      const stem = new THREE.Mesh(this.shortStemGeo, this.leafGreenMat);
      stem.position.set(0, topY + r * 0.12, 0);
      stem.scale.setScalar(r * 0.85);
      group.add(stem);
    } else if (kind === 'mangosteen') {
      // 4 thick rounded sage-green calyx sepals hugging top + woody curved stem
      const topY = ry * 0.84;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const sepal = new THREE.Mesh(this.mangosteenSepalGeo, this.mangosteenCalyxMat);
        sepal.position.set(Math.cos(a) * rx * 0.26, topY, Math.sin(a) * rz * 0.26);
        sepal.scale.set(r * 1.15, r * 0.42, r * 1.15);
        sepal.rotation.z = -Math.cos(a) * 0.32;
        sepal.rotation.x = Math.sin(a) * 0.32;
        group.add(sepal);
      }
      const stem = new THREE.Mesh(this.stemCurvedGeo, this.stemWoodMat);
      stem.position.set(0, topY + r * 0.04, 0);
      stem.scale.setScalar(r * 1.15);
      group.add(stem);
    } else if (kind === 'pomegranate') {
      // Flared 6-point imperial golden crown calyx
      const crown = new THREE.Mesh(this.pomCrownGeo, this.goldCrownMat);
      crown.position.set(0, ry * 0.96, 0);
      crown.scale.setScalar(r * 0.96);
      group.add(crown);
    } else if (kind === 'apple' || kind === 'peach' || kind === 'pear' || kind === 'mango') {
      // Curved woody stem + crisp botanical leaf tucked beside it
      const stemBaseY =
        kind === 'pear'
          ? ry * 1.48
          : kind === 'apple'
            ? ry * 0.78
            : kind === 'peach'
              ? ry * 0.82
              : ry * 0.96;
      const stem = new THREE.Mesh(this.stemCurvedGeo, this.stemWoodMat);
      stem.position.set(0, stemBaseY, 0);
      stem.scale.setScalar(r * 1.05);
      group.add(stem);

      const leaf = new THREE.Mesh(this.leafBladeGeo, this.leafGreenMat);
      leaf.position.set(r * 0.08, stemBaseY + r * 0.14, 0);
      leaf.rotation.set(0.85, 0.35, -0.5);
      leaf.scale.setScalar(r * 1.12);
      group.add(leaf);
    } else if (kind === 'orange' || kind === 'lime') {
      // Crisp green calyx button + 2 glossy citrus leaves
      const topY = kind === 'lime' ? ry * 1.24 : ry * 0.96;
      for (let i = 0; i < 2; i++) {
        const leaf = new THREE.Mesh(this.leafBladeGeo, this.leafGreenMat);
        leaf.position.set(0, topY, 0);
        leaf.rotation.order = 'YXZ';
        leaf.rotation.y = i * 2.2 + 0.4;
        leaf.rotation.x = 1.05;
        leaf.scale.setScalar(r * (i === 0 ? 1.05 : 0.82));
        group.add(leaf);
      }
    } else if (kind === 'avocado' || kind === 'watermelon' || kind === 'starfruit') {
      const topY =
        kind === 'avocado' ? ry * 1.42 : kind === 'starfruit' ? ry * 1.26 : ry * 0.95;
      const stem = new THREE.Mesh(this.shortStemGeo, this.stemWoodMat);
      stem.position.set(0, topY, 0);
      stem.scale.setScalar(r * 0.78);
      group.add(stem);
    }
  }

  private attachCutFace3DDetails(
    group: THREE.Group,
    kind: FruitKind,
    side: -1 | 1,
    r: number,
    rx: number,
    rz: number,
  ): void {
    // Cut face normal points along -Y in local half space (before side === -1 rotates z by PI).
    if (kind === 'avocado' && side === 1) {
      // Iconic glossy 3D protruding mahogany avocado pit!
      const pit = new THREE.Mesh(this.pitSphereGeo, this.avocadoPitMat);
      pit.scale.set(rx * 0.34, r * 0.25, rz * 0.34);
      pit.position.set(0, -r * 0.02, 0);
      group.add(pit);
    } else if (kind === 'peach' && side === 1) {
      // Sculpted deep-terracotta 3D peach stone!
      const pit = new THREE.Mesh(this.pitSphereGeo, this.peachPitMat);
      pit.scale.set(rx * 0.28, r * 0.2, rz * 0.24);
      pit.position.set(0, -r * 0.015, 0);
      group.add(pit);
    } else if (kind === 'watermelon') {
      // 8 tiny glossy black 3D watermelon seeds seated proudly on the wet crimson cut face!
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + (side === 1 ? 0.15 : 0.55);
        const dist = i % 2 === 0 ? 0.54 : 0.4;
        const pip = new THREE.Mesh(this.seedPipGeo, this.watermelonSeedMat);
        pip.position.set(Math.cos(a) * rx * dist, -0.012, Math.sin(a) * rz * dist);
        pip.rotation.y = -a;
        pip.scale.set(r * 0.055, r * 0.024, r * 0.032);
        group.add(pip);
      }
    } else if (kind === 'pomegranate') {
      // Faceted 3D ruby aril jewel clusters catching sparkles on the cut face
      for (let i = 0; i < 10; i++) {
        const a = i * 2.39996 + (side === 1 ? 0 : 1.1);
        const dist = (0.24 + (i / 10) * 0.44);
        const gem = new THREE.Mesh(this.arilGemGeo, this.rubyArilMat);
        gem.position.set(Math.cos(a) * rx * dist, -0.02, Math.sin(a) * rz * dist);
        gem.rotation.set(i * 0.5, i * 0.8, 0.3);
        gem.scale.setScalar(r * 1.15);
        group.add(gem);
      }
    }
  }

  private createBombMesh(): THREE.Group {
    const group = new THREE.Group();

    const body = new THREE.Mesh(this.bombBodyGeo, this.bombBodyMat);
    body.castShadow = true;
    group.add(body);

    const collar = new THREE.Mesh(this.bombCollarGeo, this.bombCollarMat);
    collar.position.set(0, 0.56, 0);
    group.add(collar);

    const fuse = new THREE.Mesh(this.bombFuseGeo, this.bombFuseMat);
    group.add(fuse);

    const spark = new THREE.Mesh(this.bombSparkGeo, this.bombSparkMat);
    spark.position.set(0.32, 0.98, 0.08);
    spark.name = 'fuseSpark';
    group.add(spark);

    const badgeFront = new THREE.Mesh(this.bombBadgeGeo, this.bombBadgeMat);
    badgeFront.position.set(0, 0, 0.615);
    group.add(badgeFront);

    const badgeBack = new THREE.Mesh(this.bombBadgeGeo, this.bombBadgeMat);
    badgeBack.position.set(0, 0, -0.615);
    badgeBack.rotation.y = Math.PI;
    group.add(badgeBack);

    return group;
  }

  public dispose(): void {
    for (const g of this.ownedGeos) g.dispose();
    for (const m of this.ownedMats) m.dispose();
    for (const t of this.ownedTexs) t.dispose();
    this.assets.clear();
  }
}
