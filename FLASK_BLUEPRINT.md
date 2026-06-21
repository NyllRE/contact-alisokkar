# Flask 3D Scene + Shader Implementation Blueprint

> **Purpose:** Detailed architectural decisions for Phase 4 (Flask 3D), Phase 5 (Liquid Shader), and Phase 6 (Edge Shader). A cheaper model can follow this without making architectural decisions.
> **Prerequisites:** Phases 1-3 are done. Dev server runs on localhost:3001.

---

## Key Technical Decisions (already made, do not change)

1. **Raw Three.js in onMounted, NOT TresJS declarative.** TresJS is registered as a Vue plugin via `app/plugins/tresjs.client.ts` but Flask3D.vue uses raw `THREE` imports inside `onMounted` for full control over geometry and ShaderMaterial.
2. **Shaders imported as strings via Vite `?raw` query:** `import liquidVert from '~/shaders/liquid.vert?raw'`. This works out of the box with Vite/Nuxt, no extra config needed.
3. **Face texture:** `app/assets/textures/face/me-but-ai-edited.png`, 1122x1402px, aspect ratio 0.80 (portrait). Pure black background, front-facing portrait. Load via `new THREE.TextureLoader().load(url)`.
4. **Face texture URL in Nuxt:** Import as `import faceUrl from '~/assets/textures/face/me-but-ai-edited.png'` — Vite handles this, returns the resolved URL string. Then `new THREE.TextureLoader().load(faceUrl)`.
5. **Client-only:** Flask3D.vue is used as `<LazyFlask3D />` wrapped in `<ClientOnly>` in index.vue. The component itself does NOT use `<ClientOnly>` — the parent does.
6. **Canvas element:** Flask3D.vue renders a `<div ref="container">` that the Three.js renderer canvas is appended to. The div is positioned at the flask centerpoint in the canvas (replacing `.flask-placeholder`).
7. **Color system:** All CSS vars defined in `app/assets/css/main.css`. The shaders use raw vec3 values (not CSS vars) — convert the oklch values to linear RGB vec3 in the JS uniforms, or just tune by eye in GLSL.

---

## Phase 4: Flask 3D Scene

### File: `app/components/Flask3D.vue`

**Structure:**
```
<script setup lang="ts">
  - import * as THREE from 'three'
  - import faceUrl from '~/assets/textures/face/me-but-ai-edited.png'
  - import faceVert from '~/shaders/face.vert?raw'  (Phase 4 placeholder)
  - import faceFrag from '~/shaders/face.frag?raw'  (Phase 4 placeholder)
  - const container = ref<HTMLElement | null>(null)
  - Props: none for Phase 4. Later:接受 mouse/turbulence refs or use useFlaskState composable.
  - In onMounted:
    1. Create Scene
    2. Create PerspectiveCamera(35, w/h, 0.1, 100) at (0, 0.4, 4.5), lookAt(0, 0.3, 0)
    3. Create WebGLRenderer({ alpha: true, antialias: true }), set size, setPixelRatio(min(dpr, 2))
    4. Append renderer.domElement to container
    5. Lights: AmbientLight(0x223344, 0.5) + DirectionalLight(0xaaccbb, 1.0) at (-2, 3, 2) + DirectionalLight(0x4466aa, 0.4) at (2, -1, 1) for rim
    6. Create flask group (see below)
    7. Create face plane (see below)
    8. Start render loop: requestAnimationFrame(tick), each frame update uTime uniform, render
  - In onUnmounted:
    - cancelAnimationFrame
    - dispose all geometries, materials, textures
    - renderer.dispose()
    - remove renderer.domElement from container
</script>

<template>
  <div ref="container" class="flask-3d-container" />
</template>

<style scoped>
  .flask-3d-container {
    width: 280px;     /* tune by eye */
    height: 400px;
    /* No background — transparent renderer shows the page behind */
  }
</style>
```

### Erlenmeyer Flask Geometry (LatheGeometry)

Use `THREE.LatheGeometry(points, segments)`. Points are `THREE.Vector2(x=radius, y=height)`, rotated around Y axis.

Golden ratio: φ = 1.618. Proportions:
- Base radius (widest): 1.0
- Neck radius: 1.0 / φ² ≈ 0.382
- Body height (triangle taper): 2.0
- Neck height (cylinder): 0.7
- Lip height: 0.05
- Total: ~2.75

Profile points, bottom to top (x=radius, y=height):
```
(0.92, 0.00)    // base bottom — slightly inset, flat bottom
(1.00, 0.03)    // base widest point (rounded corner)
(0.98, 0.08)    // base thickness
(0.95, 0.12)    // transition into body taper
(0.82, 0.50)    // body tapering (the Erlenmeyer triangle)
(0.62, 1.00)    // body mid
(0.48, 1.50)    // upper body
(0.40, 1.90)    // neck shoulder (smooth into cylinder)
(0.382, 2.00)   // neck start (golden ratio width)
(0.382, 2.65)   // neck top
(0.42, 2.70)    // lip flare outward
(0.40, 2.73)    // lip top edge
```

LatheGeometry with 64 segments for smoothness.

### Flask Glass Material

`THREE.MeshPhysicalMaterial`:
```js
{
  color: 0x88aabb,
  metalness: 0,
  roughness: 0.15,
  transmission: 0.92,      // glass-like transparency
  thickness: 0.5,
  ior: 1.5,                // glass refraction
  transparent: true,
  opacity: 0.35,           // visible but see-through
  side: THREE.DoubleSide,
  envMapIntensity: 1.0,
  clearcoat: 0.3,
  clearcoatRoughness: 0.2,
}
```

Tune all values by eye. The flask should look like dark green-tinted glass, not perfectly clear.

**Optional (Phase 4):** Add a subtle environment map for reflections. Can use `THREE.PMREMGenerator` with a procedural scene, or skip for now and rely on lights. If the glass looks flat without envMap, add a simple gradient environment.

### Face Plane (inside flask)

`THREE.PlaneGeometry(1.6, 2.0)` — matches face texture aspect ratio (0.8).

Position: `(0, 0.3, 0)` — centered in flask body, slightly above base.

Phase 4 placeholder shader (`face.vert` + `face.frag`):
- **face.vert:** Standard vertex shader, pass `vUv` to fragment. No displacement yet.
- **face.frag:** Sample face texture, alpha-key the black background:
  ```glsl
  uniform sampler2D uFaceTexture;
  varying vec2 vUv;
  void main() {
    vec4 tex = texture2D(uFaceTexture, vUv);
    float lum = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
    float alpha = smoothstep(0.02, 0.12, lum);
    // Subtle green tint to match liquid
    vec3 tinted = tex.rgb * vec3(0.7, 1.0, 0.85);
    gl_FragColor = vec4(tinted, alpha);
  }
  ```

### index.vue Changes (Phase 4)

Replace the `.flask-placeholder` div with:
```html
<ClientOnly>
  <LazyFlask3D />
  <template #fallback>
    <div class="flask-placeholder" />
  </template>
</ClientOnly>
```

Keep the `.flask-label` and `.synthesis-status` outside the ClientOnly — they're DOM text, always visible.

The Flask3D container needs to be positioned at the flask centerpoint. The `.flask-center` div is already at `left: 50%; top: 50%` of the canvas. Flask3D's container div should sit inside `.flask-center` and be centered with `transform: translate(-50%, -50%)` or flexbox.

---

## Phase 5: Liquid Shader (hardest phase)

### File: `app/composables/useFlaskState.ts`

```ts
import { ref, computed, readonly, type Ref } from 'vue'
import { useMouseVelocity } from '~/composables/useMouseVelocity'
import { contacts } from '~/data/contacts'

export interface FlaskState {
  liquidColor: Readonly<Ref<[number, number, number]>>  // RGB 0-1
  turbulence: Readonly<Ref<number>>                       // 0-1
  faceTargetX: Readonly<Ref<number>>                      // -1 to 1
  faceTargetY: Readonly<Ref<number>>
  isIdle: Readonly<Ref<boolean>>
  nearestPersonality: Readonly<Ref<'professional' | 'social' | 'none'>>
}

export function useFlaskState(): FlaskState {
  // Base liquid color (deep teal-green), will be tuned by eye
  const liquidColor = ref<[number, number, number]>([0.15, 0.35, 0.30])
  const turbulence = ref(0)
  const faceTargetX = ref(0)
  const faceTargetY = ref(0)
  const isIdle = ref(false)
  const nearestPersonality = ref<'professional' | 'social' | 'none'>('none')

  // Connect to mouse velocity for turbulence
  const mouse = useMouseVelocity()

  // Turbulence from mouse velocity (clamped 0-1)
  // Update in a RAF loop or watch

  // Idle detection: no mouse movement for 5s
  // Check lastMoveAt in a setInterval or RAF

  // Nearest lab object: compute distance from mouse (screen space)
  // to each lab object's screen position, find nearest
  // If within threshold, set liquidColor toward indigo (professional) or rose (social)

  // Color targets:
  //   professional (indigo): [0.25, 0.30, 0.55]
  //   social (rose):         [0.55, 0.25, 0.30]
  //   idle:                  [0.12, 0.28, 0.22]
  //   base:                  [0.15, 0.35, 0.30]

  // Smoothly lerp liquidColor toward target color each frame

  return { liquidColor, turbulence, faceTargetX, faceTargetY, isIdle, nearestPersonality }
}
```

**Color values are starting points — tune by eye.** The oklch values in main.css can be converted, but it's easier to just tune RGB in the shader.

### File: `app/shaders/liquid.vert`

```glsl
uniform float uTime;
uniform vec2  uMouse;       // -1 to 1
uniform float uMouseVel;    // px/frame, smoothed
uniform float uTurbulence;  // 0-1

varying vec2 vUv;
varying float vDisplacement;
varying vec3 vNormal;

// FBM noise functions (hash, noise, fbm, simplex)
// Include standard GLSL noise implementation here

void main() {
  vUv = uv;
  vec3 pos = position;

  // Idle gentle motion (always present)
  float idle = fbm(pos.xy * 2.0 + uTime * 0.3) * 0.05;

  // Mouse-driven: face turns toward cursor
  float mouseInfluence = (uMouse.x * pos.x + uMouse.y * pos.y) * 0.1;

  // Turbulence from velocity
  float turb = fbm(pos.xy * 4.0 + uTime * 2.0) * uTurbulence * 0.15;

  // Displace along Z (normal of the plane)
  float displacement = idle + mouseInfluence + turb;
  pos.z += displacement;

  vDisplacement = displacement;
  vNormal = normal;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
```

### File: `app/shaders/liquid.frag`

```glsl
uniform float uTime;
uniform vec2  uMouse;
uniform sampler2D uFaceTexture;
uniform vec3  uLiquidColor;   // current liquid color (smoothed)
uniform vec3  uAccentColor;   // accent based on nearest link personality
uniform float uTurbulence;

varying vec2 vUv;
varying float vDisplacement;

void main() {
  // Refraction: offset UVs based on displacement (like looking through water)
  vec2 refractedUv = vUv + vec2(
    sin(vDisplacement * 10.0 + uTime) * 0.01,
    cos(vDisplacement * 10.0 + uTime) * 0.01
  );

  // Ripples radiating from mouse position
  float distToMouse = distance(vUv, uMouse * 0.5 + 0.5);
  float ripple = sin(distToMouse * 30.0 - uTime * 3.0) * 0.005 * uTurbulence;
  refractedUv += ripple;

  // Sample face texture with refracted UVs
  vec4 faceTex = texture2D(uFaceTexture, refractedUv);

  // Luminance normalization (flatten lighting falloff)
  float lum = dot(faceTex.rgb, vec3(0.299, 0.587, 0.114));
  vec3 normalized = faceTex.rgb / max(lum, 0.3) * 0.6;

  // Alpha keying: black background -> transparent
  float alpha = smoothstep(0.02, 0.15, lum);

  // Green tint: multiply with liquid color
  vec3 tinted = normalized * uLiquidColor * 2.0;

  // Accent color blend near edges (rim glow where face meets liquid)
  float edgeGlow = smoothstep(0.3, 0.5, vDisplacement + 0.4);
  tinted = mix(tinted, tinted * uAccentColor * 1.5, edgeGlow * 0.3);

  // Meander noise (Greek key pattern as subtle distortion)
  // Can be a specialized noise function, or just use FBM with specific frequency
  float meander = fbm(vUv * 8.0 + uTime * 0.2) * 0.05;
  tinted += meander * uLiquidColor * 0.3;

  gl_FragColor = vec4(tinted, alpha);
}
```

**Important:** The FBM noise functions need to be included in BOTH shaders. Create a shared GLSL chunk or just duplicate the functions. Three.js ShaderMaterial doesn't auto-include `#include` directives the same way ShaderMaterial does — use string concatenation in JS, or paste the noise functions directly into each shader file.

**Recommended approach:** Create `app/shaders/noise.glsl` with hash/noise/fbm functions, then concatenate in Flask3D.vue:
```ts
import noiseGlsl from '~/shaders/noise.glsl?raw'
const vertexShader = noiseGlsl + liquidVert
const fragmentShader = noiseGlsl + liquidFrag
```

### Connecting Flask3D.vue to useFlaskState

In Flask3D.vue:
```ts
const flaskState = useFlaskState()

// In the render loop, update uniforms:
faceMaterial.uniforms.uTime.value = elapsed
faceMaterial.uniforms.uMouse.value.set(mouse.mouseX.value, mouse.mouseY.value)
faceMaterial.uniforms.uMouseVel.value = mouse.mouseVel.value
faceMaterial.uniforms.uTurbulence.value = flaskState.turbulence.value
faceMaterial.uniforms.uLiquidColor.value.set(...flaskState.liquidColor.value)
faceMaterial.uniforms.uAccentColor.value.set(...)  // based on nearestPersonality
```

### FBM Noise Functions (standard, copy into noise.glsl)

```glsl
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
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
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p *= 2.0;
    a *= 0.5;
  }
  return v;
}
```

---

## Phase 6: Edge Shader

### File: `app/components/EdgeShader.vue`

Own small Three.js scene, fullscreen quad overlay:
- `position: fixed; inset: 0; pointer-events: none; z-index: 50` (above canvas, below lab objects which are z-index 5 on the canvas... actually lab objects are inside the canvas which is below the overlay. The overlay should be above the canvas but the lab objects need to remain clickable. So `pointer-events: none` on the overlay is critical.)
- OrthographicCamera, single `PlaneGeometry(2, 2)` covering screen
- ShaderMaterial with `uTime`, `uPanVel`, `uEdgeColor`, `uResolution`, `uOvershoot`

### File: `app/shaders/edge.vert`
```glsl
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 1.0);  // fullscreen quad, no transform
}
```

### File: `app/shaders/edge.frag`
```glsl
uniform float uTime;
uniform float uPanVel;     // pan velocity, 0 when still
uniform vec3  uEdgeColor;  // synced to flask liquid color
uniform vec2  uResolution;
uniform float uOvershoot;  // 0-1, for crack effect (Phase 7)

varying vec2 vUv;

void main() {
  // Vignette mask: strongest at edges, none at center
  vec2 center = vUv - 0.5;
  float dist = length(center);
  float edgeMask = smoothstep(0.3, 0.7, dist);

  // Base intensity from pan velocity (5% when still, dramatic when panning)
  float intensity = 0.05 + uPanVel * 0.01;
  intensity = clamp(intensity, 0.05, 0.6);

  // Distortion: warp UVs near edges
  float warp = sin(dist * 20.0 + uTime) * 0.02 * edgeMask * intensity;
  vec2 distortedUv = vUv + warp * normalize(center);

  // Chromatic aberration (desktop only — use a uniform to disable on mobile)
  // Shift R and B channels slightly
  // ...

  // Color shift at edges
  vec3 color = uEdgeColor * edgeMask * intensity;

  // Crack effect (Phase 7 — leave a hook, implement later)
  // if (uOvershoot > 0.1) { add crack lines }

  gl_FragColor = vec4(color, edgeMask * intensity);
}
```

### index.vue Changes (Phase 6)

Add inside `<main>`, after `.lab-canvas`, before `.debug-hud`:
```html
<ClientOnly>
  <LazyEdgeShader :pan-vel="panVel" :overshoot="overshoot" :liquid-color="flaskState.liquidColor" />
</ClientOnly>
```

---

## Phase 7-10: Summary

These phases are well-described in TASKS.md. Key notes:

**Phase 7 (Easter Eggs):** Create `app/composables/useEasterEggs.ts` importing useCanvasPan, useMouseVelocity, useFlaskState. Each easter egg returns `{ isActive: Ref<boolean>, trigger: () => void }`. Wire all detectors in index.vue onMounted.

**Phase 8 (Sound):** Create `app/composables/useSound.ts` with Tone.js. Lazy init on first user interaction (browsers block audio without user gesture). `isMuted` ref default true. Add toggle button bottom-right of index.vue.

**Phase 9 (Mobile):** Detect via `useCanvasPan.isMobile` (already exists). Pass `isMobile` prop to Flask3D and EdgeShader. Reduce shader complexity: fewer FBM octaves, no chromatic aberration, lower poly plane. Cap `setPixelRatio(1.5)` on mobile.

**Phase 10 (Polish):** Remove debug HUD. Add SEO meta (already partially in app.vue). Add favicon. Status indicator animation. Run `nr build` to verify SSG output.

---

## Implementation Order

1. **Phase 4 first** — get the flask visible with the face texture (placeholder shader, no liquid yet). Verify in browser.
2. **Phase 5** — replace placeholder with liquid.vert/frag. Create useFlaskState. This is iterative — start simple, add complexity.
3. **Phase 6** — edge shader overlay. Simpler than Phase 5.
4. **Phases 7-10** — follow TASKS.md.

## Testing Approach

- Use Playwright `playwright_browser_snapshot` to check the accessibility tree for the flask container and canvas element.
- Use `playwright_browser_evaluate` to check:
  - `document.querySelector('.flask-3d-container canvas')` exists
  - WebGL context is active: `document.querySelector('canvas').getContext('webgl2')`
  - No console errors: `playwright_browser_console_messages` with level "error"
- Ask the user for visual approval at these milestones:
  - After Phase 4: "Can you see the flask and face?"
  - After Phase 5: "Does the liquid react to mouse? Does the face distort?"
  - After Phase 6: "Do the edges distort when panning?"

## Gotchas to Avoid

- **Never read `window` in script setup root** — only in `onMounted` or event handlers.
- **ShaderMaterial uniforms must be updated in the render loop**, not via Vue reactivity. Vue refs are for state, the render loop copies them to uniforms each frame.
- **Dispose everything in onUnmounted** — Three.js doesn't auto-clean. Leaked WebGL contexts crash browsers after enough navigation.
- **PlaneGeometry vs PlaneGeometry segments** — for vertex displacement, need segments: `new THREE.PlaneGeometry(1.6, 2.0, 32, 40)`. Without segments, displacement only moves the 4 corners.
- **`?raw` imports** — Vite handles `import x from './file.glsl?raw'` natively, returns file content as string. No plugin needed.
- **Image import** — `import url from '~/assets/image.png'` returns the URL string in Vite. Use with `new THREE.TextureLoader().load(url)`.
