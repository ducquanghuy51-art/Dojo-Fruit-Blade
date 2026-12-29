import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { DOJO_THEMES, DojoThemeId } from '../core/types';
import { DojoInteriorProps } from './interiorProps';

export interface WallDecal {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  maxAge: number;
  baseOpacity: number;
  dripSpeed: number;
  baseScaleY: number;
}

export interface SlashFlash {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  active: boolean;
  age: number;
  duration: number;
  baseLen: number;
}

export interface BombBeamEffect {
  group: THREE.Group;
  materials: THREE.MeshBasicMaterial[];
  active: boolean;
  age: number;
  duration: number;
}

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

const BACKDROP_Z = -5.4;
const BACKDROP_ASPECT = 16 / 9;

export class DojoScene {
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;

  private readonly composer: EffectComposer | null = null;
  private readonly bloomPass: UnrealBloomPass | null = null;

  private readonly envTexture: THREE.Texture;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly accentPointLeft: THREE.PointLight;
  private readonly accentPointRight: THREE.PointLight;

  private readonly themeRoot = new THREE.Group();
  private readonly themeGroups = new Map<DojoThemeId, THREE.Group>();
  private readonly backdropMeshes: THREE.Mesh[] = [];
  private readonly ownedTextures: THREE.Texture[] = [];
  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];

  private readonly decalPool: WallDecal[] = [];
  private readonly decalTextures: THREE.CanvasTexture[] = [];
  private readonly inkDecalTexture: THREE.CanvasTexture;
  private decalCursor = 0;

  private readonly slashFlashPool: SlashFlash[] = [];
  private slashCursor = 0;

  private readonly bombBeams: BombBeamEffect;

  private currentTheme: DojoThemeId = 'hinoki';
  private baseCameraPos = new THREE.Vector3(0, 0.35, 11.4);
  private targetFov = 46;
  private cameraTrauma = 0;
  private time = 0;

  private hinokiSunbeamMat: THREE.ShaderMaterial | null = null;
  private cyberNeonMats: THREE.MeshBasicMaterial[] = [];
  private readonly interiorProps: DojoInteriorProps;
  private maxAnisotropy = 1;

  constructor(container: HTMLElement) {
    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAnisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    const rect = container.getBoundingClientRect();
    const width = Math.max(1, rect.width || window.innerWidth);
    const height = Math.max(1, rect.height || window.innerHeight);
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.dataset.testid = 'dojo-canvas';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.2, 60);
    this.camera.position.copy(this.baseCameraPos);
    this.camera.lookAt(0, 0.1, 0);

    // Studio PBR Environment Reflection (RoomEnvironment + PMREMGenerator)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
    this.scene.environment = this.envTexture;
    roomEnv.dispose();
    pmrem.dispose();

    // GPU-only Selective UnrealBloomPass (skipped on software WebGL for crisp fast frames)
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.34, // refined cinematic glow strength
        0.36, // tight halo radius
        0.88, // high threshold so only blades, sparks, lanterns & slash flashes bloom
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    // 3-Point Warm/Cool Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0xfff3de, 0x2e2536, 0.92);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffe6bd, 2.35);
    this.keyLight.position.set(4.5, 8.2, 7.8);
    if (!this.isSoftwareGl) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(1024, 1024);
      this.keyLight.shadow.camera.near = 1;
      this.keyLight.shadow.camera.far = 26;
      this.keyLight.shadow.camera.left = -9;
      this.keyLight.shadow.camera.right = 9;
      this.keyLight.shadow.camera.top = 7;
      this.keyLight.shadow.camera.bottom = -7;
      this.keyLight.shadow.bias = -0.0005;
      this.keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x9bc8ff, 1.15);
    this.rimLight.position.set(-6.0, 4.5, -2.5);
    this.scene.add(this.rimLight);

    this.accentPointLeft = new THREE.PointLight(0xffaa55, 1.4, 18, 1.6);
    this.accentPointLeft.position.set(-5.6, 2.2, -1.6);
    this.scene.add(this.accentPointLeft);

    this.accentPointRight = new THREE.PointLight(0xffaa55, 1.4, 18, 1.6);
    this.accentPointRight.position.set(5.6, 2.2, -1.6);
    this.scene.add(this.accentPointRight);

    // Build all 4 Multi-Layered Studio Art Dojos + Living 3D Interior Props Kits
    this.scene.add(this.themeRoot);
    this.buildHinokiDojo();
    this.buildKyotoDojo();
    this.buildCyberDojo();
    this.buildInkDojo();

    this.interiorProps = new DojoInteriorProps(this.isSoftwareGl, this.maxAnisotropy);
    this.scene.add(this.interiorProps.root);

    // Build glossy dripping wall splatter decal pool
    this.decalTextures.push(
      this.createSplatterTexture(0, false),
      this.createSplatterTexture(1, false),
      this.createSplatterTexture(2, false),
    );
    this.inkDecalTexture = this.createSplatterTexture(3, true);
    this.buildDecalPool();

    // Build 3D Slash Flash Line VFX pool
    this.buildSlashFlashPool();

    // Build bomb light-beam explosion burst
    this.bombBeams = this.buildBombBeams();

    this.setTheme('hinoki');
    this.updateCameraForAspect(width / height);
    this.updateBackdropCover();
    this.interiorProps.updateForAspect(this.getVisibleHalfWidth(-2.65));
  }

  public getTheme(): DojoThemeId {
    return this.currentTheme;
  }

  public getVisibleHalfWidth(zPlane = 0): number {
    const dist = Math.abs(this.camera.position.z - zPlane);
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const halfH = Math.tan(vFov / 2) * dist;
    return halfH * this.camera.aspect;
  }

  public getVisibleHalfHeight(zPlane = 0): number {
    const dist = Math.abs(this.camera.position.z - zPlane);
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    return Math.tan(vFov / 2) * dist;
  }

  public resize(width: number, height: number): void {
    const safeW = Math.max(1, width);
    const safeH = Math.max(1, height);
    this.camera.aspect = safeW / safeH;
    this.updateCameraForAspect(safeW / safeH);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(safeW, safeH, false);
    if (this.composer) {
      this.composer.setSize(safeW, safeH);
    }
    this.updateBackdropCover();
    this.interiorProps.updateForAspect(this.getVisibleHalfWidth(-2.65));
  }

  public setSlowMoFocus(active: boolean): void {
    this.targetFov = active ? 41.5 : 46;
  }

  private updateCameraForAspect(aspect: number): void {
    const portraitBoost = aspect < 0.85 ? (0.85 - aspect) * 6.4 : 0;
    this.baseCameraPos.set(0, 0.35, 11.2 + portraitBoost);
    this.camera.position.copy(this.baseCameraPos);
    this.camera.lookAt(0, 0.1, 0);
  }

  private updateBackdropCover(): void {
    // Guarantee edge-to-edge full-bleed cover on both 16:9+ desktop & tall portrait phones
    const dist = Math.abs(this.baseCameraPos.z - BACKDROP_Z);
    const vFov = THREE.MathUtils.degToRad(48); // slightly overscanned for camera trauma & title breathing
    const visibleH = 2 * Math.tan(vFov / 2) * dist * 1.12;
    const visibleW = visibleH * this.camera.aspect;

    let planeW = visibleW;
    let planeH = planeW / BACKDROP_ASPECT;
    if (planeH < visibleH) {
      planeH = visibleH;
      planeW = planeH * BACKDROP_ASPECT;
    }

    for (const mesh of this.backdropMeshes) {
      mesh.scale.set(planeW, planeH, 1);
    }
  }

  public setTheme(theme: DojoThemeId): void {
    this.currentTheme = theme;
    const cfg = DOJO_THEMES[theme];
    const bgColor = new THREE.Color(cfg.bgHex);
    this.scene.background = bgColor;
    // Keep fog subtle so painted studio backdrops remain crystal sharp
    this.scene.fog = new THREE.FogExp2(cfg.fogHex, theme === 'ink' ? 0.008 : 0.011);

    for (const [id, group] of this.themeGroups.entries()) {
      group.visible = id === theme;
    }
    this.interiorProps.setTheme(theme);

    if (this.bloomPass) {
      this.bloomPass.strength = theme === 'cyber' ? 0.44 : theme === 'kyoto' ? 0.38 : theme === 'ink' ? 0.14 : 0.28;
    }

    if (theme === 'hinoki') {
      this.hemiLight.color.setHex(0xfff4df);
      this.hemiLight.groundColor.setHex(0x3a261a);
      this.hemiLight.intensity = 1.05;
      this.keyLight.color.setHex(0xffe1b0);
      this.keyLight.intensity = 2.4;
      this.rimLight.color.setHex(0xa8d1ff);
      this.rimLight.intensity = 1.15;
      this.accentPointLeft.color.setHex(0xffc266);
      this.accentPointRight.color.setHex(0xffc266);
      this.accentPointLeft.intensity = 1.25;
      this.accentPointRight.intensity = 1.35;
      this.renderer.toneMappingExposure = 1.08;
    } else if (theme === 'kyoto') {
      this.hemiLight.color.setHex(0x634157);
      this.hemiLight.groundColor.setHex(0x160a0e);
      this.hemiLight.intensity = 0.78;
      this.keyLight.color.setHex(0xffb578);
      this.keyLight.intensity = 1.95;
      this.rimLight.color.setHex(0xff5252);
      this.rimLight.intensity = 1.45;
      this.accentPointLeft.color.setHex(0xff4229);
      this.accentPointRight.color.setHex(0xff6b2e);
      this.accentPointLeft.intensity = 3.2;
      this.accentPointRight.intensity = 3.2;
      this.renderer.toneMappingExposure = 1.1;
    } else if (theme === 'cyber') {
      this.hemiLight.color.setHex(0x30638a);
      this.hemiLight.groundColor.setHex(0x0b0e1e);
      this.hemiLight.intensity = 0.88;
      this.keyLight.color.setHex(0xd6f4ff);
      this.keyLight.intensity = 2.15;
      this.rimLight.color.setHex(0x22d3ee);
      this.rimLight.intensity = 1.9;
      this.accentPointLeft.color.setHex(0x06b6d4);
      this.accentPointRight.color.setHex(0xe879f9);
      this.accentPointLeft.intensity = 2.9;
      this.accentPointRight.intensity = 2.8;
      this.renderer.toneMappingExposure = 1.12;
    } else {
      // Ink Wash
      this.hemiLight.color.setHex(0xfbf7ee);
      this.hemiLight.groundColor.setHex(0x8c8577);
      this.hemiLight.intensity = 1.3;
      this.keyLight.color.setHex(0xfff9ec);
      this.keyLight.intensity = 2.0;
      this.rimLight.color.setHex(0x9bb2c9);
      this.rimLight.intensity = 0.85;
      this.accentPointLeft.intensity = 0.35;
      this.accentPointRight.intensity = 0.35;
      this.renderer.toneMappingExposure = 1.02;
    }
  }

  public addCameraTrauma(amount: number): void {
    this.cameraTrauma = Math.min(1, this.cameraTrauma + amount);
  }

  public impulseInteriorWind(strength: number, dirX = 1): void {
    this.interiorProps.impulseWind(strength, dirX);
  }

  public spawnSlashFlash(
    worldX: number,
    worldY: number,
    worldZ: number,
    swipeAngle: number,
    colorHex: string,
    lengthScale = 1,
  ): void {
    const flash = this.slashFlashPool[this.slashCursor];
    this.slashCursor = (this.slashCursor + 1) % this.slashFlashPool.length;

    flash.mesh.position.set(worldX, worldY, worldZ + 0.55);
    flash.mesh.rotation.z = swipeAngle;
    flash.baseLen = (2.8 + Math.random() * 0.65) * lengthScale;
    flash.mesh.scale.set(flash.baseLen * 0.45, 0.36, 1);

    flash.material.uniforms.uColor.value.set(colorHex);
    flash.material.uniforms.uProgress.value = 0;
    flash.active = true;
    flash.age = 0;
    flash.duration = 0.145;
    flash.mesh.visible = true;
  }

  public spawnWallSplatter(worldX: number, worldY: number, hexColor: string, scale = 1): void {
    const decal = this.decalPool[this.decalCursor];
    this.decalCursor = (this.decalCursor + 1) % this.decalPool.length;

    const isInk = this.currentTheme === 'ink';
    decal.material.map = isInk
      ? this.inkDecalTexture
      : this.decalTextures[this.decalCursor % this.decalTextures.length];
    decal.material.color.set(hexColor);
    if (isInk) {
      decal.material.color.multiplyScalar(0.84);
    }
    decal.material.needsUpdate = true;

    const zLayer = -4.25 + (this.decalCursor % 18) * 0.005;
    const mappedX = THREE.MathUtils.clamp(worldX * 1.15, -8.8, 8.8);
    const mappedY = THREE.MathUtils.clamp(worldY * 1.08, -4.4, 4.8);
    decal.mesh.position.set(mappedX, mappedY, zLayer);
    // Keep drip streaks roughly oriented downward with slight organic tilt
    decal.mesh.rotation.z = (Math.random() - 0.5) * 0.52;
    const finalScale = (1.65 + Math.random() * 0.85) * scale;
    const scaleY = finalScale * (0.9 + Math.random() * 0.25);
    decal.mesh.scale.set(finalScale, scaleY, 1);

    decal.active = true;
    decal.age = 0;
    decal.maxAge = 6.0;
    decal.baseOpacity = isInk ? 0.76 : 0.68;
    decal.dripSpeed = 0.055 + Math.random() * 0.05;
    decal.baseScaleY = scaleY;
    decal.material.opacity = decal.baseOpacity;
    decal.mesh.visible = true;
  }

  public clearWallSplatters(): void {
    for (const d of this.decalPool) {
      d.active = false;
      d.mesh.visible = false;
      d.material.opacity = 0;
    }
    for (const f of this.slashFlashPool) {
      f.active = false;
      f.mesh.visible = false;
    }
  }

  public triggerBombExplosion(worldX: number, worldY: number, worldZ: number): void {
    this.bombBeams.group.position.set(worldX, worldY, worldZ + 0.3);
    this.bombBeams.group.visible = true;
    this.bombBeams.active = true;
    this.bombBeams.age = 0;
    this.bombBeams.group.scale.setScalar(0.2);
    this.addCameraTrauma(1.0);
  }

  public update(realDt: number, isTitleMode: boolean): void {
    this.time += realDt;

    // Animated golden-hour Hinoki sunbeams
    if (this.hinokiSunbeamMat && this.currentTheme === 'hinoki') {
      this.hinokiSunbeamMat.uniforms.uTime.value = this.time;
    }

    // Update living 3D interior props (swaying lanterns/Furin, flickering Andon candles, GLSL incense & tea smoke)
    this.interiorProps.update(realDt);

    // Subtle breath pulse on Cyber neon strips
    if (this.currentTheme === 'cyber') {
      const pulse = 0.68 + Math.sin(this.time * 2.4) * 0.16;
      for (let i = 0; i < this.cyberNeonMats.length; i++) {
        this.cyberNeonMats[i].opacity = pulse;
      }
    }

    // Animate 3D Slash Flash Lines (crisp katana cut flash)
    for (const flash of this.slashFlashPool) {
      if (!flash.active) continue;
      flash.age += realDt;
      const p = flash.age / flash.duration;
      if (p >= 1) {
        flash.active = false;
        flash.mesh.visible = false;
      } else {
        const stretch = 0.55 + Math.pow(p, 0.35) * 1.05;
        const thickness = (1 - p * 0.72) * 0.36;
        flash.mesh.scale.set(flash.baseLen * stretch, thickness, 1);
        flash.material.uniforms.uProgress.value = p;
      }
    }

    // Fade & gently drip wall splatters over 6 seconds
    for (const decal of this.decalPool) {
      if (!decal.active) continue;
      decal.age += realDt;
      if (decal.age >= decal.maxAge) {
        decal.active = false;
        decal.mesh.visible = false;
        decal.material.opacity = 0;
      } else {
        // Subtle wet gravity drip during first 3 seconds
        if (decal.age < 3.2) {
          decal.mesh.position.y -= decal.dripSpeed * realDt;
          decal.mesh.scale.y = decal.baseScaleY * (1 + decal.age * 0.048);
        }
        if (decal.age > 2.2) {
          const t = (decal.age - 2.2) / (decal.maxAge - 2.2);
          decal.material.opacity = decal.baseOpacity * (1 - t * t);
        }
      }
    }

    // Bomb light-beam burst animation
    if (this.bombBeams.active) {
      this.bombBeams.age += realDt;
      const p = Math.min(1, this.bombBeams.age / this.bombBeams.duration);
      const scale = 0.25 + p * 8.5;
      this.bombBeams.group.scale.setScalar(scale);
      this.bombBeams.group.rotation.z += realDt * 1.8;
      const alpha = p < 0.25 ? 1 : Math.max(0, 1 - (p - 0.25) / 0.75);
      for (const mat of this.bombBeams.materials) {
        mat.opacity = alpha * 0.92;
      }
      if (p >= 1) {
        this.bombBeams.active = false;
        this.bombBeams.group.visible = false;
      }
    }

    // Dynamic FOV kick for Golden Pomegranate Slow-Mo
    const fovDiff = this.targetFov - this.camera.fov;
    if (Math.abs(fovDiff) > 0.02) {
      this.camera.fov += fovDiff * (1 - Math.exp(-8 * realDt));
      this.camera.updateProjectionMatrix();
    }

    // Camera framing: atmospheric parallax breathing in title mode, locked + trauma shake in gameplay
    this.cameraTrauma = Math.max(0, this.cameraTrauma - realDt * 2.1);
    const shake = this.cameraTrauma * this.cameraTrauma;
    const shakeX = (Math.sin(this.time * 58) * 0.42 + Math.cos(this.time * 83) * 0.25) * shake;
    const shakeY = (Math.cos(this.time * 64) * 0.42 + Math.sin(this.time * 91) * 0.22) * shake;
    const shakeRot = Math.sin(this.time * 47) * 0.045 * shake;

    const titleOffsetX = isTitleMode ? Math.sin(this.time * 0.35) * 0.34 : 0;
    const titleOffsetY = isTitleMode ? Math.cos(this.time * 0.48) * 0.16 : 0;

    const damp = 1 - Math.exp(-8 * realDt);
    const targetX = this.baseCameraPos.x + titleOffsetX + shakeX;
    const targetY = this.baseCameraPos.y + titleOffsetY + shakeY;
    this.camera.position.x += (targetX - this.camera.position.x) * damp;
    this.camera.position.y += (targetY - this.camera.position.y) * damp;
    this.camera.position.z += (this.baseCameraPos.z - this.camera.position.z) * damp;
    this.camera.lookAt(0, 0.1, 0);
    this.camera.rotation.z += shakeRot;
  }

  public render(): void {
    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.ownedGeometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.ownedMaterials.push(m);
    return m;
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.ownedTextures.push(t);
    return t;
  }

  private createPanoramicBackdrop(theme: DojoThemeId, tintHex = 0xffffff): THREE.Mesh {
    const loader = new THREE.TextureLoader();
    const tex = this.trackTex(loader.load(DOJO_THEMES[theme].backdropUrl));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;

    if (theme === 'ink') {
      // Crop out the subtle outer table border so the warm handmade washi paper fills 100% edge-to-edge
      tex.repeat.set(0.86, 0.86);
      tex.offset.set(0.07, 0.07);
    }

    const geo = this.trackGeo(new THREE.PlaneGeometry(1, 1));
    const mat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: tintHex,
        map: tex,
        toneMapped: true,
        fog: false,
      }),
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 0.15, BACKDROP_Z);
    mesh.renderOrder = -2;
    this.backdropMeshes.push(mesh);
    return mesh;
  }

  private buildHinokiDojo(): void {
    const group = new THREE.Group();
    group.add(this.createPanoramicBackdrop('hinoki', 0xfaf3ea));

    // Custom GLSL Volumetric Golden-Hour Sunbeams drifting diagonally across the sunlit dojo
    this.hinokiSunbeamMat = this.trackMat(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            float diag = vUv.x * 1.15 - vUv.y * 0.72;
            float ray1 = pow(max(0.0, sin((diag + uTime * 0.025) * 14.0)), 4.0);
            float ray2 = pow(max(0.0, sin((diag - uTime * 0.018) * 23.0 + 1.4)), 5.0);
            float vFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
            float hFade = smoothstep(0.22, 0.72, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
            float alpha = (ray1 * 0.075 + ray2 * 0.045) * vFade * hFade;
            vec3 col = vec3(1.0, 0.85, 0.56);
            gl_FragColor = vec4(col, alpha);
          }
        `,
      }),
    );
    const sunbeamPlane = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(18, 11)),
      this.hinokiSunbeamMat,
    );
    sunbeamPlane.position.set(1.4, 0.6, -4.1);
    sunbeamPlane.renderOrder = 1;
    group.add(sunbeamPlane);

    this.themeGroups.set('hinoki', group);
    this.themeRoot.add(group);
  }

  private buildKyotoDojo(): void {
    const group = new THREE.Group();
    group.add(this.createPanoramicBackdrop('kyoto', 0xf6eef0));

    this.themeGroups.set('kyoto', group);
    this.themeRoot.add(group);
  }

  private buildCyberDojo(): void {
    const group = new THREE.Group();
    group.add(this.createPanoramicBackdrop('cyber', 0xf2f8ff));

    const cyanMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.45 }),
    );
    const magentaMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xe879f9, transparent: true, opacity: 0.38 }),
    );
    this.cyberNeonMats.push(cyanMat, magentaMat);

    // Sleek minimal neon horizon accent bars at far viewport perimeter (zero obstructive pillars)
    const botLaser = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(19, 0.04, 0.05)), cyanMat);
    botLaser.position.set(0, -4.95, -3.4);
    group.add(botLaser);

    const sideLeft = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.04, 10.5, 0.05)), cyanMat);
    sideLeft.position.set(-8.6, 0.1, -3.4);
    group.add(sideLeft);

    const sideRight = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.04, 10.5, 0.05)), magentaMat);
    sideRight.position.set(8.6, 0.1, -3.4);
    group.add(sideRight);

    this.themeGroups.set('cyber', group);
    this.themeRoot.add(group);
  }

  private buildInkDojo(): void {
    const group = new THREE.Group();
    group.add(this.createPanoramicBackdrop('ink', 0xffffff));

    // Delicate dark sumi scroll trim tucked unobtrusively at the very top & bottom edges
    const sumiMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1f1d1a, roughness: 0.55, metalness: 0.14 }),
    );
    for (const yPos of [5.55, -5.2]) {
      const roller = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 24, 14)),
        sumiMat,
      );
      roller.rotation.z = Math.PI / 2;
      roller.position.set(0, yPos, -3.5);
      group.add(roller);
    }

    this.themeGroups.set('ink', group);
    this.themeRoot.add(group);
  }

  private createSplatterTexture(seed: number, isInkBrush: boolean): THREE.CanvasTexture {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size * 0.44;
    let s = (seed + 1) * 1337;
    const rand = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };

    // Soft radial juice mist halo
    const mist = ctx.createRadialGradient(cx, cy, 12, cx, cy, 112);
    mist.addColorStop(0, 'rgba(255,255,255,0.45)');
    mist.addColorStop(0.55, 'rgba(255,255,255,0.12)');
    mist.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, 0, size, size);

    // Main irregular juice / ink splash body
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    const lobes = isInkBrush ? 16 : 22;
    for (let i = 0; i <= lobes; i++) {
      const a = (i / lobes) * Math.PI * 2;
      const r = (isInkBrush ? 48 : 42) + rand() * 30 + Math.sin(a * 3 + seed) * 10;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();

    // Organic downward gravity drip tails (makes juice look wet & glossy on the wall!)
    if (!isInkBrush) {
      for (let d = 0; d < 3; d++) {
        const dx = cx + (d - 1) * 24 + (rand() - 0.5) * 14;
        const dripLen = 46 + rand() * 54;
        const w = 4.5 + rand() * 4.5;
        ctx.beginPath();
        ctx.moveTo(dx - w * 0.7, cy + 20);
        ctx.quadraticCurveTo(dx - w * 0.35, cy + 20 + dripLen * 0.6, dx - w * 0.45, cy + 20 + dripLen);
        ctx.arc(dx, cy + 20 + dripLen, w * 0.65, Math.PI, 0, true);
        ctx.quadraticCurveTo(dx + w * 0.35, cy + 20 + dripLen * 0.6, dx + w * 0.7, cy + 20);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Radial streak drops & fine mist dots
    const streaks = isInkBrush ? 18 : 26;
    for (let i = 0; i < streaks; i++) {
      const a = rand() * Math.PI * 2;
      const dist = 42 + rand() * 72;
      const dropR = 2.4 + rand() * (isInkBrush ? 10 : 7.5);
      const dx = cx + Math.cos(a) * dist;
      const dy = cy + Math.sin(a) * dist;

      ctx.beginPath();
      ctx.ellipse(dx, dy, dropR * 1.5, dropR * 0.75, a, 0, Math.PI * 2);
      ctx.fill();

      if (rand() > 0.48) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.2, dropR * 0.42);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 28, cy + Math.sin(a) * 28);
        ctx.lineTo(dx, dy);
        ctx.stroke();
      }
    }

    // Glossy specular wet crescent highlight on upper-left of splash
    if (!isInkBrush) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.beginPath();
      ctx.ellipse(cx - 14, cy - 14, 15, 7, -0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = this.trackTex(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildDecalPool(): void {
    const geo = this.trackGeo(new THREE.PlaneGeometry(1, 1));
    for (let i = 0; i < 36; i++) {
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          map: this.decalTextures[i % this.decalTextures.length],
          transparent: true,
          opacity: 0,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        }),
      );
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.renderOrder = 2;
      this.scene.add(mesh);
      this.decalPool.push({
        mesh,
        material: mat,
        active: false,
        age: 0,
        maxAge: 6.0,
        baseOpacity: 0.68,
        dripSpeed: 0.06,
        baseScaleY: 1,
      });
    }
  }

  private buildSlashFlashPool(): void {
    const geo = this.trackGeo(new THREE.PlaneGeometry(1, 1));
    for (let i = 0; i < 12; i++) {
      const mat = this.trackMat(
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          uniforms: {
            uColor: { value: new THREE.Color('#ffffff') },
            uProgress: { value: 0 },
          },
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform vec3 uColor;
            uniform float uProgress;
            varying vec2 vUv;
            void main() {
              vec2 p = vUv * 2.0 - 1.0;
              // Crisp diamond razor-slash profile: wide at center, needle points at ends
              float xEnv = pow(max(0.0, 1.0 - abs(p.x)), 1.35);
              float core = smoothstep(0.32 * xEnv, 0.0, abs(p.y));
              float halo = smoothstep(0.95 * xEnv, 0.0, abs(p.y));
              float fade = 1.0 - smoothstep(0.15, 1.0, uProgress);
              vec3 col = mix(uColor * 1.4, vec3(1.6, 1.6, 1.6), core);
              float alpha = (halo * 0.55 + core * 0.95) * fade;
              if (alpha < 0.01) discard;
              gl_FragColor = vec4(col, alpha);
            }
          `,
        }),
      );
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.renderOrder = 25;
      this.scene.add(mesh);
      this.slashFlashPool.push({
        mesh,
        material: mat,
        active: false,
        age: 0,
        duration: 0.145,
        baseLen: 3.0,
      });
    }
  }

  private buildBombBeams(): BombBeamEffect {
    const group = new THREE.Group();
    group.visible = false;
    group.renderOrder = 28;
    const materials: THREE.MeshBasicMaterial[] = [];

    const rayGeo = this.trackGeo(new THREE.ConeGeometry(0.18, 2.8, 4));
    rayGeo.translate(0, 1.4, 0);

    for (let i = 0; i < 10; i++) {
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xffffff : 0xffe49e,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      materials.push(mat);
      const ray = new THREE.Mesh(rayGeo, mat);
      ray.rotation.z = (i / 10) * Math.PI * 2 + (i % 3) * 0.14;
      ray.scale.set(0.7 + (i % 3) * 0.35, 1.0 + (i % 2) * 0.45, 0.5);
      group.add(ray);
    }

    const coreMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    materials.push(coreMat);
    const core = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.45, 16, 12)), coreMat);
    group.add(core);

    this.scene.add(group);
    return {
      group,
      materials,
      active: false,
      age: 0,
      duration: 0.65,
    };
  }

  public dispose(): void {
    this.scene.environment = null;
    this.envTexture.dispose();
    if (this.bloomPass) this.bloomPass.dispose();
    if (this.composer) this.composer.dispose();
    this.interiorProps.dispose();
    for (const tex of this.ownedTextures) tex.dispose();
    for (const geo of this.ownedGeometries) geo.dispose();
    for (const mat of this.ownedMaterials) mat.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
