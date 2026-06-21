# Current Context — contact.alisokkar.dev

## Architecture (June 21, 2026) — Flattened

### Major Refactoring — Composables Eliminated

The entire composable layer (876 lines across 5 files) has been inlined into SceneComposer.vue. No more 4 separate rAF loops, no Vue reactivity bridging between state and shader uniforms.

**SceneComposer.vue** (single source of truth):
- All Three.js scene setup
- Single rAF tick loop handling: pan/drag, mouse tracking, velocity, shake detection, liquid color lerping, proximity personality, all 6 easter eggs, sound effects
- Inline pan/drag → plain variables, no composable
- Inline mouse tracking → plain variables, no composable  
- Inline flask state → plain variables, no composable
- Inline easter eggs (crack, rainbow orbit, crystallize idle, bubble dblclick, inswipe type, earthquake shake)
- Inline Web Audio API → plain functions, no composable
- Lab planes: canvas-textured 3D meshes, center-proximity hover, scramble effect, click-to-open
- Post-processing: render-to-texture + fisheye/chromatic aberration/glitch/scanlines
- Sound toggle button in template

**index.vue** (~42 lines): Minimal wrapper — mounts SceneComposer, renders hidden SEO `<a>` links.

### Deleted Files
- `useCanvasPan.ts`, `useMouseVelocity.ts`, `useFlaskState.ts`, `useEasterEggs.ts`, `useSound.ts`
- `LabObject.vue` (vestigial — replaced by 3D lab planes)
- `edge.vert`, `edge.frag`, `face.vert`, `face.frag` (unused shaders)
- `nuxt-spyglass` from modules

### Shaders (unchanged)
All shaders use FBM noise from `noise.glsl` (hash, noise, fbm). No sine-wave patterns.

### Package Changes
- **Removed**: `@iconify-json/lucide`, `@iconify-json/simple-icons`, `@tresjs/core`, `gsap`, `nuxt-spyglass`, `tone`
- **Added**: `@types/three` (devDependency)

### Layout Changes (June 21, 2026)
- Face mesh centered at `(0, 0, 0)`, scaled 3x → geometry `9.0 x 11.25`, segments `72x90`
- Blob behind face scaled 3x → geometry `13.5 x 16.5`, segments `48x48`
- Lab planes scaled 2x → geometry `5.2 x 2.0`, textures `1024x400` with 2x font sizes
- Gap between planes scaled 5x → `LAB_SPACING = 6.5`, `LAB_START_Y = -7.0`
- Camera moved from `z=14` to `z=35`, far plane increased to `120`
- Background plane enlarged to `120x120`
- Scroll speed increased 5x to `0.025`
- Hover detection: center-proximity (plane closest to Y=0) replaces raycaster hover
- Scroll snap: after 400ms idle, snaps to nearest plane center
- Click opens the center-highlighted plane (`hoveredLab`)

### Known Issues
1. `/sw.js 404s` — Nuxt devtools service worker polling, harmless framework noise
2. Build chunk over 500KB warning — from Nuxt UI + icon modules, not our code
3. No reduced-motion fallback (by design)
