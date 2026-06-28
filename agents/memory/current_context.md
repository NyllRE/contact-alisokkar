# Current Context — contact.alisokkar.dev

## Architecture (June 21, 2026) — Flattened

### Major Refactoring — Composables Eliminated

The entire composable layer (876 lines across 5 files) has been inlined into SceneComposer.vue.

**SceneComposer.vue** (single source of truth):
- All Three.js scene setup
- Single rAF tick loop handling all interactions and effects
- Lab planes: canvas-textured 3D meshes, center-proximity hover, scramble effect, click-to-open
- Post-processing: render-to-texture + fisheye/chromatic aberration/glitch/scanlines
- Sound toggle button in template

**index.vue** (~42 lines): Minimal wrapper — mounts SceneComposer, renders hidden SEO `<a>` links.

### Layout — Mobile Aware (June 21, 2026)

Scale factors toggle based on `isMobile` (<768px or multi-touch):
| Element | Desktop | Mobile |
|---------|---------|--------|
| Face | 9.0 × 11.25 (3×) | 3.0 × 3.75 (1×) |
| Blob | 13.5 × 16.5 (3×) | 4.5 × 5.5 (1×) |
| Lab planes | 5.2 × 2.0 (2×) | 2.6 × 1.0 (1×) |
| Plane textures | 1024×400, 104px font | 512×200, 52px font |
| Gap | 6.5 (5×) | 1.3 (1×) |
| LAB_START_Y | -7.0 | -2.8 |
| Camera Z | 14 | 7 |

Face centered at `(0, 0, 0)`, segments 72×90 desktop / 24×30 mobile.
Camera far plane: 120. Background plane: 120×120.

### Interaction
- **Scroll** (desktop): wheel → scrollPos → labGroup.position.y lerp. 5× speed (0.025).
- **Swipe** (mobile): touchmove → deltaY → scrollPos. Prevents browser default via `touch-action: none`.
- **Snap**: after 400ms idle, snaps to nearest plane center.
- **Hover**: center-proximity (plane closest to Y=0 world space within 45% of spacing).
- **Click**: opens center-highlighted plane (`hoveredLab`).

### Known Issues
1. `/sw.js 404s` — Nuxt devtools service worker polling, harmless.
2. Build chunk over 500KB warning — from Nuxt UI + icon modules.
3. No reduced-motion fallback (by design).

### Cleanup (June 28, 2026)

Removed stale `app/plugins/tresjs.client.ts` and `@tresjs/core` from `nuxt.config.ts` optimizeDeps. TresJS was replaced by raw Three.js during the composable flattening refactor — the plugin was dead code causing Vercel build failures.

### Analytics (June 28, 2026)

Integrated `nuxt-umami` v3.2.1 for Umami Analytics:
- Module added to `nuxt.config.ts` with `ignoreLocalhost: true` and `logErrors: true`
- `host` and `id` configured via env vars `NUXT_UMAMI_HOST` and `NUXT_UMAMI_ID`
- `.env.example` created with setup instructions
- Auto page view tracking enabled (default)
- Composables `umTrackView`, `umTrackEvent`, `umIdentify` auto-imported
