# DOJO FRUIT BLADE 3D — System Architecture

## 1. Architectural Philosophy: Strict Simulation–UI Decoupling

**DOJO FRUIT BLADE 3D** separates its high-frequency 120Hz 3D physics and WebGL rendering pipeline completely from React's declarative UI layer:

- **Simulation & Physics (`src/core/`)**: Pure TypeScript modules with zero DOM or Three.js dependencies. All ballistic trajectories, swipe segment-to-sphere intersection tests, wave scheduling, combo/blitz chains, slow-motion timing, and arcade power-up timers are deterministic and independently unit-tested with `node:test`.
- **Three.js 3D Renderer (`src/renderers/`)**: Manages a single, stably mounted `WebGLRenderer` inside an isolated React ref container. Uses `THREE.InstancedMesh` for droplets/sparks/ambient petals, pre-assembled two-hemisphere 3D fruit groups with procedural `CanvasTexture` rinds and cross-sections, Catmull-Rom dynamic ribbon blade trails, and a fading wall-decal splatter pool on the Dojo backdrop.
- **Procedural Audio Engine (`src/audio/`)**: Zero-asset Web Audio API synthesizer generating velocity-mapped blade whooshes, juicy wet-slice transients, wood/bamboo combo chimes, slow-motion time-dilation filter sweeps, bomb fuse crackles, and explosion impacts.
- **React Game Shell & Armory (`src/ui/`)**: Renders semantic, pointer-pass-through (`pointer-events: none` container, `pointer-events: auto` controls) overlays for the Title Screen, Blade & Dojo Armory, live minimal HUD (throttled integer updates), Pause modal, and Game Over mastery summary.

## 2. Directory Structure

```text
src/
├── core/
│   ├── types.ts                # Shared domain types, fruit specs, modes, themes, blades
│   ├── fruitPhysics.ts         # 3D parabolic kinematics, spin, swipe segment-sphere raycast, true-angle split vectors
│   ├── waveDirector.ts         # Pacing director: cross-throws, combo clusters, Golden Pomegranate frenzy, warning bombs, Arcade bananas
│   ├── comboEngine.ts          # Blitz chains (3–6+ fruits per swipe), critical hits, slow-motion & Arcade buff timers
│   ├── storage.ts              # localStorage persistence for high scores, unlocks, selected Dojo & Blade HSL customization
│   └── core.test.ts            # Deterministic unit tests for physics, slicing math, waves, and combos
├── renderers/
│   ├── dojoScene.ts            # Three.js PBR Scene, RoomEnvironment, 4 Dojo themes, wall splatter Decal Layer, software-WebGL pacing
│   ├── fruitFactory.ts         # Procedural 3D composite fruits (2 joined hemispheres + stem/leaf + CanvasTexture rind & flesh) & Bombs & Bananas
│   ├── bladeTrail.ts           # Multi-touch Catmull-Rom 3D Dynamic Ribbon Mesh + edge glow + sparkle emitter
│   ├── juiceParticles.ts       # InstancedMesh glossy 3D droplets, fruit seeds, fuse sparks, ambient petals/embers/ink
│   └── gameEngine.ts           # Orchestrates physics + renderers + coalesced Pointer Events + haptics + full dispose() lifecycle
├── audio/
│   └── bladeFoley.ts           # Web Audio API procedural foley: swipe whoosh, slice squish, combo bells, bomb fuse/blast, pomegranate heartbeat
└── ui/
    ├── TitleOverlay.tsx        # Custom SVG calligraphy/katana crest, mode tabs, Start CTA, Armory launcher
    ├── ArmoryModal.tsx         # 4 Dojo Themes, 4 Special Blades, full-spectrum HSL color picker, unlock progress, PWA install
    ├── GameHud.tsx             # Minimal world-matched HUD: score, combo popups, Classic lives / Zen & Arcade timers, Arcade buff bars, utility buttons
    ├── PauseModal.tsx          # Freeze-frame pause menu (Resume, Restart, Dojo Lobby)
    ├── GameOverModal.tsx       # Artful summary scroll with mastery metrics, new-record banner, unlock notifications
    └── PWAInstallButton.tsx    # Native beforeinstallprompt + iOS Safari guided install + offline indicator
```

## 3. Core Technical Mechanisms

### 3.1 True-Angle 3D Fruit Splitting
Every sliceable fruit is built as a composite `THREE.Group` containing:
- **Half A & Half B**: Two matching hemispheres (`SphereGeometry` / `LatheGeometry` profiles) with procedural high-resolution `CanvasTexture` outer skin and inner flesh caps (watermelon stripes + black seeds, citrus segments, emerald kiwi core, dragon fruit magenta scales + speckled white pulp, hairy coconut + white meat, strawberry achenes, radiant Golden Pomegranate rubies).
- **Accent Geometry**: Stems, crowns, leaves, or calyx accents anchored cleanly to one half.
- **Instant Alignment on Cut**: When a swipe segment `(p0 -> p1)` intersects a fruit's bounding sphere in the play plane (`z ≈ 0`), `computeSplitOrientation(swipeAngle)` computes the exact cut-plane angle $\theta = \text{atan2}(\Delta y, \Delta x)$. The fruit immediately aligns its equatorial seam with $\theta$, releases both halves into independent rigid-body physics, and imparts opposite centrifugal impulses perpendicular to the blade vector plus realistic tumble torque.

### 3.2 Multi-Touch 120fps Coalesced Input & Catmull-Rom Blade Ribbon
- Uses `PointerEvent` keyed by `pointerId` so 2–3 fingers can slice simultaneously on touchscreens.
- Extracts `event.getCoalescedEvents?.()` to capture sub-frame touch positions at 120Hz–240Hz without latency.
- Each active pointer feeds a ring buffer of timestamped 3D points (`bladeTrail.ts`), smoothed via `CatmullRomCurve3` into a zero-allocation dynamic triangle-strip `BufferGeometry` ribbon with tapered width, glowing core, and theme/HSL-driven chromatic trails.

### 3.3 Wall Juice Splatters (Decal Layer) & Instanced Particles
- **Decal Layer (`dojoScene.ts`)**: A pooled array of layered procedural splatter meshes mounted just in front of the Dojo back wall (`polygonOffset` enabled to eliminate Z-fighting). Each slice stamps a fruit-colored splatter (or calligraphic ink blot in *Ink Wash* mode) that holds vibrantly and fades naturally over 6 seconds.
- **Instanced Particles (`juiceParticles.ts`)**: Three pooled `THREE.InstancedMesh` pools (glossy juice spheres, fruit seeds/chips, bright sparks/petals) updated in-place with pre-allocated scratch `Matrix4`/`Vector3`/`Quaternion`/`Color` instances—zero garbage collection inside the render loop.

### 3.4 Software-WebGL & Memory Safety
- Detects software WebGL (`SwiftShader`, `llvmpipe`, `WARP`) from `UNMASKED_RENDERER_WEBGL` to adjust only rendering cost (pixel ratio `1`, shadow map off, `afterDraw()` fence pacing) while keeping all scene objects, materials, `RoomEnvironment`, and gameplay identical.
- Every `BufferGeometry`, `Material`, `Texture`, `InstancedMesh`, and `WebGLRenderer` resource is tracked and released cleanly inside `GameEngine.dispose()` on React unmount.
