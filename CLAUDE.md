<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

<!-- END:nextjs-agent-rules -->

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

Package manager is **bun** (see `bun.lock`).

```bash
bun install           # install deps
bun run dev           # dev server (default http://localhost:3000)
bun run build         # produces ./out/ static export — no server output
bun run lint          # next lint
```

There is no test suite.

## Deploy

This site is a fully **static export** (`output: "export"` in `next.config.ts`) hosted on **GitHub Pages** at `kpl.ventures` (custom domain).

- `.github/workflows/deploy.yml` runs on every push to `main`: `bun install` → `bun run build` → upload `./out/` → `actions/deploy-pages@v4`.
- `public/CNAME` controls the custom domain. `public/.nojekyll` is required so GitHub Pages doesn't drop the `_next/` folder.
- `next.config.ts` has `images.unoptimized: true` and `trailingSlash: true` — static export can't run the Next.js image optimizer.
- DNS gotcha: GoDaddy domain forwarding silently injects its own A records on the apex. If apex A records keep coming back wrong, forwarding is on — disable it before troubleshooting Pages.

## Architecture

### Pages

Two static routes, reproducing the "stitched" design reference (`~/Desktop/kpl/landing/Pixel.dc.html`, `~/Desktop/kpl/about/About.dc.html`) 1:1:

- `/` ([src/app/page.tsx](src/app/page.tsx)) — a 5000px scroll story. [src/components/stitch-story.tsx](src/components/stitch-story.tsx) pins a canvas (`.stage`, sticky) and snaps between six beats via `.snap` spans (`scroll-snap-type` is only applied to `html:has(.snap)`).
- `/about/` ([src/app/about/page.tsx](src/app/about/page.tsx)) — monospace text; each line sews in via [src/components/stitch-in.tsx](src/components/stitch-in.tsx).

Shared chrome: [src/components/site-header.tsx](src/components/site-header.tsx), [src/components/site-footer.tsx](src/components/site-footer.tsx). The favicon is [src/app/icon.svg](src/app/icon.svg).

### Stitch canvas

[src/lib/stitch-engine.ts](src/lib/stitch-engine.ts) is a plain class that owns all canvas state (stitch positions, beat targets, globe projection, world map, routes). Geometry, easings and timings are copied from the design reference — change them there first, not by feel. The React component only wires it up with `motion/react`: `useScroll` → `engine.readScroll()`, `useAnimationFrame` → `engine.draw()`. The engine reports beat / button rect / ready / scroll length through callbacks; React state changes only on those events, never per frame.

[src/lib/land.ts](src/lib/land.ts) is the 3° land bitmap (Natural Earth 110m) used by the globe and map.

### Motion

DOM animation uses `motion/react` (button and hint fades, arrow nudge, about-page line reveals). Keep to `opacity`, `transform` and `clip-path` so Motion hands them to WAAPI; the design's `steps(n)` timing uses Motion's `steps()` easing.

### Styling

Plain CSS in [src/app/globals.css](src/app/globals.css) — no Tailwind, no component library. Brand colours are `--kpl-red` (#ED3237) and `--kpl-cream` (#F6E7CF); `--kpl-gutter` is the shared horizontal padding. Fonts load via `next/font/google` in [src/app/layout.tsx](src/app/layout.tsx): `--font-inter-tight` (site) and `--font-jetbrains-mono` (about body).

### Contact

Static export means no server actions / API routes. All contact is `mailto:` links built from [src/lib/site.ts](src/lib/site.ts).
