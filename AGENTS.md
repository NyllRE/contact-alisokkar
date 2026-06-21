# AGENTS.md — contact.alisokkar.dev

## Project Identity

- **Name:** contact.alisokkar.dev
- **Purpose:** Creative personal contact page for Ali Sokkar. An explorable 3D canvas with a face texture inside a liquid shader, contact links as 3D planes scattered around a sphere, and fullscreen post-processing effects (fisheye, chromatic aberration, glitch).
- **Domain:** contact.alisokkar.dev (deployed on Vercel)
- **Type:** Static site (SSG via `nuxt generate`)
- **Companion site:** alisokkar.dev (professional, separate project)

## Core Stack

- Nuxt 4 with Nuxt UI 4 + Tailwind CSS 4
- Three.js (raw, not TresJS — `import * as THREE from 'three'`)
- Raw GLSL shaders via Three.js ShaderMaterial (liquid, background, fisheye post-processing, blob)
- FBM noise functions in `noise.glsl` shared across all shaders
- GSAP (timeline-based animation sequences)
- Tone.js or raw Web Audio API (easter egg sound effects, muted by default)
- Fonts: Cinzel (display), JetBrains Mono (code/labels), Inter (body)

## Environment

- NixOS with Fish Shell
- Package manager: **bun** (use `ni` for install, `nr` for run, `nun` for uninstall)
- Node available via system packages
- Never use pip installs, PYTHONPATH, or LD_LIBRARY_PATH env vars

## Rules

1. **Read `agents/memory/current_context.md` before implementing anything** — it documents the live state of the project
2. **Never commit** — just edit files, the user reviews and commits manually
3. Use `ni` for installing deps, `nr dev` for dev server, `nr build` for build
4. Three.js scene is **client-only** — use `<ClientOnly>` and Nuxt lazy components
5. The page is **SSG** (`nuxt generate`) — no server runtime, no API routes
6. No contact form. Links only.
7. No reduced-motion fallback. The page is explicitly an experience.
8. **Before starting the dev server**, kill any existing Nuxt/Vite processes first:
   ```
   pkill -f nuxt; pkill -f vite; sleep 1; nr dev
   ```
9. **Three.js API notes** (v0.184): `import * as THREE from 'three'` — some exports like `CanvasTexture` and `LinearFilter` may be tree-shaken by Vite. Use `THREE.Texture` with `needsUpdate = true` instead of `CanvasTexture`. Texture filter constants are not reliably available from the namespace import.

## Architecture Overview

```
User loads page
  -> SSG HTML renders: dark background, SEO links (hidden DOM)
  -> Three.js hydrates via ClientOnly + LazySceneComposer
  -> Scene renders: bg shader + face/liquid shader + blob + lab planes
  -> Fullscreen post-processing: fisheye + chromatic aberration + glitch
  -> User interacts: pan rotates lab sphere, hover triggers scramble, shake boosts all effects
```

## Current File Structure

```
app/
  app.vue                    # Root layout
  app.config.ts              # Nuxt UI theme config
  pages/
    index.vue                # Canvas pan container, DOM lab objects (hidden for SEO)
  components/
    SceneComposer.vue        # Main Three.js scene (bg, face, blob, lab planes, post-processing)
    LabObject.vue            # DOM contact links (hidden via CSS, kept for SEO)
    Flask3D.vue              # Legacy, replaced by SceneComposer
    EdgeShader.vue           # Legacy edge distortion overlay
  composables/
    useCanvasPan.ts          # Pan/drag logic, momentum, friction
    useMouseVelocity.ts      # Mouse tracking + velocity + shake detection
    useFlaskState.ts         # Reactive state: liquid color, turbulence, face target
    useEasterEggs.ts         # Easter egg detection and triggers
    useSound.ts              # Web Audio API setup, sound effect triggers
  data/
    contacts.ts              # Contact links, positions, formulas, personalities (10 contacts)
  shaders/
    noise.glsl               # hash(), noise(), fbm() — shared by all shaders
    bg.frag                  # Dark fluid background (FBM-based flow + caustics)
    liquid.vert              # Face vertex displacement (FBM + mouse ripple + turbulence)
    liquid.frag              # Face liquid rendering (FBM refraction + caustic + tint)
    fisheye.frag             # Fullscreen post-processing (fisheye + chroma + glitch + scanlines)
    edge.vert                # Legacy edge distortion vertex
    edge.frag                # Legacy edge distortion fragment
    face.vert                # Unused placeholder
    face.frag                # Unused placeholder
  assets/
    css/
      main.css               # Custom overrides on Nuxt UI / Tailwind
    textures/
      face/
        me-but-ai-transparent.png  # Face texture with alpha
```

## Memory Protocol

- Current session state goes in `agents/memory/current_context.md`
- After significant work, update `current_context.md` with what was done and what remains
