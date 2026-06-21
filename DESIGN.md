# contact.alisokkar.dev, Design Document

> **Status:** Approved, ready for implementation
> **Date:** June 21, 2026

---

## 1. The Concept: "The Alchemist's Lab"

The page is an explorable 2D canvas, a dark laboratory workspace that the user pans around. There is no hero section, no scroll, no sections. There is a **centerpoint** and things arranged around it in space.

### The Centerpoint: The Flask

At the center of the canvas sits a large **Erlenmeyer flask** (the narrow-neck, wide-base lab flask). Inside it, a reactive liquid swirls, this is the page's "soul." The liquid is a real-time shader that responds to mouse position, velocity, and proximity to the contact links scattered around the canvas.

Inside the liquid, a **face morphs**, the landonorris.com technique. Your face, submerged in the reagent, distorts and shifts expression based on interaction. Move the mouse left, the face turns. Hover near a link, the liquid changes color and the face reacts (smiles toward the email, looks curious near GitHub, winks near Instagram). The face isn't a static photo, it's alive in the liquid.

The flask is the only 3D element. Everything else is 2D, positioned on the canvas around it.

### The Canvas: Panning Through the Lab

The user pans the canvas by dragging (desktop) or swiping (mobile), like a Figma board. The viewport shows a portion of a larger space. The contact links are scattered around the flask at varying distances and angles, like specimens and equipment on a workbench.

As the user pans, a **shader on the viewport edges morphs and distorts**, creating a "looking through curved glass" effect. The edges warp, refract, and shift color, the further from center you look, the more the world bends. This is the signature visual effect.

### The Greek Art Layer

The Hermes Agent "technical Greek art" aesthetic manifests as:
- **Meander patterns** appear as procedural noise in the liquid shader, not as visible decorative overlays. The noise function uses Greek key geometry as its basis, creating organic distortions that feel classical without being literal
- **Red-figure pottery** color reference in the liquid shader, the deep green base with warm indigo and rose "figures" that emerge in the liquid during interaction
- The flask itself has classical proportions, golden ratio in its geometry
- Typography uses a high-contrast serif (Cinzel or similar) for display, paired with a technical monospace for link labels
- The overall composition follows classical symmetry around the centerpoint, but the scattered links break it just enough to feel organic, not rigid

### The Lab Aesthetic

Each contact link is rendered as a piece of lab equipment or a specimen:
- A labeled test tube
- A pinned specimen card
- A petri dish
- A clipboard note
- A bunsen burner (for the "hot" links)
- A scattered polaroid

The labels are handwritten-style (or technical monospace), with chemical-formula-style notation. For example, the email link might be labeled "C₆H₈O₇, contact@alisokkar.dev" (citric acid, because it's contact). Each link has a "chemical identity" that matches its personality.

---

## 2. The Content Map

Nine links, all equal weight, arranged organically around the flask centerpoint. No grid. Each has a position, a "lab object" representation, and a chemical formula personality.

| Link | Handle/URL | Lab Object | Formula | Position (relative to flask) |
|------|-----------|------------|---------|------------------------------|
| Website | alisokkar.dev | Clipboard note | Fe, iron, structural | Upper left, far |
| Email | contact@alisokkar.dev | Test tube, corked | C₆H₈O₇, citric acid | Upper right, medium |
| GitHub | nyllre | Specimen jar, code visible inside | Si, silicon | Left, medium |
| Twitter/X | nyllre | Pinned butterfly card | He, helium, volatile | Far left, far |
| Phone | +905013293610 | Tuning fork | Cu, copper, conductive | Lower left, medium |
| Instagram | nyll.dev | Polaroid photo | Ag, silver, reflective | Lower right, medium |
| Calendar | cal.com/alisokkar | Hourglass | Hg, mercury, fluid time | Far right, far |
| Upwork | ~01122a8097d53ab601 | Brass weight scale | Au, gold, valued | Lower center, far |
| LinkedIn | ali-sokkar | Sealed envelope | Pb, lead, formal | Upper center, far |
| Telegram | index_ts | Paper airplane (folded lab note) | P, phosphorus, reactive | Right, medium |

**Status indicator:** "Currently synthesizing: inswipe.app" appears as a small bubbling reaction label near the flask base, not a link, just ambient text that occasionally bubbles up.

---

## 3. The Visual System

### Color Palette

The palette is not locked to the provided hex values. Dark forest green is the base atmosphere, everything else is tuned by eye during implementation to serve the lab metaphor.

**Backgrounds (the lab room):**
- Base: deep dark forest green, a near-black green that reads as "night in a forest laboratory"
- Gradient: subtle diagonal shift from dark green to dark teal, moves as you pan
- Canvas surface: slightly lighter green with a subtle noise texture (marble/paper grain)

**The Flask Liquid (reactive, shifts with interaction):**
- Base liquid: deep teal-green, calm and translucent
- When near email/calendaring links: warms toward indigo
- When near social links (IG, Twitter, Telegram): warms toward rose/pink
- When idle (no mouse movement for 5s): settles to calm dark green

**Interactive Elements (lab objects):**
- Default state: muted green-grey text on dark surfaces
- Hover: text brightens to indigo, object glows
- Active/click: flash of warm rose

**Edge Shader:**
- Distortion colors cycle between indigo, rose, and deep green, synced to the liquid's current state

The exact oklch values are tuned during shader development. The provided palette serves as a starting reference, not a constraint.

### Typography

- **Display (flask label, page title):** Cinzel (Google Font, free), all-caps, wide tracking. Greek inscription feel.
- **Link labels:** JetBrains Mono or IBM Plex Mono, lowercase, small. Technical/lab notation.
- **Body/ambient text:** Inter or system-ui, light weight, for the "synthesizing inswipe.app" status and any tooltips.
- **Chemical formulas:** Subscript handled via CSS, JetBrains Mono.

### Motion Language

- **Liquid in flask:** Continuous gentle swirl (shader-driven, sin/cos based). Intensifies with mouse velocity. Color transitions use smoothstep over 0.5s.
- **Face in flask:** Morph target weights driven by mouse position (spring-damped). Idle state: subtle breathing animation. Fast mouse: face distorts more.
- **Canvas pan:** Momentum-based, friction deceleration. Not instant snap. Feels like pushing a heavy microscope slide.
- **Edge shader:** Intensity proportional to pan velocity. When still, edges are barely visible. When panning fast, the distortion is dramatic.
- **Lab objects on hover:** Scale 1.05, glow appears, chemical formula label slides in. Spring animation, not linear.
- **Link click:** Object "dissolves" into particles, then the link opens in a new tab.

---

## 4. The Interaction Model

### Mouse Movement (affects content, not just visuals)

The mouse doesn't add particle effects or sparkles. It affects the *behavior* of the lab:

1. **Mouse position** determines which direction the flask liquid leans (like tilting a real flask). The face inside turns toward the cursor.
2. **Mouse velocity** determines liquid turbulence. Fast movement = sloshing. The face distorts more.
3. **Proximity to a lab object** causes the liquid to shift color toward that link's "personality color" (indigo for professional, rose for social).
4. **Hovering a lab object** causes the flask to gently bubble, the object to glow, and its chemical formula to appear.
5. **Clicking a lab object** dissolves it into particles that flow into the flask, then opens the link.

### Panning

- Desktop: click-drag to pan the canvas, or use arrow keys.
- Mobile: touch-drag to pan.
- The canvas is larger than the viewport, roughly 3x3 viewport sizes, with the flask at center.
- Momentum and friction on pan, feels physical.
- The edge shader intensifies during panning, creating the "looking through curved glass" warping.

### Easter Eggs (easy to stumble upon)

1. **Pan too far in any direction:** The edge shader cracks, like glass fracturing. The crack heals when you pan back. If you keep pushing, a faint sound effect (optional, muted by default).
2. **Move the mouse in a circle around the flask 3 times:** The liquid changes to a rainbow gradient (all six palette colors swirling) for 5 seconds, the face grins.
3. **Stay completely still for 10 seconds:** The liquid settles and begins to crystallize, forming geometric patterns (Greek meander shapes) on the surface. The face closes its eyes. Mouse movement shatters the crystals back to liquid.
4. **Double-click the flask:** It bubbles over, liquid spills across the canvas in a shader wave, and a hidden message appears ("curiosity is the reagent"), then the liquid recedes.
5. **Type "inswipe" on keyboard:** A small InSwipe logo materializes inside the flask for a moment, then dissolves.
6. **Shake the mouse rapidly (high velocity, direction changes):** The lab "earthquakes", objects rattle, the flask wobbles. Stops when you stop.

### Mobile

- Touch-drag to pan.
- Tap a lab object to "hover" (shows formula), tap again to click.
- The face effect is reduced (fewer morph targets, lower shader complexity).
- Edge shader is lighter (single-pass, no chromatic aberration).
- The canvas is smaller relative to viewport (2x2 instead of 3x3).

---

## 5. Technical Architecture

### Stack

| Layer | Choice | Why |
|-------|--------|-----|
| Framework | Nuxt 4 | Your standard, lazy components, SSR/SSG |
| UI | Nuxt UI + heavy custom CSS | Base components, overridden completely |
| 3D | Three.js (via TresJS for Vue) | Flask + face morphing. TresJS is the Vue renderer for Three.js, declarative and lazy-loadable |
| Shaders | Raw GLSL via Three.js ShaderMaterial | Liquid, edge distortion, dissolve effects |
| 2D Canvas | HTML/CSS positioned absolutely | Lab objects are DOM elements, not canvas-drawn (accessible, SEO-friendly) |
| Animation | GSAP + Vue's reactivity | GSAP for timeline-based sequences, Vue for reactive state |
| Sound | Web Audio API (Tone.js or raw) | Easter egg sound effects, muted by default with subtle toggle |
| Fonts | Cinzel (display), JetBrains Mono (code), Inter (body) | All free, Google Fonts |
| Rendering | SSG (nuxt generate) | Static content, client-only 3D, instant load |
| Hosting | Vercel | nuxt.config Vercel preset, static output |

### Rendering Strategy

- **SSG** with `nuxt generate`. The page is fully static HTML/CSS, no server runtime.
- Three.js scene loads via `<ClientOnly>` and Nuxt's lazy components (`<LazyFlask3D />`).
- Initial load: dark background + text links visible immediately (SEO + no-JS fallback). Three.js hydrates over them.
- Progressive enhancement: if WebGL is unavailable, the page shows the lab objects on a static dark background with CSS-only hover effects. The flask becomes a CSS illustration.
- Lab objects are DOM elements positioned with CSS transforms (translate3d), not rendered in WebGL. This keeps them accessible, clickable, and SEO-indexable.

### Performance

- Three.js bundle lazy-loaded, only the flask scene needs it.
- Flask shader is a single ShaderMaterial, not multiple passes.
- Edge shader is a fullscreen quad overlay, single pass, with cheap noise.
- Face morphing: 3-5 morph targets max, not full facial rig.
- Canvas panning uses CSS transform on a container, GPU-accelerated.
- Mobile: reduced shader complexity via `devicePixelRatio` check and `navigator.hardwareConcurrency`.
- Target: < 2s load on 4G, < 5s full hydration including 3D.

### File Structure (proposed)

```
contact-alisokkar/
├── nuxt.config.ts
├── app.vue
├── pages/
│   └── index.vue              # The canvas container, pan logic
├── components/
│   ├── Flask3D.vue             # Three.js scene (lazy, client-only)
│   ├── FlaskShader.ts          # GLSL: liquid + face morph
│   ├── EdgeShader.vue          # Fullscreen edge distortion overlay
│   ├── LabObject.vue           # Reusable contact link component
│   ├── LabObject.model.ts      # Type defs for contact data
│   └── EasterEggs.ts           # Easter egg detection composable
├── composables/
│   ├── useCanvasPan.ts         # Pan/drag logic, momentum
│   ├── useMouseVelocity.ts     # Mouse tracking + velocity calc
│   └── useFlaskState.ts        # Reactive state: liquid color, turbulence, face target
├── data/
│   └── contacts.ts             # Contact links, positions, formulas, lab object types
├── shaders/
│   ├── liquid.vert             # Liquid vertex shader (displacement, morph)
│   ├── liquid.frag             # Liquid fragment shader (color, refraction)
│   ├── edge.vert               # Edge distortion vertex
│   └── edge.frag               # Edge distortion fragment
└── assets/
    ├── css/
    │   └── lab.css             # Custom overrides on Nuxt UI
    └── textures/
        ├── face/               # Face texture maps (photo -> processed)
        └── noise/              # Noise textures for shader
```

### The Face

This is the hardest technical piece. Options:

**Option A: Photo + Shader Displacement (lighter, recommended)**
- Take a photo of Ali's face
- Process into a displacement map and color map
- Apply to a curved plane (not a full 3D head) inside the flask
- Shader displaces the face based on mouse position (bulge, ripple, melt)
- No 3D model needed, no morph targets, just texture + shader
- This is closer to a "face in liquid" effect than a 3D head
- Cost: 1 photo, shader work

**Option B: 3D Head + Morph Targets (heavier, more landonorris.com-like)**
- Need a 3D head model with morph targets (Blender/ZBrush)
- Three.js morphTargetInfluences driven by mouse
- Full 3D rotation, more immersive
- Cost: 3D model creation (can't be done for free without existing model)

**Recommendation: Option A.** It's achievable with zero budget, looks like a face submerged in liquid (which fits the concept better than a floating 3D head), and is lighter on performance. The face is a texture on a displaced plane inside the flask, refracted by the liquid shader above it.

---

## 6. Resolved Decisions

1. **Face:** Ali sends a photo to Gemini with a custom prompt to generate a stylized, dark-green-tinted, Greek-sculpture-inspired face submerged in liquid. The output becomes the shader texture. Gemini prompt saved in section 6.1 below.
2. **Greek art layer:** Subtle. Meander patterns appear as noise in the liquid shader, not literally etched on objects. The Greek influence is felt through proportions, typography, and color, not decorative overlays.
3. **Sound:** Yes. Web Audio API for easter egg sound effects (glass crack, bubble overflow, crystallization chime, etc). Muted by default with a subtle sound toggle in the corner.
4. **Lab objects:** Creative control delegated to Darky. Assignments in section 2 are final, may evolve during implementation.
5. **Hosting:** Vercel. nuxt.config uses the Vercel preset, static generation via `nuxi generate`.
6. **Color palette:** Not bound to the provided palette strictly. Dark forest green stays as the base atmosphere. Other colors assigned per the lab metaphor's needs, the indigo and rose accents remain for interactive states, but the shader and liquid colors are tuned by eye during implementation, not locked to hex values.
7. **Accessibility:** No reduced-motion fallback. The page is explicitly an experience. Mobile gets a lighter version (fewer shader passes, no chromatic aberration), but there's no static fallback path.

### 6.1 Face Texture

**Status:** Generated and confirmed. Image at `/home/nyll/Pictures/me-but-ai-edited.png`.

**Approach:** Clean face photo generated via Gemini, all visual effects (green tinting, liquid refraction, ripples, distortion) applied in the shader for full control.

**Prompt used:**
> Front-facing portrait, young man, dark hair, calm curious expression with a faint knowing smile, quiet intensity in the eyes. Straight-on pose, head level, shoulders square. Soft even studio lighting, no dramatic shadows. Natural skin, no makeup. Pure black background. Vibe: classical Greek bust brought to life, serene but with a spark of mischief. Photorealistic, high detail, sharp focus. No props, text, or borders.

**Shader texture evaluation (7.5/10):**
- Background: pure black, perfect for alpha keying
- Face: front-facing, symmetrical, calm expression
- Midtones: rich detail for displacement (nose bridge, eye sockets, beard texture)
- Preprocessing needed: luminance normalization to flatten slight lighting falloff, high-frequency filtering on beard/hair to prevent aliasing under displacement
- The beard and hair edges will refract naturally inside the liquid, no masking needed there
- Turtleneck and coat frame the face below the liquid surface line

---

## 7. What This Is Not

- Not a contact form. Links only.
- Not a portfolio. No projects showcased (except the inswipe.app status).
- Not a resume. alisokkar.dev handles professional.
- Not mobile-perfect. Mobile gets a degraded but functional version.
- Not a hero-section landing page. It's an explorable space.
- Not minimal. It's rich, layered, and weird. But it's not chaotic, the lab metaphor grounds every visual choice in purpose.

---

## 8. Next Steps

1. ~~Ali reacts to this design doc, adjusts, approves~~ — DONE
2. Implement following TASKS.md phases in order
3. Iterate on shaders and interactions until it feels right
4. Deploy to contact.alisokkar.dev on Vercel
