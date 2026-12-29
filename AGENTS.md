# AGENTS.md — Engineering Guidelines for DOJO FRUIT BLADE 3D

## 1. Golden Rules
1. **Strict Layer Isolation**:
   - `src/core/*` must remain 100% pure TypeScript with **zero** imports from `three`, `react`, or browser DOM APIs (`window`, `document`). This ensures deterministic unit testing via `npx tsx --test`.
   - `src/renderers/*` owns all Three.js objects, WebGL lifecycles, and animation loops. Never call React `setState` at 60Hz/120Hz inside the animation loop; push throttled discrete HUD snapshots only when values change.
   - `src/ui/*` renders overlays over the isolated `<div ref={canvasMountRef} />` with `pointer-events: none` on full-screen wrappers and `pointer-events: auto` strictly on interactive controls. Never use CSS `backdrop-filter` / `backdrop-blur` over the live WebGL canvas.

2. **Zero-Allocation Render Loop**:
   - Pre-allocate scratch `THREE.Vector3`, `THREE.Quaternion`, `THREE.Euler`, `THREE.Matrix4`, and `THREE.Color` instances at module/class scope.
   - Use pooled `THREE.InstancedMesh` for droplets, seeds, sparks, and ambient particles. Never create or destroy particle meshes per frame.

3. **Three.js Resource Disposal (`dispose()`)**:
   - Every shared `BufferGeometry`, `CanvasTexture`, `DataTexture`, `Material`, `PMREMGenerator` texture, and `WebGLRenderer` must be explicitly disposed when unmounting the engine.
   - Dynamically spawned fruit instances reuse cached geometries and materials from `FruitFactory` rather than allocating new textures per throw.

4. **Procedural Zero-404 Assets**:
   - All fruit rinds, cross-sections, wood grain, shoji screens, ink-wash paper, cyber grids, splatter decals, and sound effects are generated procedurally in code (`CanvasTexture` + Web Audio API). Never reference missing external URLs.

5. **Input & State Machine Discipline**:
   - Mirror game state to `document.body.dataset.state` (`'title' | 'playing' | 'paused' | 'gameover'`).
   - Support `?autostart=1`, `Enter`/`Space` to start from title, `Escape`/`P` to pause/resume, `M` to mute, and `R` to restart.
   - Support multi-touch `PointerEvent` slicing with `getCoalescedEvents()` and `touch-action: none`.
   - Guard `navigator.vibrate` behind feature detection so desktop and iOS Safari never throw.

6. **Verification Workflow**:
   - Run `npx --yes tsx --test src/core/core.test.ts` after any core physics, wave, or combo change.
   - Run `npm run lint` (`tsc --noEmit`) and `npm run build` before finishing.
