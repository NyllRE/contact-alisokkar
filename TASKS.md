# Implementation Tasks — contact.alisokkar.dev

> Read DESIGN.md first. It is the complete design spec and source of truth.
> Tasks are ordered. Each phase builds on the previous. Do not skip ahead.

---

## Phase 1: Project Setup

**Goal:** Working dev server with dark background, fonts loaded, deps installed.

1. Install deps: `ni three @tresjs/core gsap tone`
2. Update `nuxt.config.ts`:
   - Add `@tresjs/core` to modules
   - Set `nitro: { preset: 'vercel' }` for static hosting
   - Add Google Fonts for Cinzel, JetBrains Mono, Inter (via `@nuxt/fonts` or CSS `@import`)
   - Keep `routeRules: { '/': { prerender: true } }`
3. Update `app/assets/css/main.css`:
   - Set dark forest green background on `body`
   - Set base font to Inter
   - Define CSS custom properties for the color system (green base, indigo accent, rose accent)
4. Update `app/app.vue`:
   - Remove template content, set up minimal root with dark background
5. Update `app/pages/index.vue`:
   - Full-viewport dark container, nothing else yet
6. Run `nr dev` and verify the page loads dark and empty

---

## Phase 2: Canvas Container + Panning

**Goal:** User can drag-pan a canvas larger than the viewport. Momentum and friction.

1. Create `app/composables/useCanvasPan.ts`:
   - Track pan offset (x, y) as reactive refs
   - Mouse: mousedown -> drag -> mouseup with momentum (friction deceleration)
   - Touch: touchstart -> touchmove -> touchend with same momentum
   - Arrow keys: pan in direction
   - Canvas size: 3x3 viewport (desktop), 2x2 viewport (mobile)
   - Clamp pan to canvas bounds (but allow slight overshoot for easter egg crack effect)
2. Create `app/composables/useMouseVelocity.ts`:
   - Track mouse position (normalized -1 to 1)
   - Track mouse velocity (pixels per frame, smoothed)
   - Track mouse direction changes (for shake detection)
   - Export reactive refs: `mouseX`, `mouseY`, `mouseVel`, `mouseDirChanges`
3. Update `app/pages/index.vue`:
   - Canvas container with CSS `transform: translate3d(panX, panY, 0)`
   - `width: 300vw; height: 300vh` (desktop), `200vw; 200vh` (mobile)
   - Center the canvas so flask centerpoint is at viewport center initially
4. Verify: dragging pans the canvas with momentum, arrow keys work

---

## Phase 3: Lab Objects (Contact Links)

**Goal:** All 9 contact links visible on the canvas as lab equipment, with hover effects.

1. Read `app/data/contacts.ts` for the contact data (already created)
2. Create `app/components/LabObject.vue`:
   - Props: ContactLink data (label, url, handle, formula, formulaName, labObject type, position, personality)
   - Positioned absolutely on canvas via CSS `transform: translate3d(x, y, 0)`
   - Default state: muted green-grey text, dark surface, subtle border
   - Hover state: scale 1.05 (spring), glow (indigo for professional, rose for social), formula label slides in
   - Click state: flash of warm rose, opens link in new tab
   - Each lab object type has a distinct CSS-rendered appearance:
     - test-tube, specimen-jar, polaroid, clipboard, sealed-envelope, paper-airplane, butterfly-card, hourglass, weight-scale, tuning-fork
   - Use CSS shapes and minimal SVG, no images
3. Update `app/pages/index.vue`:
   - Render all contacts as LabObject components at their positions
   - Flask centerpoint placeholder at canvas center (a div with border-radius, just for positioning reference)
4. Verify: all 9 links visible, hover effects work, links open correctly

---

## Phase 4: Flask 3D Scene

**Goal:** 3D Erlenmeyer flask visible at canvas center, face texture loaded inside.

1. Create `app/components/Flask3D.vue` (lazy, client-only):
   - Use TresJS (`<TresCanvas>`) for the Three.js scene
   - Camera: perspective, looking down slightly into the flask
   - Lighting: ambient + directional from below-left (chiaroscuro)
   - Flask geometry: Erlenmeyer shape (narrow neck, wide flat bottom, triangular body)
     - Use LatheGeometry with a custom profile, or build from merged geometries
     - Apply golden ratio to proportions (neck width : body width : height)
   - Flask material: transparent glass-like (MeshPhysicalMaterial with transmission, roughness, ior)
   - Face plane: PlaneGeometry inside the flask, facing camera
     - Load `me-but-ai-edited.png` as texture
     - Use the face texture as a custom ShaderMaterial (not MeshBasicMaterial)
   - Placeholder shader: just display the face texture with alpha keying (black background -> transparent)
2. Wrap in `<ClientOnly>` and `<LazyFlask3D />` in `app/pages/index.vue`
3. Verify: flask visible at center, face texture visible inside, glass material looks right

---

## Phase 5: Liquid Shader

**Goal:** Liquid effect inside flask, reactive to mouse, with face distortion.

This is the hardest phase. Take your time.

1. Create `app/shaders/liquid.vert`:
   - Uniforms: `uTime`, `uMouse` (vec2), `uMouseVel` (float), `uTurbulence` (float)
   - Displace face plane vertices along Z based on:
     - Time-based noise (simplex or FBM) for gentle idle motion
     - Mouse position: face turns toward cursor (offset vertices in mouse direction)
     - Mouse velocity: turbulence increases displacement amplitude
   - Pass varying `vDisplacement` to fragment for color modulation
2. Create `app/shaders/liquid.frag`:
   - Uniforms: `uTime`, `uMouse`, `uFaceTexture`, `uLiquidColor` (vec3), `uAccentColor` (vec3)
   - Sample face texture, apply:
     - Green tint (multiply with liquid color)
     - Refraction effect (offset UVs based on displacement, like looking through water)
     - Ripples (sin waves radiating from mouse position)
     - Alpha keying: black background -> transparent (step function on luminance)
     - Edge glow: rim lighting where face meets liquid surface
   - Liquid color transitions:
     - Base: deep teal-green
     - Professional links nearby: shift toward indigo
     - Social links nearby: shift toward rose/pink
     - Idle 5s: settle to calm dark green
   - Meander noise: use Greek key pattern as noise basis for subtle distortion
3. Connect to `useFlaskState.ts`:
   - Create `app/composables/useFlaskState.ts`
   - Reactive state: `liquidColor`, `turbulence`, `faceTargetX`, `faceTargetY`, `isIdle`
   - Compute which lab object is nearest to mouse, set liquidColor accordingly
   - Idle detection: no mouse movement for 5s -> `isIdle = true`
4. Update `Flask3D.vue` to use the liquid shaders on the face plane
5. Verify: liquid effect visible, face distorts with mouse, color shifts when hovering near different links

---

## Phase 6: Edge Shader

**Goal:** Viewport edges distort like curved glass, intensifying with pan velocity.

1. Create `app/components/EdgeShader.vue`:
   - Fullscreen quad overlay (pointer-events: none, z-index above canvas, below lab objects)
   - Uses its own small Three.js scene or a raw WebGL2 context
2. Create `app/shaders/edge.vert` and `app/shaders/edge.frag`:
   - Uniforms: `uTime`, `uPanVel` (float), `uEdgeColor` (vec3)
   - Fragment: distort UVs near screen edges (vignette-style mask, stronger at edges)
   - Distortion: warp, chromatic aberration (desktop only), color shift
   - Intensity proportional to `uPanVel` (0 when still, dramatic when panning fast)
   - When still: edges barely visible, maybe 5% distortion
   - Edge color cycles between indigo, rose, deep green (synced to flask liquid color)
3. Add to `app/pages/index.vue` as overlay
4. Verify: edges distort when panning, settle when still, colors sync with flask

---

## Phase 7: Easter Eggs

**Goal:** All 6 easter eggs detectable and triggering.

1. Create `app/composables/useEasterEggs.ts`:
   - Import `useCanvasPan`, `useMouseVelocity`, `useFlaskState`
   - Detection logic:
     a. **Glass crack**: pan beyond canvas bounds by threshold -> trigger crack shader (edge shader switches to crack pattern, heals on return)
     b. **Rainbow liquid**: track mouse angle around flask center, 3 full rotations -> rainbow gradient in liquid for 5s, face grins
     c. **Crystallization**: `isIdle` for 10s -> liquid crystallizes (geometric meander patterns on surface), face closes eyes, shatters on mouse move
     d. **Bubble overflow**: double-click flask -> liquid spills (shader wave across canvas), hidden message "curiosity is the reagent", recedes after 3s
     e. **Inswipe typing**: keydown listener for "inswipe" sequence -> small InSwipe logo materializes in flask, dissolves after 3s
     f. **Earthquake**: high mouse velocity + frequent direction changes -> canvas shakes (CSS transform jitter), objects rattle, flask wobbles. Stops when mouse calms.
   - Each easter egg returns a reactive `isActive` ref and a `trigger()` function
   - Connect to flask state: some easter eggs override liquid color/turbulence
2. Wire up all detectors in `app/pages/index.vue`
3. Verify: each easter egg can be triggered and resolves correctly

---

## Phase 8: Sound

**Goal:** Subtle sound effects for easter eggs, muted by default.

1. Create `app/composables/useSound.ts`:
   - Initialize Tone.js or raw Web Audio API (lazy, on first user interaction)
   - Sound effects:
     - Glass crack: sharp high-frequency noise burst, short
     - Rainbow liquid: soft chime ascending
     - Crystallization: gentle crystalline ping, sustained
     - Bubble overflow: liquid bubbling (filtered noise with envelope)
     - Inswipe: subtle digital blip
     - Earthquake: low rumble (filtered noise, low frequency)
   - `isMuted` ref, default `true`
   - `toggleSound()` function
   - `playEffect(name)` function that checks isMuted
2. Add subtle sound toggle button in corner of `app/pages/index.vue`
   - Small icon, low opacity, increases on hover
   - Active state when unmuted
3. Wire easter egg triggers to sound effects
4. Verify: sounds play when unmuted, silent when muted, toggle works

---

## Phase 9: Mobile Optimization

**Goal:** Acceptable experience on phones, reduced shader load.

1. Detect mobile: `navigator.maxTouchPoints > 0` or media query
2. Mobile-specific changes:
   - Canvas: 2x2 viewport instead of 3x3
   - Liquid shader: single pass, no chromatic aberration, fewer noise octaves
   - Edge shader: lighter distortion, no chromatic aberration
   - Face: fewer displacement vertices (lower poly plane)
   - Touch: tap to "hover" (shows formula), tap again to click
   - Pan: touch-drag with same momentum logic
3. Use `devicePixelRatio` to cap resolution at 1.5 on mobile
4. Use `navigator.hardwareConcurrency` to further reduce if < 4 cores
5. Verify: loads and runs on a phone-sized viewport without crashing

---

## Phase 10: Polish

**Goal:** Production-ready visual quality.

1. Typography:
   - Cinzel for flask label and any display text
   - JetBrains Mono for link labels and chemical formulas (with subscript)
   - Inter for ambient text ("synthesizing inswipe.app")
2. Color tuning (by eye):
   - Background: deep forest green, near-black
   - Liquid: deep teal-green base
   - Hover: indigo glow
   - Click: rose flash
   - Edge shader: sync colors with liquid
3. Animation timing:
   - Spring constants for lab object hover
   - Liquid turbulence response curve
   - Edge shader intensity curve
   - Easter egg duration and transitions
4. Status indicator:
   - "Currently synthesizing: inswipe.app" near flask base
   - Subtle bubbling animation, occasionally appears and fades
5. Performance:
   - Lazy load Three.js and all shader code
   - Preload face texture
   - Minimize re-renders (use shallowRef where possible)
6. SEO:
   - Meta tags: title, description, og:image
   - All contact links in static HTML for crawlers
   - JSON-LD Person schema with all links
7. Favicon: a small flask icon
8. Run `nr build` and verify static output works

---

## Notes for OpenCode

- Do not commit. Just edit files.
- Use `ni` for installing deps, `nr dev` for dev server.
- If a shader isn't working, simplify it and iterate. Start with basic noise, add complexity.
- The face texture needs preprocessing in the shader (luminance normalization). Do this in the fragment shader, not as a separate pass.
- If TresJS is problematic, fall back to raw Three.js in a Vue component with `onMounted`.
- Test in the browser, not just code inspection. The visual result is the deliverable.
- If you get stuck on a shader, implement a simpler version first and move on. We can iterate.
