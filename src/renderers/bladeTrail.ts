import * as THREE from 'three';
import { BLADE_STYLES, BladeHsl, BladeStyleId } from '../core/types';

interface TrailSample {
  x: number;
  y: number;
  z: number;
  time: number;
}

interface RibbonSlot {
  pointerId: number | null;
  samples: TrailSample[];
  mesh: THREE.Mesh;
  geo: THREE.BufferGeometry;
  positions: Float32Array;
  curvePts: THREE.Vector3[];
}

const MAX_RIBBONS = 6; // Supports up to 6 simultaneous multi-touch blades
const CURVE_SUBDIVISIONS = 42;
const TRAIL_LIFETIME_SEC = 0.21;
const MAX_RAW_SAMPLES = 26;

const _ptA = new THREE.Vector3();
const _ptB = new THREE.Vector3();

const BLADE_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BLADE_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform vec3 uColorMain;
  uniform vec3 uColorCore;
  uniform float uStyleMode; // 0 = steel, 1 = dragon, 2 = plasma, 3 = inkbrush

  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * vnoise(p);
      p = p * 2.04 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float u = vUv.x; // 0 = tail, 1 = needle tip
    float v = vUv.y; // 0..1 across width
    float dist = abs(v - 0.5) * 2.0; // 0 at center spine, 1 at edge

    float tailFade = pow(smoothstep(0.0, 0.32, u), 1.05);
    float tipFade = smoothstep(1.0, 0.93, u);
    float env = tailFade * tipFade;

    if (uStyleMode < 0.5) {
      // 0: RAZOR STEEL KATANA — incandescent white metallic spine + cool chrome edge
      float core = smoothstep(0.32, 0.0, dist);
      float sheen = 0.85 + 0.25 * sin(u * 22.0 - uTime * 28.0);
      float aura = smoothstep(1.0, 0.12, dist);
      vec3 col = mix(uColorMain * 1.15, uColorCore * 1.55 * sheen, pow(core, 0.85));
      float alpha = (aura * 0.52 + core * 0.98) * env;
      if (alpha < 0.01) discard;
      gl_FragColor = vec4(col, alpha);
    } else if (uStyleMode < 1.5) {
      // 1: DRAGON FIRE — scrolling FBM flame tongues, hot gold core to crimson outer licks
      float n = fbm(vec2(u * 6.5 - uTime * 8.5, v * 4.5));
      float n2 = vnoise(vec2(u * 14.0 - uTime * 14.0, v * 9.0));
      float flameDist = dist - (n - 0.45) * 0.58 - (n2 - 0.5) * 0.18;
      float outerMask = smoothstep(0.95, 0.24, flameDist);
      float midMask = smoothstep(0.62, 0.08, flameDist);
      float hotCore = smoothstep(0.28, 0.0, dist) * (0.78 + 0.22 * n2);

      vec3 emberEdge = uColorMain * vec3(1.15, 0.45, 0.18);
      vec3 midFlame = mix(emberEdge, uColorMain * 1.45, midMask);
      vec3 col = mix(midFlame, vec3(1.65, 1.48, 1.15), hotCore);
      float alpha = (outerMask * 0.72 + hotCore * 0.95) * env;
      if (alpha < 0.01) discard;
      gl_FragColor = vec4(col, alpha);
    } else if (uStyleMode < 2.5) {
      // 2: PLASMA CYAN — high-voltage electric spine + dual jagged lightning arcs
      float jag1 = (vnoise(vec2(u * 18.0 - uTime * 26.0, 1.3)) - 0.5) * 0.58;
      float jag2 = (vnoise(vec2(u * 24.0 + uTime * 32.0, 4.7)) - 0.5) * 0.66;
      float arc1 = smoothstep(0.11, 0.0, abs((v - 0.5) - jag1 * u));
      float arc2 = smoothstep(0.085, 0.0, abs((v - 0.5) - jag2 * u));
      float spine = smoothstep(0.26, 0.0, dist);
      float glow = smoothstep(1.0, 0.08, dist);
      float flicker = 0.85 + 0.15 * sin(uTime * 64.0 + u * 30.0);

      vec3 col = mix(uColorMain * 1.35, uColorCore * 1.75, clamp(spine + arc1 * 0.9 + arc2 * 0.8, 0.0, 1.0));
      float alpha = (glow * 0.48 + spine * 0.88 + (arc1 + arc2) * 0.75) * env * flicker;
      if (alpha < 0.01) discard;
      gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
    } else {
      // 3: CALLIGRAPHY INK BRUSH — organic sumi bristles & dry-brush tail breakup
      float bristles = vnoise(vec2(u * 6.5, v * 46.0));
      float dryMask = smoothstep(0.08, 0.52, u + (bristles - 0.5) * 0.55);
      float edgeMask = smoothstep(0.98, 0.36, dist + (bristles - 0.5) * 0.38);
      float coreInk = smoothstep(0.45, 0.0, dist);
      vec3 col = mix(uColorMain, uColorCore, coreInk * 0.65);
      float alpha = edgeMask * dryMask * tipFade * (0.72 + 0.25 * coreInk);
      if (alpha < 0.02) discard;
      gl_FragColor = vec4(col, alpha);
    }
  }
`;

export class BladeTrailRenderer {
  private readonly slots: RibbonSlot[] = [];
  private readonly shaderMat: THREE.ShaderMaterial;
  private style: BladeStyleId = 'steel';
  private hsl: BladeHsl = { ...BLADE_STYLES.steel.defaultHsl };
  private clockSec = 0;

  constructor(private readonly scene: THREE.Scene) {
    this.shaderMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColorMain: { value: new THREE.Color('#8ecae6') },
        uColorCore: { value: new THREE.Color('#ffffff') },
        uStyleMode: { value: 0 },
      },
      vertexShader: BLADE_VERTEX_SHADER,
      fragmentShader: BLADE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    for (let i = 0; i < MAX_RIBBONS; i++) {
      this.slots.push(this.createRibbonSlot());
    }
    this.setStyle('steel', this.hsl);
  }

  private createRibbonSlot(): RibbonSlot {
    const vertCount = (CURVE_SUBDIVISIONS + 1) * 2;
    const indices: number[] = [];
    for (let i = 0; i < CURVE_SUBDIVISIONS; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }

    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    for (let i = 0; i <= CURVE_SUBDIVISIONS; i++) {
      const u = i / CURVE_SUBDIVISIONS;
      const idx = i * 4;
      uvs[idx] = u;
      uvs[idx + 1] = 0;
      uvs[idx + 2] = u;
      uvs[idx + 3] = 1;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);

    const mesh = new THREE.Mesh(geo, this.shaderMat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 22;
    mesh.visible = false;

    this.scene.add(mesh);

    const curvePts: THREE.Vector3[] = [];
    for (let i = 0; i < MAX_RAW_SAMPLES; i++) {
      curvePts.push(new THREE.Vector3());
    }

    return {
      pointerId: null,
      samples: [],
      mesh,
      geo,
      positions,
      curvePts,
    };
  }

  public setStyle(style: BladeStyleId, hsl: BladeHsl): void {
    this.style = style;
    this.hsl = { ...hsl };

    const styleIndex =
      style === 'steel' ? 0 : style === 'dragon' ? 1 : style === 'plasma' ? 2 : 3;
    this.shaderMat.uniforms.uStyleMode.value = styleIndex;

    const isInk = style === 'inkbrush';
    this.shaderMat.blending = isInk ? THREE.NormalBlending : THREE.AdditiveBlending;
    this.shaderMat.needsUpdate = true;

    this.syncColorUniforms();
  }

  private syncColorUniforms(): void {
    const hNorm = (((this.hsl.h % 360) + 360) % 360) / 360;
    const sNorm = this.hsl.s / 100;
    const lNorm = this.hsl.l / 100;

    const mainCol = this.shaderMat.uniforms.uColorMain.value as THREE.Color;
    const coreCol = this.shaderMat.uniforms.uColorCore.value as THREE.Color;

    if (this.style === 'inkbrush') {
      mainCol.setHSL(hNorm, Math.min(1, sNorm * 0.9), Math.max(0.08, lNorm * 0.65));
      coreCol.setHSL(hNorm, Math.min(1, sNorm * 0.8), Math.max(0.04, lNorm * 0.35));
    } else {
      mainCol.setHSL(hNorm, Math.max(0.45, sNorm), Math.min(0.75, lNorm));
      coreCol.setHSL(hNorm, Math.max(0.08, sNorm * 0.28), Math.min(0.98, lNorm + 0.36));
    }
  }

  public pushPoint(pointerId: number, x: number, y: number, z = 1.65): void {
    let slot = this.slots.find((s) => s.pointerId === pointerId);
    if (!slot) {
      slot =
        this.slots.find((s) => s.pointerId === null && s.samples.length === 0) ?? this.slots[0];
      slot.pointerId = pointerId;
      slot.samples.length = 0;
    }

    const last = slot.samples[slot.samples.length - 1];
    if (last) {
      const dx = x - last.x;
      const dy = y - last.y;
      if (dx * dx + dy * dy < 0.0012) return;
    }

    slot.samples.push({ x, y, z, time: this.clockSec });
    if (slot.samples.length > MAX_RAW_SAMPLES) {
      slot.samples.shift();
    }
  }

  public endPointer(pointerId: number): void {
    const slot = this.slots.find((s) => s.pointerId === pointerId);
    if (slot) {
      slot.pointerId = null;
    }
  }

  public clearAll(): void {
    for (const slot of this.slots) {
      slot.pointerId = null;
      slot.samples.length = 0;
      slot.mesh.visible = false;
    }
  }

  public update(realDt: number): void {
    this.clockSec += realDt;
    this.shaderMat.uniforms.uTime.value = this.clockSec;
    const cfg = BLADE_STYLES[this.style];

    for (const slot of this.slots) {
      while (
        slot.samples.length > 0 &&
        this.clockSec - slot.samples[0].time > TRAIL_LIFETIME_SEC
      ) {
        slot.samples.shift();
      }

      if (slot.samples.length < 2) {
        slot.mesh.visible = false;
        continue;
      }

      const count = slot.samples.length;
      const activePts: THREE.Vector3[] = [];
      for (let i = 0; i < count; i++) {
        const s = slot.samples[i];
        const pt = slot.curvePts[i];
        pt.set(s.x, s.y, s.z);
        activePts.push(pt);
      }

      const curve = new THREE.CatmullRomCurve3(activePts, false, 'centripetal', 0.5);
      const pos = slot.positions;
      const widthBase = this.style === 'dragon' ? 0.34 : this.style === 'plasma' ? 0.31 : 0.28;

      for (let i = 0; i <= CURVE_SUBDIVISIONS; i++) {
        const u = i / CURVE_SUBDIVISIONS;
        curve.getPoint(u, _ptA);
        curve.getPoint(Math.min(1, u + 0.024), _ptB);

        let tx = _ptB.x - _ptA.x;
        let ty = _ptB.y - _ptA.y;
        const len = Math.hypot(tx, ty) || 1;
        tx /= len;
        ty /= len;

        const nx = -ty;
        const ny = tx;

        // Tapered Japanese katana ribbon profile: razor needle tip -> lush mid -> fine tail
        const profile =
          Math.pow(u, 1.15) * Math.sin(Math.min(1, (1 - u) * 5.6 + 0.16) * (Math.PI / 2));
        const halfWidth = widthBase * cfg.widthScale * Math.max(0.015, profile);

        const vIdx = i * 2;
        const p0 = vIdx * 3;
        const p1 = (vIdx + 1) * 3;

        pos[p0] = _ptA.x + nx * halfWidth;
        pos[p0 + 1] = _ptA.y + ny * halfWidth;
        pos[p0 + 2] = _ptA.z;
        pos[p1] = _ptA.x - nx * halfWidth;
        pos[p1 + 1] = _ptA.y - ny * halfWidth;
        pos[p1 + 2] = _ptA.z;
      }

      slot.geo.attributes.position.needsUpdate = true;
      slot.mesh.visible = true;
    }
  }

  public dispose(): void {
    for (const slot of this.slots) {
      this.scene.remove(slot.mesh);
      slot.geo.dispose();
    }
    this.shaderMat.dispose();
  }
}
