import * as THREE from 'three';
import { BladeFoley } from '../audio/bladeFoley';
import { ComboEngine } from '../core/comboEngine';
import {
  createParabolicLaunch,
  createSplitHalves,
  stepFruitBody,
  stepSplitHalf,
  testSwipeSegmentHit,
} from '../core/fruitPhysics';
import {
  ActiveFruitBody,
  BLADE_STYLES,
  BladeHsl,
  BladeStyleId,
  DojoThemeId,
  FloatingCallout,
  FRUIT_SPECS,
  FruitKind,
  GameMode,
  GamePhase,
  HudSnapshot,
  RunSummary,
  SplitHalfBody,
  Vec3,
} from '../core/types';
import { WaveDirector } from '../core/waveDirector';
import { BladeTrailRenderer } from './bladeTrail';
import { DojoScene } from './dojoScene';
import { FruitFactory } from './fruitFactory';
import { JuiceParticleSystem } from './juiceParticles';

interface ManagedWhole {
  body: ActiveFruitBody;
  mesh: THREE.Group;
  fuseSparkCooldown: number;
}

interface ManagedHalf {
  body: SplitHalfBody;
  mesh: THREE.Group;
}

interface PointerState {
  lastWorld: Vec3;
  lastTimeMs: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGameOver: (summary: RunSummary) => void;
}

const _projVec = new THREE.Vector3();
const _unprojVec = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _fuseWorld = new THREE.Vector3();
const _bladeColorTmp = new THREE.Color();

export class DojoGameEngine {
  private readonly dojo: DojoScene;
  private readonly factory: FruitFactory;
  private readonly trail: BladeTrailRenderer;
  private readonly particles: JuiceParticleSystem;
  private readonly director = new WaveDirector();
  private readonly combo = new ComboEngine();
  private readonly foley = new BladeFoley();

  private readonly wholeMap = new Map<number, ManagedWhole>();
  private readonly halfMap = new Map<number, ManagedHalf>();
  private readonly activePointers = new Map<number, PointerState>();
  private readonly showcaseGroup = new THREE.Group();
  private readonly showcaseFruits: Array<{ mesh: THREE.Group; basePos: THREE.Vector3; speed: number; phase: number }> = [];

  private phase: GamePhase = 'title';
  private mode: GameMode = 'classic';
  private bestScores: Record<GameMode, number> = { classic: 0, zen: 0, arcade: 0 };
  private bladeStyle: BladeStyleId = 'steel';
  private bladeHsl: BladeHsl = { ...BLADE_STYLES.steel.defaultHsl };

  private nextEntityId = 1;
  private nextCalloutId = 1;
  private callouts: FloatingCallout[] = [];
  private bombFlashAlpha = 0;
  private pendingGameOverReason: 'bomb' | 'lives' | 'time' | null = null;
  private pendingGameOverTimer = 0;

  private frameId = 0;
  private lastTickMs = 0;
  private lastHudPushMs = 0;
  private hudDirty = true;
  private disposed = false;
  private showcaseClock = 0;

  private readonly resizeObserver: ResizeObserver;
  private canvasRect: DOMRect;

  constructor(
    private readonly container: HTMLElement,
    private readonly callbacks: EngineCallbacks,
    initialConfig: {
      dojo: DojoThemeId;
      blade: BladeStyleId;
      bladeHsl: BladeHsl;
      muted: boolean;
      bestScores: Record<GameMode, number>;
    },
  ) {
    this.dojo = new DojoScene(container);
    this.factory = new FruitFactory(this.dojo.renderer.capabilities.getMaxAnisotropy());
    this.trail = new BladeTrailRenderer(this.dojo.scene);
    this.particles = new JuiceParticleSystem(this.dojo.scene);

    this.bestScores = { ...initialConfig.bestScores };
    this.setDojoTheme(initialConfig.dojo);
    this.setBladeStyle(initialConfig.blade, initialConfig.bladeHsl);
    this.setMuted(initialConfig.muted);

    this.buildTitleShowcase();
    this.canvasRect = this.dojo.renderer.domElement.getBoundingClientRect();

    // Pre-warm shaders once on real GPUs (skip on software WebGL per threejs skill)
    if (!this.dojo.isSoftwareGl) {
      this.dojo.renderer.compile(this.dojo.scene, this.dojo.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    const dom = this.dojo.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown, { passive: false });
    dom.addEventListener('pointermove', this.onPointerMove, { passive: false });
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('webglcontextlost', this.onContextLost, false);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    this.syncBodyState();
    this.pushHudSnapshot(true);

    this.lastTickMs = performance.now();
    // Run first frame immediately inside rAF so WebGL backbuffer commits on initial paint
    this.frameId = requestAnimationFrame(this.tick);
  }

  private buildTitleShowcase(): void {
    // 1. Hero centerpiece: mid-air sliced 3D Watermelon showcasing wet SSS crimson flesh & 3D seeds
    const wmGroup = new THREE.Group();
    const wmTop = this.factory.createHalfMesh('watermelon', 1);
    const wmBot = this.factory.createHalfMesh('watermelon', -1);
    wmTop.position.set(-0.2, 0.24, 0.08);
    wmTop.rotation.set(0.62, 0.35, -0.45);
    wmBot.position.set(0.22, -0.22, -0.06);
    wmBot.rotation.set(0.52, -0.25, Math.PI - 0.38);
    wmGroup.add(wmTop, wmBot);
    wmGroup.position.set(2.95, 0.55, 0.55);
    wmGroup.scale.setScalar(1.3);
    this.showcaseGroup.add(wmGroup);
    this.showcaseFruits.push({
      mesh: wmGroup,
      basePos: new THREE.Vector3(2.95, 0.55, 0.55),
      speed: 0.36,
      phase: 0,
    });

    // 2. Sculpted Pineapple with 18-leaf multi-tier emerald rosette crown (upper right)
    const pineMesh = this.factory.createWholeMesh('pineapple');
    pineMesh.position.set(4.55, 1.85, -0.2);
    pineMesh.rotation.set(0.18, 0.3, -0.26);
    pineMesh.scale.setScalar(0.95);
    this.showcaseGroup.add(pineMesh);
    this.showcaseFruits.push({
      mesh: pineMesh,
      basePos: new THREE.Vector3(4.55, 1.85, -0.2),
      speed: 0.45,
      phase: 1.3,
    });

    // 3. Mid-air sliced Hass Avocado showing glossy 3D protruding mahogany pit + pit hollow!
    const avoGroup = new THREE.Group();
    const avoTop = this.factory.createHalfMesh('avocado', 1);
    const avoBot = this.factory.createHalfMesh('avocado', -1);
    avoTop.position.set(-0.18, 0.22, 0.06);
    avoTop.rotation.set(0.75, 0.22, -0.35);
    avoBot.position.set(0.2, -0.2, -0.05);
    avoBot.rotation.set(0.58, -0.25, Math.PI - 0.32);
    avoGroup.add(avoTop, avoBot);
    avoGroup.position.set(1.55, -1.65, 0.55);
    avoGroup.scale.setScalar(1.18);
    this.showcaseGroup.add(avoGroup);
    this.showcaseFruits.push({
      mesh: avoGroup,
      basePos: new THREE.Vector3(1.55, -1.65, 0.55),
      speed: 0.48,
      phase: 2.5,
    });

    // 4. Mid-air sliced 5-point Starfruit showing glowing golden star cross-section!
    const starGroup = new THREE.Group();
    const starTop = this.factory.createHalfMesh('starfruit', 1);
    const starBot = this.factory.createHalfMesh('starfruit', -1);
    starTop.position.set(-0.14, 0.2, 0.08);
    starTop.rotation.set(0.88, 0.25, -0.3);
    starBot.position.set(0.16, -0.18, -0.06);
    starBot.rotation.set(0.72, -0.2, Math.PI - 0.28);
    starGroup.add(starTop, starBot);
    starGroup.position.set(4.45, -1.4, 0.15);
    starGroup.scale.setScalar(1.15);
    this.showcaseGroup.add(starGroup);
    this.showcaseFruits.push({
      mesh: starGroup,
      basePos: new THREE.Vector3(4.45, -1.4, 0.15),
      speed: 0.54,
      phase: 3.9,
    });

    this.dojo.scene.add(this.showcaseGroup);
  }

  public setBestScores(scores: Record<GameMode, number>): void {
    this.bestScores = { ...scores };
    this.hudDirty = true;
  }

  public setDojoTheme(theme: DojoThemeId): void {
    this.dojo.setTheme(theme);
    this.factory.applyThemeLighting(theme);
    this.particles.setTheme(theme);
  }

  public setBladeStyle(style: BladeStyleId, hsl: BladeHsl): void {
    this.bladeStyle = style;
    this.bladeHsl = { ...hsl };
    this.trail.setStyle(style, hsl);
  }

  public setMuted(muted: boolean): void {
    this.foley.setMuted(muted);
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public startGame(mode: GameMode): void {
    this.foley.unlock();
    this.mode = mode;
    this.clearActiveEntities();
    this.dojo.clearWallSplatters();
    this.particles.clearBurstParticles();
    this.trail.clearAll();
    this.activePointers.clear();

    this.director.reset(mode);
    this.combo.reset(mode);
    this.callouts = [];
    this.bombFlashAlpha = 0;
    this.pendingGameOverReason = null;
    this.pendingGameOverTimer = 0;

    this.phase = 'playing';
    this.showcaseGroup.visible = false;
    this.dojo.setSlowMoFocus(false);
    this.syncBodyState();
    this.pushHudSnapshot(true);
  }

  public pause(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.activePointers.clear();
    this.trail.clearAll();
    this.syncBodyState();
    this.pushHudSnapshot(true);
  }

  public resume(): void {
    if (this.phase !== 'paused') return;
    this.phase = 'playing';
    this.lastTickMs = performance.now();
    this.syncBodyState();
    this.pushHudSnapshot(true);
  }

  public returnToTitle(): void {
    this.clearActiveEntities();
    this.dojo.clearWallSplatters();
    this.particles.clearBurstParticles();
    this.trail.clearAll();
    this.activePointers.clear();
    this.callouts = [];
    this.bombFlashAlpha = 0;
    this.pendingGameOverReason = null;

    this.phase = 'title';
    this.showcaseGroup.visible = true;
    this.dojo.setSlowMoFocus(false);
    this.syncBodyState();
    this.pushHudSnapshot(true);
  }

  private syncBodyState(): void {
    if (typeof document !== 'undefined') {
      document.body.dataset.state = this.phase;
    }
  }

  private clearActiveEntities(): void {
    for (const w of this.wholeMap.values()) {
      this.dojo.scene.remove(w.mesh);
    }
    this.wholeMap.clear();
    for (const h of this.halfMap.values()) {
      this.dojo.scene.remove(h.mesh);
    }
    this.halfMap.clear();
  }

  private handleResize(): void {
    const rect = this.container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.canvasRect = rect;
    this.dojo.resize(rect.width, rect.height);
  }

  private onContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private onWindowBlur = (): void => {
    this.activePointers.clear();
    this.trail.clearAll();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.activePointers.clear();
      this.trail.clearAll();
    } else {
      this.lastTickMs = performance.now();
    }
  };

  private screenToWorldPlane(clientX: number, clientY: number, zPlane = 0): Vec3 {
    const rect = this.canvasRect;
    const ndcX = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ndcY = -(((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);

    _unprojVec.set(ndcX, ndcY, 0.5).unproject(this.dojo.camera);
    _rayDir.copy(_unprojVec).sub(this.dojo.camera.position).normalize();

    const dist = (zPlane - this.dojo.camera.position.z) / (_rayDir.z || -1);
    return {
      x: this.dojo.camera.position.x + _rayDir.x * dist,
      y: this.dojo.camera.position.y + _rayDir.y * dist,
      z: zPlane,
    };
  }

  private worldToScreenPercent(x: number, y: number, z = 0): { xPercent: number; yPercent: number } {
    _projVec.set(x, y, z).project(this.dojo.camera);
    if (_projVec.z < -1 || _projVec.z > 1) {
      return { xPercent: 50, yPercent: 40 };
    }
    const xPercent = THREE.MathUtils.clamp((_projVec.x * 0.5 + 0.5) * 100, 14, 86);
    const yPercent = THREE.MathUtils.clamp((-_projVec.y * 0.5 + 0.5) * 100, 16, 78);
    return { xPercent, yPercent };
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (this.phase === 'paused' || this.phase === 'gameover') return;
    e.preventDefault();
    this.foley.unlock();

    this.canvasRect = this.dojo.renderer.domElement.getBoundingClientRect();
    const world = this.screenToWorldPlane(e.clientX, e.clientY, 0);
    this.activePointers.set(e.pointerId, {
      lastWorld: world,
      lastTimeMs: performance.now(),
    });
    this.trail.pushPoint(e.pointerId, world.x, world.y, 1.65);
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.phase === 'paused' || this.phase === 'gameover') return;
    const state = this.activePointers.get(e.pointerId);
    if (!state) return;
    e.preventDefault();

    // Use high-frequency coalesced events when available (120Hz-240Hz mobile touch)
    const events =
      typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [e];
    const samples = events.length > 0 ? events : [e];

    for (const ev of samples) {
      const nowMs = ev.timeStamp || performance.now();
      const dtSec = Math.max(0.004, Math.min(0.05, (nowMs - state.lastTimeMs) / 1000));
      const nextWorld = this.screenToWorldPlane(ev.clientX, ev.clientY, 0);

      const segDist = Math.hypot(
        nextWorld.x - state.lastWorld.x,
        nextWorld.y - state.lastWorld.y,
      );

      if (segDist > 0.04) {
        this.trail.pushPoint(e.pointerId, nextWorld.x, nextWorld.y, 1.65);

        const speed = segDist / dtSec;
        if (speed > 13) {
          this.foley.playSwipeWhoosh(speed);
        }
        if (speed > 18) {
          const dirX = Math.sign(nextWorld.x - state.lastWorld.x) || 1;
          this.dojo.impulseInteriorWind(Math.min(1.1, (speed - 16) * 0.045), dirX);
        }

        // Emit blade trail sparkles matching current HSL & blade style
        const cfg = BLADE_STYLES[this.bladeStyle];
        if (segDist > 0.16 && Math.random() < 0.45 * cfg.sparkDensity) {
          _bladeColorTmp.setHSL(
            ((this.bladeHsl.h % 360) + 360) % 360 / 360,
            this.bladeHsl.s / 100,
            Math.min(0.85, this.bladeHsl.l / 100 + 0.12),
          );
          this.particles.spawnSpark(
            nextWorld.x,
            nextWorld.y,
            1.45,
            `#${_bladeColorTmp.getHexString()}`,
            cfg.fireEmbers ? 2 : 1,
            cfg.fireEmbers ? 1.15 : 0.75,
          );
        }

        if (this.phase === 'playing' && !this.pendingGameOverReason) {
          this.processSliceSegment(e.pointerId, state.lastWorld, nextWorld, dtSec);
        }

        state.lastWorld = nextWorld;
        state.lastTimeMs = nowMs;
      }
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    this.activePointers.delete(e.pointerId);
    this.trail.endPointer(e.pointerId);
  };

  private processSliceSegment(
    pointerId: number,
    p0: Vec3,
    p1: Vec3,
    dtSec: number,
  ): void {
    for (const [id, managed] of Array.from(this.wholeMap.entries())) {
      const body = managed.body;
      if (body.sliced) continue;

      const hit = testSwipeSegmentHit(p0, p1, body.position, body.radius, dtSec, 1.24);
      if (!hit.hit) continue;

      const spec = FRUIT_SPECS[body.kind];

      // 1. Dark Bomb hit!
      if (spec.isBomb) {
        body.sliced = true;
        this.dojo.scene.remove(managed.mesh);
        this.wholeMap.delete(id);

        this.dojo.triggerBombExplosion(body.position.x, body.position.y, body.position.z);
        this.dojo.impulseInteriorWind(2.0, body.position.x >= 0 ? -1 : 1);
        this.particles.spawnSpark(body.position.x, body.position.y, body.position.z, '#ffaa22', 36, 2.2);
        this.particles.spawnSpark(body.position.x, body.position.y, body.position.z, '#ffffff', 22, 2.6);
        this.foley.playBombExplosion();
        this.triggerHaptic([65, 35, 110]);
        this.bombFlashAlpha = 0.96;

        const bombRes = this.combo.registerBombSlice();
        const screen = this.worldToScreenPercent(body.position.x, body.position.y, body.position.z);
        this.addCallout({
          text: bombRes.ended ? 'BOM NỔ!' : `-${bombRes.penalty} ĐIỂM`,
          subtext: bombRes.ended ? 'Kết thúc lượt đấu' : 'Trúng Bom Hắc Ám',
          color: '#ff4d4d',
          xPercent: screen.xPercent,
          yPercent: screen.yPercent,
          kind: 'bomb',
        });

        if (bombRes.ended) {
          this.scheduleGameOver('bomb', 0.62);
        }
        this.hudDirty = true;
        continue;
      }

      // 2. Golden Pomegranate multi-slash Slow-Mo!
      if (spec.isPomegranate) {
        if (body.pomegranateHitCooldown > 0) continue;
        body.pomegranateHitCooldown = 0.085;
        body.pomegranateActive = true;

        const pomRes = this.combo.registerPomegranateSlice();
        this.foley.playPomegranateHit(pomRes.hits);
        this.triggerHaptic([16, 22, 16]);
        this.dojo.addCameraTrauma(0.28);

        this.dojo.spawnSlashFlash(
          body.position.x,
          body.position.y,
          body.position.z,
          hit.swipeAngle,
          '#ffe066',
          1.25,
        );
        this.particles.spawnJuiceBurst(
          body.position.x,
          body.position.y,
          body.position.z,
          spec.juiceColor,
          spec.seedColor,
          hit.swipeAngle,
          16,
        );
        this.dojo.spawnWallSplatter(body.position.x, body.position.y, spec.fleshColor, 0.9);

        // Visual pulse recoil on pomegranate mesh
        managed.mesh.scale.setScalar(1.22);

        const screen = this.worldToScreenPercent(body.position.x, body.position.y, body.position.z);
        this.addCallout({
          text: `${pomRes.hits} NHÁT!`,
          subtext: pomRes.startedSlowMo ? 'LỰU HOÀNG KIM · SLOW-MO 0.2x' : `+${pomRes.pointsAdded}`,
          color: '#ffd43b',
          xPercent: screen.xPercent,
          yPercent: screen.yPercent,
          kind: 'pomegranate',
        });
        this.hudDirty = true;
        continue;
      }

      // 3. Regular Fruit or Special Arcade Banana: True-Angle 3D Split (or Grape Cluster Shatter!)
      body.sliced = true;
      this.dojo.scene.remove(managed.mesh);
      this.wholeMap.delete(id);

      const isHeavy = spec.sliceStyle === 'heavy';
      const isCluster = spec.sliceStyle === 'cluster';

      if (isCluster) {
        // Grape Cluster Shatter: burst 8 spinning 3D single grapes radially outward!
        const burstCount = 8;
        for (let gi = 0; gi < burstCount; gi++) {
          const angle = hit.swipeAngle + (gi / burstCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
          const speed = 2.6 + Math.random() * 3.8;
          const grapeBody: SplitHalfBody = {
            id: this.nextEntityId++,
            kind: 'grapes',
            side: gi % 2 === 0 ? 1 : -1,
            position: {
              x: body.position.x + Math.cos(angle) * 0.22,
              y: body.position.y + Math.sin(angle) * 0.22,
              z: body.position.z + (Math.random() - 0.5) * 0.24,
            },
            velocity: {
              x: body.velocity.x * 0.55 + Math.cos(angle) * speed,
              y: body.velocity.y * 0.55 + Math.sin(angle) * speed + 1.4,
              z: (Math.random() - 0.5) * 2.2,
            },
            rotation: {
              x: Math.random() * Math.PI,
              y: Math.random() * Math.PI,
              z: Math.random() * Math.PI,
            },
            angularVelocity: {
              x: (Math.random() - 0.5) * 12,
              y: (Math.random() - 0.5) * 12,
              z: (Math.random() - 0.5) * 12,
            },
            cutAngle: hit.swipeAngle,
            age: 0,
            maxAge: 2.2,
          };
          const berryMesh = this.factory.createSingleGrapeMesh();
          berryMesh.position.set(grapeBody.position.x, grapeBody.position.y, grapeBody.position.z);
          this.dojo.scene.add(berryMesh);
          this.halfMap.set(grapeBody.id, { body: grapeBody, mesh: berryMesh });
        }
      } else {
        const [halfA, halfB] = createSplitHalves(body, hit.swipeAngle, hit.swipeSpeed, () => this.nextEntityId++);
        this.spawnSplitHalfMesh(halfA);
        this.spawnSplitHalfMesh(halfB);
      }

      // Crisp 3D Slash Flash Line across exact swipe angle
      _bladeColorTmp.setHSL(
        (((this.bladeHsl.h % 360) + 360) % 360) / 360,
        this.bladeHsl.s / 100,
        Math.min(0.85, this.bladeHsl.l / 100 + 0.12),
      );
      this.dojo.spawnSlashFlash(
        body.position.x,
        body.position.y,
        body.position.z,
        hit.swipeAngle,
        this.bladeStyle === 'inkbrush' ? spec.juiceColor : `#${_bladeColorTmp.getHexString()}`,
        isHeavy ? 1.26 : 1.02,
      );

      // 3D Glossy Juice Burst + Mist Puff + Dripping Wall Splatter Decal
      this.particles.spawnJuiceBurst(
        body.position.x,
        body.position.y,
        body.position.z,
        spec.juiceColor,
        spec.seedColor,
        hit.swipeAngle,
        isHeavy ? 34 : isCluster ? 30 : 24,
      );
      this.dojo.spawnWallSplatter(
        body.position.x,
        body.position.y,
        spec.juiceColor,
        isHeavy ? 1.24 : 0.96,
      );

      const evalRes = this.combo.registerFruitSlice({
        kind: body.kind,
        pointerId,
        centerRatio: hit.centerRatio,
        swipeSpeed: hit.swipeSpeed,
        worldX: body.position.x,
        worldY: body.position.y,
      });

      this.foley.playFruitSlice(isHeavy, evalRes.isCritical);
      if (isHeavy) {
        this.dojo.addCameraTrauma(0.12);
      }
      this.triggerHaptic(evalRes.isCritical ? [18, 16, 22] : isHeavy ? 16 : 12);

      if (evalRes.isCritical) {
        this.dojo.addCameraTrauma(0.36);
        this.particles.spawnSpark(body.position.x, body.position.y, body.position.z, '#fff099', 16, 1.5);
        const screen = this.worldToScreenPercent(body.position.x, body.position.y, body.position.z);
        this.addCallout({
          text: `CHÍ MẠNG +${evalRes.pointsAdded}`,
          subtext: spec.nameVi,
          color: '#38bdf8',
          xPercent: screen.xPercent,
          yPercent: screen.yPercent,
          kind: 'crit',
        });
      }

      if (evalRes.bananaActivated) {
        this.foley.playBananaBuff(evalRes.bananaActivated);
        const screen = this.worldToScreenPercent(body.position.x, body.position.y, body.position.z);
        const label =
          evalRes.bananaActivated === 'freeze'
            ? 'ĐÓNG BĂNG THỜI GIAN'
            : evalRes.bananaActivated === 'double'
              ? 'NHÂN ĐÔI ĐIỂM ×2'
              : 'MƯA TRÁI CÂY FRENZY!';
        const color =
          evalRes.bananaActivated === 'freeze'
            ? '#67e8f9'
            : evalRes.bananaActivated === 'double'
              ? '#facc15'
              : '#fb7185';
        this.addCallout({
          text: label,
          color,
          xPercent: screen.xPercent,
          yPercent: screen.yPercent,
          kind: 'banana',
        });
      }

      this.hudDirty = true;
    }
  }

  private spawnSplitHalfMesh(half: SplitHalfBody): void {
    const mesh = this.factory.createHalfMesh(half.kind, half.side);
    mesh.position.set(half.position.x, half.position.y, half.position.z);
    mesh.rotation.set(half.rotation.x, half.rotation.y, half.rotation.z);
    this.dojo.scene.add(mesh);
    this.halfMap.set(half.id, { body: half, mesh });
  }

  private triggerHaptic(pattern: number | number[]): void {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignore on unsupported browsers
    }
  }

  private addCallout(item: Omit<FloatingCallout, 'id' | 'createdAt'>): void {
    this.callouts.push({
      ...item,
      id: this.nextCalloutId++,
      createdAt: performance.now(),
    });
    if (this.callouts.length > 6) {
      this.callouts.shift();
    }
    this.hudDirty = true;
  }

  private scheduleGameOver(reason: 'bomb' | 'lives' | 'time', delaySec: number): void {
    if (this.pendingGameOverReason) return;
    this.pendingGameOverReason = reason;
    this.pendingGameOverTimer = delaySec;
  }

  private finishGameOver(reason: 'bomb' | 'lives' | 'time'): void {
    const summary = this.combo.buildSummary(this.bestScores[this.mode], reason);
    this.bestScores[this.mode] = summary.bestScore;
    this.phase = 'gameover';
    this.activePointers.clear();
    this.trail.clearAll();
    this.syncBodyState();
    this.pushHudSnapshot(true);
    this.callbacks.onGameOver(summary);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const nowMs = performance.now();
    const rawDt = Math.max(0.001, (nowMs - this.lastTickMs) / 1000);
    this.lastTickMs = nowMs;
    const realDt = Math.min(rawDt, 0.05);

    if (this.phase === 'title') {
      this.updateTitleShowcase(realDt);
      this.trail.update(realDt);
      this.particles.update(realDt, realDt);
      this.dojo.update(realDt, true);
    } else if (this.phase === 'playing') {
      this.updatePlaying(realDt, nowMs);
    } else if (this.phase === 'paused' || this.phase === 'gameover') {
      // Keep gentle backdrop glow alive in gameover, frozen in paused
      if (this.phase === 'gameover') {
        this.particles.update(realDt * 0.35, realDt * 0.2);
        this.dojo.update(realDt * 0.4, false);
      }
    }

    this.dojo.render();
    this.scheduleNextFrame();
  };

  private updateTitleShowcase(realDt: number): void {
    this.showcaseClock += realDt;
    const halfW = this.dojo.getVisibleHalfWidth(0);
    const compactShift = halfW < 4.4 ? -1.45 : 0;

    for (const item of this.showcaseFruits) {
      item.mesh.position.x = item.basePos.x + compactShift;
      item.mesh.position.y = item.basePos.y + Math.sin(this.showcaseClock * 1.15 + item.phase) * 0.28;
      item.mesh.rotation.y += realDt * item.speed;
      item.mesh.rotation.x += realDt * item.speed * 0.55;
    }
  }

  private updatePlaying(realDt: number, nowMs: number): void {
    // Decay white bomb flash
    if (this.bombFlashAlpha > 0) {
      this.bombFlashAlpha = Math.max(0, this.bombFlashAlpha - realDt * 1.9);
      this.hudDirty = true;
    }

    // Expire floating callouts cleanly
    if (this.callouts.length > 0) {
      const beforeLen = this.callouts.length;
      this.callouts = this.callouts.filter((c) => nowMs - c.createdAt < 1150);
      if (this.callouts.length !== beforeLen) {
        this.hudDirty = true;
      }
    }

    // Pending defeat final beat (0.45-0.65s) before showing Game Over summary
    if (this.pendingGameOverReason) {
      this.pendingGameOverTimer -= realDt;
      const slowDt = realDt * 0.22;
      this.stepMeshes(slowDt, realDt);
      this.trail.update(realDt);
      this.particles.update(realDt, slowDt);
      this.dojo.update(realDt, false);
      if (this.pendingGameOverTimer <= 0) {
        const reason = this.pendingGameOverReason;
        this.pendingGameOverReason = null;
        this.finishGameOver(reason);
      }
      return;
    }

    const comboEvents = this.combo.tick(realDt);

    // Handle completed Blitz Combos
    for (const blitz of comboEvents.completedBlitzes) {
      this.foley.playComboChime(blitz.count, blitz.blitzStreak);
      this.dojo.addCameraTrauma(0.24);
      this.dojo.impulseInteriorWind(1.2, blitz.avgX >= 0 ? 1 : -1);
      const screen = this.worldToScreenPercent(blitz.avgX, blitz.avgY, 0);
      this.addCallout({
        text: `${blitz.count} QUẢ BLITZ!`,
        subtext: `+${blitz.bonusPoints} ĐIỂM`,
        color: '#fbbf24',
        xPercent: screen.xPercent,
        yPercent: screen.yPercent,
        kind: 'combo',
      });
    }

    // Handle Golden Pomegranate finale explosion!
    if (comboEvents.pomegranateExploded) {
      this.foley.playPomegranateExplosion();
      this.dojo.addCameraTrauma(0.62);
      this.triggerHaptic([35, 30, 65]);
      for (const [id, managed] of Array.from(this.wholeMap.entries())) {
        if (managed.body.kind === 'pomegranate') {
          const b = managed.body;
          this.dojo.scene.remove(managed.mesh);
          this.wholeMap.delete(id);
          const [hA, hB] = createSplitHalves(b, Math.PI / 4, 34, () => this.nextEntityId++);
          this.spawnSplitHalfMesh(hA);
          this.spawnSplitHalfMesh(hB);
          this.particles.spawnJuiceBurst(b.position.x, b.position.y, b.position.z, '#ffbe2e', '#e11d48', 0, 56);
          this.particles.spawnSpark(b.position.x, b.position.y, b.position.z, '#fff3a1', 30, 2.2);
          this.dojo.spawnWallSplatter(b.position.x, b.position.y, '#e11d48', 1.65);

          const screen = this.worldToScreenPercent(b.position.x, b.position.y, b.position.z);
          this.addCallout({
            text: `BÙNG NỔ LỰU +${comboEvents.pomegranateExploded.bonus}`,
            subtext: `${comboEvents.pomegranateExploded.hits} nhát liên hoàn!`,
            color: '#fde047',
            xPercent: screen.xPercent,
            yPercent: screen.yPercent,
            kind: 'pomegranate',
          });
        }
      }
      this.hudDirty = true;
    }

    if (comboEvents.timeUp) {
      this.scheduleGameOver('time', 0.45);
      return;
    }

    const timeScale = this.combo.getTimeScale();
    const simDt = realDt * timeScale;
    const buffs = this.combo.getBuffs();
    this.dojo.setSlowMoFocus(buffs.pomegranateRemaining > 0);

    // Ask WaveDirector for new spawns
    const blueprints = this.director.update(simDt, {
      visibleHalfWidth: this.dojo.getVisibleHalfWidth(0),
      frenzyActive: buffs.frenzyRemaining > 0,
      pomegranateActive: buffs.pomegranateRemaining > 0,
    });

    for (const bp of blueprints) {
      const id = this.nextEntityId++;
      const body = createParabolicLaunch({ ...bp, id });
      const mesh = this.factory.createWholeMesh(body.kind);
      mesh.position.set(body.position.x, body.position.y, body.position.z);
      mesh.rotation.set(body.rotation.x, body.rotation.y, body.rotation.z);
      this.dojo.scene.add(mesh);
      this.wholeMap.set(id, { body, mesh, fuseSparkCooldown: 0 });
    }

    this.stepMeshes(simDt, realDt);
    this.trail.update(realDt);
    this.particles.update(realDt, simDt);
    this.dojo.update(realDt, false);

    // Push throttled HUD snapshot (<= 10Hz or immediately on discrete score/life changes)
    if (this.hudDirty || nowMs - this.lastHudPushMs >= 110) {
      this.pushHudSnapshot(false);
    }
  }

  private stepMeshes(simDt: number, realDt: number): void {
    // Advance whole fruits & bombs
    for (const [id, managed] of Array.from(this.wholeMap.entries())) {
      const body = managed.body;
      if (body.pomegranateHitCooldown > 0) {
        body.pomegranateHitCooldown = Math.max(0, body.pomegranateHitCooldown - realDt);
      }

      const exited = stepFruitBody(body, simDt);
      managed.mesh.position.set(body.position.x, body.position.y, body.position.z);
      managed.mesh.rotation.set(body.rotation.x, body.rotation.y, body.rotation.z);

      // Smoothly damp recoil scale back to 1.0
      if (managed.mesh.scale.x > 1.005) {
        const s = THREE.MathUtils.damp(managed.mesh.scale.x, 1, 14, realDt);
        managed.mesh.scale.setScalar(s);
      }

      // Spin golden pomegranate aura ring
      if (body.kind === 'pomegranate') {
        const aura = managed.mesh.getObjectByName('pomegranateAura');
        if (aura) {
          aura.rotation.x += realDt * 2.5;
          aura.rotation.y += realDt * 3.1;
        }
      }

      // Bomb fuse continuous sparks + warning hiss
      if (body.kind === 'bomb') {
        managed.fuseSparkCooldown -= realDt;
        if (managed.fuseSparkCooldown <= 0) {
          managed.fuseSparkCooldown = 0.045;
          const sparkNode = managed.mesh.getObjectByName('fuseSpark');
          if (sparkNode) {
            sparkNode.getWorldPosition(_fuseWorld);
            const flicker = 0.75 + Math.random() * 0.6;
            sparkNode.scale.setScalar(flicker);
            this.particles.spawnSpark(_fuseWorld.x, _fuseWorld.y, _fuseWorld.z, '#ffb830', 2, 0.9);
          }
          if (body.position.y > -3.5) {
            this.foley.playBombFusePulse();
          }
        }
      }

      if (exited) {
        this.dojo.scene.remove(managed.mesh);
        this.wholeMap.delete(id);

        if (body.penaltyOnMiss && !body.sliced && !this.pendingGameOverReason) {
          const outOfLives = this.combo.registerMissedFruit();
          if (this.mode === 'classic') {
            this.foley.playMiss();
            this.dojo.addCameraTrauma(0.28);
            const screen = this.worldToScreenPercent(body.position.x, -3.8, 0);
            this.addCallout({
              text: 'BỎ LỠ ✕',
              color: '#f87171',
              xPercent: screen.xPercent,
              yPercent: 80,
              kind: 'miss',
            });
            this.hudDirty = true;
            if (outOfLives) {
              this.scheduleGameOver('lives', 0.45);
            }
          }
        }
      }
    }

    // Advance split fruit halves
    for (const [id, managed] of Array.from(this.halfMap.entries())) {
      const done = stepSplitHalf(managed.body, simDt);
      managed.mesh.position.set(
        managed.body.position.x,
        managed.body.position.y,
        managed.body.position.z,
      );
      managed.mesh.rotation.set(
        managed.body.rotation.x,
        managed.body.rotation.y,
        managed.body.rotation.z,
      );

      if (done) {
        this.dojo.scene.remove(managed.mesh);
        this.halfMap.delete(id);
      }
    }
  }

  private pushHudSnapshot(force: boolean): void {
    const now = performance.now();
    if (!force && !this.hudDirty && now - this.lastHudPushMs < 100) return;
    this.hudDirty = false;
    this.lastHudPushMs = now;

    this.callbacks.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      score: this.combo.getScore(),
      bestScore: Math.max(this.bestScores[this.mode], this.combo.getScore()),
      lives: this.combo.getLives(),
      maxLives: this.combo.getMaxLives(),
      timeRemaining: this.combo.getTimeRemaining(),
      blitzStreak: this.combo.getBlitzStreak(),
      maxCombo: this.combo.getMaxCombo(),
      fruitsSliced: this.combo.getFruitsSliced(),
      criticalHits: this.combo.getCriticalHits(),
      buffs: this.combo.getBuffs(),
      callouts: [...this.callouts],
      bombFlashAlpha: this.bombFlashAlpha,
    });
  }

  /**
   * Hardware GPU: full 120fps requestAnimationFrame.
   * Software WebGL (SwiftShader/llvmpipe): fence-synced afterDraw() pacing so browser never stalls.
   */
  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.dojo.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.disposed) {
          this.frameId = requestAnimationFrame(this.tick);
        }
      });
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.dojo.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    let polls = 0;
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      polls += 1;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED && polls < 35) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();

    const dom = this.dojo.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('pointercancel', this.onPointerUp);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

    this.clearActiveEntities();
    this.dojo.scene.remove(this.showcaseGroup);
    this.trail.dispose();
    this.particles.dispose();
    this.factory.dispose();
    this.foley.dispose();
    this.dojo.dispose();
  }
}
