# Context — contact.alisokkar.dev

## Current State

- Nuxt 4 project initialized with UI template (Nuxt UI 4, Tailwind 4)
- Template components cleaned up (AppLogo, TemplateMenu removed)
- No deps installed yet — first task is `ni three @tresjs/core gsap tone`
- Face texture ready at `app/assets/textures/face/me-but-ai-edited.png`
- Contact data prepared at `app/data/contacts.ts`
- Design doc approved by Ali, all 7 questions resolved

## Key Design Decisions (all final)

1. **Explorable 2D canvas** (Figma-board style panning), not scroll. No hero section, no sections, a centerpoint with things around it.
2. **Centerpoint: Erlenmeyer flask** with liquid shader + face morphing inside. Face is a photo on a displaced plane (not full 3D head), all effects in shader.
3. **Contact links as lab equipment** scattered around flask. No grid. Each has a chemical formula personality.
4. **Edge shader** distorts viewport edges like curved glass, intensifies with pan velocity.
5. **Dark forest green** base atmosphere. Indigo for professional links, rose/pink for social links. Colors tuned by eye.
6. **Greek art influence is subtle**: meander patterns as shader noise, classical proportions on flask, Cinzel typography. Not decorative overlays.
7. **Sound effects** via Web Audio API, muted by default with subtle toggle in corner.
8. **No contact form**, no reduced-motion fallback, no resume. Links only.
9. **Easter eggs** (6 total): glass cracks when panning too far, rainbow liquid on circular mouse, crystallization when idle 10s, bubble overflow on double-click, "inswipe" keyboard easter egg, earthquake on mouse shake.
10. **Hosting: Vercel**, SSG via `nuxt generate`.
11. **All 9 links are equal weight**, no primary action.
12. **Status indicator**: "Currently synthesizing: inswipe.app" as ambient bubbling text near flask base.

## Face Texture

- File: `app/assets/textures/face/me-but-ai-edited.png`
- Clean front-facing portrait, pure black background, soft even lighting
- Generated via Gemini from Ali's photo
- Needs shader preprocessing: luminance normalization to flatten slight lighting falloff, high-frequency filtering on beard/hair to prevent aliasing
- All visual effects (green tint, liquid refraction, ripples, distortion) applied in the shader, not baked into the image

## Visual References

- **phantom.land**: canvas exploration, corner-anchored nav, minimal but powerful
- **landonorris.com**: face morphing technique (Three.js + custom GLSL + morph targets + mouse-driven displacement). We use the lighter approach: photo on displaced plane, not full 3D head.
- **shaders.com**: production-ready shader effects, premium subtle-yet-mesmerizing aesthetics
- **Hermes Agent aesthetic**: technical Greek art, Hellenic neural classicism, red-figure pottery colors

## Content (9 links, all equal)

| Link | Handle/URL | Formula | Personality |
|------|-----------|---------|-------------|
| Website | alisokkar.dev | Fe (iron) | professional |
| Email | contact@alisokkar.dev | C6H8O7 (citric acid) | professional |
| GitHub | nyllre | Si (silicon) | professional |
| Twitter/X | nyllre | He (helium) | social |
| Phone | +905013293610 | Cu (copper) | professional |
| Instagram | nyll.dev | Ag (silver) | social |
| Calendar | cal.com/alisokkar | Hg (mercury) | professional |
| Upwork | ~01122a8097d53ab601 | Au (gold) | professional |
| LinkedIn | ali-sokkar | Pb (lead) | professional |
| Telegram | index_ts | P (phosphorus) | social |

## What To Read First

1. **DESIGN.md** — full design spec, the source of truth
2. **TASKS.md** — implementation phases in order
3. **app/data/contacts.ts** — contact data already prepared
