import * as THREE from 'three';
import { DojoThemeId } from '../core/types';

interface ParticleState {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  size: number;
  gravity: number;
  rotSpeed: number;
  rot: number;
  color: THREE.Color;
}

interface MistPuff {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  maxAge: number;
  baseScale: number;
  vx: number;
  vy: number;
}

interface AmbientMote {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  phase: number;
  scale: number;
}

const MAX_DROPLETS = 280;
const MAX_SPARKS = 240;
const MAX_MIST = 24;
const MAX_AMBIENT = 64;

const _dummyPos = new THREE.Vector3();
const _dummyScale = new THREE.Vector3();
const _dummyQuat = new THREE.Quaternion();
const _dummyEuler = new THREE.Euler();
const _dummyMat = new THREE.Matrix4();
const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
const _tmpColor = new THREE.Color();

export class JuiceParticleSystem {
  private readonly dropletsMesh: THREE.InstancedMesh;
  private readonly sparksMesh: THREE.InstancedMesh;
  private readonly ambientMesh: THREE.InstancedMesh;

  private readonly dropletGeo: THREE.BufferGeometry;
  private readonly dropletMat: THREE.MeshPhysicalMaterial;
  private readonly sparkGeo: THREE.BufferGeometry;
  private readonly sparkMat: THREE.MeshBasicMaterial;
  private readonly ambientGeo: THREE.BufferGeometry;
  private readonly ambientMat: THREE.MeshBasicMaterial;
  private readonly petalTex: THREE.CanvasTexture;
  private readonly emberTex: THREE.CanvasTexture;

  private readonly mistGeo: THREE.BufferGeometry;
  private readonly mistTex: THREE.CanvasTexture;
  private readonly mists: MistPuff[] = [];
  private mistCursor = 0;

  private readonly droplets: ParticleState[] = [];
  private readonly sparks: ParticleState[] = [];
  private readonly ambient: AmbientMote[] = [];

  private dropletCursor = 0;
  private sparkCursor = 0;
  private theme: DojoThemeId = 'hinoki';
  private elapsed = 0;

  constructor(private readonly scene: THREE.Scene) {
    // 1. Glossy 3D Juice Droplets (InstancedMesh)
    this.dropletGeo = new THREE.IcosahedronGeometry(0.092, 1);
    this.dropletMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.12,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    this.dropletsMesh = new THREE.InstancedMesh(
      this.dropletGeo,
      this.dropletMat,
      MAX_DROPLETS,
    );
    this.dropletsMesh.frustumCulled = false;
    this.dropletsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < MAX_DROPLETS; i++) {
      this.droplets.push(this.createEmptyParticle());
      this.dropletsMesh.setMatrixAt(i, _zeroMat);
      this.dropletsMesh.setColorAt(i, _tmpColor.setHex(0xffffff));
    }
    this.dropletsMesh.instanceMatrix.needsUpdate = true;
    if (this.dropletsMesh.instanceColor) this.dropletsMesh.instanceColor.needsUpdate = true;

    // 2. Seeds, Sparks, Fuse Embers & Blade Glints (InstancedMesh)
    this.sparkGeo = new THREE.OctahedronGeometry(0.068, 0);
    this.sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
    });
    this.sparksMesh = new THREE.InstancedMesh(this.sparkGeo, this.sparkMat, MAX_SPARKS);
    this.sparksMesh.frustumCulled = false;
    this.sparksMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < MAX_SPARKS; i++) {
      this.sparks.push(this.createEmptyParticle());
      this.sparksMesh.setMatrixAt(i, _zeroMat);
      this.sparksMesh.setColorAt(i, _tmpColor.setHex(0xffee88));
    }
    this.sparksMesh.instanceMatrix.needsUpdate = true;
    if (this.sparksMesh.instanceColor) this.sparksMesh.instanceColor.needsUpdate = true;

    // 3. Soft Juice Mist Puff Pool (expands rapidly at slice impact for luscious fruit spray!)
    this.mistGeo = new THREE.PlaneGeometry(1, 1);
    this.mistTex = this.createMistTexture();
    for (let i = 0; i < MAX_MIST; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        map: this.mistTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.mistGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 18;
      this.scene.add(mesh);
      this.mists.push({
        mesh,
        mat,
        active: false,
        age: 0,
        maxAge: 0.28,
        baseScale: 1,
        vx: 0,
        vy: 0,
      });
    }

    // 4. Ambient Dojo Atmosphere (Organic alpha-masked Sakura petals, glowing Kyoto embers, Cyber orbs, Ink petals)
    this.petalTex = this.createPetalTexture();
    this.emberTex = this.createEmberTexture();
    this.ambientGeo = new THREE.PlaneGeometry(0.24, 0.24);
    this.ambientMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: this.petalTex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.ambientMesh = new THREE.InstancedMesh(this.ambientGeo, this.ambientMat, MAX_AMBIENT);
    this.ambientMesh.frustumCulled = false;
    this.ambientMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < MAX_AMBIENT; i++) {
      this.ambient.push({
        x: (Math.random() - 0.5) * 16,
        y: (Math.random() - 0.5) * 10,
        z: -3.4 + Math.random() * 4.2,
        vx: -0.32 - Math.random() * 0.4,
        vy: -0.4 - Math.random() * 0.48,
        phase: Math.random() * Math.PI * 2,
        scale: 0.55 + Math.random() * 0.65,
      });
    }

    this.scene.add(this.dropletsMesh, this.sparksMesh, this.ambientMesh);
    this.setTheme('hinoki');
  }

  private createPetalTexture(): THREE.CanvasTexture {
    const size = 96;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, size, size);

    // Sculpted curved cherry-blossom petal with soft apex notch
    const g = ctx.createRadialGradient(size * 0.48, size * 0.46, 4, size * 0.5, size * 0.5, size * 0.46);
    g.addColorStop(0, 'rgba(255,255,255,0.98)');
    g.addColorStop(0.75, 'rgba(255,240,245,0.92)');
    g.addColorStop(1, 'rgba(255,220,232,0.55)');
    ctx.fillStyle = g;

    ctx.beginPath();
    ctx.moveTo(size * 0.5, size * 0.88);
    ctx.bezierCurveTo(size * 0.14, size * 0.68, size * 0.12, size * 0.24, size * 0.39, size * 0.14);
    ctx.quadraticCurveTo(size * 0.5, size * 0.24, size * 0.61, size * 0.14);
    ctx.bezierCurveTo(size * 0.88, size * 0.24, size * 0.86, size * 0.68, size * 0.5, size * 0.88);
    ctx.closePath();
    ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createEmberTexture(): THREE.CanvasTexture {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size * 0.46);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.32, 'rgba(255,255,255,0.75)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createMistTexture(): THREE.CanvasTexture {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size * 0.48);
    g.addColorStop(0, 'rgba(255,255,255,0.88)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.42)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createEmptyParticle(): ParticleState {
    return {
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      age: 0,
      maxAge: 1,
      size: 1,
      gravity: -15,
      rotSpeed: 4,
      rot: 0,
      color: new THREE.Color(0xffffff),
    };
  }

  public setTheme(theme: DojoThemeId): void {
    this.theme = theme;
    const glowMode = theme === 'kyoto' || theme === 'cyber';
    this.ambientMat.map = glowMode ? this.emberTex : this.petalTex;
    this.ambientMat.blending = glowMode ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.ambientMat.opacity = glowMode ? 0.78 : theme === 'ink' ? 0.55 : 0.82;
    this.ambientMat.needsUpdate = true;

    for (let i = 0; i < MAX_AMBIENT; i++) {
      if (theme === 'hinoki') {
        _tmpColor.setHex(i % 3 === 0 ? 0xffbfd0 : i % 3 === 1 ? 0xffdce6 : 0xfff0f4);
      } else if (theme === 'kyoto') {
        _tmpColor.setHex(i % 2 === 0 ? 0xff8a3d : 0xffd166);
      } else if (theme === 'cyber') {
        _tmpColor.setHex(i % 2 === 0 ? 0x22d3ee : 0xe879f9);
      } else {
        _tmpColor.setHex(i % 5 === 0 ? 0xb81d18 : 0x3b3630);
      }
      this.ambientMesh.setColorAt(i, _tmpColor);
    }
    if (this.ambientMesh.instanceColor) {
      this.ambientMesh.instanceColor.needsUpdate = true;
    }
  }

  public spawnJuiceMist(
    x: number,
    y: number,
    z: number,
    juiceHex: string,
    swipeAngle: number,
    scale = 1,
  ): void {
    for (let k = 0; k < 2; k++) {
      const m = this.mists[this.mistCursor];
      this.mistCursor = (this.mistCursor + 1) % MAX_MIST;

      const dir = swipeAngle + (k === 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.6;
      m.mesh.position.set(x + Math.cos(dir) * 0.14, y + Math.sin(dir) * 0.14, z + 0.15);
      m.mesh.rotation.z = Math.random() * Math.PI * 2;
      m.baseScale = (1.35 + Math.random() * 0.55) * scale;
      m.mesh.scale.setScalar(m.baseScale * 0.35);
      m.mat.color.set(juiceHex);
      if (this.theme === 'ink') {
        m.mat.color.multiplyScalar(0.84);
      }
      m.mat.opacity = 0.58;
      m.vx = Math.cos(dir) * 1.4;
      m.vy = Math.sin(dir) * 1.4;
      m.age = 0;
      m.maxAge = 0.28 + Math.random() * 0.08;
      m.active = true;
      m.mesh.visible = true;
    }
  }

  public spawnJuiceBurst(
    x: number,
    y: number,
    z: number,
    juiceHex: string,
    seedHex: string,
    swipeAngle: number,
    count = 26,
  ): void {
    const tx = Math.cos(swipeAngle);
    const ty = Math.sin(swipeAngle);

    // Spawn soft juicy mist spray right at the cut center
    this.spawnJuiceMist(x, y, z, juiceHex, swipeAngle, count > 30 ? 1.25 : 0.95);

    // Glossy 3D droplets shooting along and outward from the blade cut
    for (let i = 0; i < count; i++) {
      const idx = this.dropletCursor;
      const p = this.droplets[idx];
      this.dropletCursor = (this.dropletCursor + 1) % MAX_DROPLETS;

      const spread = (Math.random() - 0.5) * Math.PI * 1.45;
      const dirA = swipeAngle + spread;
      const speed = 3.2 + Math.random() * 7.8;

      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.25;
      p.y = y + (Math.random() - 0.5) * 0.25;
      p.z = z + (Math.random() - 0.5) * 0.2;
      p.vx = Math.cos(dirA) * speed + tx * 2.2;
      p.vy = Math.sin(dirA) * speed + ty * 1.8 + 1.4;
      p.vz = (Math.random() - 0.5) * 4.2;
      p.age = 0;
      p.maxAge = 0.55 + Math.random() * 0.5;
      p.size = 0.6 + Math.random() * 1.25;
      p.gravity = -16.5;
      p.rot = Math.random() * Math.PI * 2;
      p.rotSpeed = (Math.random() - 0.5) * 10;
      p.color.set(juiceHex);
      if (this.theme === 'ink') {
        p.color.multiplyScalar(0.82);
      }
      this.dropletsMesh.setColorAt(idx, p.color);
    }

    // Crisp seeds / pulp chips
    const seedCount = Math.max(4, Math.floor(count * 0.28));
    for (let i = 0; i < seedCount; i++) {
      const idx = this.sparkCursor;
      const s = this.sparks[idx];
      this.sparkCursor = (this.sparkCursor + 1) % MAX_SPARKS;

      const a = Math.random() * Math.PI * 2;
      const speed = 2.8 + Math.random() * 6.0;
      s.active = true;
      s.x = x;
      s.y = y;
      s.z = z + 0.1;
      s.vx = Math.cos(a) * speed;
      s.vy = Math.sin(a) * speed + 2.0;
      s.vz = (Math.random() - 0.5) * 3.0;
      s.age = 0;
      s.maxAge = 0.45 + Math.random() * 0.35;
      s.size = 0.55 + Math.random() * 0.55;
      s.gravity = -15.0;
      s.rot = Math.random() * 6;
      s.rotSpeed = (Math.random() - 0.5) * 14;
      s.color.set(seedHex);
      this.sparksMesh.setColorAt(idx, s.color);
    }

    if (this.dropletsMesh.instanceColor) this.dropletsMesh.instanceColor.needsUpdate = true;
    if (this.sparksMesh.instanceColor) this.sparksMesh.instanceColor.needsUpdate = true;
  }

  public spawnSpark(
    x: number,
    y: number,
    z: number,
    colorHex: string,
    count = 3,
    speedScale = 1,
  ): void {
    for (let i = 0; i < count; i++) {
      const idx = this.sparkCursor;
      const s = this.sparks[idx];
      this.sparkCursor = (this.sparkCursor + 1) % MAX_SPARKS;

      const a = Math.random() * Math.PI * 2;
      const speed = (1.6 + Math.random() * 4.4) * speedScale;
      s.active = true;
      s.x = x + (Math.random() - 0.5) * 0.1;
      s.y = y + (Math.random() - 0.5) * 0.1;
      s.z = z;
      s.vx = Math.cos(a) * speed;
      s.vy = Math.sin(a) * speed + 1.2 * speedScale;
      s.vz = (Math.random() - 0.5) * 2.2 * speedScale;
      s.age = 0;
      s.maxAge = 0.24 + Math.random() * 0.28;
      s.size = 0.5 + Math.random() * 0.75;
      s.gravity = -6.0;
      s.rot = Math.random() * 6;
      s.rotSpeed = (Math.random() - 0.5) * 16;
      s.color.set(colorHex);
      this.sparksMesh.setColorAt(idx, s.color);
    }
    if (this.sparksMesh.instanceColor) this.sparksMesh.instanceColor.needsUpdate = true;
  }

  public update(realDt: number, simDt: number): void {
    this.elapsed += realDt;
    const stepDt = Math.max(simDt, realDt * 0.25);

    // Update juice mist puffs
    for (const m of this.mists) {
      if (!m.active) continue;
      m.age += realDt;
      const p = m.age / m.maxAge;
      if (p >= 1) {
        m.active = false;
        m.mesh.visible = false;
      } else {
        m.mesh.position.x += m.vx * realDt;
        m.mesh.position.y += m.vy * realDt;
        const sc = m.baseScale * (0.4 + Math.pow(p, 0.55) * 1.15);
        m.mesh.scale.setScalar(sc);
        m.mat.opacity = 0.58 * (1 - p) * (1 - p);
      }
    }

    // Update droplets
    for (let i = 0; i < MAX_DROPLETS; i++) {
      const p = this.droplets[i];
      if (!p.active) continue;
      p.age += stepDt;
      if (p.age >= p.maxAge) {
        p.active = false;
        this.dropletsMesh.setMatrixAt(i, _zeroMat);
        continue;
      }
      p.vy += p.gravity * stepDt;
      p.x += p.vx * stepDt;
      p.y += p.vy * stepDt;
      p.z += p.vz * stepDt;

      const lifeFrac = 1 - p.age / p.maxAge;
      const s = p.size * Math.max(0.05, lifeFrac);
      const speed = Math.hypot(p.vx, p.vy);
      const stretch = Math.min(2.1, 1 + speed * 0.08);
      const angle = Math.atan2(p.vy, p.vx);

      _dummyPos.set(p.x, p.y, p.z);
      _dummyEuler.set(0, 0, angle);
      _dummyQuat.setFromEuler(_dummyEuler);
      _dummyScale.set(s * stretch, s * 0.85, s * 0.85);
      _dummyMat.compose(_dummyPos, _dummyQuat, _dummyScale);
      this.dropletsMesh.setMatrixAt(i, _dummyMat);
    }
    this.dropletsMesh.instanceMatrix.needsUpdate = true;

    // Update sparks & seeds
    for (let i = 0; i < MAX_SPARKS; i++) {
      const s = this.sparks[i];
      if (!s.active) continue;
      s.age += realDt;
      if (s.age >= s.maxAge) {
        s.active = false;
        this.sparksMesh.setMatrixAt(i, _zeroMat);
        continue;
      }
      s.vy += s.gravity * realDt;
      s.x += s.vx * realDt;
      s.y += s.vy * realDt;
      s.z += s.vz * realDt;
      s.rot += s.rotSpeed * realDt;

      const scale = s.size * (1 - s.age / s.maxAge);
      _dummyPos.set(s.x, s.y, s.z);
      _dummyEuler.set(s.rot, s.rot * 0.7, 0);
      _dummyQuat.setFromEuler(_dummyEuler);
      _dummyScale.setScalar(Math.max(0.01, scale));
      _dummyMat.compose(_dummyPos, _dummyQuat, _dummyScale);
      this.sparksMesh.setMatrixAt(i, _dummyMat);
    }
    this.sparksMesh.instanceMatrix.needsUpdate = true;

    // Update ambient atmosphere particles
    const riseMode = this.theme === 'kyoto' || this.theme === 'cyber';
    for (let i = 0; i < MAX_AMBIENT; i++) {
      const m = this.ambient[i];
      const sway = Math.sin(this.elapsed * 1.4 + m.phase) * 0.45;
      m.x += (m.vx + sway) * realDt;
      m.y += (riseMode ? Math.abs(m.vy) * 0.7 : m.vy) * realDt;

      if (m.y < -5.8) {
        m.y = 5.8;
        m.x = (Math.random() - 0.5) * 16;
      } else if (m.y > 5.8) {
        m.y = -5.8;
        m.x = (Math.random() - 0.5) * 16;
      }
      if (m.x < -9) m.x = 9;
      if (m.x > 9) m.x = -9;

      _dummyPos.set(m.x, m.y, m.z);
      _dummyEuler.set(
        this.elapsed * 1.2 + m.phase,
        this.elapsed * 0.9 + m.phase,
        Math.sin(this.elapsed + m.phase),
      );
      _dummyQuat.setFromEuler(_dummyEuler);
      const sc = this.theme === 'cyber' ? m.scale * 0.65 : m.scale;
      _dummyScale.set(sc, sc, sc);
      _dummyMat.compose(_dummyPos, _dummyQuat, _dummyScale);
      this.ambientMesh.setMatrixAt(i, _dummyMat);
    }
    this.ambientMesh.instanceMatrix.needsUpdate = true;
  }

  public clearBurstParticles(): void {
    for (let i = 0; i < MAX_DROPLETS; i++) {
      this.droplets[i].active = false;
      this.dropletsMesh.setMatrixAt(i, _zeroMat);
    }
    for (let i = 0; i < MAX_SPARKS; i++) {
      this.sparks[i].active = false;
      this.sparksMesh.setMatrixAt(i, _zeroMat);
    }
    for (const m of this.mists) {
      m.active = false;
      m.mesh.visible = false;
    }
    this.dropletsMesh.instanceMatrix.needsUpdate = true;
    this.sparksMesh.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.scene.remove(this.dropletsMesh, this.sparksMesh, this.ambientMesh);
    for (const m of this.mists) {
      this.scene.remove(m.mesh);
      m.mat.dispose();
    }
    this.mistGeo.dispose();
    this.mistTex.dispose();
    this.dropletGeo.dispose();
    this.dropletMat.dispose();
    this.sparkGeo.dispose();
    this.sparkMat.dispose();
    this.ambientGeo.dispose();
    this.ambientMat.dispose();
    this.petalTex.dispose();
    this.emberTex.dispose();
  }
}
