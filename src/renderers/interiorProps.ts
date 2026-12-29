import * as THREE from 'three';
import { DojoThemeId } from '../core/types';
import { createInteriorMaterialSet, InteriorMaterialSet } from './interiorMaterials';

interface SwingingProp {
  pivot: THREE.Object3D;
  angle: number;
  velocity: number;
  stiffness: number;
  damping: number;
  ambientAmp: number;
  ambientFreq: number;
  phase: number;
}

interface ResponsiveAnchor {
  node: THREE.Object3D;
  baseX: number;
  baseY: number;
  baseZ: number;
  baseScale: number;
  hideOnNarrow?: boolean;
}

/**
 * Helper: Beveled rectangular slab (Zero Sharp-Edge Rule H1) centered at X=0, Y=0, Z=0.
 */
function createBeveledBoxGeo(
  width: number,
  height: number,
  depth: number,
  bevel = 0.025,
): THREE.ExtrudeGeometry {
  const b = Math.min(bevel, width * 0.25, height * 0.25, depth * 0.25);
  const hw = width * 0.5 - b;
  const hh = height * 0.5 - b;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.004, depth - b * 2),
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
    curveSegments: 4,
  });
  geo.center();
  return geo;
}

/**
 * Helper: Creates a hollow thick-walled pottery/metal vessel via closed LatheGeometry profile
 * (outer wall -> rounded thick rim -> inner cavity) pivoted at bottom center y = 0.
 */
function createHollowVesselGeo(
  outerProfile: Array<[number, number]>,
  wallThickness: number,
  segments = 24,
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  // Outer base center -> outer contour up to rim
  pts.push(new THREE.Vector2(0.001, 0));
  for (const [r, y] of outerProfile) {
    pts.push(new THREE.Vector2(Math.max(0.002, r), y));
  }
  // Rounded thick lip & inner cavity going back down
  const top = outerProfile[outerProfile.length - 1];
  const rimR = Math.max(0.02, top[0] - wallThickness * 0.5);
  pts.push(new THREE.Vector2(rimR, top[1] + wallThickness * 0.35));
  for (let i = outerProfile.length - 1; i >= 1; i--) {
    const [r, y] = outerProfile[i];
    const innerR = Math.max(0.008, r - wallThickness);
    pts.push(new THREE.Vector2(innerR, Math.max(wallThickness * 1.2, y - wallThickness * 0.15)));
  }
  pts.push(new THREE.Vector2(0.001, wallThickness * 1.2));
  return new THREE.LatheGeometry(pts, segments);
}

/**
 * Manages sculpted, grounded, reactive 3D interior & household props across all 4 Dojos.
 */
export class DojoInteriorProps {
  public readonly root = new THREE.Group();
  private readonly mats: InteriorMaterialSet;
  private readonly ownedGeos: THREE.BufferGeometry[] = [];
  private readonly ownedMats: THREE.Material[] = [];
  private readonly themeGroups = new Map<DojoThemeId, THREE.Group>();
  private readonly anchors: ResponsiveAnchor[] = [];
  private readonly swingers: SwingingProp[] = [];
  private readonly candleFlames: Array<{ mesh: THREE.Object3D; phase: number; baseScale: number }> = [];
  private readonly holoSpinners: Array<{ node: THREE.Object3D; speed: number }> = [];
  private taikoDrumNode: THREE.Object3D | null = null;
  private taikoRecoil = 0;

  private windGust = 0;
  private time = 0;
  private currentTheme: DojoThemeId = 'hinoki';
  private shadowPlaneGeo: THREE.PlaneGeometry;

  constructor(isSoftwareGl: boolean, maxAnisotropy: number) {
    this.mats = createInteriorMaterialSet(isSoftwareGl, maxAnisotropy);
    this.shadowPlaneGeo = this.trackGeo(new THREE.PlaneGeometry(1, 1));
    this.shadowPlaneGeo.rotateX(-Math.PI / 2);

    this.buildHinokiInterior();
    this.buildKyotoInterior();
    this.buildCyberInterior();
    this.buildInkInterior();
    this.setTheme('hinoki');
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.ownedGeos.push(g);
    return g;
  }

  private addContactShadow(parent: THREE.Object3D, width: number, depth: number, y = 0.015): void {
    const shadow = new THREE.Mesh(this.shadowPlaneGeo, this.mats.contactShadowMat);
    shadow.scale.set(width, 1, depth);
    shadow.position.set(0, y, 0);
    shadow.renderOrder = 0;
    parent.add(shadow);
  }

  private registerAnchor(
    themeGroup: THREE.Group,
    node: THREE.Object3D,
    baseX: number,
    baseY: number,
    baseZ: number,
    baseScale = 1,
    hideOnNarrow = false,
  ): void {
    node.position.set(baseX, baseY, baseZ);
    node.scale.setScalar(baseScale);
    themeGroup.add(node);
    this.anchors.push({ node, baseX, baseY, baseZ, baseScale, hideOnNarrow });
  }

  private registerSwinger(
    pivot: THREE.Object3D,
    ambientAmp = 0.055,
    ambientFreq = 1.25,
    phase = 0,
  ): void {
    this.swingers.push({
      pivot,
      angle: 0,
      velocity: 0,
      stiffness: 18,
      damping: 3.2,
      ambientAmp,
      ambientFreq,
      phase,
    });
  }

  public setTheme(theme: DojoThemeId): void {
    this.currentTheme = theme;
    for (const [id, group] of this.themeGroups.entries()) {
      group.visible = id === theme;
    }
  }

  /**
   * Keeps left/right interior framing crisp on 16:9 desktops AND gracefully tucked on 9:16 portrait phones.
   */
  public updateForAspect(visibleHalfWidthAtMid: number): void {
    const spread = THREE.MathUtils.clamp(visibleHalfWidthAtMid / 8.5, 0.44, 1.06);
    const propScale = THREE.MathUtils.clamp(visibleHalfWidthAtMid / 7.8, 0.68, 1.04);
    const isNarrow = visibleHalfWidthAtMid < 4.9;

    for (const a of this.anchors) {
      a.node.visible = !(isNarrow && a.hideOnNarrow);
      a.node.position.x = a.baseX * spread;
      a.node.position.y = a.baseY;
      a.node.position.z = a.baseZ;
      a.node.scale.setScalar(a.baseScale * propScale);
    }
  }

  /**
   * Sends a gentle kinetic wind impulse when the player slashes rapidly, triggers Blitz, or detonates a Bomb!
   */
  public impulseWind(strength: number, dirX = 1): void {
    const clamped = Math.min(2.2, Math.max(0.15, strength));
    this.windGust = THREE.MathUtils.clamp(this.windGust + dirX * clamped * 0.45, -1.6, 1.6);
    for (const s of this.swingers) {
      s.velocity += dirX * clamped * (0.45 + Math.random() * 0.25);
    }
    if (clamped > 0.75 && this.currentTheme === 'hinoki') {
      this.taikoRecoil = Math.min(1, this.taikoRecoil + clamped * 0.35);
    }
  }

  public update(realDt: number): void {
    this.time += realDt;
    this.windGust *= Math.exp(-2.8 * realDt);

    // Update animated incense smoke & tea steam GLSL ribbons
    for (const mat of this.mats.smokeShaderMats) {
      mat.uniforms.uTime.value = this.time;
      mat.uniforms.uWind.value = this.windGust;
    }

    // Damped spring pendulum sway for lanterns & Furin wind chimes
    for (const s of this.swingers) {
      const accel = -s.stiffness * s.angle - s.damping * s.velocity;
      s.velocity += accel * realDt;
      s.angle = THREE.MathUtils.clamp(s.angle + s.velocity * realDt, -0.34, 0.34);
      const ambient = Math.sin(this.time * s.ambientFreq + s.phase) * s.ambientAmp;
      s.pivot.rotation.z = s.angle + ambient;
    }

    // Soft organic candle flicker inside Andon lamps
    for (const c of this.candleFlames) {
      const flick =
        1 +
        Math.sin(this.time * 7.5 + c.phase) * 0.08 +
        Math.cos(this.time * 13.2 + c.phase * 1.7) * 0.05;
      c.mesh.scale.setScalar(c.baseScale * flick);
    }

    // Floating hologram rings / plasma katana hover in Cyber Dojo
    for (const h of this.holoSpinners) {
      h.node.rotation.y += realDt * h.speed;
    }

    // Subtle Taiko drumhead vibration on big Blitz/Bomb impacts
    if (this.taikoDrumNode && this.taikoRecoil > 0.005) {
      this.taikoRecoil *= Math.exp(-10 * realDt);
      const pulse = 1 + Math.sin(this.time * 52) * 0.04 * this.taikoRecoil;
      this.taikoDrumNode.scale.set(pulse, 1 / Math.sqrt(pulse), pulse);
    }
  }

  // ══════════════════════════════════════════════════════════════════
  // THEME 1: VÕ ĐƯỜNG GỖ HINOKI CỔ ĐIỂN
  // ══════════════════════════════════════════════════════════════════
  private buildHinokiInterior(): void {
    const group = new THREE.Group();

    // 1. Left corner: Stepped Tansu Wood Cabinet + Bronze Tripod Incense Burner (Koro) w/ Live Smoke!
    const tansuCorner = new THREE.Group();
    const tansu = this.createTansuCabinet();
    const koro = this.createIncenseBurner('#e8dfd1', 0.34);
    koro.position.set(0.18, 1.38, 0.05);
    koro.scale.setScalar(0.9);
    tansuCorner.add(tansu, koro);
    tansuCorner.rotation.y = 0.42;
    this.registerAnchor(group, tansuCorner, -7.2, -4.85, -2.7, 1.05);

    // 2. Left-mid: Katanakake Twin Sword Rack with curved Katana & Wakizashi
    const rack = this.createKatanaRack();
    rack.rotation.y = 0.28;
    this.registerAnchor(group, rack, -4.55, -4.88, -2.95, 1.02, true);

    // 3. Right corner: Tea Ceremony Vignette (Chabudai + Tetsubin cast-iron teapot w/ steam + 2 Celadon cups + Zabuton)
    const teaSet = this.createTeaTableSet('indigo');
    teaSet.rotation.y = -0.36;
    this.registerAnchor(group, teaSet, 6.6, -4.88, -2.65, 1.06);

    // 4. Right-mid: Sculpted Pine Bonsai Tree in ceramic pot (clean breathing space from Tea Table)
    const bonsai = this.createBonsaiTree(false);
    bonsai.rotation.y = -0.35;
    this.registerAnchor(group, bonsai, 3.65, -4.88, -3.05, 0.94, true);

    // 5. Far right-back: Traditional Taiko Battle Drum on X-stand with drumsticks
    const taiko = this.createTaikoDrum();
    taiko.rotation.y = -0.58;
    this.registerAnchor(group, taiko, 8.25, -4.82, -3.2, 0.96, true);

    // 6. Top-Right Eave: Frosted Glass Furin Wind Chime with fluttering Washi tag
    const furin = this.createFurinWindChime('#e04c38', 0.9);
    this.registerAnchor(group, furin, 6.65, 5.15, -2.35, 1.08);

    // 7. Top-Left Eave: Warm Amber Ribbed Hinoki Chochin Lantern
    const hinokiLantern = this.createRibbedChochinLantern('warm', 0.2);
    this.registerAnchor(group, hinokiLantern, -6.75, 5.18, -2.55, 0.92);

    this.themeGroups.set('hinoki', group);
    this.root.add(group);
  }

  // ══════════════════════════════════════════════════════════════════
  // THEME 2: ĐÊM ĐÈN LỒNG KYOTO
  // ══════════════════════════════════════════════════════════════════
  private buildKyotoInterior(): void {
    const group = new THREE.Group();

    // 1 & 2. Top-Left & Top-Right: Authentic 3D Ribbed Crimson Chochin Lanterns swaying gently
    const leftLantern = this.createRibbedChochinLantern('crimson', 0.0);
    const rightLantern = this.createRibbedChochinLantern('crimson', 1.8);
    this.registerAnchor(group, leftLantern, -6.75, 5.2, -2.45, 1.08);
    this.registerAnchor(group, rightLantern, 6.75, 5.2, -2.45, 1.08);

    // 3. Left Floor Corner: Slatted Cedar & Washi Floor Lamp (Andon) with flickering candle glow!
    const andon = this.createAndonFloorLamp();
    andon.rotation.y = 0.44;
    this.registerAnchor(group, andon, -6.65, -4.88, -2.65, 1.15);

    // 4. Left-Mid: Bronze Tripod Incense Burner on black lacquer pedestal + warm smoke
    const incenseStand = new THREE.Group();
    const ped = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(0.95, 0.34, 0.95, 0.03)),
      this.mats.blackLacquer,
    );
    ped.position.y = 0.17;
    this.addContactShadow(incenseStand, 1.25, 1.25);
    const koro = this.createIncenseBurner('#f5d5b8', 0.38);
    koro.position.y = 0.34;
    incenseStand.add(ped, koro);
    incenseStand.rotation.y = 0.3;
    this.registerAnchor(group, incenseStand, -4.3, -4.88, -2.95, 1.0, true);

    // 5. Right Floor Corner: Night Sake Table (Chabudai + Lacquer Tray + Tokkuri & Ochoko cups + Crimson Zabuton)
    const sakeTable = this.createSakeTableSet();
    sakeTable.rotation.y = -0.38;
    this.registerAnchor(group, sakeTable, 6.3, -4.88, -2.65, 1.1);

    // 6. Far Right Corner: Half-open Crimson Oiled-Paper Umbrella (Wagasa) leaning gracefully
    const wagasa = this.createWagasaUmbrella();
    wagasa.rotation.set(0.18, -0.55, -0.34);
    this.registerAnchor(group, wagasa, 8.15, -4.88, -3.05, 1.12, true);

    this.themeGroups.set('kyoto', group);
    this.root.add(group);
  }

  // ══════════════════════════════════════════════════════════════════
  // THEME 3: CYBER DOJO NEON
  // ══════════════════════════════════════════════════════════════════
  private buildCyberInterior(): void {
    const group = new THREE.Group();

    // 1. Left Floor Corner: Hologram Katana Pedestal with spinning cyan magnetic rings & hovering plasma katana!
    const holoPedestal = this.createCyberKatanaPedestal();
    holoPedestal.rotation.y = 0.38;
    this.registerAnchor(group, holoPedestal, -6.5, -4.88, -2.65, 1.08);

    // 2. Right Floor Corner: Fiber-Optic Neon Bonsai in beveled carbon pot!
    const cyberBonsai = this.createBonsaiTree(true);
    cyberBonsai.rotation.y = -0.42;
    this.registerAnchor(group, cyberBonsai, 6.5, -4.88, -2.65, 1.08);

    // 3. Right-Mid: Low Anodized Alloy Data/Tea Table with pulsing energy core
    const cyberTable = this.createCyberDataTable();
    cyberTable.rotation.y = -0.32;
    this.registerAnchor(group, cyberTable, 4.15, -4.88, -2.95, 0.96, true);

    // 4 & 5. Top-Left & Top-Right: Suspended Hexagonal Cyber Neon Lantern Pods
    const podLeft = this.createCyberLanternPod('cyan', 0.4);
    const podRight = this.createCyberLanternPod('magenta', 2.1);
    this.registerAnchor(group, podLeft, -6.7, 5.2, -2.5, 1.02);
    this.registerAnchor(group, podRight, 6.7, 5.2, -2.5, 1.02);

    this.themeGroups.set('cyber', group);
    this.root.add(group);
  }

  // ══════════════════════════════════════════════════════════════════
  // THEME 4: THƯ PHÒNG THỦY MẶC (INK WASH STUDIO)
  // ══════════════════════════════════════════════════════════════════
  private buildInkInterior(): void {
    const group = new THREE.Group();

    // 1. Left Floor Corner: Traditional Calligraphy Desk (Suzuri inkstone + wet ink + bamboo brush pot + Hanko seal + Washi scroll)
    const desk = this.createCalligraphyDeskSet();
    desk.rotation.y = 0.36;
    this.registerAnchor(group, desk, -6.35, -4.88, -2.65, 1.1);

    // 2. Right Floor Corner: White Crackle Porcelain Ikebana Vase with gnarled plum branch & crimson blossoms!
    const vase = this.createIkebanaVase();
    vase.rotation.y = -0.35;
    this.registerAnchor(group, vase, 6.45, -4.88, -2.65, 1.14);

    // 3. Right-Mid: Antique Bronze Incense Burner w/ delicate charcoal-mist smoke
    const koro = this.createIncenseBurner('#45423d', 0.28);
    koro.rotation.y = -0.25;
    this.registerAnchor(group, koro, 4.25, -4.88, -2.95, 1.05, true);

    // 4. Top-Right Eave: Minimalist Glass Furin Wind Chime with sumi-ink strip
    const furin = this.createFurinWindChime('#24201c', 1.4);
    this.registerAnchor(group, furin, 6.7, 5.15, -2.4, 1.06);

    this.themeGroups.set('ink', group);
    this.root.add(group);
  }

  // ══════════════════════════════════════════════════════════════════
  // SCULPTED COMPOSITE 3D HOUSEHOLD & DOJO PROPS (H1–H6)
  // ══════════════════════════════════════════════════════════════════

  /** 1. Stepped Japanese Tansu Wood Cabinet with Wrought-Iron Brackets & Ring Pulls */
  private createTansuCabinet(): THREE.Group {
    const g = new THREE.Group();
    this.addContactShadow(g, 2.35, 1.35);

    // Main beveled walnut cabinet body
    const body = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(1.9, 1.24, 0.92, 0.032)),
      this.mats.walnutWood,
    );
    body.position.y = 0.72;
    body.castShadow = true;
    g.add(body);

    // Top overhang tabletop lip (beveled ebony trim)
    const topCap = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(2.02, 0.1, 1.02, 0.025)),
      this.mats.ebonyWood,
    );
    topCap.position.y = 1.36;
    g.add(topCap);

    // 4 short beveled corner legs
    const legGeo = this.trackGeo(createBeveledBoxGeo(0.14, 0.14, 0.14, 0.02));
    for (const sx of [-0.82, 0.82]) {
      for (const sz of [-0.36, 0.36]) {
        const leg = new THREE.Mesh(legGeo, this.mats.ebonyWood);
        leg.position.set(sx, 0.07, sz);
        g.add(leg);
      }
    }

    // 3 recessed beveled drawer fronts + wrought-iron lock plates & ring handles
    const drawerGeo = this.trackGeo(createBeveledBoxGeo(0.82, 0.32, 0.05, 0.014));
    const wideDrawerGeo = this.trackGeo(createBeveledBoxGeo(1.72, 0.34, 0.05, 0.014));
    const pullGeo = this.trackGeo(new THREE.TorusGeometry(0.055, 0.013, 8, 16));
    const plateGeo = this.trackGeo(createBeveledBoxGeo(0.18, 0.09, 0.02, 0.006));

    const drawers: Array<{ x: number; y: number; wide: boolean }> = [
      { x: -0.45, y: 1.08, wide: false },
      { x: 0.45, y: 1.08, wide: false },
      { x: 0, y: 0.68, wide: true },
      { x: 0, y: 0.3, wide: true },
    ];
    for (const d of drawers) {
      const face = new THREE.Mesh(d.wide ? wideDrawerGeo : drawerGeo, this.mats.hinokiWood);
      face.position.set(d.x, d.y, 0.465);
      g.add(face);

      const plate = new THREE.Mesh(plateGeo, this.mats.castIronArare);
      plate.position.set(d.x, d.y, 0.495);
      g.add(plate);

      const pull = new THREE.Mesh(pullGeo, this.mats.brushedBrass);
      pull.position.set(d.x, d.y - 0.03, 0.515);
      g.add(pull);
    }

    // Wrought-iron corner accent brackets
    const cornerGeo = this.trackGeo(createBeveledBoxGeo(0.12, 0.14, 0.04, 0.008));
    for (const sx of [-0.9, 0.9]) {
      for (const sy of [0.2, 1.24]) {
        const brk = new THREE.Mesh(cornerGeo, this.mats.castIronArare);
        brk.position.set(sx, sy, 0.465);
        g.add(brk);
      }
    }

    return g;
  }

  /** 2. Katanakake Twin Sword Rack with curved Katana & Wakizashi */
  private createKatanaRack(): THREE.Group {
    const g = new THREE.Group();
    this.addContactShadow(g, 2.2, 0.85);

    // Beveled ebony base plinth & curved upright pillars
    const base = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(1.42, 0.12, 0.46, 0.025)),
      this.mats.ebonyWood,
    );
    base.position.y = 0.06;
    g.add(base);

    const postGeo = this.trackGeo(createBeveledBoxGeo(0.12, 1.08, 0.14, 0.022));
    for (const sx of [-0.46, 0.46]) {
      const post = new THREE.Mesh(postGeo, this.mats.ebonyWood);
      post.position.set(sx, 0.62, 0);
      g.add(post);
    }

    // Decorative beveled lower crossbar
    const cross = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(0.92, 0.18, 0.08, 0.018)),
      this.mats.blackLacquer,
    );
    cross.position.y = 0.34;
    g.add(cross);

    // Helper for a sculpted curved Katana or Wakizashi in scabbard (Saya)
    const makeSword = (length: number, sayaMat: THREE.Material, yPos: number) => {
      const sword = new THREE.Group();
      const half = length * 0.5;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-half, 0.04, 0),
        new THREE.Vector3(-half * 0.3, -0.02, 0),
        new THREE.Vector3(half * 0.35, -0.01, 0),
        new THREE.Vector3(half, 0.07, 0),
      ]);
      const saya = new THREE.Mesh(
        this.trackGeo(new THREE.TubeGeometry(curve, 18, 0.046, 10, false)),
        sayaMat,
      );
      saya.scale.set(1, 1.25, 0.72);
      sword.add(saya);

      // Ornate gold Tsuba (handguard)
      const tsuba = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.115, 0.115, 0.026, 16)),
        this.mats.brushedBrass,
      );
      tsuba.rotation.z = Math.PI / 2 - 0.1;
      tsuba.position.set(half * 0.52, 0.015, 0);
      sword.add(tsuba);

      // Braided Tsuka hilt wrap + gold Kashira pommel cap
      const hiltCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(half * 0.54, 0.015, 0),
        new THREE.Vector3(half * 0.78, 0.04, 0),
        new THREE.Vector3(half * 1.04, 0.08, 0),
      ]);
      const hilt = new THREE.Mesh(
        this.trackGeo(new THREE.TubeGeometry(hiltCurve, 10, 0.044, 8, false)),
        this.mats.zabutonIndigo,
      );
      hilt.scale.set(1, 1.2, 0.75);
      sword.add(hilt);

      const pommel = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.048, 10, 8)),
        this.mats.brushedBrass,
      );
      pommel.position.set(half * 1.05, 0.082, 0);
      sword.add(pommel);

      sword.position.y = yPos;
      return sword;
    };

    // Upper long Katana (black Urushi lacquer) & lower Wakizashi (vermilion Urushi lacquer)
    g.add(makeSword(2.15, this.mats.blackLacquer, 1.15));
    g.add(makeSword(1.68, this.mats.vermilionLacquer, 0.74));

    return g;
  }

  /** 3. Tea Ceremony Vignette: Chabudai Table + Tetsubin Arare Teapot w/ Live Steam + 2 Celadon Cups + Zabuton */
  private createTeaTableSet(cushionStyle: 'indigo' | 'crimson'): THREE.Group {
    const g = new THREE.Group();
    this.addContactShadow(g, 2.7, 1.9);

    // Beveled low Chabudai walnut tabletop
    const top = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(2.05, 0.1, 1.28, 0.03)),
      this.mats.walnutWood,
    );
    top.position.y = 0.68;
    top.castShadow = true;
    g.add(top);

    // 4 slightly splayed curved legs
    const legGeo = this.trackGeo(createBeveledBoxGeo(0.11, 0.68, 0.11, 0.02));
    for (const sx of [-0.82, 0.82]) {
      for (const sz of [-0.46, 0.46]) {
        const leg = new THREE.Mesh(legGeo, this.mats.walnutWood);
        leg.position.set(sx, 0.34, sz);
        leg.rotation.z = sx > 0 ? 0.08 : -0.08;
        leg.rotation.x = sz > 0 ? -0.08 : 0.08;
        g.add(leg);
      }
    }

    // Vermilion Urushi lacquer serving tray sitting cleanly on tabletop
    const tray = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(1.18, 0.04, 0.78, 0.015)),
      this.mats.vermilionLacquer,
    );
    tray.position.set(-0.08, 0.75, 0.02);
    g.add(tray);

    // Nambu Tekki Cast-Iron Teapot (Tetsubin) with bumpy Arare surface, curved spout & arched handle!
    const teapot = new THREE.Group();
    const potBody = new THREE.Mesh(
      this.trackGeo(
        createHollowVesselGeo(
          [
            [0.18, 0.0],
            [0.31, 0.08],
            [0.33, 0.22],
            [0.24, 0.34],
            [0.16, 0.38],
          ],
          0.03,
          24,
        ),
      ),
      this.mats.castIronArare,
    );
    teapot.add(potBody);

    // Bronze domed lid & finial knob
    const lid = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.155, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48)),
      this.mats.agedBronze,
    );
    lid.position.y = 0.34;
    const knob = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.042, 10, 8)),
      this.mats.brushedBrass,
    );
    knob.position.y = 0.49;
    teapot.add(lid, knob);

    // Curved S-spout
    const spoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.28, 0.18, 0),
      new THREE.Vector3(0.42, 0.26, 0),
      new THREE.Vector3(0.49, 0.39, 0),
    ]);
    const spout = new THREE.Mesh(
      this.trackGeo(new THREE.TubeGeometry(spoutCurve, 10, 0.036, 8, false)),
      this.mats.castIronArare,
    );
    teapot.add(spout);

    // Overhead arched iron handle
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.22, 0.34, 0),
      new THREE.Vector3(-0.24, 0.62, 0),
      new THREE.Vector3(0.0, 0.72, 0),
      new THREE.Vector3(0.24, 0.62, 0),
      new THREE.Vector3(0.22, 0.34, 0),
    ]);
    const handle = new THREE.Mesh(
      this.trackGeo(new THREE.TubeGeometry(handleCurve, 16, 0.02, 8, false)),
      this.mats.castIronArare,
    );
    teapot.add(handle);

    // Live animated GLSL tea steam curling gently from spout!
    const steamMat = this.mats.createSmokeMaterial('#f5efe6', 0.26);
    const steamGeo = this.trackGeo(new THREE.PlaneGeometry(0.28, 0.92, 2, 12));
    steamGeo.translate(0, 0.46, 0);
    const steam = new THREE.Mesh(steamGeo, steamMat);
    steam.position.set(0.48, 0.4, 0);
    steam.renderOrder = 6;
    teapot.add(steam);

    teapot.position.set(-0.32, 0.77, -0.02);
    teapot.rotation.y = -0.35;
    g.add(teapot);

    // 2 Hollow Celadon Yunomi Teacups with raw terracotta foot rings
    const cupGeo = this.trackGeo(
      createHollowVesselGeo(
        [
          [0.07, 0.0],
          [0.11, 0.04],
          [0.125, 0.14],
          [0.12, 0.21],
        ],
        0.02,
        18,
      ),
    );
    const cupCoords: Array<[number, number, number]> = [
      [0.24, 0.77, 0.12],
      [0.44, 0.77, -0.14],
    ];
    for (const [cx, cy, cz] of cupCoords) {
      const cup = new THREE.Mesh(cupGeo, this.mats.celadonCeramic);
      cup.position.set(cx, cy, cz);
      g.add(cup);
    }

    // Quilted Zabuton floor cushion tucked cleanly in front-left of the tea table (zero collision with Bonsai)
    const zabuton = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(0.92, 0.14, 0.86, 0.055)),
      cushionStyle === 'indigo' ? this.mats.zabutonIndigo : this.mats.zabutonCrimson,
    );
    zabuton.position.set(-0.35, 0.07, 1.02);
    zabuton.rotation.y = 0.16;
    g.add(zabuton);

    return g;
  }

  /** 4. Kyoto Night Sake Table: Chabudai + Glossy Black Tray + Ceramic Tokkuri Carafe + 2 Ochoko Cups + Crimson Zabuton */
  private createSakeTableSet(): THREE.Group {
    const g = new THREE.Group();
    this.addContactShadow(g, 2.5, 1.7);

    const top = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(1.85, 0.09, 1.18, 0.028)),
      this.mats.ebonyWood,
    );
    top.position.y = 0.64;
    g.add(top);

    const legGeo = this.trackGeo(createBeveledBoxGeo(0.1, 0.64, 0.1, 0.02));
    for (const sx of [-0.74, 0.74]) {
      for (const sz of [-0.42, 0.42]) {
        const leg = new THREE.Mesh(legGeo, this.mats.ebonyWood);
        leg.position.set(sx, 0.32, sz);
        g.add(leg);
      }
    }

    const tray = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(1.08, 0.04, 0.72, 0.015)),
      this.mats.blackLacquer,
    );
    tray.position.set(0, 0.7, 0);
    g.add(tray);

    // Sculpted ceramic Tokkuri sake flask (bulbous body, slender neck, flared lip)
    const tokkuri = new THREE.Mesh(
      this.trackGeo(
        createHollowVesselGeo(
          [
            [0.11, 0.0],
            [0.19, 0.14],
            [0.18, 0.32],
            [0.075, 0.48],
            [0.095, 0.58],
          ],
          0.022,
          22,
        ),
      ),
      this.mats.porcelainWhite,
    );
    tokkuri.position.set(-0.2, 0.72, -0.04);
    g.add(tokkuri);

    // 2 Vermilion Lacquer Ochoko sake cups
    const ochokoGeo = this.trackGeo(
      createHollowVesselGeo(
        [
          [0.045, 0.0],
          [0.085, 0.05],
          [0.095, 0.12],
        ],
        0.014,
        16,
      ),
    );
    for (const [cx, cz] of [
      [0.16, 0.12],
      [0.32, -0.1],
    ]) {
      const c = new THREE.Mesh(ochokoGeo, this.mats.vermilionLacquer);
      c.position.set(cx, 0.72, cz);
      g.add(c);
    }

    const zabuton = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(0.98, 0.15, 0.94, 0.06)),
      this.mats.zabutonCrimson,
    );
    zabuton.position.set(-1.26, 0.075, 0.32);
    zabuton.rotation.y = 0.18;
    g.add(zabuton);

    return g;
  }

  /** 5. Traditional Wooden & Washi Paper Andon Floor Lamp with Flickering Candle Core */
  private createAndonFloorLamp(): THREE.Group {
    const g = new THREE.Group();
    this.addContactShadow(g, 1.35, 1.35);

    // Beveled wood base & top crown frame
    const base = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(0.86, 0.1, 0.86, 0.024)),
      this.mats.walnutWood,
    );
    base.position.y = 0.05;
    g.add(base);

    const topFrame = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(0.82, 0.08, 0.82, 0.02)),
      this.mats.walnutWood,
    );
    topFrame.position.y = 1.62;
    g.add(topFrame);

    // 4 beveled vertical timber posts + mid horizontal slats (kumiko grid)
    const postGeo = this.trackGeo(createBeveledBoxGeo(0.068, 1.66, 0.068, 0.014));
    for (const sx of [-0.36, 0.36]) {
      for (const sz of [-0.36, 0.36]) {
        const post = new THREE.Mesh(postGeo, this.mats.ebonyWood);
        post.position.set(sx, 0.86, sz);
        g.add(post);
      }
    }

    const slatGeo = this.trackGeo(createBeveledBoxGeo(0.72, 0.032, 0.032, 0.006));
    for (const y of [0.56, 1.14]) {
      for (const sz of [-0.36, 0.36]) {
        const slat = new THREE.Mesh(slatGeo, this.mats.ebonyWood);
        slat.position.set(0, y, sz);
        g.add(slat);
      }
      for (const sx of [-0.36, 0.36]) {
        const slat = new THREE.Mesh(slatGeo, this.mats.ebonyWood);
        slat.rotation.y = Math.PI / 2;
        slat.position.set(sx, y, 0);
        g.add(slat);
      }
    }

    // Backlit glowing Washi paper cylinder/box shade
    const shade = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.66, 1.44, 0.66)),
      this.mats.washiWarmBacklit,
    );
    shade.position.y = 0.86;
    g.add(shade);

    // Soft glowing candle halo hovering subtly at lamp center
    const flame = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.18, 12, 10)),
      this.mats.candleGlowMat,
    );
    flame.position.y = 0.86;
    g.add(flame);
    this.candleFlames.push({ mesh: flame, phase: 0.7, baseScale: 1.0 });

    return g;
  }

  /** 6. Authentic 3D Corrugated Ribbed Paper Chochin Lantern with Swinging Tassel */
  private createRibbedChochinLantern(style: 'warm' | 'crimson', phase: number): THREE.Group {
    const pivot = new THREE.Group();

    // Hanging silk cord from ceiling eave (y = 0 downward)
    const cord = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.85, 8)),
      this.mats.blackLacquer,
    );
    cord.position.y = -0.42;
    pivot.add(cord);

    // 3D Corrugated wavy LatheGeometry capturing authentic horizontal bamboo lantern ribs!
    const pts: THREE.Vector2[] = [];
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const y = -0.82 - t * 1.32;
      const envelope = Math.sin(t * Math.PI);
      const ribWave = Math.sin(t * Math.PI * 10) * 0.032;
      const r = 0.24 + envelope * 0.32 + ribWave * envelope;
      pts.push(new THREE.Vector2(r, y));
    }
    const body = new THREE.Mesh(
      this.trackGeo(new THREE.LatheGeometry(pts, 24)),
      style === 'crimson' ? this.mats.washiRedLantern : this.mats.washiWarmBacklit,
    );
    pivot.add(body);

    // Lacquered top & bottom wooden collars + gold metal rings
    const collarGeo = this.trackGeo(new THREE.CylinderGeometry(0.26, 0.28, 0.13, 18));
    const topCollar = new THREE.Mesh(collarGeo, this.mats.blackLacquer);
    topCollar.position.y = -0.82;
    const botCollar = new THREE.Mesh(collarGeo, this.mats.blackLacquer);
    botCollar.position.y = -2.14;
    pivot.add(topCollar, botCollar);

    const ringGeo = this.trackGeo(new THREE.TorusGeometry(0.27, 0.018, 8, 20));
    ringGeo.rotateX(Math.PI / 2);
    const topRing = new THREE.Mesh(ringGeo, this.mats.brushedBrass);
    topRing.position.y = -0.88;
    const botRing = new THREE.Mesh(ringGeo, this.mats.brushedBrass);
    botRing.position.y = -2.08;
    pivot.add(topRing, botRing);

    // Hanging braided gold silk tassel
    const tassel = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(0.065, 0.36, 10)),
      this.mats.brushedBrass,
    );
    tassel.position.y = -2.38;
    tassel.rotation.x = Math.PI;
    pivot.add(tassel);

    this.registerSwinger(pivot, 0.055, 1.15, phase);
    return pivot;
  }

  /** 7. Sculpted Japanese Pine Bonsai Tree (Traditional or Cyber Fiber-Optic!) */
  private createBonsaiTree(isCyber: boolean): THREE.Group {
    const g = new THREE.Group();
    this.addContactShadow(g, 1.6, 1.25);

    // Beveled stoneware or dark cyber carbon pot with rim lip & 4 feet
    const potMat = isCyber ? this.mats.cyberAlloyDark : this.mats.slateInkstone;
    const potBody = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(1.18, 0.34, 0.84, 0.032)),
      potMat,
    );
    potBody.position.y = 0.22;
    g.add(potBody);

    const potRim = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(1.26, 0.07, 0.92, 0.018)),
      isCyber ? this.mats.cyberCyanEmissive : this.mats.ebonyWood,
    );
    potRim.position.y = 0.39;
    g.add(potRim);

    // Mossy soil mound
    const soil = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.42, 14, 10)),
      isCyber ? this.mats.cyberAlloyDark : this.mats.bonsaiLeafDeep,
    );
    soil.scale.set(1.25, 0.24, 0.86);
    soil.position.y = 0.4;
    g.add(soil);

    // Sinuous gnarled trunk + 3 sweeping branches (TubeGeometry)
    const barkMat = isCyber ? this.mats.cyberAlloyDark : this.mats.bonsaiBark;
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.08, 0.38, 0),
      new THREE.Vector3(-0.26, 0.72, 0.05),
      new THREE.Vector3(0.14, 1.08, -0.04),
      new THREE.Vector3(0.06, 1.46, 0.02),
    ]);
    const trunk = new THREE.Mesh(
      this.trackGeo(new THREE.TubeGeometry(trunkCurve, 16, 0.085, 9, false)),
      barkMat,
    );
    g.add(trunk);

    const b1Curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.18, 0.82, 0.04),
      new THREE.Vector3(-0.52, 0.98, 0.08),
      new THREE.Vector3(-0.74, 1.06, 0.06),
    ]);
    const b2Curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.12, 1.08, -0.02),
      new THREE.Vector3(0.48, 1.2, 0.06),
      new THREE.Vector3(0.72, 1.24, 0.04),
    ]);
    g.add(
      new THREE.Mesh(this.trackGeo(new THREE.TubeGeometry(b1Curve, 10, 0.046, 7, false)), barkMat),
      new THREE.Mesh(this.trackGeo(new THREE.TubeGeometry(b2Curve, 10, 0.044, 7, false)), barkMat),
    );

    // Layered organic cloud-pad foliage clusters (varied scale & depth!)
    const padGeo = this.trackGeo(new THREE.IcosahedronGeometry(0.28, 1));
    const pads: Array<[number, number, number, number, number, boolean]> = [
      [-0.72, 1.14, 0.05, 1.35, 0.56, false],
      [-0.56, 1.2, 0.14, 0.95, 0.48, true],
      [0.7, 1.32, 0.04, 1.28, 0.54, false],
      [0.54, 1.38, -0.08, 0.92, 0.48, true],
      [0.06, 1.62, 0.02, 1.55, 0.62, false],
      [-0.14, 1.68, 0.1, 1.05, 0.5, true],
      [0.24, 1.66, -0.06, 0.98, 0.48, true],
    ];
    for (const [px, py, pz, sx, sy, isLight] of pads) {
      const mat = isCyber
        ? isLight
          ? this.mats.cyberMagentaEmissive
          : this.mats.cyberCyanEmissive
        : isLight
          ? this.mats.bonsaiLeafLight
          : this.mats.bonsaiLeafDeep;
      const pad = new THREE.Mesh(padGeo, mat);
      pad.position.set(px, py, pz);
      pad.scale.set(sx, sy, sx * 0.82);
      g.add(pad);
    }

    return g;
  }

  /** 8. Traditional Taiko Battle Drum on X-Stand with Brass Byou Studs & Hinoki Bachi Sticks */
  private createTaikoDrum(): THREE.Group {
    const g = new THREE.Group();
    this.addContactShadow(g, 1.9, 1.5);

    // Beveled wooden X-frame stand
    const beamGeo = this.trackGeo(createBeveledBoxGeo(0.12, 1.48, 0.12, 0.02));
    for (const sz of [-0.42, 0.42]) {
      const legA = new THREE.Mesh(beamGeo, this.mats.walnutWood);
      legA.position.set(0, 0.68, sz);
      legA.rotation.z = 0.52;
      const legB = new THREE.Mesh(beamGeo, this.mats.walnutWood);
      legB.position.set(0, 0.68, sz);
      legB.rotation.z = -0.52;
      g.add(legA, legB);
    }

    // Bulging barrel drum body (LatheGeometry rotated sideways)
    const drumGroup = new THREE.Group();
    drumGroup.position.set(0, 1.15, 0);
    const barrelPts: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const y = (t - 0.5) * 1.12;
      const r = 0.54 + Math.sin(t * Math.PI) * 0.14;
      barrelPts.push(new THREE.Vector2(r, y));
    }
    const barrelGeo = this.trackGeo(new THREE.LatheGeometry(barrelPts, 24));
    barrelGeo.rotateX(Math.PI / 2);
    const barrel = new THREE.Mesh(barrelGeo, this.mats.vermilionLacquer);
    drumGroup.add(barrel);

    // Taut parchment drumheads front & back + 16 brass Byou studs around each rim
    const headGeo = this.trackGeo(new THREE.CircleGeometry(0.54, 24));
    const frontHead = new THREE.Mesh(headGeo, this.mats.taikoRawhide);
    frontHead.position.z = 0.562;
    const backHead = new THREE.Mesh(headGeo, this.mats.taikoRawhide);
    backHead.rotation.y = Math.PI;
    backHead.position.z = -0.562;
    drumGroup.add(frontHead, backHead);

    const studGeo = this.trackGeo(new THREE.SphereGeometry(0.026, 8, 6));
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const stud = new THREE.Mesh(studGeo, this.mats.brushedBrass);
      stud.position.set(Math.cos(a) * 0.555, Math.sin(a) * 0.555, 0.49);
      drumGroup.add(stud);
    }

    // Pair of Hinoki Bachi drumsticks resting atop drum
    const stickGeo = this.trackGeo(new THREE.CylinderGeometry(0.022, 0.026, 0.88, 8));
    for (let s = 0; s < 2; s++) {
      const stick = new THREE.Mesh(stickGeo, this.mats.hinokiWood);
      stick.position.set(s === 0 ? -0.14 : 0.14, 0.69, 0);
      stick.rotation.set(0.08, 0.25 * (s === 0 ? 1 : -1), Math.PI / 2 + 0.12 * (s === 0 ? 1 : -1));
      drumGroup.add(stick);
    }

    this.taikoDrumNode = drumGroup;
    g.add(drumGroup);
    return g;
  }

  /** 9. Aged Bronze Tripod Incense Burner (Koro) with Animated GLSL Smoke Plume */
  private createIncenseBurner(smokeHex: string, smokeOpacity: number): THREE.Group {
    const g = new THREE.Group();
    this.addContactShadow(g, 0.72, 0.72);

    // 3 curved tripod legs
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.036, 0.024, 0.18, 8)),
        this.mats.agedBronze,
      );
      leg.position.set(Math.cos(a) * 0.15, 0.09, Math.sin(a) * 0.15);
      leg.rotation.z = -Math.cos(a) * 0.2;
      leg.rotation.x = Math.sin(a) * 0.2;
      g.add(leg);
    }

    // Hollow bronze censer bowl
    const bowl = new THREE.Mesh(
      this.trackGeo(
        createHollowVesselGeo(
          [
            [0.14, 0.12],
            [0.24, 0.24],
            [0.23, 0.38],
            [0.18, 0.44],
          ],
          0.026,
          20,
        ),
      ),
      this.mats.agedBronze,
    );
    g.add(bowl);

    // Twin bronze ear handles + pierced dome lid
    const earGeo = this.trackGeo(new THREE.TorusGeometry(0.06, 0.016, 8, 12));
    for (const sx of [-0.24, 0.24]) {
      const ear = new THREE.Mesh(earGeo, this.mats.agedBronze);
      ear.position.set(sx, 0.34, 0);
      g.add(ear);
    }

    const lid = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.16, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)),
      this.mats.agedBronze,
    );
    lid.position.y = 0.42;
    const finial = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.038, 10, 8)),
      this.mats.brushedBrass,
    );
    finial.position.y = 0.59;
    g.add(lid, finial);

    // Animated undulating GLSL incense smoke ribbon rising gracefully!
    const smokeMat = this.mats.createSmokeMaterial(smokeHex, smokeOpacity);
    const smokeGeo = this.trackGeo(new THREE.PlaneGeometry(0.46, 1.95, 2, 16));
    smokeGeo.translate(0, 0.98, 0);
    const smoke = new THREE.Mesh(smokeGeo, smokeMat);
    smoke.position.set(0, 0.56, 0);
    smoke.renderOrder = 7;
    g.add(smoke);

    return g;
  }

  /** 10. Frosted Glass Furin Wind Chime with Swaying Tanzaku Poetry Strip */
  private createFurinWindChime(stripHex: string, phase: number): THREE.Group {
    const pivot = new THREE.Group();

    const cord = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.72, 6)),
      this.mats.ebonyWood,
    );
    cord.position.y = -0.36;
    pivot.add(cord);

    // Blown-glass bell dome (LatheGeometry)
    const bellPts: THREE.Vector2[] = [
      new THREE.Vector2(0.02, -0.7),
      new THREE.Vector2(0.19, -0.76),
      new THREE.Vector2(0.26, -0.94),
      new THREE.Vector2(0.24, -1.12),
    ];
    const bell = new THREE.Mesh(
      this.trackGeo(new THREE.LatheGeometry(bellPts, 20)),
      this.mats.glassFurin,
    );
    bell.renderOrder = 8;
    pivot.add(bell);

    // Delicate inner glass clapper + hanging poetry strip (Tanzaku)
    const clapper = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.04, 10, 8)),
      this.mats.vermilionLacquer,
    );
    clapper.position.y = -1.04;
    pivot.add(clapper);

    const innerCord = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.56, 6)),
      this.mats.ebonyWood,
    );
    innerCord.position.y = -1.32;
    pivot.add(innerCord);

    const stripMat = new THREE.MeshStandardMaterial({
      color: stripHex,
      roughness: 0.82,
      side: THREE.DoubleSide,
    });
    this.ownedMats.push(stripMat);
    const strip = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(0.2, 0.72)), stripMat);
    strip.position.y = -1.94;
    strip.rotation.y = 0.25;
    pivot.add(strip);

    this.registerSwinger(pivot, 0.085, 1.55, phase);
    return pivot;
  }

  /** 11. Glazed Porcelain Ikebana Vase with Gnarled Plum Branch & Crimson Blossoms */
  private createIkebanaVase(): THREE.Group {
    const g = new THREE.Group();
    this.addContactShadow(g, 1.05, 1.05);

    // Raw terracotta unglazed foot ring
    const foot = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.22, 0.24, 0.06, 20)),
      this.mats.terracottaRaw,
    );
    foot.position.y = 0.03;
    g.add(foot);

    // Hollow tall crackle porcelain vase body
    const vase = new THREE.Mesh(
      this.trackGeo(
        createHollowVesselGeo(
          [
            [0.21, 0.05],
            [0.36, 0.34],
            [0.38, 0.68],
            [0.18, 0.96],
            [0.22, 1.12],
          ],
          0.03,
          24,
        ),
      ),
      this.mats.porcelainWhite,
    );
    g.add(vase);

    // Sculpted gnarled black ink plum branches sweeping upward
    const br1 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.98, 0),
      new THREE.Vector3(-0.18, 1.48, 0.06),
      new THREE.Vector3(-0.56, 1.92, 0.12),
      new THREE.Vector3(-0.88, 2.15, 0.08),
    ]);
    const br2 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.02, 1.04, 0),
      new THREE.Vector3(0.26, 1.56, -0.05),
      new THREE.Vector3(0.54, 1.88, -0.08),
    ]);
    g.add(
      new THREE.Mesh(this.trackGeo(new THREE.TubeGeometry(br1, 14, 0.028, 7, false)), this.mats.ebonyWood),
      new THREE.Mesh(this.trackGeo(new THREE.TubeGeometry(br2, 10, 0.024, 7, false)), this.mats.ebonyWood),
    );

    // Delicate crimson plum blossoms blooming along the ink twigs
    const blossomGeo = this.trackGeo(new THREE.SphereGeometry(0.072, 8, 6));
    const blossomPts: Array<[number, number, number]> = [
      [-0.38, 1.72, 0.1],
      [-0.58, 1.95, 0.14],
      [-0.78, 2.08, 0.09],
      [-0.86, 2.18, 0.12],
      [0.32, 1.64, -0.04],
      [0.48, 1.84, -0.06],
      [0.58, 1.92, -0.08],
      [-0.14, 1.46, 0.08],
    ];
    for (const [bx, by, bz] of blossomPts) {
      const b = new THREE.Mesh(blossomGeo, this.mats.plumBlossomRed);
      b.position.set(bx, by, bz);
      b.scale.set(1.1, 0.72, 1.1);
      g.add(b);
    }

    return g;
  }

  /** 12. Half-Open Crimson Oiled-Paper Umbrella (Wagasa) */
  private createWagasaUmbrella(): THREE.Group {
    const g = new THREE.Group();
    this.addContactShadow(g, 1.1, 1.1);

    // Bamboo shaft & brass ferrule
    const handle = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.032, 0.036, 2.45, 10)),
      this.mats.hinokiWood,
    );
    handle.position.y = 1.22;
    g.add(handle);

    // Pleated crimson oiled-paper canopy
    const canopy = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(1.12, 0.44, 18, 1, true)),
      this.mats.vermilionLacquer,
    );
    canopy.position.y = 2.18;
    g.add(canopy);

    const tip = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.03, 0.09, 0.14, 12)),
      this.mats.blackLacquer,
    );
    tip.position.y = 2.42;
    g.add(tip);

    return g;
  }

  /** 13. Traditional Calligraphy Desk: Suzuri Inkstone + Wet Sumi Ink + Bamboo Brush Pot + Hanko Seal + Washi Scroll */
  private createCalligraphyDeskSet(): THREE.Group {
    const g = new THREE.Group();
    this.addContactShadow(g, 2.4, 1.55);

    // Beveled cedar scholar's desk
    const top = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(2.08, 0.09, 1.16, 0.026)),
      this.mats.ebonyWood,
    );
    top.position.y = 0.68;
    g.add(top);

    const legGeo = this.trackGeo(createBeveledBoxGeo(0.09, 0.68, 0.96, 0.018));
    for (const sx of [-0.88, 0.88]) {
      const leg = new THREE.Mesh(legGeo, this.mats.ebonyWood);
      leg.position.set(sx, 0.34, 0);
      g.add(leg);
    }

    // Partially unrolled Washi calligraphy scroll + brass paperweight bar
    const scrollSheet = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.06, 0.014, 0.74)),
      this.mats.washiScrollPaper,
    );
    scrollSheet.position.set(-0.22, 0.735, 0.04);
    g.add(scrollSheet);

    const scrollRoll = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.82, 12)),
      this.mats.washiScrollPaper,
    );
    scrollRoll.rotation.x = Math.PI / 2;
    scrollRoll.position.set(-0.74, 0.77, 0.04);
    g.add(scrollRoll);

    const weight = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(0.08, 0.036, 0.48, 0.008)),
      this.mats.brushedBrass,
    );
    weight.position.set(0.18, 0.755, 0.04);
    g.add(weight);

    // Carved black slate Suzuri inkstone + glossy wet black ink pool
    const stone = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(0.32, 0.06, 0.44, 0.015)),
      this.mats.slateInkstone,
    );
    stone.position.set(0.56, 0.755, -0.06);
    const inkPool = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 0.015, 16)),
      this.mats.wetSumiInk,
    );
    inkPool.position.set(0.56, 0.785, -0.1);
    g.add(stone, inkPool);

    // Resting bamboo calligraphy brush across inkstone
    const brushShaft = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.016, 0.018, 0.56, 8)),
      this.mats.hinokiWood,
    );
    brushShaft.rotation.set(0, 0.35, Math.PI / 2);
    brushShaft.position.set(0.52, 0.805, 0.16);
    g.add(brushShaft);

    // Carved crimson stone Hanko stamp seal
    const hanko = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(0.1, 0.22, 0.1, 0.014)),
      this.mats.hankoSealStone,
    );
    hanko.position.set(0.76, 0.84, 0.26);
    g.add(hanko);

    // Hollow bamboo brush holder pot with 3 upright brushes
    const pot = new THREE.Mesh(
      this.trackGeo(
        createHollowVesselGeo(
          [
            [0.12, 0.0],
            [0.13, 0.36],
          ],
          0.02,
          16,
        ),
      ),
      this.mats.walnutWood,
    );
    pot.position.set(0.78, 0.73, -0.34);
    g.add(pot);

    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.014, 0.016, 0.58, 7)),
        this.mats.hinokiWood,
      );
      b.position.set(0.78 + (i - 1) * 0.04, 1.02, -0.34 + (i % 2) * 0.03);
      b.rotation.z = (i - 1) * 0.16;
      g.add(b);
    }

    return g;
  }

  /** 14. Cyber Dojo Hologram Katana Pedestal */
  private createCyberKatanaPedestal(): THREE.Group {
    const g = new THREE.Group();
    this.addContactShadow(g, 1.9, 1.1);

    const base = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(1.56, 0.24, 0.72, 0.04)),
      this.mats.cyberAlloyDark,
    );
    base.position.y = 0.12;
    g.add(base);

    const trim = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(1.6, 0.04, 0.76, 0.01)),
      this.mats.cyberCyanEmissive,
    );
    trim.position.y = 0.25;
    g.add(trim);

    // Twin chamfered magnetic emitter pylons
    const pylonGeo = this.trackGeo(createBeveledBoxGeo(0.14, 1.12, 0.18, 0.025));
    for (const sx of [-0.54, 0.54]) {
      const pylon = new THREE.Mesh(pylonGeo, this.mats.cyberAlloyDark);
      pylon.position.set(sx, 0.8, 0);
      g.add(pylon);

      const ring = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.16, 0.016, 8, 20)),
        this.mats.cyberCyanEmissive,
      );
      ring.position.set(sx, 1.18, 0);
      ring.rotation.y = Math.PI / 2;
      g.add(ring);
    }

    // Hovering luminous Plasma Katana blade
    const bladeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.98, 1.24, 0),
      new THREE.Vector3(-0.2, 1.18, 0),
      new THREE.Vector3(0.65, 1.2, 0),
      new THREE.Vector3(1.06, 1.27, 0),
    ]);
    const blade = new THREE.Mesh(
      this.trackGeo(new THREE.TubeGeometry(bladeCurve, 16, 0.038, 8, false)),
      this.mats.cyberCyanEmissive,
    );
    blade.scale.set(1, 1.35, 0.55);
    g.add(blade);

    // Spinning holographic projection ring above base
    const holoRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.52, 0.012, 6, 28)),
      this.mats.cyberHoloMat,
    );
    holoRing.rotation.x = Math.PI / 2;
    holoRing.position.y = 0.56;
    g.add(holoRing);
    this.holoSpinners.push({ node: holoRing, speed: 1.4 });

    return g;
  }

  /** 15. Cyber Dojo Low Alloy Tea/Data Core Table */
  private createCyberDataTable(): THREE.Group {
    const g = new THREE.Group();
    this.addContactShadow(g, 2.0, 1.35);

    const top = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(1.72, 0.09, 1.05, 0.028)),
      this.mats.cyberAlloyDark,
    );
    top.position.y = 0.56;
    g.add(top);

    const edge = new THREE.Mesh(
      this.trackGeo(createBeveledBoxGeo(1.76, 0.025, 1.09, 0.008)),
      this.mats.cyberMagentaEmissive,
    );
    edge.position.y = 0.56;
    g.add(edge);

    const legGeo = this.trackGeo(createBeveledBoxGeo(0.12, 0.56, 0.88, 0.02));
    for (const sx of [-0.72, 0.72]) {
      const leg = new THREE.Mesh(legGeo, this.mats.cyberAlloyDark);
      leg.position.set(sx, 0.28, 0);
      g.add(leg);
    }

    // Glowing holographic data-core lantern cylinder centered on table
    const core = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.52, 6)),
      this.mats.cyberHoloMat,
    );
    core.position.y = 0.88;
    g.add(core);
    this.holoSpinners.push({ node: core, speed: -1.1 });

    return g;
  }

  /** 16. Suspended Hexagonal Cyber Neon Lantern Pod */
  private createCyberLanternPod(color: 'cyan' | 'magenta', phase: number): THREE.Group {
    const pivot = new THREE.Group();

    const rod = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.78, 6)),
      this.mats.cyberAlloyDark,
    );
    rod.position.y = -0.39;
    pivot.add(rod);

    const coreMat = color === 'cyan' ? this.mats.cyberCyanEmissive : this.mats.cyberMagentaEmissive;
    const core = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 1.04, 6)),
      coreMat,
    );
    core.position.y = -1.32;
    pivot.add(core);

    const capGeo = this.trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.12, 6));
    const topCap = new THREE.Mesh(capGeo, this.mats.cyberAlloyDark);
    topCap.position.y = -0.82;
    const botCap = new THREE.Mesh(capGeo, this.mats.cyberAlloyDark);
    botCap.position.y = -1.84;
    pivot.add(topCap, botCap);

    this.registerSwinger(pivot, 0.045, 1.35, phase);
    return pivot;
  }

  public dispose(): void {
    for (const g of this.ownedGeos) g.dispose();
    for (const m of this.ownedMats) m.dispose();
    this.mats.dispose();
  }
}
